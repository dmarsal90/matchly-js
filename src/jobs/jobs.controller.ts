import { Controller, Get, NotFoundException, Param, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { InertiaService } from '../inertia/inertia.service.js';
import { paginate, parsePage } from '../shared/paginate.js';
import { PrismaService } from '../shared/prisma.service.js';
import { applyOptions, ghostCheck, noRequirements, salaryBenchmark } from './detail.js';
import { parseFilters } from './filters.js';
import { jobOptions } from './job-options.js';
import { jobResource, slug, withSource } from './resource.js';
import { groupCounts, places, popularTags, remember, searchIds, visible } from './search.js';

/** Signed-in extras; matching and AI arrive in later phases. */
const viewerState = async (prisma: PrismaService, userId: number) => ({
    onboarding_completed: (await prisma.profile.count({ where: { userId, onboardingCompletedAt: { not: null } } })) > 0,
    search_query: null,
    has_matches: false,
    quick_apply: { ai_available: false, ai_consented: false },
    email_alerts: (await prisma.consent.count({ where: { userId, purpose: 'email_alerts', revokedAt: null } })) > 0,
});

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
        const filters = parseFilters(req.query, perPageDefault);
        const page = parsePage(req.query.page);
        const groups = await groupCounts(this.prisma, filters);
        const { ids, total } = await searchIds(this.prisma, filters, page, groups);
        const [rows, seen, sources, tag, cities] = await Promise.all([
            this.prisma.jobListing.findMany({ where: { id: { in: ids } }, include: withSource }),
            req.user ? this.prisma.jobView.findMany({ where: { userId: req.user.id, jobListingId: { in: ids } } }) : [],
            this.prisma.source.findMany({ where: { enabled: true }, orderBy: { name: 'asc' }, select: { key: true, name: true } }),
            popularTags(this.prisma),
            places(this.prisma),
        ]);
        const viewed = new Set(seen.map((view) => view.jobListingId));
        const byId = new Map(rows.map((row) => [row.id, row]));

        await this.inertia.render(req, res, 'jobs/Index', {
            jobs: paginate(ids.map((id) => jobResource(byId.get(id)!, viewed.has(id))), total, page, filters.per_page),
            groups,
            filters,
            ineligible: null,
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

        if (req.user) {
            const key = { userId: req.user.id, jobListingId: job.id };
            await this.prisma.jobView.upsert({ where: { userId_jobListingId: key }, create: { ...key, viewedAt: new Date() }, update: { viewedAt: new Date() } });
        }
        const open = job.status === 'open';
        await this.inertia.render(req, res, 'jobs/Show', {
            job: jobResource(job, Boolean(req.user), true),
            isOpen: open,
            applyOptions: await applyOptions(this.prisma, job),
            salaryBenchmark: await salaryBenchmark(this.prisma, job),
            followedCompanyId: null,
            requirements: noRequirements,
            match: null,
            ghost: open ? await ghostCheck(this.prisma, job) : null,
            companyNotes: [],
            quickApply: req.user ? { ai_available: false, ai_consented: false, packages: 0, latest_package_id: null } : null,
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
