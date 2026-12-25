// Companies worth writing to although they have no posting for this person.
import { normalizeSkill, skillLabel } from '../profile/skill-catalog.js';
import type { PrismaService } from '../shared/prisma.service.js';
import { companyKey } from './company.js';

const BOARDS: Record<string, string> = {
    greenhouse: 'https://boards.greenhouse.io/',
    lever: 'https://jobs.lever.co/',
    ashby: 'https://jobs.ashbyhq.com/',
    workable: 'https://apply.workable.com/',
    smartrecruiters: 'https://careers.smartrecruiters.com/',
};

export async function suggestedCompanies(prisma: PrismaService, userId: number) {
    const skills = new Set((await prisma.userSkill.findMany({ where: { userId }, select: { skill: true } })).map((row) => row.skill));
    if (!skills.size) return [];
    const [profile, applications, jobs, ats] = await Promise.all([
        prisma.profile.findUnique({ where: { userId } }),
        prisma.application.findMany({ where: { userId }, select: { job: { select: { company: true } } } }),
        prisma.jobListing.findMany({
            where: { duplicateOfId: null, status: { not: 'flagged' } },
            orderBy: { id: 'desc' },
            take: 3000,
            select: { company: true, tags: true, role: true, countryCode: true, workMode: true, applyUrl: true },
        }),
        prisma.atsCompany.findMany({ where: { enabled: true } }),
    ]);
    const applied = new Set(applications.map((row) => companyKey(row.job.company)));
    const roles = new Set(profile?.targetRoles ?? []);
    const slugs = new Map<string, string>();
    const slugOf = (tag: string) => slugs.get(tag) ?? slugs.set(tag, normalizeSkill(tag)?.slug ?? '').get(tag)!;
    const companies = new Map<string, { company: string; skills: Set<string>; role: boolean; location: boolean; url: string }>();
    for (const job of jobs) {
        const key = companyKey(job.company);
        if (!key || applied.has(key)) continue;
        const company = companies.get(key) ?? companies.set(key, { company: job.company, skills: new Set(), role: false, location: false, url: job.applyUrl }).get(key)!;
        for (const tag of job.tags) if (skills.has(slugOf(tag))) company.skills.add(slugOf(tag));
        company.role ||= job.role !== null && roles.has(job.role);
        company.location ||= job.workMode === 'remote' || (Boolean(profile?.country) && job.countryCode === profile?.country);
    }
    const boards = new Map(ats.map((board) => [companyKey(board.name), board]));
    return [...companies]
        .filter(([, company]) => company.skills.size)
        .map(([key, company]) => {
            const board = boards.get(key);
            const names = [...company.skills].map(skillLabel);
            return {
                company: company.company,
                score: Math.min(60, 20 * names.length) + (company.role ? 25 : 0) + (company.location ? 15 : 0),
                skills: names,
                role: company.role,
                location: company.location,
                url: board && BOARDS[board.platform] ? BOARDS[board.platform] + encodeURIComponent(board.identifier) : company.url,
                board: Boolean(board),
            };
        })
        .sort((a, b) => b.score - a.score || a.company.localeCompare(b.company))
        .slice(0, 30);
}
