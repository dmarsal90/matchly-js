import { Controller, Get, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { InertiaService } from '../inertia/inertia.service.js';
import { paginate, parsePage } from '../shared/paginate.js';
import { PrismaService } from '../shared/prisma.service.js';
import { jobOptions } from './job-options.js';

@Controller('jobs')
export class JobsController {
    constructor(
        private readonly inertia: InertiaService,
        private readonly prisma: PrismaService,
    ) {}

    // Public on purpose: job listings are never gated behind sign-up.
    @Get()
    async index(@Req() req: Request, @Res() res: Response) {
        const page = parsePage(req.query.page);
        const perPage = Number(process.env.JOBS_PER_PAGE) || 20;
        const where = { status: 'open' };
        const [rows, total, sources] = await Promise.all([
            this.prisma.jobListing.findMany({ where, include: { source: true }, orderBy: [{ sortAt: 'desc' }, { id: 'desc' }], skip: (page - 1) * perPage, take: perPage }),
            this.prisma.jobListing.count({ where }),
            this.prisma.source.findMany({ where: { enabled: true }, orderBy: { name: 'asc' }, select: { key: true, name: true } }),
        ]);

        const data = rows.map((job) => ({
            id: job.id,
            slug: slug(`${job.title} ${job.company}`),
            title: job.title,
            company: job.company,
            company_logo_url: null,
            location: job.location,
            work_mode: 'remote',
            remote_scope: null,
            allowed_regions: [],
            employment_type: null,
            seniority: null,
            category: null,
            role: null,
            salary: null,
            tags: [],
            posted_at: job.sortAt.toISOString(),
            status: job.status,
            apply_url: job.applyUrl,
            source: { key: job.source.key, name: job.source.name, url: job.source.homepageUrl },
            tracking_status: null,
            viewed: false,
            match: null,
        }));

        await this.inertia.render(req, res, 'jobs/Index', {
            jobs: paginate(data, total, page, perPage),
            groups: null,
            // shortcut: search and filters are phase 2; the panel shows its defaults.
            filters: {
                q: null, work_mode: [], scope: [], type: [], role: [], category: [], seniority: [], source: [], tag: [],
                posted: null, from: null, to: null, salary_min: null, currency: null, sort: 'newest', group: null,
                per_page: perPage, tab: null, min_score: null, ineligible: false, country: null, city: null,
            },
            ineligible: null,
            options: { ...jobOptions, default_per_page: perPage, source: sources, tag: [], places: [] },
            viewer: req.user
                ? {
                      // Hides the questionnaire banner until onboarding exists (phase 3).
                      onboarding_completed: true,
                      search_query: null,
                      has_matches: false,
                      quick_apply: { ai_available: false, ai_consented: false },
                      email_alerts: false,
                  }
                : null,
        });
    }
}

const slug = (text: string) => text.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
