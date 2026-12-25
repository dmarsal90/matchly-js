// The merged skill profile and the search profile suggested from it. No database here but the last function.
import { Prisma } from '../generated/prisma/client.js';
import { jobOptions } from '../jobs/job-options.js';
import type { PrismaService } from '../shared/prisma.service.js';
import { withUserLock } from '../shared/user-lock.js';
import { skillLabel, skillRoles } from './skill-catalog.js';

/** In the order the sources are shown. The weight is how much each one is trusted. */
const WEIGHTS = { declared: 0.5, cv: 0.7, github: 0.9, linkedin: 0.75, portfolio: 0.6 };
export const SOURCES = Object.keys(WEIGHTS) as Source[];
export type Source = keyof typeof WEIGHTS;
export const CONSENT_SOURCE: Record<string, Source> = { cv_processing: 'cv', github_import: 'github', linkedin_import: 'linkedin', portfolio_import: 'portfolio' };

export interface Claim {
    skill: string;
    name: string;
    source: string;
    level: number | null;
    years: number | null;
    lastUsedYear: number | null;
}

/** One entry per skill: the declared level wins, and each extra source adds confidence. */
export function mergeSkills(claims: Claim[]) {
    const bySkill = new Map<string, Claim[]>();
    for (const claim of claims) bySkill.set(claim.skill, [...(bySkill.get(claim.skill) ?? []), claim]);
    const max = (values: (number | null)[]) => values.reduce<number | null>((top, v) => (v === null ? top : Math.max(top ?? v, v)), null);
    const weight = (source: string) => WEIGHTS[source as Source] ?? 0.5;

    return [...bySkill.values()]
        .map((own) => {
            const sources = SOURCES.filter((source) => own.some((claim) => claim.source === source));
            const declared = own.find((claim) => claim.source === 'declared');
            const declaredLevel = declared?.level ?? null;
            const evidenceLevel = max(own.filter((claim) => claim.source !== 'declared').map((claim) => claim.level));
            return {
                skill: own[0].skill,
                name: (declared ?? [...own].sort((a, b) => weight(b.source) - weight(a.source))[0]).name,
                sources,
                level: declaredLevel ?? evidenceLevel,
                declared_level: declaredLevel,
                evidence_level: evidenceLevel,
                years: max(own.map((claim) => claim.years)),
                last_used_year: max(own.map((claim) => claim.lastUsedYear)),
                confidence: Math.round((1 - sources.reduce((distrust, source) => distrust * (1 - weight(source)), 1)) * 100) / 100,
                level_gap: declaredLevel !== null && evidenceLevel !== null ? declaredLevel - evidenceLevel : null,
                has_evidence: sources.some((source) => source !== 'declared'),
            };
        })
        .sort((a, b) => b.confidence * (b.level ?? 2) - a.confidence * (a.level ?? 2) || b.confidence - a.confidence || a.name.localeCompare(b.name));
}
export type MergedSkill = ReturnType<typeof mergeSkills>[number];

export async function mergedSkills(db: Prisma.TransactionClient, userId: number): Promise<MergedSkill[]> {
    const rows = await db.userSkill.findMany({ where: { userId }, orderBy: { id: 'asc' } });
    return mergeSkills(rows.map((row) => ({ ...row, years: row.years?.toNumber() ?? null })));
}

export interface SearchProfile {
    roles: string[];
    technologies: string[];
    seniorities: string[];
    work_modes: string[];
    employment_types: string[];
    salary_min: number | null;
    salary_currency: string | null;
    edited: boolean;
}

const ANNUAL: Record<string, number> = { hour: 2080, day: 260, week: 52, month: 12, year: 1 };
export const annualSalary = (amount: number | null, period: string | null) => (amount ? amount * (ANNUAL[period ?? 'year'] ?? 1) : null);

function inferRoles(skills: MergedSkill[]): string[] {
    const scores = new Map<string, number>();
    for (const skill of skills) {
        for (const role of skillRoles(skill.skill)) scores.set(role, (scores.get(role) ?? 0) + skill.confidence * (skill.level ?? 2));
    }
    const [frontend, backend] = [scores.get('frontend') ?? 0, scores.get('backend') ?? 0];
    if (frontend > 0 && backend > 0 && Math.min(frontend, backend) / Math.max(frontend, backend) >= 0.4) {
        scores.set('fullstack', (scores.get('fullstack') ?? 0) + frontend + backend);
    }
    const ranked = [...scores].sort((a, b) => b[1] - a[1]);
    return ranked.filter(([role, score]) => score >= ranked[0][1] * 0.5 && jobOptions.role.includes(role)).slice(0, 3).map(([role]) => role);
}

export function suggestSearch(
    profile: { targetRoles: string[]; workModes: string[]; employmentTypes: string[]; salaryMin: number | null; salaryCurrency: string | null; salaryPeriod: string | null },
    skills: MergedSkill[],
): SearchProfile | null {
    const strong = skills.filter((skill) => skill.has_evidence || (skill.level ?? 0) >= 3);
    const suggested = {
        roles: profile.targetRoles.length ? profile.targetRoles : inferRoles(strong),
        technologies: strong.slice(0, 10).map((skill) => skill.skill),
        seniorities: [],
        work_modes: profile.workModes,
        employment_types: profile.employmentTypes,
        salary_min: annualSalary(profile.salaryMin, profile.salaryPeriod),
        salary_currency: profile.salaryMin === null ? null : profile.salaryCurrency,
        edited: false,
    };
    const empty = ![suggested.roles, suggested.technologies, suggested.work_modes, suggested.employment_types].some((list) => list.length) && suggested.salary_min === null;
    return empty ? null : suggested;
}

/** The same search as a filtered listing. */
export const listingQuery = (search: SearchProfile): Record<string, string> =>
    Object.fromEntries(
        Object.entries({
            role: search.roles.join(','),
            seniority: search.seniorities.join(','),
            work_mode: search.work_modes.join(','),
            type: search.employment_types.join(','),
            salary_min: search.salary_min === null ? '' : String(search.salary_min),
            currency: search.salary_min === null ? '' : (search.salary_currency ?? ''),
        }).filter(([, value]) => value !== ''),
    );

export const technologyNames = (search: SearchProfile, skills: MergedSkill[]) =>
    search.technologies.map((slug) => skills.find((skill) => skill.skill === slug)?.name ?? skillLabel(slug));

/** To be called whenever the profile or the skills change. What the person edited by hand stays, unless forced. */
export async function refreshSearch(prisma: PrismaService, userId: number, force = false): Promise<void> {
    await withUserLock(prisma, userId, async (tx) => {
        const profile = await tx.profile.findUnique({ where: { userId } });
        if (!force && (profile?.searchProfile as SearchProfile | null)?.edited) return;
        const suggested = suggestSearch(
            profile ?? { targetRoles: [], workModes: [], employmentTypes: [], salaryMin: null, salaryCurrency: null, salaryPeriod: null },
            await mergedSkills(tx, userId),
        );
        if (!profile && !suggested) return;
        const searchProfile = (suggested ?? Prisma.DbNull) as unknown as Prisma.InputJsonValue;
        await tx.profile.upsert({ where: { userId }, create: { userId, searchProfile }, update: { searchProfile } });
    });
}

export async function deleteSource(prisma: PrismaService, userId: number, source: Source): Promise<void> {
    const [imports, skills] = await withUserLock(prisma, userId, async (tx) => [
        await tx.profileImport.deleteMany({ where: { userId, source } }),
        await tx.userSkill.deleteMany({ where: { userId, source } }),
        // Scores quote those skills; they are calculated again afterwards.
        await tx.jobMatch.deleteMany({ where: { userId } }),
    ]);
    if (imports.count + skills.count > 0) await refreshSearch(prisma, userId);
}
