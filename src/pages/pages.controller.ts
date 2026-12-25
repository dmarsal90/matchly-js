import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Body, Controller, Get, HttpCode, Post, Put, Req, Res, UnprocessableEntityException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { hit } from '../identity/login-throttle.js';
import { remember } from '../jobs/search.js';
import { openListings } from '../matching/matches.js';
import { InertiaService } from '../inertia/inertia.service.js';
import { isLocale, resolveLocale, trans } from '../shared/i18n.js';
import { PrismaService } from '../shared/prisma.service.js';

const METRICS = ['LCP', 'INP', 'CLS', 'TTFB'];
/** The pages that exist: a beacon can name no other, which keeps the table small. */
const PAGES = new Set(
    readdirSync(fileURLToPath(new URL('../../resources/js/pages', import.meta.url)), { recursive: true, encoding: 'utf8' })
        .filter((file) => file.endsWith('.vue'))
        .map((file) => file.slice(0, -4).replaceAll('\\', '/')),
);

@Controller()
export class PagesController {
    constructor(
        private readonly inertia: InertiaService,
        private readonly prisma: PrismaService,
    ) {}

    @Get()
    async home(@Req() req: Request, @Res() res: Response) {
        const jobSources = await remember('jobs:open-by-source', 600, async () => {
            const counts = await this.prisma.jobListing.groupBy({ by: ['sourceId'], where: openListings(), _count: { _all: true }, orderBy: { _count: { sourceId: 'desc' } } });
            const names = new Map((await this.prisma.source.findMany({ select: { id: true, name: true } })).map((s) => [s.id, s.name]));
            return counts.map((c) => ({ name: names.get(c.sourceId)!, count: c._count._all }));
        });
        return this.inertia.render(req, res, 'Welcome', { jobSources });
    }

    @Get('privacy')
    privacy(@Req() req: Request, @Res() res: Response) {
        return this.inertia.render(req, res, 'legal/Privacy', { retention: { days: process.env.PRIVACY_UNVERIFIED_ACCOUNT_DAYS || '30', months: process.env.PRIVACY_INACTIVE_CV_TEXT_MONTHS || '24' } });
    }

    @Get('terms')
    terms(@Req() req: Request, @Res() res: Response) {
        return this.inertia.render(req, res, 'legal/Terms', {});
    }

    @Get('manifest.webmanifest')
    manifest(@Res() res: Response) {
        const icon = (file: string, size: number, purpose: string) => ({ src: `/${file}`, sizes: `${size}x${size}`, type: 'image/png', purpose });
        res.type('application/manifest+json').send(
            JSON.stringify({
                name: 'Matchly',
                short_name: 'Matchly',
                start_url: '/jobs',
                display: 'standalone',
                background_color: '#292D32',
                theme_color: '#292D32',
                icons: [icon('icon-192.png', 192, 'any'), icon('icon-512.png', 512, 'any'), icon('icon-maskable-192.png', 192, 'maskable'), icon('icon-maskable-512.png', 512, 'maskable')],
            }),
        );
    }

    /** Real-user metrics: only the metric, the page component and the value, added up per day. */
    @Post('vitals')
    @HttpCode(204)
    async vitals(@Body() body: { metric?: unknown; page?: unknown; value?: unknown } | undefined, @Req() req: Request): Promise<void> {
        // Over the limit it is dropped without a word: an error would only litter the visitor's console.
        if (hit(`vitals|${req.ip}`, 60)) return;
        const { metric, page, value } = body ?? {};
        if (typeof metric !== 'string' || !METRICS.includes(metric) || typeof page !== 'string' || !PAGES.has(page) || typeof value !== 'number' || !(value >= 0 && value <= 60_000)) throw new UnprocessableEntityException();
        // CLS is a small unitless score: kept as thousandths.
        const amount = Math.round(value * (metric === 'CLS' ? 1000 : 1));
        await this.prisma.$executeRaw`
            INSERT INTO web_vitals (day, metric, page, samples, total, worst) VALUES (CURRENT_DATE, ${metric}, ${page}, 1, ${amount}, ${amount})
            ON CONFLICT (day, metric, page) DO UPDATE SET samples = web_vitals.samples + 1, total = web_vitals.total + EXCLUDED.total, worst = GREATEST(web_vitals.worst, EXCLUDED.worst)`;
    }

    @Put('locale')
    async locale(@Body() body: { locale?: unknown }, @Req() req: Request, @Res() res: Response) {
        const locale = body?.locale;
        if (!isLocale(locale)) {
            const current = resolveLocale(req);
            return this.inertia.redirectBack(req, res, { errors: { locale: trans(current, 'validation.in', { attribute: 'locale' }) } });
        }
        req.session.locale = locale;
        // Signed-in users keep the choice across devices.
        if (req.user) await this.prisma.user.update({ where: { id: req.user.id }, data: { locale } });
        return this.inertia.redirectBack(req, res);
    }
}
