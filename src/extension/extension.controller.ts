// The browser extension: its tokens, and an API limited to what the person has approved.
import { Body, type CanActivate, Controller, Delete, type ExecutionContext, ForbiddenException, Get, HttpException, Injectable, NotFoundException, Param, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import { randomInt } from 'node:crypto';
import type { Request, Response } from 'express';
import { slug } from '../jobs/resource.js';
import { idOf } from '../applications/request.js';
import { renderResume, TEMPLATES, type Template } from '../applications/pdf.js';
import { resumeOf } from '../applications/packages.js';
import { decrypt, encrypt, sha256 } from '../identity/crypto.js';
import { invalid } from '../identity/forms.js';
import { SignedIn, Verified } from '../identity/guards.js';
import { hit } from '../identity/login-throttle.js';
import { InertiaService } from '../inertia/inertia.service.js';
import { reader } from '../profile/validate.js';
import { resolveLocale, trans } from '../shared/i18n.js';
import { PrismaService } from '../shared/prisma.service.js';
import { withUserLock } from '../shared/user-lock.js';
import { captureJob } from './capture.js';
import { draftAnswer, formFields } from './answers.js';

const PREFIX = 'mtx_';
const MAX_TOKENS = 5;
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

/** Stateless: the bearer token is the only credential, never the browser's cookie. */
@Injectable()
export class ExtensionToken implements CanActivate {
    constructor(private readonly prisma: PrismaService) {}

    async canActivate(context: ExecutionContext) {
        const req = context.switchToHttp().getRequest<Request>();
        // Before looking the token up, so guessing is slow too.
        if (hit(`extension-ip|${req.ip}`, 120, 60_000)) throw new HttpException('Too Many Requests', 429);
        const plain = /^Bearer (mtx_\S{1,100})$/.exec(req.get('Authorization') ?? '')?.[1];
        const token = plain ? await this.prisma.extensionToken.findUnique({ where: { tokenHash: sha256(plain) }, include: { user: true } }) : null;
        if (!token || !token.user.emailVerifiedAt) throw new HttpException(trans(resolveLocale(req), 'extension.invalid_token'), 401);
        if (hit(`extension|${token.userId}`, 60, 60_000)) throw new HttpException('Too Many Requests', 429);
        // One write a minute at most is enough to show "last used".
        if (!token.lastUsedAt || Date.now() - token.lastUsedAt.getTime() > 60_000) {
            await this.prisma.extensionToken.updateMany({ where: { id: token.id }, data: { lastUsedAt: new Date() } });
        }
        req.user = token.user;
        return true;
    }
}

const reply = (res: Response, body: object) => res.status(200).set('Cache-Control', 'private, no-store').json(body);

@Controller('api/extension')
@UseGuards(ExtensionToken)
export class ExtensionApiController {
    constructor(private readonly prisma: PrismaService) {}

    /** A missing, foreign or unapproved package looks the same: 404. */
    private async approved(raw: string, req: Request) {
        const row = await this.prisma.applicationPackage.findFirst({ where: { id: idOf(raw), userId: req.user!.id, status: 'approved' }, include: { job: true } });
        const resume = row && resumeOf(row.resume);
        if (!row || !resume) throw new NotFoundException();
        return { row, resume };
    }

    @Get('packages')
    async packages(@Req() req: Request, @Res() res: Response) {
        const rows = await this.prisma.applicationPackage.findMany({
            where: { userId: req.user!.id, status: 'approved' },
            include: { job: { select: { title: true, company: true, applyUrl: true } } },
            orderBy: [{ approvedAt: 'desc' }, { id: 'desc' }],
            take: 30,
        });
        const latest = new Map<number, (typeof rows)[number]>();
        for (const row of rows) if (!latest.has(row.jobListingId)) latest.set(row.jobListingId, row);
        reply(res, { packages: [...latest.values()].map((row) => ({ id: row.id, title: row.job.title, company: row.job.company, apply_url: row.job.applyUrl, approved_at: row.approvedAt?.toISOString() ?? null })) });
    }

    @Get('packages/:package/fields')
    async fields(@Param('package') raw: string, @Req() req: Request, @Res() res: Response) {
        const { row, resume } = await this.approved(raw, req);
        const profile = await this.prisma.profile.findUnique({ where: { userId: req.user!.id } });
        reply(res, { fields: formFields(resume, row.coverLetter ? decrypt(row.coverLetter) : null, profile) });
    }

    /** Saves the posting on the page the person is looking at (public data only) and tracks it as "saved". */
    @Post('jobs')
    async capture(@Body() body: unknown, @Req() req: Request, @Res() res: Response) {
        const userId = req.user!.id;
        if (hit(`capture|${userId}`, 30, 60 * 60_000)) throw new HttpException('Too Many Requests', 429);
        const form = reader(body, resolveLocale(req));
        const url = form.string('url', 2000, { required: true });
        const title = form.string('title', 300, { required: true });
        const company = form.string('company', 200, { required: true });
        const description = form.string('description', 30_000);
        const location = form.string('location', 300);
        const posted = form.string('posted_at', 40);
        if (!url || !title || !company || Object.keys(form.errors).length) return res.status(422).json({ message: Object.values(form.errors)[0], errors: form.errors });
        const job = await captureJob(this.prisma, userId, { url, title, company, description, location, posted });
        // Flagged postings are held for moderation and do not exist for users.
        if (!job || job.status === 'flagged') return res.status(422).json({ message: job ? 'This posting was held for review.' : 'The address is not a public web page.' });
        await this.prisma.application.upsert({
            where: { userId_jobListingId: { userId, jobListingId: job.id } },
            create: { userId, jobListingId: job.id, status: 'saved', statusChangedAt: new Date(), events: { create: { type: 'status_changed', status: 'saved', occurredAt: new Date() } } },
            update: {},
        });
        reply(res, { job_id: job.id, url: `${(process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '')}/jobs/${job.id}/${slug(job.title, job.company)}` });
    }

    @Post('packages/:package/answer')
    async answer(@Param('package') raw: string, @Body() body: unknown, @Req() req: Request, @Res() res: Response) {
        if (hit(`answer|${req.user!.id}`, 20, 60_000)) throw new HttpException('Too Many Requests', 429);
        const form = reader(body, resolveLocale(req));
        const question = form.string('question', 500, { required: true });
        if (question && question.length < 5) form.fail('question', 'min.string', { min: 5 });
        if (!question || question.length < 5) return res.status(422).json({ message: Object.values(form.errors)[0], errors: form.errors });
        const { row, resume } = await this.approved(raw, req);
        reply(res, await draftAnswer(this.prisma, req.user!.id, resume, row.job, question, row.language));
    }

    @Get('packages/:package/resume.pdf')
    async resume(@Param('package') raw: string, @Query('template') template: unknown, @Req() req: Request, @Res() res: Response) {
        const { row, resume } = await this.approved(raw, req);
        const pdf = await renderResume(resume, row.language, TEMPLATES.includes(template as Template) ? (template as Template) : 'classic');
        res.set({ 'Content-Type': 'application/pdf', 'Cache-Control': 'private, no-store' }).send(pdf);
    }
}

@Controller('settings/extension')
@UseGuards(SignedIn, Verified)
export class ExtensionSettingsController {
    constructor(
        private readonly inertia: InertiaService,
        private readonly prisma: PrismaService,
    ) {}

    @Get()
    async edit(@Req() req: Request, @Res() res: Response) {
        const tokens = await this.prisma.extensionToken.findMany({ where: { userId: req.user!.id }, orderBy: { id: 'asc' } });
        // Shown once, right after creating it.
        const newToken = req.session.extensionToken ? decrypt(req.session.extensionToken) : null;
        delete req.session.extensionToken;
        await this.inertia.render(req, res, 'settings/Extension', {
            tokens: tokens.map((t) => ({ id: t.id, name: t.name, last_used_at: t.lastUsedAt?.toISOString() ?? null, created_at: t.createdAt.toISOString() })),
            baseUrl: (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, ''),
            newToken,
            max: MAX_TOKENS,
        });
    }

    @Post()
    async store(@Body() body: unknown, @Req() req: Request, @Res() res: Response) {
        const userId = req.user!.id;
        const locale = resolveLocale(req);
        if (hit(`token|${userId}`, 10, 60_000)) return invalid(this.inertia, req, res, { name: trans(locale, 'http-statuses.429') });
        const form = reader(body, locale);
        const name = form.string('name', 60, { required: true });
        if (!name) return invalid(this.inertia, req, res, form.errors);
        const token = PREFIX + Array.from({ length: 40 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
        const created = await withUserLock(this.prisma, userId, async (tx) => {
            if ((await tx.extensionToken.count({ where: { userId } })) >= MAX_TOKENS) return false;
            await tx.extensionToken.create({ data: { userId, name, tokenHash: sha256(token) } });
            return true;
        });
        if (!created) return invalid(this.inertia, req, res, { name: trans(locale, 'extension.too_many', { max: MAX_TOKENS }) });
        req.session.extensionToken = encrypt(token);
        return this.inertia.redirectBack(req, res);
    }

    @Delete(':token')
    async destroy(@Param('token') raw: string, @Req() req: Request, @Res() res: Response) {
        const token = await this.prisma.extensionToken.findUnique({ where: { id: idOf(raw) } });
        if (!token) throw new NotFoundException();
        if (token.userId !== req.user!.id) throw new ForbiddenException();
        await this.prisma.extensionToken.deleteMany({ where: { id: token.id } });
        return this.inertia.redirectBack(req, res);
    }
}
