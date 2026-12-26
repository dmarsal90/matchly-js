import { Body, Controller, Delete, ForbiddenException, Get, HttpException, NotFoundException, Param, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import { createHash, randomInt } from 'node:crypto';
import type { Request, Response } from 'express';
import { decrypt, encrypt } from '../identity/crypto.js';
import { invalid } from '../identity/forms.js';
import { hit } from '../identity/login-throttle.js';
import { SignedIn, Verified } from '../identity/guards.js';
import { InertiaService } from '../inertia/inertia.service.js';
import { reader } from '../profile/validate.js';
import { resolveLocale, trans } from '../shared/i18n.js';
import { PrismaService } from '../shared/prisma.service.js';
import { withUserLock } from '../shared/user-lock.js';
import { advise, funnel, skillGaps } from './insights.js';
import { insightsHtml } from './report.js';
import { idOf, limited, ticked } from './request.js';
import { calendar, clampHours, studyPlan } from './study-plan.js';

const MAX_ACTIVE = 5;
const LIFETIMES = ['1', '7', '30'];
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

const file = (res: Response, type: string, name: string, body: string) => {
    res.set({ 'Content-Type': `${type}; charset=UTF-8`, 'Content-Disposition': `attachment; filename="${name}"`, 'Cache-Control': 'private, no-store' });
    res.send(body);
};

@Controller()
export class InsightsController {
    constructor(
        private readonly inertia: InertiaService,
        private readonly prisma: PrismaService,
    ) {}

    private planOf = (gaps: Awaited<ReturnType<typeof skillGaps>>, hours: unknown) => studyPlan(gaps.skills.slice(0, 6), clampHours(hours));

    @Get('insights')
    @UseGuards(SignedIn, Verified)
    async index(@Query('hours') hours: unknown, @Req() req: Request, @Res() res: Response) {
        const userId = req.user!.id;
        const figures = await funnel(this.prisma, userId);
        const gaps = await skillGaps(this.prisma, userId);
        const shares = await this.prisma.sharedReport.findMany({ where: { userId, expiresAt: { gt: new Date() } }, orderBy: { id: 'asc' } });
        // Shown once, right after it was made.
        const newShareUrl = req.session.shareUrl ?? null;
        delete req.session.shareUrl;
        await this.inertia.render(req, res, 'insights/Index', {
            skillGaps: gaps,
            studyPlan: this.planOf(gaps, hours),
            funnel: figures,
            experiments: advise(figures, resolveLocale(req)),
            shares: shares.map((s) => ({ id: s.id, expires_at: s.expiresAt.toISOString(), views: s.views })),
            newShareUrl,
        });
    }

    @Get('insights/plan.ics')
    @UseGuards(SignedIn, Verified)
    async plan(@Query('hours') hours: unknown, @Req() req: Request, @Res() res: Response) {
        const userId = req.user!.id;
        if (hit(`plan|${userId}`, 30, 60_000)) throw new HttpException('Too Many Requests', 429);
        const locale = resolveLocale(req);
        const host = new URL(process.env.APP_URL || 'http://localhost').hostname;
        const events = this.planOf(await skillGaps(this.prisma, userId), hours).weeks.flatMap((week) =>
            week.items.map((item) => ({
                uid: `plan-${userId}-${week.starts_on}-${item.skill}@${host}`,
                date: week.starts_on,
                summary: `${trans(locale, 'insights.plan.event_title', { skill: item.name })}${item.parts > 1 ? ` (${item.part}/${item.parts})` : ''}`,
                description: [trans(locale, 'insights.plan.event_hours', { hours: String(item.hours) }), ...(item.course ? [trans(locale, 'insights.plan.event_course', { title: item.course.title })] : [])].join('\n'),
                url: item.course?.url ?? null,
            })),
        );
        file(res, 'text/calendar', 'matchly-study-plan.ics', calendar('Matchly', new Date(), events));
    }

    @Get('insights/report')
    @UseGuards(SignedIn, Verified)
    async report(@Req() req: Request, @Res() res: Response) {
        const userId = req.user!.id;
        if (hit(`report|${userId}`, 30, 60_000)) throw new HttpException('Too Many Requests', 429);
        file(res, 'text/html', `matchly-report-${new Date().toISOString().slice(0, 10)}.html`, await insightsHtml(this.prisma, userId, req.user!.name, resolveLocale(req)));
    }

    @Post('insights/share')
    @UseGuards(SignedIn, Verified)
    async share(@Body() body: unknown, @Req() req: Request, @Res() res: Response) {
        const userId = req.user!.id;
        if (await limited(this.inertia, req, res, `share|${userId}`, 10, 60_000)) return;
        const locale = resolveLocale(req);
        // The page sends a number; anything else is no choice at all.
        const sent = (body as { days?: unknown } | undefined)?.days;
        const form = reader({ days: typeof sent === 'number' || typeof sent === 'string' ? String(sent) : '' }, locale);
        const days = form.choice('days', LIFETIMES, true);
        if (Object.keys(form.errors).length || !days) return invalid(this.inertia, req, res, form.errors);
        const token = Array.from({ length: 48 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
        const html = encrypt(await insightsHtml(this.prisma, userId, ticked((body as { with_name?: unknown }).with_name) ? req.user!.name : null, locale));
        const created = await withUserLock(this.prisma, userId, async (tx) => {
            await tx.sharedReport.deleteMany({ where: { userId, expiresAt: { lt: new Date() } } });
            if ((await tx.sharedReport.count({ where: { userId } })) >= MAX_ACTIVE) return false;
            await tx.sharedReport.create({ data: { userId, tokenHash: hashToken(token), html, expiresAt: new Date(Date.now() + Number(days) * 86_400_000) } });
            return true;
        });
        if (!created) return invalid(this.inertia, req, res, { days: trans(locale, 'insights.share.too_many', { max: String(MAX_ACTIVE) }) });
        req.session.shareUrl = `${process.env.APP_URL || `${req.protocol}://${req.get('host')}`}/shared/${token}`;
        return this.inertia.redirectBack(req, res);
    }

    @Delete('insights/share/:report')
    @UseGuards(SignedIn, Verified)
    async unshare(@Param('report') raw: string, @Req() req: Request, @Res() res: Response) {
        const report = await this.prisma.sharedReport.findUnique({ where: { id: idOf(raw) }, select: { id: true, userId: true } });
        if (!report) throw new NotFoundException();
        if (report.userId !== req.user!.id) throw new ForbiddenException();
        await this.prisma.sharedReport.deleteMany({ where: { id: report.id } });
        return this.inertia.redirectBack(req, res);
    }

    /** The unguessable token in the link is the only credential. */
    @Get('shared/:token')
    async shared(@Param('token') token: string, @Req() req: Request, @Res() res: Response) {
        if (hit(`shared|${req.ip}`, 60, 60_000)) throw new HttpException('Too Many Requests', 429);
        // Unknown, revoked and expired all look the same.
        const report = /^[A-Za-z0-9]{48}$/.test(token) ? await this.prisma.sharedReport.findFirst({ where: { tokenHash: hashToken(token), expiresAt: { gt: new Date() } } }) : null;
        if (!report) throw new NotFoundException();
        await this.prisma.sharedReport.updateMany({ where: { id: report.id }, data: { views: { increment: 1 }, lastViewedAt: new Date() } });
        res.set({ 'Content-Type': 'text/html; charset=UTF-8', 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer' });
        res.send(decrypt(report.html));
    }
}
