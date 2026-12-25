// What the person's applications and matches say: missing skills, the funnel and ideas to try.
import { slug } from '../jobs/resource.js';
import { openListings } from '../matching/matches.js';
import type { MatchResult } from '../matching/scorer.js';
import { skillLabel } from '../profile/skill-catalog.js';
import { type Locale, trans } from '../shared/i18n.js';
import type { PrismaService } from '../shared/prisma.service.js';
import { coursesFor, hoursFor } from './courses.js';

type Missing = MatchResult['missing_skills'][number];
const missingOf = (result: unknown): Missing[] => ((result as Partial<MatchResult> | null)?.missing_skills ?? []).filter((s) => typeof s?.skill === 'string');
const label = (s: Missing) => (skillLabel(s.skill) === s.skill ? (s.name ?? s.skill) : skillLabel(s.skill));

export async function skillGaps(prisma: PrismaService, userId: number) {
    const tracked = new Set((await prisma.application.findMany({ where: { userId }, select: { jobListingId: true } })).map((a) => a.jobListingId));
    const where = { userId, eligible: true, job: openListings() };
    const select = { jobListingId: true, score: true, result: true };
    const [mine, top] = await Promise.all([
        prisma.jobMatch.findMany({ where: { ...where, jobListingId: { in: [...tracked] } }, select }),
        prisma.jobMatch.findMany({ where: { ...where, score: { gte: 50 } }, orderBy: { score: 'desc' }, take: 100, select }),
    ]);
    const matches = [...new Map([...mine, ...top].map((m) => [m.jobListingId, m])).values()];

    const skills = new Map<string, { skill: string; name: string; jobs: number; required: number; tracked: number; only_gap: number }>();
    for (const match of matches) {
        const missing = missingOf(match.result);
        const required = missing.filter((s) => s.required).length;
        for (const s of missing) {
            const row = skills.get(s.skill) ?? skills.set(s.skill, { skill: s.skill, name: label(s), jobs: 0, required: 0, tracked: 0, only_gap: 0 }).get(s.skill)!;
            row.jobs++;
            row.required += s.required ? 1 : 0;
            row.tracked += tracked.has(match.jobListingId) ? 1 : 0;
            // The one thing standing between the person and this job's requirements.
            row.only_gap += required === 1 && s.required ? 1 : 0;
        }
    }
    const ranked = [...skills.values()].sort((a, b) => b.only_gap - a.only_gap || b.required - a.required || b.jobs - a.jobs || a.name.localeCompare(b.name)).slice(0, 15);

    const near = matches
        .filter((m) => missingOf(m.result).length)
        .sort((a, b) => missingOf(a.result).length - missingOf(b.result).length || b.score - a.score)
        .slice(0, 3);
    const jobs = new Map((await prisma.jobListing.findMany({ where: { id: { in: near.map((m) => m.jobListingId) } }, select: { id: true, title: true, company: true } })).map((j) => [j.id, j]));
    return {
        jobs: matches.length,
        tracked: matches.filter((m) => tracked.has(m.jobListingId)).length,
        skills: ranked.map((s) => ({ ...s, courses: coursesFor(s.skill, s.name), hours: hoursFor(s.skill) })),
        closest: near.flatMap((match) => {
            const job = jobs.get(match.jobListingId);
            if (!job) return [];
            const missing = missingOf(match.result)
                .map((s) => ({ skill: s.skill, name: label(s), required: Boolean(s.required), courses: coursesFor(s.skill, label(s)), hours: hoursFor(s.skill) }))
                // Required skills first: they are what stands between the person and the job.
                .sort((a, b) => Number(b.required) - Number(a.required));
            return [{ id: job.id, slug: slug(job.title, job.company), title: job.title, company: job.company, score: match.score, missing }];
        }),
    };
}

const STAGES = ['applied', 'interview', 'offer', 'accepted'] as const;
const RANK: Record<string, number> = { applied: 1, interview: 2, offer: 3, declined: 3, accepted: 4 };
const RESPONSES = ['offer', 'rejected', 'accepted', 'declined'];
type Event = { type: string; status: string | null; occurredAt: Date };
const isInterview = (e: Event) => e.type === 'interview' || (e.type === 'status_changed' && e.status === 'interview');
const isResponse = (e: Event) => isInterview(e) || (e.type === 'status_changed' && RESPONSES.includes(e.status ?? ''));
const average = (values: (number | null)[]) => {
    const known = values.filter((v): v is number => v !== null);
    return known.length ? Math.round((known.reduce((a, b) => a + b, 0) / known.length) * 10) / 10 : null;
};
type Group = { name: string; applied: number; interviews: number; offers: number };

export async function funnel(prisma: PrismaService, userId: number) {
    const applications = await prisma.application.findMany({ where: { userId }, include: { events: true, job: { select: { category: true, source: { select: { name: true } } } } } });
    const counts = { applied: 0, interview: 0, offer: 0, accepted: 0 };
    const outcomes: Record<string, number> = { waiting: 0, interview: 0, offer: 0, accepted: 0, declined: 0, rejected: 0, no_response: 0 };
    const responses: (number | null)[] = [];
    const interviews: (number | null)[] = [];
    const bySource = new Map<string, Group>();
    const byCategory = new Map<string, Group>();
    const jobIds = { interview: [] as number[], closed: [] as number[] };

    for (const application of applications) {
        const rank = Math.max(
            application.appliedAt ? 1 : 0,
            application.status === 'saved' ? 0 : (RANK[application.status] ?? 0),
            ...application.events.map((e) => Math.max(isInterview(e) ? 2 : 0, RANK[e.status ?? ''] ?? 0)),
        );
        if (rank < 1) continue;
        STAGES.forEach((key, i) => (counts[key] += rank >= i + 1 ? 1 : 0));
        const outcome = application.status === 'applied' ? 'waiting' : application.status;
        outcomes[outcome] = (outcomes[outcome] ?? 0) + 1;
        const { appliedAt } = application;
        if (appliedAt) {
            const days = (matches: (e: Event) => boolean) => {
                const first = Math.min(...application.events.filter((e) => matches(e) && e.occurredAt >= appliedAt).map((e) => e.occurredAt.getTime()));
                return Number.isFinite(first) ? Math.round(((first - appliedAt.getTime()) / 86_400_000) * 10) / 10 : null;
            };
            responses.push(days(isResponse));
            interviews.push(days(isInterview));
        }
        if (rank >= 2) jobIds.interview.push(application.jobListingId);
        else if (['rejected', 'no_response'].includes(application.status)) jobIds.closed.push(application.jobListingId);
        for (const [groups, name] of [[bySource, application.job.source.name], [byCategory, application.job.category ?? 'other']] as const) {
            const group = groups.get(name) ?? groups.set(name, { name, applied: 0, interviews: 0, offers: 0 }).get(name)!;
            group.applied++;
            group.interviews += rank >= 2 ? 1 : 0;
            group.offers += rank >= 3 ? 1 : 0;
        }
    }
    const score = async (ids: number[]) => {
        const avg = ids.length ? (await prisma.jobMatch.aggregate({ where: { userId, jobListingId: { in: ids } }, _avg: { score: true } }))._avg.score : null;
        return avg === null ? null : Math.round(avg);
    };
    const top = (groups: Map<string, Group>) => [...groups.values()].sort((a, b) => b.applied - a.applied || a.name.localeCompare(b.name)).slice(0, 8);
    return {
        applied: counts.applied,
        stages: STAGES.map((key) => ({ key, count: counts[key] })),
        conversion: STAGES.slice(1).map((to, i) => ({ from: STAGES[i], to, rate: counts[STAGES[i]] ? Math.round((100 * counts[to]) / counts[STAGES[i]]) : null })),
        outcomes,
        timing: { first_response_days: average(responses), first_interview_days: average(interviews) },
        by_source: top(bySource),
        by_category: top(byCategory),
        calibration: { interview_score: await score(jobIds.interview), closed_score: await score(jobIds.closed), interview_count: jobIds.interview.length, closed_count: jobIds.closed.length },
    };
}
export type Funnel = Awaited<ReturnType<typeof funnel>>;

export const categoryName = (locale: Locale, name: string) => trans(locale, name === 'other' ? 'insights.funnel.other' : `jobs.category.${name}`);

/** Small, honest suggestions, each only when there is enough to go on. */
export function advise(figures: Funnel, locale: Locale) {
    if (!figures.applied) return [];
    const ideas: { key: string; params: Record<string, string> }[] = [];
    const { calibration } = figures;
    if (calibration.interview_score !== null && calibration.closed_score !== null && Math.min(calibration.interview_count, calibration.closed_count) >= 3) {
        ideas.push({ key: calibration.interview_score <= calibration.closed_score ? 'lower_scores' : 'aim_high', params: { interview: String(calibration.interview_score), closed: String(calibration.closed_score) } });
    }
    const overall = figures.by_source.reduce((sum, g) => sum + g.interviews, 0) / figures.applied;
    for (const [kind, groups] of [['source', figures.by_source], ['category', figures.by_category]] as const) {
        const [best] = groups
            .filter((g) => g.applied >= 3 && g.interviews > 0 && overall < g.interviews / g.applied)
            .sort((a, b) => b.interviews / b.applied - a.interviews / a.applied || b.applied - a.applied);
        if (best) ideas.push({ key: `more_${kind}`, params: { name: kind === 'category' ? categoryName(locale, best.name) : best.name, rate: String(Math.round((best.interviews / best.applied) * 100)), applied: String(best.applied) } });
    }
    const silent = figures.by_source.find((g) => g.applied >= 5 && !g.interviews);
    if (silent) ideas.push({ key: 'rethink_source', params: { name: silent.name, applied: String(silent.applied) } });
    const days = figures.timing.first_response_days;
    if (days !== null && days >= 14) ideas.push({ key: 'follow_up_sooner', params: { days: String(Math.round(days)) } });
    if (figures.applied < 10) ideas.push({ key: 'more_volume', params: { count: String(figures.applied) } });
    return ideas.slice(0, 4);
}
