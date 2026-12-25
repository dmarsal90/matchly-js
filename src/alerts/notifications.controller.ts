import { Body, Controller, Get, NotFoundException, Param, Post, Put, Query, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { ticked } from '../applications/request.js';
import { invalid, toast } from '../identity/forms.js';
import { wantsJson, SignedIn, Verified } from '../identity/guards.js';
import { grantConsent, revokeConsent } from '../identity/privacy.js';
import { InertiaService } from '../inertia/inertia.service.js';
import { reader } from '../profile/validate.js';
import type { Notification } from '../generated/prisma/client.js';
import { resolveLocale } from '../shared/i18n.js';
import { paginate } from '../shared/paginate.js';
import { PrismaService } from '../shared/prisma.service.js';

const PER_PAGE = 20;
const present = (n: Notification) => ({ id: n.id, data: n.data, read_at: n.readAt?.toISOString() ?? null, created_at: n.createdAt.toISOString() });

@Controller()
export class NotificationsController {
    constructor(
        private readonly inertia: InertiaService,
        private readonly prisma: PrismaService,
    ) {}

    private latestOf = (userId: number, take: number, skip = 0) => this.prisma.notification.findMany({ where: { userId }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take, skip });

    @Get('notifications')
    @UseGuards(SignedIn, Verified)
    async index(@Query('page') raw: unknown, @Req() req: Request, @Res() res: Response) {
        const userId = req.user!.id;
        const page = typeof raw === 'string' && /^\d{1,6}$/.test(raw) ? Math.max(1, Number(raw)) : 1;
        const total = await this.prisma.notification.count({ where: { userId } });
        const rows = await this.latestOf(userId, PER_PAGE, (page - 1) * PER_PAGE);
        await this.inertia.render(req, res, 'notifications/Index', { notifications: paginate(rows.map(present), total, page, PER_PAGE) });
    }

    @Get('notifications/latest')
    @UseGuards(SignedIn, Verified)
    async latest(@Req() req: Request, @Res() res: Response) {
        const userId = req.user!.id;
        const unread = await this.prisma.notification.count({ where: { userId, readAt: null } });
        res.set('Cache-Control', 'private, no-store').json({ unread, notifications: (await this.latestOf(userId, 8)).map(present) });
    }

    private done(req: Request, res: Response) {
        return wantsJson(req) && !req.get('X-Inertia') ? res.json({ ok: true }) : this.inertia.redirectBack(req, res);
    }

    @Post('notifications/read-all')
    @UseGuards(SignedIn, Verified)
    async readAll(@Req() req: Request, @Res() res: Response) {
        await this.prisma.notification.updateMany({ where: { userId: req.user!.id, readAt: null }, data: { readAt: new Date() } });
        return this.done(req, res);
    }

    @Post('notifications/:notification/read')
    @UseGuards(SignedIn, Verified)
    async read(@Param('notification') id: string, @Req() req: Request, @Res() res: Response) {
        // Scoped to the person's own: someone else's id is simply not found.
        const own = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id) ? await this.prisma.notification.findFirst({ where: { id, userId: req.user!.id } }) : null;
        if (!own) throw new NotFoundException();
        await this.prisma.notification.update({ where: { id }, data: { readAt: own.readAt ?? new Date() } });
        return this.done(req, res);
    }

    @Get('settings/notifications')
    @UseGuards(SignedIn)
    async preferences(@Req() req: Request, @Res() res: Response) {
        const userId = req.user!.id;
        await this.inertia.render(req, res, 'settings/Notifications', {
            realtime: req.user!.realtime,
            email: (await this.prisma.consent.count({ where: { userId, purpose: 'email_alerts', revokedAt: null } })) > 0,
            alerts: await this.prisma.savedSearch.count({ where: { userId } }),
        });
    }

    @Put('settings/notifications')
    @UseGuards(SignedIn)
    async save(@Body() body: unknown, @Req() req: Request, @Res() res: Response) {
        const value = (body as { email?: unknown } | undefined)?.email;
        if (value === undefined) {
            const form = reader(body, resolveLocale(req));
            form.fail('email', 'required');
            return invalid(this.inertia, req, res, form.errors);
        }
        const realtime = (body as { realtime?: unknown }).realtime;
        if (realtime !== undefined) await this.prisma.user.update({ where: { id: req.user!.id }, data: { realtime: ticked(realtime) } });
        await (ticked(value) ? grantConsent : revokeConsent)(this.prisma, req.user!.id, 'email_alerts');
        return this.inertia.redirectBack(req, res, { flash: toast(req, 'alerts.preferences.saved') });
    }
}
