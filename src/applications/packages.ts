// A prepared application: the tailored CV and letter for one posting.
import { Logger } from '@nestjs/common';
import { decrypt, encrypt } from '../identity/crypto.js';
import type { ApplicationPackage, Prisma } from '../generated/prisma/client.js';
import { requirementsOf } from '../matching/matches.js';
import type { PrismaService } from '../shared/prisma.service.js';
import { buildResume, cleanResume, isEmptyResume, type Resume } from './resume.js';
import { approvedFacts, type Length, letterWarnings, REVIEW_KEYS, reviewDraft, tailorResume, type Tone, type Warning, writeLetter } from './writer.js';

const STALE_MS = 30 * 60_000;

export const resumeOf = (stored: string | null): Resume | null => (stored ? cleanResume(JSON.parse(decrypt(stored))) : null);
const sealed = (resume: Resume) => encrypt(JSON.stringify(resume));
export const warningsOf = (row: ApplicationPackage) => row.warnings as unknown as Warning[];
const yearsOf = async (prisma: PrismaService, userId: number) => (await prisma.profile.findUnique({ where: { userId } }))?.yearsExperience ?? null;
const aiConsented = async (prisma: PrismaService, userId: number) => (await prisma.consent.count({ where: { userId, purpose: 'ai_processing', revokedAt: null } })) > 0;

export async function generatePackage(prisma: PrismaService, packageId: number, useAi: boolean): Promise<void> {
    const row = await prisma.applicationPackage.findUnique({ where: { id: packageId }, include: { job: true, user: true } });
    if (!row || row.status !== 'generating') return;
    let data: Prisma.ApplicationPackageUpdateManyMutationInput;
    try {
        const { job, user, userId } = row;
        const requirements = await requirementsOf(prisma, job);
        const language = requirements.language ?? user.locale ?? row.language;
        const ai = useAi && (await aiConsented(prisma, userId));
        const master = await buildResume(prisma, userId, language);
        const tailored = await tailorResume(prisma, userId, master, job, requirements, language, ai);
        const years = await yearsOf(prisma, userId);
        const letter = await writeLetter(
            prisma,
            userId,
            { resume: tailored.resume, job, requirements, language, tone: row.tone as Tone, length: row.length as Length, years, facts: await approvedFacts(prisma, userId, job.company) },
            ai,
        );
        const warnings = [...letter.warnings, ...(await reviewDraft(tailored.resume, letter.text, job, requirements, language, row.length as Length))];
        const aiError = tailored.aiError ?? letter.aiError;
        if (aiError) warnings.push({ key: 'ai_unavailable', params: { reason: aiError } });
        if (isEmptyResume(master)) warnings.push({ key: 'empty_profile', params: {} });
        data = {
            status: 'draft',
            language,
            masterResume: sealed(master),
            resume: sealed(tailored.resume),
            resumeSource: tailored.source,
            coverLetter: encrypt(letter.text),
            letterSource: letter.source,
            warnings: warnings as unknown as Prisma.InputJsonValue,
            error: null,
        };
    } catch (error) {
        new Logger('QuickApply').error(`package ${packageId} failed: ${(error as Error).name}: ${(error as Error).message}`);
        data = { status: 'failed', error: 'unexpected' };
    }
    // It may have been deleted while it was written.
    await prisma.applicationPackage.updateMany({ where: { id: packageId, status: 'generating' }, data });
}

const running = new Set<Promise<void>>();
/** For tests: waits for every package being written. */
export const packagesIdle = () => Promise.all(running);

/** shortcut: in this process, as free hosts have no workers; one cut off by a restart shows as failed and can be retried. */
export function generateLater(prisma: PrismaService, packageId: number, useAi: boolean): void {
    const task = generatePackage(prisma, packageId, useAi)
        .catch((error: unknown) => new Logger('QuickApply').error(`package ${packageId} not saved: ${(error as Error).name}`))
        .then(() => {
            running.delete(task);
        });
    running.add(task);
}

export async function failStale(prisma: PrismaService, packageId: number, userId: number): Promise<void> {
    await prisma.applicationPackage.updateMany({ where: { id: packageId, userId, status: 'generating', updatedAt: { lt: new Date(Date.now() - STALE_MS) } }, data: { status: 'failed', error: 'unexpected' } });
}

/** What the person changed. Returns false when nothing did. */
export async function editPackage(prisma: PrismaService, row: ApplicationPackage, letter: string | null, changes: { summary?: string | null; skills?: unknown; experience?: unknown } | null) {
    const current = resumeOf(row.resume);
    const stored = row.coverLetter ? decrypt(row.coverLetter) : '';
    let resume: Resume | null = null;
    if (changes && current) {
        const bullets = Array.isArray(changes.experience) ? (changes.experience as { bullets?: unknown }[]) : [];
        const edited = cleanResume({
            ...current,
            ...('summary' in changes && { summary: changes.summary }),
            ...('skills' in changes && { skills: changes.skills }),
            // Only the bullets of a position can be edited.
            experience: current.experience.map((p, i) => ({ ...p, bullets: bullets[i]?.bullets ?? p.bullets })),
        });
        if (JSON.stringify(edited) !== JSON.stringify(current)) resume = edited;
    }
    const text = letter !== null && letter.trim() !== stored.trim() ? letter.trim() : null;
    if (text === null && !resume) return false;

    const job = await prisma.jobListing.findUniqueOrThrow({ where: { id: row.jobListingId } });
    const final = text ?? stored;
    const now = resume ?? current;
    const master = resumeOf(row.masterResume);
    const dropped = ['unbacked_skills', 'years_claim', 'weak_fit', ...REVIEW_KEYS];
    const warnings = [
        ...warningsOf(row).filter((warning) => !dropped.includes(warning.key)),
        ...(master ? letterWarnings(final, master, await yearsOf(prisma, row.userId)) : []),
        ...(now ? await reviewDraft(now, final, job, await requirementsOf(prisma, job), row.language, row.length as Length) : []),
    ];
    await prisma.applicationPackage.updateMany({
        where: { id: row.id, status: { in: ['draft', 'approved'] } },
        data: {
            ...(text !== null && { coverLetter: encrypt(text), letterSource: 'user' }),
            ...(resume && { resume: sealed(resume), resumeSource: 'user' }),
            warnings: warnings as unknown as Prisma.InputJsonValue,
            status: 'draft',
            approvedAt: null,
        },
    });
    return true;
}
