// Stored compatibility: one row per person and posting, recalculated in the background.
import { Logger } from '@nestjs/common';
import { decrypt } from '../identity/crypto.js';
import { Prisma } from '../generated/prisma/client.js';
import { maxAgeDays } from '../jobs/search.js';
import { annualSalary, mergedSkills, type SearchProfile } from '../profile/skills.js';
import type { PrismaService } from '../shared/prisma.service.js';
import { withUserLock } from '../shared/user-lock.js';
import { extractRequirements, type Job, type Requirements } from './requirements.js';
import { type Candidate, score } from './scorer.js';
import { CAPTURED } from '../ingest/store.js';

type Listing = Prisma.JobListingGetPayload<object>;

/** Still on offer, wherever it came from: for what a person already tracks. */
export const stillOpen = (): Prisma.JobListingWhereInput => ({
    status: 'open',
    duplicateOfId: null,
    sortAt: { gte: new Date(Date.now() - maxAgeDays() * 86_400_000) },
});

/** What anyone may see in lists (search.ts holds the SQL one). Pages captured by one person are theirs alone. */
export const openListings = (): Prisma.JobListingWhereInput => ({ ...stillOpen(), source: { key: { not: CAPTURED } } });

export async function candidateFor(prisma: PrismaService, userId: number): Promise<Candidate> {
    const profile = await prisma.profile.findUnique({ where: { userId } });
    const skills = await mergedSkills(prisma, userId);
    const imports = await prisma.profileImport.findMany({ where: { userId, status: 'confirmed' } });
    const degrees: string[] = [];
    const certifications: string[] = [];
    for (const row of imports) {
        const payload = (row.payload ? JSON.parse(decrypt(row.payload)) : {}) as { education?: { degree?: string; school?: string }[]; certifications?: { name?: string }[] };
        for (const item of payload.education ?? []) if (item?.degree || item?.school) degrees.push(String(item.degree || item.school));
        for (const item of payload.certifications ?? []) if (item?.name) certifications.push(String(item.name));
    }
    const languages = (profile?.languages ?? []) as { code: string; level: string }[];
    return {
        skills: new Map(skills.map((skill) => [skill.skill, skill])),
        yearsExperience: profile?.yearsExperience ?? null,
        seniority: profile?.seniority ?? null,
        roles: profile?.targetRoles.length ? profile.targetRoles : ((profile?.searchProfile as SearchProfile | null)?.roles ?? []),
        country: profile?.country ?? null,
        regions: profile?.regions ?? [],
        utcOffsetMin: profile?.utcOffsetMin ?? null,
        utcOffsetMax: profile?.utcOffsetMax ?? null,
        workModes: profile?.workModes ?? [],
        employmentTypes: profile?.employmentTypes ?? [],
        languages: new Map(languages.map((language) => [language.code, language.level])),
        salaryAnnualMin: annualSalary(profile?.salaryMin ?? null, profile?.salaryPeriod ?? null),
        salaryCurrency: profile?.salaryCurrency ?? null,
        dealbreakers: profile?.dealbreakers ?? [],
        degrees,
        certifications,
    };
}

const snapshot = (job: Listing): Job => ({
    ...job,
    salaryAnnualMin: job.salaryAnnualMin?.toNumber() ?? null,
    salaryAnnualMax: job.salaryAnnualMax?.toNumber() ?? null,
});

/** Read once from the text of each posting and kept with it. */
export async function requirementsOf(prisma: PrismaService, job: Listing): Promise<Requirements> {
    if (job.requirements) return job.requirements as unknown as Requirements;
    const requirements = extractRequirements(snapshot(job));
    // Only onto the text it was read from: an ingestion may have changed it meanwhile.
    await prisma.jobListing.updateMany({ where: { id: job.id, contentHash: job.contentHash, requirements: { equals: Prisma.DbNull } }, data: { requirements: requirements as unknown as Prisma.InputJsonValue } });
    return requirements;
}

async function scoreNow(prisma: PrismaService, userId: number, jobIds?: number[]): Promise<void> {
    const candidate = await candidateFor(prisma, userId);
    // Nothing to compare with.
    if (!candidate.skills.size && !candidate.roles.length) {
        await prisma.jobMatch.deleteMany({ where: { userId } });
        return;
    }
    const computedAt = new Date();
    for (let after = 0; ; ) {
        const jobs = await prisma.jobListing.findMany({
            where: { AND: [openListings(), { id: { gt: after } }, ...(jobIds ? [{ id: { in: jobIds } }] : [])] },
            orderBy: { id: 'asc' },
            take: 300,
        });
        if (!jobs.length) break;
        after = jobs.at(-1)!.id;
        const rows: Prisma.JobMatchCreateManyInput[] = [];
        for (const job of jobs) {
            const result = score(candidate, snapshot(job), await requirementsOf(prisma, job));
            rows.push({
                userId,
                jobListingId: job.id,
                score: result.score,
                level: result.level,
                eligible: result.eligible,
                ineligibleReason: result.ineligible_reasons[0]?.key ?? null,
                result: result as unknown as Prisma.InputJsonValue,
                computedAt,
            });
        }
        // Under the user's lock: an account being deleted, a consent just withdrawn or a newer
        // run (this process or the ingestion's) must not be written over.
        const current = await withUserLock(prisma, userId, async (tx) => {
            if (!(await tx.user.count({ where: { id: userId } }))) return false;
            if (await tx.consent.count({ where: { userId, revokedAt: { gte: computedAt } } })) return false;
            await tx.jobMatch.deleteMany({ where: { userId, jobListingId: { in: jobs.map((job) => job.id) }, computedAt: { lte: computedAt } } });
            await tx.jobMatch.createMany({ data: rows, skipDuplicates: true });
            return true;
        });
        if (!current) return;
    }
    if (!jobIds) await prisma.jobMatch.deleteMany({ where: { userId, computedAt: { lt: computedAt } } });
}

const running = new Map<number, Promise<void>>();

/** One posting right now, without waiting for a run over all of them. */
export const scoreJob = (prisma: PrismaService, userId: number, jobId: number) => scoreNow(prisma, userId, [jobId]);

/** A posting's requirements changed: its score for everyone who has one. */
export async function rescoreJob(prisma: PrismaService, jobId: number): Promise<void> {
    for (const user of await scorable(prisma)) await scoreNow(prisma, user.id, [jobId]).catch((error: unknown) => failed(user.id, error));
}

/** Scores for one person, one run at a time so an older profile never wins over a newer one. */
function scoreUser(prisma: PrismaService, userId: number): Promise<void> {
    const next = (running.get(userId) ?? Promise.resolve()).then(() => scoreNow(prisma, userId));
    const settled = next.catch(() => {});
    running.set(userId, settled);
    void settled.then(() => {
        if (running.get(userId) === settled) running.delete(userId);
    });
    return next;
}

const failed = (userId: number, error: unknown) => new Logger('Matching').error(`scores of user ${userId} failed: ${(error as Error).name}`);
const waiting = new Set<number>();

/** In the background, for after a change to the profile. Changes made while one waits share it. */
export function recalculate(prisma: PrismaService, userId: number): void {
    if (waiting.has(userId)) return;
    waiting.add(userId);
    const before = running.get(userId) ?? Promise.resolve();
    void before.then(() => waiting.delete(userId));
    scoreUser(prisma, userId).catch((error: unknown) => failed(userId, error));
}
/** For tests: resolves when no run is left. */
export const matchingIdle = async () => {
    while (running.size) await Promise.all(running.values());
};

const scorable = (prisma: PrismaService) =>
    prisma.user.findMany({
        where: { emailVerifiedAt: { not: null }, OR: [{ profile: { onboardingCompletedAt: { not: null } } }, { skills: { some: {} } }] },
        select: { id: true },
    });

/** After an ingestion: every verified person with a profile. */
// shortcut: rescores every open posting for each person; keep to the changed ones once that is slow.
export async function scoreEveryone(prisma: PrismaService): Promise<number> {
    const users = await scorable(prisma);
    // One person's failure does not leave the rest unscored.
    for (const user of users) await scoreUser(prisma, user.id).catch((error: unknown) => failed(user.id, error));
    return users.length;
}
