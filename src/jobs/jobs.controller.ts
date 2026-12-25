import { decrypt } from '../identity/crypto.js';
import { companyKey } from '../applications/company.js';
import { aiConfig } from '../ai/config.js';
import { refineLater } from '../ai/features.js';
import { aiAvailable } from '../ai/gateway.js';
import { Controller, Get, Logger, NotFoundException, Param, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { InertiaService } from '../inertia/inertia.service.js';
import { paginate, parsePage } from '../shared/paginate.js';
import { CAPTURED } from '../ingest/store.js';
import { openListings, requirementsOf, scoreJob } from '../matching/matches.js';
import type { MatchResult } from '../matching/scorer.js';
import { verdict } from '../matching/verdict.js';
import { listingQuery, type SearchProfile } from '../profile/skills.js';
import { PrismaService } from '../shared/prisma.service.js';
import { applyOptions, ghostCheck, salaryBenchmark } from './detail.js';
import { parseFilters } from './filters.js';
import { jobOptions } from './job-options.js';
import { jobResource, slug, withSource } from './resource.js';
import { groupCounts, places, popularTags, remember, searchIds, visible } from './search.js';

const quickApply = async (prisma: PrismaService, userId: number) => ({
    ai_available: await aiAvailable(prisma, userId),
    ai_consented: (await prisma.consent.count({ where: { userId, purpose: 'ai_processing', revokedAt: null } })) > 0,
});

/** Signed-in extras. */
const viewerState = async (prisma: PrismaService, userId: number) => {
    const profile = await prisma.profile.findUnique({ where: { userId } });
    const search = profile?.searchProfile ? listingQuery(profile.searchProfile as unknown as SearchProfile) : null;
    return {
        onboarding_completed: Boolean(profile?.onboardingCompletedAt),
        search_query: search && Object.keys(search).length ? search : null,
        has_matches: (await prisma.jobMatch.count({ where: { userId }, take: 1 })) > 0,
        quick_apply: await quickApply(prisma, userId),
        email_alerts: (await prisma.consent.count({ where: { userId, purpose: 'email_alerts', revokedAt: null } })) > 0,
    };
};

/** Why postings were left out of the recommended tab. */
async function ineligibleSummary(prisma: PrismaService, userId: number) {
    const rows = await prisma.jobMatch.groupBy({ by: ['ineligibleReason'], where: { userId, eligible: false, job: openListings() }, _count: true });
    const reasons = Object.fromEntries(rows.sort((a, b) => b._count - a._count).map((row) => [row.ineligibleReason ?? '', row._count]));
    return { total: rows.reduce((sum, row) => sum + row._count, 0), reasons };
}

/** The stored match of one posting, scored on the spot the first time it is seen. */
async function matchOf(prisma: PrismaService, userId: number, jobId: number, open: boolean, stale: boolean) {
    const find = () => prisma.jobMatch.findUnique({ where: { userId_jobListingId: { userId, jobListingId: jobId } } });
    let match = await find();
    if (!match && open) {
        // The page is shown without a score rather than not at all.
        await scoreJob(prisma, userId, jobId).catch((error: unknown) => new Logger('Matching').error(`score of job ${jobId} failed: ${(error as Error).name}`));
        match = await find();
    }
    if (!match) return null;
    const result = match.result as unknown as MatchResult;
    return { ...result, verdict: verdict(result, stale), computed_at: match.computedAt.toISOString() };
}

// Public on purpose: job listings are never gated behind sign-up.
@Controller()
export class JobsController {
    constructor(
        private readonly inertia: InertiaService,
        private readonly prisma: PrismaService,
    ) {}

    @Get('jobs')
    async index(@Req() req: Request, @Res() res: Response) {
        const perPageDefault = Number(process.env.JOBS_PER_PAGE) || 20;
        const viewerId = req.user?.id;
        const filters = parseFilters(req.query, perPageDefault, Boolean(viewerId));
        const page = parsePage(req.query.page);
        const groups = await groupCounts(this.prisma, filters, viewerId);
        const { ids, total } = await searchIds(this.prisma, filters, page, groups, viewerId);
        const [rows, seen, matches, sources, tag, cities, tracked] = await Promise.all([
            this.prisma.jobListing.findMany({ where: { id: { in: ids } }, include: withSource }),
            req.user ? this.prisma.jobView.findMany({ where: { userId: req.user.id, jobListingId: { in: ids } } }) : [],
            viewerId ? this.prisma.jobMatch.findMany({ where: { userId: viewerId, jobListingId: { in: ids } } }) : [],
            this.prisma.source.findMany({ where: { enabled: true }, orderBy: { name: 'asc' }, select: { key: true, name: true } }),
            popularTags(this.prisma),
            places(this.prisma),
            viewerId ? this.prisma.application.findMany({ where: { userId: viewerId, jobListingId: { in: ids } }, select: { jobListingId: true, status: true } }) : [],
        ]);
        const statusOf = new Map(tracked.map((row) => [row.jobListingId, row.status]));
        const viewed = new Set(seen.map((view) => view.jobListingId));
        const byId = new Map(rows.map((row) => [row.id, row]));
        const scored = new Map(matches.map((match) => [match.jobListingId, match]));

        await this.inertia.render(req, res, 'jobs/Index', {
            jobs: paginate(ids.map((id) => jobResource(byId.get(id)!, viewed.has(id), false, scored.get(id), statusOf.get(id))), total, page, filters.per_page),
            groups,
            filters,
            ineligible: viewerId && filters.tab ? await ineligibleSummary(this.prisma, viewerId) : null,
            options: { ...jobOptions, default_per_page: perPageDefault, source: sources, tag, places: cities },
            viewer: req.user ? await viewerState(this.prisma, req.user.id) : null,
        });
    }

    @Get(['jobs/:job', 'jobs/:job/:slug'])
    async show(@Param('job') raw: string, @Req() req: Request, @Res() res: Response) {
        const id = /^\d{1,9}$/.test(raw) ? Number(raw) : 0;
        const job = await this.prisma.jobListing.findUnique({ where: { id }, include: withSource });
        if (!job) throw new NotFoundException();
        if (job.duplicateOfId) return res.redirect(301, `/jobs/${job.duplicateOfId}`);
        if (job.status === 'flagged' && !req.user?.isAdmin) throw new NotFoundException();
        // Nobody else can be sent to a page that one person captured.
        if (job.source.key === CAPTURED && !req.user?.isAdmin && !(req.user && (await this.prisma.application.count({ where: { userId: req.user.id, jobListingId: job.id } })))) throw new NotFoundException();

        if (req.user) {
            const key = { userId: req.user.id, jobListingId: job.id };
            await this.prisma.jobView.upsert({ where: { userId_jobListingId: key }, create: { ...key, viewedAt: new Date() }, update: { viewedAt: new Date() } });
        }
        const open = job.status === 'open';
        const ghost = open ? await ghostCheck(this.prisma, job) : null;
        const requirements = await requirementsOf(this.prisma, job);
        if (open && requirements.source !== 'ai' && aiConfig().jobRequirements === 'lazy' && (await aiAvailable(this.prisma))) refineLater(this.prisma, job.id);
        const match = req.user ? await matchOf(this.prisma, req.user.id, job.id, open, ghost !== null) : null;
        const tracked = req.user ? await this.prisma.application.findUnique({ where: { userId_jobListingId: { userId: req.user.id, jobListingId: job.id } } }) : null;
        const notes = req.user ? await this.prisma.companyNote.findMany({ where: { userId: req.user.id, companyKey: companyKey(job.company) }, orderBy: { id: 'asc' } }) : [];
        const prepared = req.user ? await this.prisma.applicationPackage.findMany({ where: { userId: req.user.id, jobListingId: job.id }, orderBy: { id: 'desc' }, select: { id: true } }) : [];
        await this.inertia.render(req, res, 'jobs/Show', {
            job: jobResource(job, Boolean(req.user), true, match, tracked?.status),
            isOpen: open,
            applyOptions: await applyOptions(this.prisma, job),
            salaryBenchmark: await salaryBenchmark(this.prisma, job),
            followedCompanyId: req.user ? ((await this.prisma.followedCompany.findUnique({ where: { userId_companyKey: { userId: req.user.id, companyKey: companyKey(job.company) } } }))?.id ?? null) : null,
            requirements,
            match,
            ghost,
            companyNotes: notes.map((note) => ({ id: note.id, fact: decrypt(note.fact), source_url: note.sourceUrl, origin: note.origin, approved: note.approved })),
            quickApply: req.user ? { ...(await quickApply(this.prisma, req.user.id)), packages: prepared.length, latest_package_id: prepared[0]?.id ?? null } : null,
        });
    }

    @Get('sitemap.xml')
    async sitemap(@Res() res: Response) {
        const xml = await remember('sitemap', 3600, async () => {
            const base = process.env.APP_URL!;
            const jobs = await this.prisma.$queryRaw<{ id: number; title: string; company: string; lastmod: Date }[]>`
                SELECT j.id, j.title, j.company, j.last_seen_at AS lastmod FROM job_listings j WHERE ${visible()} ORDER BY j.sort_at DESC, j.id DESC LIMIT 49996`;
            const fixed = ['/', '/jobs', '/privacy', '/terms'].map((path) => `<url><loc>${base}${path}</loc></url>`);
            // Ids are numbers and slugs are [a-z0-9-], so nothing here needs escaping.
            const urls = jobs.map((job) => `<url><loc>${base}/jobs/${job.id}/${slug(job.title, job.company)}</loc><lastmod>${job.lastmod.toISOString()}</lastmod></url>`);
            return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${fixed.join('')}${urls.join('')}</urlset>`;
        });
        res.type('application/xml').send(xml);
    }

    @Get('robots.txt')
    robots(@Res() res: Response) {
        res.type('text/plain').send(`User-agent: *\nDisallow: /admin\nDisallow: /api/\nDisallow: /shared/\n\nSitemap: ${process.env.APP_URL}/sitemap.xml\n`);
    }
}
