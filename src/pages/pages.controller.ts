import { Body, Controller, Get, HttpCode, Post, Put, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { InertiaService } from '../inertia/inertia.service.js';
import { isLocale, resolveLocale, trans } from '../shared/i18n.js';
import { PrismaService } from '../shared/prisma.service.js';

@Controller()
export class PagesController {
    constructor(
        private readonly inertia: InertiaService,
        private readonly prisma: PrismaService,
    ) {}

    @Get()
    home(@Req() req: Request, @Res() res: Response) {
        return this.inertia.render(req, res, 'Welcome', { jobSources: [] });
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

    // shortcut: web vitals are accepted and dropped; store them when the admin panel shows them (phase 7).
    @Post('vitals')
    @HttpCode(204)
    vitals(): void {}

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
