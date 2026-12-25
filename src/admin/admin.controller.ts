// The panel Filament used to give: overview, moderation, sources, companies, runs and accounts.
import { Body, type CanActivate, Controller, Delete, type ExecutionContext, ForbiddenException, Get, Injectable, NotFoundException, Param, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { matchNewJobs } from '../alerts/send.js';
import { later } from '../applications/background.js';
import { idOf } from '../applications/request.js';
import { invalid } from '../identity/forms.js';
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
    edit?: Record<string, string>;
}
const WORK_MODES = ['remote', 'hybrid', 'onsite'];
const RUN_STATUSES = ['running', 'succeeded', 'partial', 'failed'];
const YES_NO = ['yes', 'no'];
const COMPANY_SAVED = { toast: { type: 'success', message: 'Company saved' } };
/** A dropdown above a table; only values among its options are applied. */
const select = (req: Request, name: string, label: string, options: (string | [string, string])[]) => {
    const list = options.map((o) => (typeof o === 'string' ? { value: o, label: o } : { value: o[0], label: o[1] }));
    const raw = text(req.query[name]);
    return { name, label, options: list, value: list.some((o) => o.value === raw) ? raw : '' };
};
/** `?sort=name` or `?sort=-name`, only for the columns listed; `columns` tells the view which header asks for what. */
const sorting = (req: Request, columns: Record<string, string>, fallback: string) => {
    const raw = text(req.query.sort);
    const value = Object.values(columns).includes(raw.replace(/^-/, '')) ? raw : fallback;
    return { columns, value, key: value.replace(/^-/, ''), dir: value.startsWith('-') ? ('desc' as const) : ('asc' as const) };
};
const like = (q: string) => ({ contains: q, mode: 'insensitive' as const });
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
        await this.inertia.render(req, res, 'admin/Index', { flagged, section, columns, rows: paginate(rows, total, this.page(req), PER_PAGE), stats: [], filters: null, sort: null, platforms: null, ...extra });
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
    async jobs(@Query('q') rawQ: unknown, @Req() req: Request, @Res() res: Response) {
        const q = text(rawQ);
        const sources = await this.prisma.source.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true } });
        const status = select(req, 'status', 'Status', ['open', 'flagged', 'closed']);
        const source = select(
            req,
            'source',
            'Source',
            sources.map((s) => [String(s.id), s.name]),
        );
        const workMode = select(req, 'work_mode', 'Work mode', WORK_MODES);
        const duplicate = select(req, 'duplicate', 'Duplicate', YES_NO);
        const sort = sorting(req, { Source: 'source', Posted: 'posted' }, '-posted');
        const where = {
            ...(status.value && { status: status.value }),
            ...(source.value && { sourceId: Number(source.value) }),
            ...(workMode.value && { workMode: workMode.value }),
            ...(duplicate.value && { duplicateOfId: duplicate.value === 'yes' ? { not: null } : null }),
            ...(q && { OR: [{ title: like(q) }, { company: like(q) }] }),
        };
        const order = sort.key === 'source' ? { source: { name: sort.dir } } : { sortAt: sort.dir };
        const jobs = await this.prisma.jobListing.findMany({ where, orderBy: [order, { id: 'desc' }], include: { source: true }, ...this.slice(req) });
        await this.table(
            req,
            res,
            'jobs',
            ['Title', 'Company', 'Source', 'Status', 'Work mode', 'Remote scope', 'Why held', 'Posted'],
            jobs.map((job) => ({
                id: job.id,
                link: `/jobs/${job.duplicateOfId ?? job.id}`,
                cells: [job.title, job.company, job.source.name, job.duplicateOfId ? `${job.status} (duplicate)` : job.status, job.workMode, job.remoteScope, ((job.flagReasons as string[] | null) ?? []).join(', '), when(job.sortAt)],
                actions: [...(job.status === 'flagged' ? [post('Approve', `/admin/jobs/${job.id}/approve`)] : []), ...(job.status !== 'closed' ? [post('Reject', `/admin/jobs/${job.id}/reject`, true)] : [])],
            })),
            await this.prisma.jobListing.count({ where }),
            { filters: { q, selects: [status, source, workMode, duplicate] }, sort },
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
    async sources(@Query('q') rawQ: unknown, @Req() req: Request, @Res() res: Response) {
        const q = text(rawQ);
        const sort = sorting(req, { Source: 'source', 'Open jobs': 'jobs', 'Last fetch': 'fetched' }, 'source');
        const sources = await this.prisma.source.findMany({
            where: q ? { OR: [{ name: like(q) }, { key: like(q) }] } : {},
            orderBy: { key: 'asc' },
            include: { _count: { select: { jobs: { where: { status: 'open', duplicateOfId: null } } } } },
        });
        // A dozen rows: sorted here, since the database cannot order by a filtered count.
        const value = (s: (typeof sources)[number]) => (sort.key === 'jobs' ? s._count.jobs : sort.key === 'fetched' ? (s.lastFetchedAt?.getTime() ?? 0) : s.key);
        sources.sort((a, b) => (value(a) < value(b) ? -1 : value(a) > value(b) ? 1 : 0) * (sort.dir === 'asc' ? 1 : -1));
        const known = new Set(allSources().map((s) => s.key));
        await this.table(
            req,
            res,
            'sources',
            ['Source', 'Enabled', 'Open jobs', 'Last fetch', 'Last success', 'Failures', 'Last error'],
            sources.map((s) => ({
                id: s.id,
                cells: [s.name, s.enabled ? 'yes' : 'no', s._count.jobs, when(s.lastFetchedAt) ?? 'never', when(s.lastSucceededAt) ?? 'never', s.consecutiveFailures, s.lastError?.slice(0, 200) ?? null],
                actions: known.has(s.key) ? [post(s.enabled ? 'Disable' : 'Enable', `/admin/sources/${s.id}/toggle`), post('Ingest now', `/admin/sources/${s.id}/ingest`, true)] : [],
            })),
            sources.length,
            { filters: { q, selects: [] }, sort },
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
        later(
            `ingest ${source.key}`,
            ingestAll({ prisma: this.prisma, mailer: this.mailer }, [source.key]).then(() => {}),
        );
        return this.inertia.redirectBack(req, res, { flash: { toast: { type: 'success', message: `Ingestion of ${source.name} started` } } });
    }

    @Get('companies')
    async companies(@Query('q') rawQ: unknown, @Req() req: Request, @Res() res: Response) {
        const q = text(rawQ);
        const platform = select(req, 'platform', 'Platform', PLATFORMS);
        const sort = sorting(req, { Name: 'name', Platform: 'platform', Jobs: 'jobs', 'Last fetch': 'fetched' }, 'name');
        const where = { ...(platform.value && { platform: platform.value }), ...(q && { OR: [{ name: like(q) }, { identifier: like(q) }] }) };
        const order = { name: { name: sort.dir }, platform: { platform: sort.dir }, jobs: { lastJobCount: sort.dir }, fetched: { lastFetchedAt: { sort: sort.dir, nulls: 'last' as const } } }[sort.key]!;
        const companies = await this.prisma.atsCompany.findMany({ where, orderBy: [order, { id: 'asc' }], ...this.slice(req) });
        await this.table(
            req,
            res,
            'companies',
            ['Name', 'Platform', 'Identifier', 'Enabled', 'Jobs', 'Last fetch', 'Last error'],
            companies.map((c) => ({
                id: c.id,
                cells: [c.name, c.platform, c.identifier, c.enabled ? 'yes' : 'no', c.lastJobCount, when(c.lastFetchedAt), c.lastError?.slice(0, 200) ?? null],
                actions: [post(c.enabled ? 'Disable' : 'Enable', `/admin/companies/${c.id}/toggle`), { label: 'Delete', method: 'delete', url: `/admin/companies/${c.id}`, confirm: true }],
                edit: { platform: c.platform, identifier: c.identifier, name: c.name, website_url: c.websiteUrl ?? '' },
            })),
            await this.prisma.atsCompany.count({ where }),
            { filters: { q, selects: [platform] }, sort, platforms: PLATFORMS },
        );
    }

    /** The company form, or null with its errors already answered. */
    private async companyForm(body: unknown, req: Request, res: Response) {
        const form = reader(body, resolveLocale(req));
        const platform = form.choice('platform', PLATFORMS, true);
        // It goes into the address of the board's API.
        const identifier = form.string('identifier', 120, { required: true, pattern: /^(?!\.+$)[A-Za-z0-9._-]+$/ });
        const name = form.string('name', 255, { required: true });
        const websiteUrl = form.string('website_url', 255, { pattern: /^https?:\/\/\S+$/i });
        if (!platform || !identifier || !name || Object.keys(form.errors).length) {
            await invalid(this.inertia, req, res, form.errors);
            return null;
        }
        return { platform, identifier, name, websiteUrl };
    }

    /** Adds a company, or renames the one with the same platform and identifier. */
    @Post('companies')
    async saveCompany(@Body() body: unknown, @Req() req: Request, @Res() res: Response) {
        const data = await this.companyForm(body, req, res);
        if (!data) return;
        const { platform, identifier, name, websiteUrl } = data;
        await this.prisma.atsCompany.upsert({ where: { platform_identifier: { platform, identifier } }, create: data, update: { name, websiteUrl } });
        return this.inertia.redirectBack(req, res, { flash: COMPANY_SAVED });
    }

    private async company(raw: string) {
        const company = await this.prisma.atsCompany.findUnique({ where: { id: idOf(raw) } });
        if (!company) throw new NotFoundException();
        return company;
    }

    @Post('companies/:company')
    async updateCompany(@Param('company') raw: string, @Body() body: unknown, @Req() req: Request, @Res() res: Response) {
        const company = await this.company(raw);
        const data = await this.companyForm(body, req, res);
        if (!data) return;
        const other = await this.prisma.atsCompany.findUnique({ where: { platform_identifier: { platform: data.platform, identifier: data.identifier } }, select: { id: true } });
        if (other && other.id !== company.id) return invalid(this.inertia, req, res, { identifier: 'Another company already uses this identifier on that platform.' });
        await this.prisma.atsCompany.update({ where: { id: company.id }, data });
        return this.inertia.redirectBack(req, res, { flash: COMPANY_SAVED });
    }

    @Delete('companies/:company')
    async deleteCompany(@Param('company') raw: string, @Req() req: Request, @Res() res: Response) {
        await this.prisma.atsCompany.delete({ where: { id: (await this.company(raw)).id } });
        return this.inertia.redirectBack(req, res);
    }

    @Post('companies/:company/toggle')
    async toggleCompany(@Param('company') raw: string, @Req() req: Request, @Res() res: Response) {
        const company = await this.company(raw);
        await this.prisma.atsCompany.update({ where: { id: company.id }, data: { enabled: !company.enabled } });
        return this.inertia.redirectBack(req, res);
    }

    @Get('runs')
    async runs(@Req() req: Request, @Res() res: Response) {
        const sources = await this.prisma.source.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true } });
        const source = select(
            req,
            'source',
            'Source',
            sources.map((s) => [String(s.id), s.name]),
        );
        const status = select(req, 'status', 'Status', RUN_STATUSES);
        const sort = sorting(req, { Started: 'started' }, '-started');
        const where = { ...(source.value && { sourceId: Number(source.value) }), ...(status.value && { status: status.value }) };
        const runs = await this.prisma.ingestionRun.findMany({ where, orderBy: [{ startedAt: sort.dir }, { id: 'desc' }], include: { source: true }, ...this.slice(req) });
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
            await this.prisma.ingestionRun.count({ where }),
            { filters: { q: null, selects: [source, status] }, sort },
        );
    }

    /** What the Pulse card showed: the last week, by metric and page. */
    @Get('vitals')
    async vitals(@Req() req: Request, @Res() res: Response) {
        const rows = await this.prisma.webVital.groupBy({ by: ['metric', 'page'], where: { day: { gte: new Date(Date.now() - 7 * 86_400_000) } }, _sum: { samples: true, total: true }, _max: { worst: true }, orderBy: [{ metric: 'asc' }, { page: 'asc' }] });
        // Google's "good" and "poor" limits (milliseconds; CLS in thousandths).
        const limits: Record<string, [number, number]> = { LCP: [2500, 4000], INP: [200, 500], CLS: [100, 250], TTFB: [800, 1800] };
        const show = (metric: string, value: number) => (metric === 'CLS' ? (value / 1000).toFixed(3) : `${Math.round(value)} ms`);
        const cells = rows.map((r, id) => {
                const average = r._sum.total! / r._sum.samples!;
                const [good, poor] = limits[r.metric]!;
            return { id, cells: [r.metric, r.page, r._sum.samples, show(r.metric, average), show(r.metric, r._max.worst!), average <= good ? 'good' : average <= poor ? 'needs work' : 'poor'], actions: [] };
        });
        // At most four rows for each page of the app: all on one screen.
        await this.table(req, res, 'vitals', ['Metric', 'Page', 'Samples', 'Average', 'Worst', 'Rating'], [], 0, { rows: paginate(cells, cells.length, 1, Math.max(1, cells.length)) });
    }

    @Get('users')
    async users(@Query('q') rawQ: unknown, @Req() req: Request, @Res() res: Response) {
        const q = text(rawQ);
        const admins = select(req, 'admin', 'Admin', YES_NO);
        const verified = select(req, 'verified', 'Verified', YES_NO);
        const sort = sorting(req, { 'Last active': 'active', Created: 'created' }, '-created');
        const where = { ...(admins.value && { isAdmin: admins.value === 'yes' }), ...(verified.value && { emailVerifiedAt: verified.value === 'yes' ? { not: null } : null }), ...(q && { OR: [{ name: like(q) }, { email: like(q) }] }) };
        const order = sort.key === 'active' ? { lastActiveAt: { sort: sort.dir, nulls: 'last' as const } } : { createdAt: sort.dir };
        const users = await this.prisma.user.findMany({
            where,
            orderBy: [order, { id: 'desc' }],
            select: { id: true, name: true, email: true, emailVerifiedAt: true, isAdmin: true, lastActiveAt: true, createdAt: true },
            ...this.slice(req),
        });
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
            { filters: { q, selects: [admins, verified] }, sort },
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
