// The panel Filament used to give: overview, moderation, sources, companies, runs and accounts.
import { Body, type CanActivate, Controller, Delete, type ExecutionContext, ForbiddenException, Get, Injectable, NotFoundException, Param, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { matchNewJobs } from '../alerts/send.js';
import { later } from '../applications/background.js';
import { idOf } from '../applications/request.js';
import { invalid, toast } from '../identity/forms.js';
import { SignedIn, Verified } from '../identity/guards.js';
import { deleteAccount } from '../identity/privacy.js';
import { InertiaService } from '../inertia/inertia.service.js';
import { ingestAll } from '../ingest/all.js';
import { allSources } from '../ingest/sources/index.js';
import { openListings, rescoreJob } from '../matching/matches.js';
import { reader } from '../profile/validate.js';
import { resolveLocale } from '../shared/i18n.js';
import { Mailer } from '../shared/mailer.js';
import { paginate } from '../shared/paginate.js';
import { PrismaService } from '../shared/prisma.service.js';
import { forget } from '../jobs/search.js';

const PLATFORMS = ['greenhouse', 'lever', 'ashby', 'smartrecruiters', 'workable'];
const PER_PAGE = 25;

@Injectable()
export class AdminOnly implements CanActivate {
    canActivate(context: ExecutionContext) {
        if (!context.switchToHttp().getRequest<Request>().user?.isAdmin) throw new ForbiddenException();
        return true;
    }
}

interface Action {
    label: string;
    method: 'post' | 'delete';
    url: string;
    confirm?: boolean;
}
interface Row {
    id: number;
    link?: string;
    cells: (string | number | null)[];
    actions: Action[];
}
const when = (date: Date | null) => (date ? date.toISOString().slice(0, 16).replace('T', ' ') : null);
const post = (label: string, url: string, confirm = false): Action => ({ label, method: 'post', url, confirm });
const text = (value: unknown) => (typeof value === 'string' ? value.replaceAll('\0', '').trim().slice(0, 100) : '');

@Controller('admin')
@UseGuards(SignedIn, Verified, AdminOnly)
export class AdminController {
    constructor(
        private readonly inertia: InertiaService,
        private readonly prisma: PrismaService,
        private readonly mailer: Mailer,
    ) {}

    private async table(req: Request, res: Response, section: string, columns: string[], rows: Row[], total: number, extra: object = {}) {
        // The sidebar shows how many postings wait for review.
        const flagged = await this.prisma.jobListing.count({ where: { status: 'flagged' } });
        await this.inertia.render(req, res, 'admin/Index', { flagged, section, columns, rows: paginate(rows, total, this.page(req), PER_PAGE), stats: [], filters: null, platforms: null, ...extra });
    }

    private page(req: Request) {
        const raw = req.query.page;
        return typeof raw === 'string' && /^\d{1,6}$/.test(raw) ? Math.max(1, Number(raw)) : 1;
    }
    private slice = (req: Request) => ({ take: PER_PAGE, skip: (this.page(req) - 1) * PER_PAGE });

    @Get()
    async overview(@Req() req: Request, @Res() res: Response) {
        const month = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1));
        const usage = { createdAt: { gte: month } };
        const [visible, fresh, flagged, failing, calls, failed, server, system] = await Promise.all([
            this.prisma.jobListing.count({ where: openListings() }),
            this.prisma.jobListing.count({ where: { duplicateOfId: null, firstSeenAt: { gte: new Date(Date.now() - 86_400_000) } } }),
            this.prisma.jobListing.count({ where: { status: 'flagged' } }),
            this.prisma.source.count({ where: { consecutiveFailures: { gt: 0 } } }),
            this.prisma.aiUsage.count({ where: usage }),
            this.prisma.aiUsage.count({ where: { ...usage, success: false } }),
            this.prisma.aiUsage.aggregate({ where: { ...usage, keyOwner: 'server' }, _sum: { costUsd: true } }),
            this.prisma.aiUsage.aggregate({ where: { ...usage, keyOwner: 'server', userId: null }, _sum: { costUsd: true } }),
        ]);
        const usd = (value: { toNumber(): number } | null) => `$${(value?.toNumber() ?? 0).toFixed(2)}`;
        await this.table(req, res, 'overview', [], [], 0, {
            stats: [
                { label: 'Visible jobs', value: visible },
                { label: 'New in the last 24 h', value: fresh },
                { label: 'Held for review', value: flagged },
                { label: 'Failing sources', value: failing },
                { label: 'AI calls this month', value: calls, hint: `${failed} failed` },
                { label: 'AI cost this month (server keys)', value: usd(server._sum.costUsd), hint: `System tasks: ${usd(system._sum.costUsd)}` },
            ],
        });
    }

    @Get('jobs')
    async jobs(@Query('q') rawQ: unknown, @Query('status') rawStatus: unknown, @Req() req: Request, @Res() res: Response) {
        const q = text(rawQ);
        const status = ['open', 'flagged', 'closed'].includes(text(rawStatus)) ? text(rawStatus) : '';
        const where = { ...(status && { status }), ...(q && { OR: [{ title: { contains: q, mode: 'insensitive' as const } }, { company: { contains: q, mode: 'insensitive' as const } }] }) };
        const jobs = await this.prisma.jobListing.findMany({ where, orderBy: [{ sortAt: 'desc' }, { id: 'desc' }], include: { source: true }, ...this.slice(req) });
        await this.table(
            req,
            res,
            'jobs',
            ['Title', 'Company', 'Source', 'Status', 'Why held', 'Seen'],
            jobs.map((job) => ({
                id: job.id,
                link: `/jobs/${job.duplicateOfId ?? job.id}`,
                cells: [job.title, job.company, job.source.name, job.duplicateOfId ? `${job.status} (duplicate)` : job.status, ((job.flagReasons as string[] | null) ?? []).join(', '), when(job.firstSeenAt)],
                actions: [...(job.status === 'flagged' ? [post('Approve', `/admin/jobs/${job.id}/approve`)] : []), ...(job.status !== 'closed' ? [post('Reject', `/admin/jobs/${job.id}/reject`, true)] : [])],
            })),
            await this.prisma.jobListing.count({ where }),
            { filters: { q, status } },
        );
    }

    private async job(raw: string) {
        const job = await this.prisma.jobListing.findUnique({ where: { id: idOf(raw) }, select: { id: true, status: true } });
        if (!job) throw new NotFoundException();
        return job;
    }

    @Post('jobs/:job/approve')
    async approve(@Param('job') raw: string, @Req() req: Request, @Res() res: Response) {
        const job = await this.job(raw);
        if (job.status === 'flagged') {
            await this.prisma.jobListing.update({ where: { id: job.id }, data: { status: 'open', flagReasons: [] } });
            forget();
            // It was never announced while held: scoring and alerts pick it up now.
            later(
                `approval ${job.id}`,
                rescoreJob(this.prisma, job.id).then(async () => void (await matchNewJobs({ prisma: this.prisma, mailer: this.mailer }, [job.id]))),
            );
        }
        return this.inertia.redirectBack(req, res);
    }

    @Post('jobs/:job/reject')
    async reject(@Param('job') raw: string, @Req() req: Request, @Res() res: Response) {
        const job = await this.job(raw);
        await this.prisma.jobListing.update({ where: { id: job.id }, data: { status: 'closed', closeReason: 'moderated', closedAt: new Date() } });
        forget();
        return this.inertia.redirectBack(req, res);
    }

    @Get('sources')
    async sources(@Req() req: Request, @Res() res: Response) {
        const sources = await this.prisma.source.findMany({ orderBy: { key: 'asc' }, include: { _count: { select: { jobs: { where: { status: 'open', duplicateOfId: null } } } } } });
        const known = new Set(allSources().map((s) => s.key));
        await this.table(
            req,
            res,
            'sources',
            ['Source', 'Enabled', 'Open jobs', 'Last success', 'Failures', 'Last error'],
            sources.map((s) => ({
                id: s.id,
                cells: [s.name, s.enabled ? 'yes' : 'no', s._count.jobs, when(s.lastSucceededAt) ?? 'never', s.consecutiveFailures, s.lastError?.slice(0, 200) ?? null],
                actions: known.has(s.key) ? [post(s.enabled ? 'Disable' : 'Enable', `/admin/sources/${s.id}/toggle`), post('Ingest now', `/admin/sources/${s.id}/ingest`, true)] : [],
            })),
            sources.length,
        );
    }

    private async source(raw: string) {
        const source = await this.prisma.source.findUnique({ where: { id: idOf(raw) } });
        if (!source) throw new NotFoundException();
        return source;
    }

    @Post('sources/:source/toggle')
    async toggleSource(@Param('source') raw: string, @Req() req: Request, @Res() res: Response) {
        const source = await this.source(raw);
        await this.prisma.source.update({ where: { id: source.id }, data: { enabled: !source.enabled } });
        return this.inertia.redirectBack(req, res);
    }

    @Post('sources/:source/ingest')
    async ingest(@Param('source') raw: string, @Req() req: Request, @Res() res: Response) {
        const source = await this.source(raw);
        if (!allSources().some((s) => s.key === source.key)) throw new NotFoundException();
        later(`ingest ${source.key}`, ingestAll({ prisma: this.prisma, mailer: this.mailer }, [source.key]).then(() => {}));
        return this.inertia.redirectBack(req, res, { flash: { toast: { type: 'success', message: `Ingestion of ${source.name} started` } } });
    }

    @Get('companies')
    async companies(@Req() req: Request, @Res() res: Response) {
        const companies = await this.prisma.atsCompany.findMany({ orderBy: [{ name: 'asc' }, { id: 'asc' }], ...this.slice(req) });
        await this.table(
            req,
            res,
            'companies',
            ['Name', 'Platform', 'Identifier', 'Enabled', 'Jobs', 'Last fetch', 'Last error'],
            companies.map((c) => ({
                id: c.id,
                cells: [c.name, c.platform, c.identifier, c.enabled ? 'yes' : 'no', c.lastJobCount, when(c.lastFetchedAt), c.lastError?.slice(0, 200) ?? null],
                actions: [post(c.enabled ? 'Disable' : 'Enable', `/admin/companies/${c.id}/toggle`)],
            })),
            await this.prisma.atsCompany.count(),
            { platforms: PLATFORMS },
        );
    }

    /** Adds a company, or renames the one with the same platform and identifier. */
    @Post('companies')
    async saveCompany(@Body() body: unknown, @Req() req: Request, @Res() res: Response) {
        const form = reader(body, resolveLocale(req));
        const platform = form.choice('platform', PLATFORMS, true);
        // It goes into the address of the board's API.
        const identifier = form.string('identifier', 120, { required: true, pattern: /^(?!\.+$)[A-Za-z0-9._-]+$/ });
        const name = form.string('name', 255, { required: true });
        const websiteUrl = form.string('website_url', 255, { pattern: /^https?:\/\/\S+$/i });
        if (!platform || !identifier || !name || Object.keys(form.errors).length) return invalid(this.inertia, req, res, form.errors);
        await this.prisma.atsCompany.upsert({ where: { platform_identifier: { platform, identifier } }, create: { platform, identifier, name, websiteUrl }, update: { name, websiteUrl } });
        return this.inertia.redirectBack(req, res, { flash: toast(req, 'profile.saved') });
    }

    @Post('companies/:company/toggle')
    async toggleCompany(@Param('company') raw: string, @Req() req: Request, @Res() res: Response) {
        const company = await this.prisma.atsCompany.findUnique({ where: { id: idOf(raw) } });
        if (!company) throw new NotFoundException();
        await this.prisma.atsCompany.update({ where: { id: company.id }, data: { enabled: !company.enabled } });
        return this.inertia.redirectBack(req, res);
    }

    @Get('runs')
    async runs(@Req() req: Request, @Res() res: Response) {
        const runs = await this.prisma.ingestionRun.findMany({ orderBy: [{ startedAt: 'desc' }, { id: 'desc' }], include: { source: true }, ...this.slice(req) });
        await this.table(
            req,
            res,
            'runs',
            ['Source', 'Started', 'Status', 'Took', 'Fetched', 'Created', 'Updated', 'Skipped', 'Duplicates', 'Closed', 'Problems'],
            runs.map((r) => ({
                id: r.id,
                cells: [
                    r.source.name,
                    when(r.startedAt),
                    r.status,
                    r.finishedAt ? `${Math.round((r.finishedAt.getTime() - r.startedAt.getTime()) / 1000)} s` : 'running',
                    r.fetched,
                    r.created,
                    r.updated,
                    r.skipped,
                    r.duplicates,
                    r.closed,
                    [r.error, ...((r.failures as string[] | null) ?? []), ...Object.entries((r.skipReasons as Record<string, number> | null) ?? {}).map(([reason, n]) => `${reason}: ${n}`)].filter(Boolean).join(' · ').slice(0, 500),
                ],
                actions: [],
            })),
            await this.prisma.ingestionRun.count(),
        );
    }

    @Get('users')
    async users(@Query('q') rawQ: unknown, @Req() req: Request, @Res() res: Response) {
        const q = text(rawQ);
        const where = q ? { OR: [{ name: { contains: q, mode: 'insensitive' as const } }, { email: { contains: q, mode: 'insensitive' as const } }] } : {};
        const users = await this.prisma.user.findMany({ where, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], select: { id: true, name: true, email: true, emailVerifiedAt: true, isAdmin: true, lastActiveAt: true, createdAt: true }, ...this.slice(req) });
        await this.table(
            req,
            res,
            'users',
            ['Name', 'E-mail', 'Verified', 'Admin', 'Last active', 'Created'],
            users.map((u) => ({
                id: u.id,
                cells: [u.name, u.email, u.emailVerifiedAt ? 'yes' : 'no', u.isAdmin ? 'yes' : 'no', when(u.lastActiveAt), when(u.createdAt)],
                // Admins cannot demote or delete themselves and lock everyone out.
                actions: u.id === req.user!.id ? [] : [post(u.isAdmin ? 'Remove admin' : 'Make admin', `/admin/users/${u.id}/admin`, true), { label: 'Delete account', method: 'delete', url: `/admin/users/${u.id}`, confirm: true }],
            })),
            await this.prisma.user.count({ where }),
            { filters: { q } },
        );
    }

    private async other(raw: string, req: Request) {
        const user = await this.prisma.user.findUnique({ where: { id: idOf(raw) } });
        if (!user) throw new NotFoundException();
        if (user.id === req.user!.id) throw new ForbiddenException();
        return user;
    }

    @Post('users/:user/admin')
    async toggleAdmin(@Param('user') raw: string, @Req() req: Request, @Res() res: Response) {
        const user = await this.other(raw, req);
        await this.prisma.user.update({ where: { id: user.id }, data: { isAdmin: !user.isAdmin } });
        return this.inertia.redirectBack(req, res);
    }

    @Delete('users/:user')
    async destroy(@Param('user') raw: string, @Req() req: Request, @Res() res: Response) {
        await deleteAccount(this.prisma, await this.other(raw, req));
        return this.inertia.redirectBack(req, res);
    }
}
