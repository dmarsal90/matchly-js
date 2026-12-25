import { Body, Controller, Delete, ForbiddenException, Get, NotFoundException, Param, Post, Put, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { companyKey } from '../applications/company.js';
import { idOf, ticked } from '../applications/request.js';
import { validSignature } from '../identity/crypto.js';
import { invalid, toast } from '../identity/forms.js';
import { SignedIn, Verified } from '../identity/guards.js';
import { hit } from '../identity/login-throttle.js';
import { grantConsent } from '../identity/privacy.js';
import { InertiaService } from '../inertia/inertia.service.js';
import { reader } from '../profile/validate.js';
import { resolveLocale, trans } from '../shared/i18n.js';
import { PrismaService } from '../shared/prisma.service.js';
import { withUserLock } from '../shared/user-lock.js';

const MAX_ALERTS = 20;
const MAX_FOLLOWS = 50;
const FREQUENCIES = ['immediate', 'daily', 'weekly'];
const SEARCH_KEYS = ['q', 'work_mode', 'scope', 'type', 'role', 'category', 'seniority', 'source', 'tag', 'posted', 'from', 'to', 'salary_min', 'currency', 'min_score', 'country', 'city'];

/** Only the known search parameters are kept, as short text. */
export function searchQuery(query: unknown): Record<string, string> {
    const source = (query && typeof query === 'object' ? query : {}) as Record<string, unknown>;
    const clean: Record<string, string> = {};
    for (const key of SEARCH_KEYS) {
        const raw = source[key];
        const value = Array.isArray(raw) ? raw.filter((v) => typeof v === 'string').join(',') : typeof raw === 'string' || typeof raw === 'number' ? String(raw).trim() : '';
        // Cut between characters: half of an emoji is not valid to store.
        if (value) clean[key] = [...value.replaceAll('\0', '')].slice(0, 300).join('');
    }
    return clean;
}

@Controller()
export class AlertsController {
    constructor(
        private readonly inertia: InertiaService,
        private readonly prisma: PrismaService,
    ) {}

    private consented = async (userId: number) => (await this.prisma.consent.count({ where: { userId, purpose: 'email_alerts', revokedAt: null } })) > 0;

    @Get('alerts')
    @UseGuards(SignedIn, Verified)
    async index(@Req() req: Request, @Res() res: Response) {
        const userId = req.user!.id;
        const alerts = await this.prisma.savedSearch.findMany({ where: { userId }, orderBy: { id: 'desc' }, include: { _count: { select: { deliveries: true } } } });
        const pending = await this.prisma.alertDelivery.groupBy({ by: ['savedSearchId'], where: { notifiedAt: null, search: { userId } }, _count: true });
        await this.inertia.render(req, res, 'alerts/Index', {
            alerts: alerts.map((a) => ({
                id: a.id,
                name: a.name,
                filters: a.filters,
                frequency: a.frequency,
                email: a.email,
                active: a.active,
                matches: a._count.deliveries,
                pending: pending.find((row) => row.savedSearchId === a.id)?._count ?? 0,
                last_notified_at: a.lastNotifiedAt?.toISOString() ?? null,
                created_at: a.createdAt.toISOString(),
            })),
            emailConsented: await this.consented(userId),
            frequencies: FREQUENCIES,
            maxAlerts: MAX_ALERTS,
        });
    }

    /** Creating takes every field; updating only those sent. E-mail needs its consent the first time. */
    private async read(body: unknown, req: Request, creating: boolean) {
        const input = (body ?? {}) as Record<string, unknown>;
        const form = reader(input, resolveLocale(req));
        const name = creating || 'name' in input ? form.string('name', 80, { required: true }) : null;
        const frequency = creating || 'frequency' in input ? form.choice('frequency', FREQUENCIES, true) : null;
        const email = creating || 'email' in input ? ticked(input.email) : null;
        const active = 'active' in input ? ticked(input.active) : null;
        const filters = creating || 'filters' in input ? searchQuery(input.filters) : null;
        if (email && !ticked(input.email_consent) && !(await this.consented(req.user!.id))) form.fail('email_consent', 'accepted');
        return { errors: form.errors, email, data: { ...(name !== null && { name }), ...(frequency !== null && { frequency }), ...(email !== null && { email }), ...(active !== null && !creating && { active }), ...(filters !== null && { filters }) } };
    }

    @Post('alerts')
    @UseGuards(SignedIn, Verified)
    async store(@Body() body: unknown, @Req() req: Request, @Res() res: Response) {
        const userId = req.user!.id;
        if (hit(`alerts|${userId}`, 30, 60_000)) return invalid(this.inertia, req, res, { name: trans(resolveLocale(req), 'http-statuses.429') });
        const { errors, email, data } = await this.read(body, req, true);
        if (Object.keys(errors).length) return invalid(this.inertia, req, res, errors);
        const created = await withUserLock(this.prisma, userId, async (tx) => {
            if ((await tx.savedSearch.count({ where: { userId } })) >= MAX_ALERTS) return false;
            await tx.savedSearch.create({ data: { userId, filters: {}, ...(data as { name: string; frequency: string }) } });
            return true;
        });
        if (!created) return invalid(this.inertia, req, res, { name: trans(resolveLocale(req), 'alerts.too_many', { max: MAX_ALERTS }) });
        if (email) await grantConsent(this.prisma, userId, 'email_alerts');
        return this.inertia.redirectBack(req, res, { flash: toast(req, 'alerts.created') });
    }

    private async own(raw: string, req: Request) {
        const alert = await this.prisma.savedSearch.findUnique({ where: { id: idOf(raw) } });
        if (!alert) throw new NotFoundException();
        if (alert.userId !== req.user!.id) throw new ForbiddenException();
        return alert;
    }

    @Put('alerts/:alert')
    @UseGuards(SignedIn, Verified)
    async update(@Param('alert') raw: string, @Body() body: unknown, @Req() req: Request, @Res() res: Response) {
        const alert = await this.own(raw, req);
        const { errors, email, data } = await this.read(body, req, false);
        if (Object.keys(errors).length) return invalid(this.inertia, req, res, errors);
        if (email) await grantConsent(this.prisma, alert.userId, 'email_alerts');
        await this.prisma.savedSearch.update({ where: { id: alert.id }, data });
        return this.inertia.redirectBack(req, res, { flash: toast(req, 'alerts.updated') });
    }

    @Delete('alerts/:alert')
    @UseGuards(SignedIn, Verified)
    async destroy(@Param('alert') raw: string, @Req() req: Request, @Res() res: Response) {
        const alert = await this.own(raw, req);
        await this.prisma.savedSearch.deleteMany({ where: { id: alert.id } });
        return this.inertia.redirectBack(req, res, { flash: toast(req, 'alerts.deleted') });
    }

    // Unsubscribing from an e-mail: the signed link is the credential, no sign-in needed.
    private async silence(raw: string, req: Request) {
        if (!validSignature(req.originalUrl)) throw new ForbiddenException();
        const alert = await this.prisma.savedSearch.findUnique({ where: { id: idOf(raw) } });
        if (!alert) throw new NotFoundException();
        await this.prisma.savedSearch.update({ where: { id: alert.id }, data: { email: false } });
        return alert;
    }

    @Get('alerts/:alert/unsubscribe')
    async unsubscribe(@Param('alert') raw: string, @Req() req: Request, @Res() res: Response) {
        const alert = await this.silence(raw, req);
        await this.inertia.render(req, res, 'alerts/Unsubscribed', { name: alert.name });
    }

    @Post('alerts/:alert/unsubscribe')
    async oneClick(@Param('alert') raw: string, @Req() req: Request, @Res() res: Response) {
        await this.silence(raw, req);
        res.status(204).end();
    }

    @Get('radar')
    @UseGuards(SignedIn, Verified)
    async radar(@Req() req: Request, @Res() res: Response) {
        const follows = await this.prisma.followedCompany.findMany({ where: { userId: req.user!.id }, orderBy: { company: 'asc' } });
        await this.inertia.render(req, res, 'alerts/Radar', {
            companies: follows.map((f) => ({ id: f.id, company: f.company, followed_at: f.createdAt.toISOString(), last_notified_at: f.lastNotifiedAt?.toISOString() ?? null })),
            max: MAX_FOLLOWS,
        });
    }

    @Post('radar')
    @UseGuards(SignedIn, Verified)
    async follow(@Body() body: unknown, @Req() req: Request, @Res() res: Response) {
        const userId = req.user!.id;
        if (hit(`radar|${userId}`, 30, 60_000)) return invalid(this.inertia, req, res, { company: trans(resolveLocale(req), 'http-statuses.429') });
        const form = reader(body, resolveLocale(req));
        const company = form.string('company', 160, { required: true });
        const key = companyKey(company ?? '');
        // A name with no letters or digits would follow every other one like it.
        if (!key) form.fail('company', 'regex');
        if (!company || !key) return invalid(this.inertia, req, res, form.errors);
        const followed = await withUserLock(this.prisma, userId, async (tx) => {
            if (await tx.followedCompany.count({ where: { userId, companyKey: key } })) return true;
            if ((await tx.followedCompany.count({ where: { userId } })) >= MAX_FOLLOWS) return false;
            await tx.followedCompany.create({ data: { userId, companyKey: key, company, lastCheckedAt: new Date() } });
            return true;
        });
        if (!followed) return invalid(this.inertia, req, res, { company: trans(resolveLocale(req), 'radar.too_many', { max: MAX_FOLLOWS }) });
        return this.inertia.redirectBack(req, res);
    }

    @Delete('radar/:follow')
    @UseGuards(SignedIn, Verified)
    async unfollow(@Param('follow') raw: string, @Req() req: Request, @Res() res: Response) {
        const follow = await this.prisma.followedCompany.findUnique({ where: { id: idOf(raw) } });
        if (!follow) throw new NotFoundException();
        if (follow.userId !== req.user!.id) throw new ForbiddenException();
        await this.prisma.followedCompany.deleteMany({ where: { id: follow.id } });
        return this.inertia.redirectBack(req, res);
    }
}
