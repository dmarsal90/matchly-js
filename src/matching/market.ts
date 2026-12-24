// What the open postings ask for and pay, for the skills that matter to one person.
import { salarySummary } from '../jobs/detail.js';
import type { PrismaService } from '../shared/prisma.service.js';
import { skillLabel } from '../profile/skill-catalog.js';
import { mergedSkills } from '../profile/skills.js';
import { openListings } from './matches.js';
import type { MatchResult } from './scorer.js';

const WINDOW = 30 * 86_400_000;

/** Skills the best-scored postings ask for and the person does not have, most asked first. */
async function gaps(prisma: PrismaService, userId: number) {
    const matches = await prisma.jobMatch.findMany({
        where: { userId, eligible: true, score: { gte: 50 }, job: openListings() },
        orderBy: { score: 'desc' },
        take: 100,
        select: { result: true },
    });
    const count = new Map<string, number>();
    for (const { result } of matches) {
        for (const { skill } of (result as unknown as MatchResult).missing_skills) count.set(skill, (count.get(skill) ?? 0) + 1);
    }
    return [...count].sort((a, b) => b[1] - a[1]).map(([skill]) => skill);
}

function trend(recent: number, previous: number, recentAll: number, previousAll: number) {
    if (recent + previous < 10 || !recentAll || !previousAll) return null;
    const change = (recent / recentAll - previous / previousAll) * 100;
    return change >= 1 ? 'up' : change <= -1 ? 'down' : 'flat';
}

export async function skillMarket(prisma: PrismaService, userId: number) {
    const own = new Map((await mergedSkills(prisma, userId)).map((skill) => [skill.skill, skill.name]));
    const wanted = [...new Set([...own.keys(), ...(await gaps(prisma, userId))])].slice(0, 20);
    const now = Date.now();
    const recent = { firstSeenAt: { gte: new Date(now - WINDOW) } };
    const previous = { firstSeenAt: { gte: new Date(now - 2 * WINDOW), lt: new Date(now - WINDOW) } };
    const [total, recentAll, previousAll] = await Promise.all([{}, recent, previous].map((when) => prisma.jobListing.count({ where: { AND: [openListings(), when] } })));

    const rows = [];
    for (const skill of wanted) {
        const name = own.get(skill) ?? skillLabel(skill);
        const tagged = { AND: [openListings(), { tags: { hasSome: [...new Set([skill, skillLabel(skill).toLowerCase()])] } }] };
        const count = (when: object) => prisma.jobListing.count({ where: { AND: [tagged, when] } });
        const [jobs, late, early] = await Promise.all([count({}), count(recent), count(previous)]);
        if (!jobs) continue;
        const pay = await prisma.jobListing.findMany({
            where: { AND: [tagged, { salaryCurrency: { not: null }, OR: [{ salaryAnnualMin: { not: null } }, { salaryAnnualMax: { not: null } }] }] },
            select: { salaryCurrency: true, salaryAnnualMin: true, salaryAnnualMax: true },
            take: 500,
        });
        rows.push({
            skill,
            name,
            own: own.has(skill),
            jobs,
            share: Math.round((jobs / Math.max(1, total)) * 1000) / 10,
            trend: trend(late, early, recentAll, previousAll),
            salary: salarySummary(pay),
        });
    }
    return { total, skills: rows.sort((a, b) => b.jobs - a.jobs || a.name.localeCompare(b.name)) };
}
