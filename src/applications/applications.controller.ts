import { Body, Controller, Delete, Get, NotFoundException, Param, Patch, Post, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { decrypt, encrypt } from '../identity/crypto.js';
import { invalid, throttled } from '../identity/forms.js';
import { SignedIn, Verified } from '../identity/guards.js';
import { InertiaService } from '../inertia/inertia.service.js';
import { jobResource, withSource } from '../jobs/resource.js';
import { reader } from '../profile/validate.js';
import { resolveLocale, trans, transChoice } from '../shared/i18n.js';
import { PrismaService } from '../shared/prisma.service.js';
import { looksPublic } from '../shared/public-url.js';
import { withUserLock } from '../shared/user-lock.js';
import { companyKey, discoverFacts, MAX_NOTES } from './company.js';
import { followUpDraft } from './follow-up.js';
import { COLUMNS, pastApplying, STATUSES } from './status.js';

const MAX_EVENTS = 200;
const idOf = (raw: string) => (/^\d{1,9}$/.test(raw) ? Number(raw) : 0);
const YEAR = 365 * 86_400_000;

@Controller()
@UseGuards(SignedIn, Verified)
export class ApplicationsController {
    constructor(
        private readonly inertia: InertiaService,
        private readonly prisma: PrismaService,
    ) {}

    /** Somebody else's row is as absent as one that does not exist. */
    private async own(raw: string, userId: number) {
        const application = await this.prisma.application.findFirst({ where: { id: idOf(raw), userId } });
        if (!application) throw new NotFoundException();
        return application;
    }

    private back(req: Request, res: Response, extra?: Parameters<InertiaService['redirectBack']>[2]) {
        return this.inertia.redirectBack(req, res, extra);
    }

    @Post('jobs/:job/save')
    async toggle(@Param('job') raw: string, @Req() req: Request, @Res() res: Response) {
        const userId = req.user!.id;
        if (await throttled(this.inertia, req, res, `save|${userId}`, 60, 'job')) return;
        const job = await this.prisma.jobListing.findFirst({ where: { id: idOf(raw), ...(!req.user!.isAdmin && { status: { not: 'flagged' } }) }, select: { id: true } });
        if (!job) throw new NotFoundException();
        await withUserLock(this.prisma, userId, async (tx) => {
            const { count } = await tx.application.deleteMany({ where: { userId, jobListingId: job.id } });
            if (count) return;
            await tx.application.create({ data: { userId, jobListingId: job.id, status: 'saved', statusChangedAt: new Date(), events: { create: { type: 'status_changed', status: 'saved', occurredAt: new Date() } } } });
        });
        return this.back(req, res);
    }

    @Get('applications')
    async index(@Req() req: Request, @Res() res: Response) {
        const { id: userId, name, locale } = req.user!;
        const applications = await this.prisma.application.findMany({
            // Jobs held for moderation are never shown.
            where: { userId, job: { status: { not: 'flagged' } } },
            include: { job: { include: withSource }, events: { orderBy: [{ occurredAt: 'asc' }, { id: 'asc' }] } },
            orderBy: { statusChangedAt: 'desc' },
        });
        const packages = await this.prisma.applicationPackage.findMany({
            where: { userId, jobListingId: { in: applications.map((a) => a.jobListingId) } },
            orderBy: { id: 'asc' },
            select: { id: true, jobListingId: true, status: true, language: true, tone: true },
        });
        // The latest of each posting wins.
        const latest = new Map(packages.map((item) => [item.jobListingId, item]));
        await this.inertia.render(req, res, 'applications/Index', {
            applications: applications.map((application) => {
                const draft = followUpDraft(
                    {
                        title: application.job.title,
                        company: application.job.company,
                        name,
                        appliedAt: application.appliedAt,
                        followedUpAt: application.events.find((event) => event.type === 'follow_up')?.occurredAt ?? null,
                    },
                    latest.get(application.jobListingId)?.language ?? locale ?? resolveLocale(req),
                    latest.get(application.jobListingId)?.tone,
                );
                const prepared = latest.get(application.jobListingId);
                return {
                    id: application.id,
                    status: application.status,
                    notes: application.notes && decrypt(application.notes),
                    status_changed_at: application.statusChangedAt.toISOString(),
                    applied_at: application.appliedAt?.toISOString() ?? null,
                    deadline_on: application.deadlineOn?.toISOString().slice(0, 10) ?? null,
                    job_open: application.job.status === 'open',
                    job: jobResource(application.job, true, false, null, application.status),
                    events: application.events.map((event) => ({ id: event.id, type: event.type, status: event.status, round: event.round, note: event.note && decrypt(event.note), occurred_at: event.occurredAt.toISOString() })),
                    follow_up_draft: application.status === 'applied' ? draft.followUp() : null,
                    thank_you_draft: application.status === 'interview' && application.events.some((event) => event.type === 'interview') ? draft.thanks() : null,
                    package: prepared ? { id: prepared.id, status: prepared.status } : null,
                };
            }),
            statuses: STATUSES,
            columns: COLUMNS,
        });
    }

    @Patch('applications/:application')
    async update(@Param('application') raw: string, @Body() body: unknown, @Req() req: Request, @Res() res: Response) {
        const application = await this.own(raw, req.user!.id);
        const form = reader(body, resolveLocale(req));
        const status = form.choice('status', STATUSES, true);
        const notes = form.string('notes', 5000);
        if (Object.keys(form.errors).length || !status) return invalid(this.inertia, req, res, form.errors);
        // Read again under the lock: another request may have moved the card, or removed it.
        await withUserLock(this.prisma, application.userId, async (tx) => {
            const current = await tx.application.findUnique({ where: { id: application.id } });
            if (!current) return;
            const changed = status !== current.status;
            const now = new Date();
            await tx.application.update({
                where: { id: current.id },
                data: {
                    notes: notes && encrypt(notes),
                    ...(changed && { status, statusChangedAt: now, events: { create: { type: 'status_changed', status, occurredAt: now } } }),
                    ...(changed && status === 'applied' && !current.appliedAt && { appliedAt: now }),
                },
            });
        });
        return this.back(req, res);
    }

    @Patch('applications/:application/deadline')
    async deadline(@Param('application') raw: string, @Body() body: unknown, @Req() req: Request, @Res() res: Response) {
        const application = await this.own(raw, req.user!.id);
        const form = reader(body, resolveLocale(req));
        const day = form.string('deadline', 10, { pattern: /^(?!0000)\d{4}-\d{2}-\d{2}$/ });
        const date = day ? new Date(`${day}T00:00:00Z`) : null;
        // "2026-02-30" parses into March.
        if (date && (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== day)) form.fail('deadline', 'date');
        if (Object.keys(form.errors).length) return invalid(this.inertia, req, res, form.errors);
        await this.prisma.application.update({ where: { id: application.id }, data: { deadlineOn: date, deadlineRemindedAt: null } });
        return this.back(req, res);
    }

    @Delete('applications/:application')
    async destroy(@Param('application') raw: string, @Req() req: Request, @Res() res: Response) {
        const application = await this.own(raw, req.user!.id);
        await this.prisma.application.delete({ where: { id: application.id } });
        return this.back(req, res);
    }

    @Post('applications/:application/events')
    async event(@Param('application') raw: string, @Body() body: unknown, @Req() req: Request, @Res() res: Response) {
        const userId = req.user!.id;
        const application = await this.own(raw, userId);
        const locale = resolveLocale(req);
        const form = reader(body, locale);
        const type = form.choice('type', ['interview', 'note', 'follow_up'], true);
        const note = form.string('note', 5000);
        const given = form.string('occurred_at', 40);
        const occurredAt = given ? new Date(given) : new Date();
        const at = occurredAt.getTime();
        if (Number.isNaN(at) || at > Date.now() + YEAR || at < Date.now() - 5 * YEAR) form.fail('occurred_at', 'date');
        if (Object.keys(form.errors).length || !type) return invalid(this.inertia, req, res, form.errors);
        const stored = await withUserLock(this.prisma, userId, async (tx) => {
            const applicationId = application.id;
            const current = await tx.application.findUnique({ where: { id: applicationId } });
            if (!current) return true;
            if ((await tx.applicationEvent.count({ where: { applicationId } })) >= MAX_EVENTS) return false;
            const last = type === 'interview' ? await tx.applicationEvent.aggregate({ where: { applicationId, type }, _max: { round: true } }) : null;
            await tx.applicationEvent.create({ data: { applicationId, type, note: note && encrypt(note), occurredAt, round: last ? (last._max.round ?? 0) + 1 : null } });
            // An interview moves a card that had not got there yet.
            if (type === 'interview' && !pastApplying(current.status)) {
                const now = new Date();
                await tx.application.update({ where: { id: applicationId }, data: { status: 'interview', statusChangedAt: now, events: { create: { type: 'status_changed', status: 'interview', occurredAt: now } } } });
            }
            return true;
        });
        // Said, or the form would clear what was typed.
        if (!stored) return invalid(this.inertia, req, res, { note: trans(locale, 'validation.max.array', { attribute: 'note', max: MAX_EVENTS }) });
        return this.back(req, res);
    }

    @Post('company-notes')
    async note(@Body() body: unknown, @Req() req: Request, @Res() res: Response) {
        const userId = req.user!.id;
        if (await throttled(this.inertia, req, res, `note|${userId}`, 60, 'fact')) return;
        const form = reader(body, resolveLocale(req));
        const company = form.string('company', 160, { required: true });
        const fact = form.string('fact', 500, { required: true });
        const sourceUrl = form.string('source_url', 2048);
        if (fact && fact.length < 5) form.fail('fact', 'min.string');
        // Only shown as a link; still no javascript: or internal addresses.
        if (sourceUrl && !looksPublic(sourceUrl)) form.fail('source_url', 'url');
        const key = company ? companyKey(company) : '';
        if (company && !key) form.fail('company', 'required');
        if (Object.keys(form.errors).length || !company || !fact) return invalid(this.inertia, req, res, form.errors);
        const full = await withUserLock(this.prisma, userId, async (tx) => {
            if ((await tx.companyNote.count({ where: { userId, companyKey: key } })) >= MAX_NOTES) return true;
            // The person wrote it, so it is approved from the start.
            await tx.companyNote.create({ data: { userId, companyKey: key, company, fact: encrypt(fact), sourceUrl, origin: 'manual', approved: true } });
            return false;
        });
        if (full) return invalid(this.inertia, req, res, { fact: trans(resolveLocale(req), 'validation.max.array', { attribute: 'fact', max: MAX_NOTES }) });
        return this.back(req, res);
    }

    @Post('company-notes/discover')
    async discover(@Body() body: unknown, @Req() req: Request, @Res() res: Response) {
        const userId = req.user!.id;
        if (await throttled(this.inertia, req, res, `discover|${userId}`, 6, 'site_url', 3_600_000)) return;
        const locale = resolveLocale(req);
        const form = reader(body, locale);
        const company = form.string('company', 160, { required: true });
        const site = form.string('site_url', 2048, { required: true });
        if (site && !looksPublic(site)) form.fail('site_url', 'url');
        if (Object.keys(form.errors).length || !company || !site) return invalid(this.inertia, req, res, form.errors);
        const { added, pages } = await discoverFacts(this.prisma, userId, company, site);
        const message = added ? transChoice(locale, 'company_notes.discover.found', added) : trans(locale, pages ? 'company_notes.discover.nothing' : 'company_notes.discover.unreachable');
        return this.back(req, res, { flash: { toast: { type: added ? 'success' : 'info', message } } });
    }

    @Post('company-notes/:note/approve')
    async approve(@Param('note') raw: string, @Req() req: Request, @Res() res: Response) {
        const { count } = await this.prisma.companyNote.updateMany({ where: { id: idOf(raw), userId: req.user!.id }, data: { approved: true } });
        if (!count) throw new NotFoundException();
        return this.back(req, res);
    }

    @Delete('company-notes/:note')
    async forget(@Param('note') raw: string, @Req() req: Request, @Res() res: Response) {
        const { count } = await this.prisma.companyNote.deleteMany({ where: { id: idOf(raw), userId: req.user!.id } });
        if (!count) throw new NotFoundException();
        return this.back(req, res);
    }
}
