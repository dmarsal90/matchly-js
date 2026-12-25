import { Body, Controller, Delete, Get, HttpException, NotFoundException, Param, Post, Put, Query, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { aiAvailable } from '../ai/gateway.js';
import { decrypt } from '../identity/crypto.js';
import { invalid, toast } from '../identity/forms.js';
import { hit } from '../identity/login-throttle.js';
import { SignedIn, Verified } from '../identity/guards.js';
import { InertiaService } from '../inertia/inertia.service.js';
import { requirementsOf } from '../matching/matches.js';
import type { MatchResult } from '../matching/scorer.js';
import { grantConsent } from '../identity/privacy.js';
import { reader } from '../profile/validate.js';
import { resolveLocale, trans } from '../shared/i18n.js';
import { PrismaService } from '../shared/prisma.service.js';
import { slug } from '../jobs/resource.js';
import { withUserLock } from '../shared/user-lock.js';
import { suggestedCompanies } from './companies.js';
import { renderResume, TEMPLATES, type Template } from './pdf.js';
import { editPackage, failStale, generateLater, resumeOf, warningsOf } from './packages.js';
import { buildResume } from './resume.js';
import { pastApplying } from './status.js';
import { LENGTHS, scoreResume, spontaneousLetter, TONES } from './writer.js';

const idOf = (raw: string) => (/^\d{1,9}$/.test(raw) ? Number(raw) : 0);
const ticked = (value: unknown) => [true, 1, '1', 'on'].includes(value as boolean);
const HOUR = 3_600_000;

@Controller()
@UseGuards(SignedIn, Verified)
export class PackagesController {
    constructor(
        private readonly inertia: InertiaService,
        private readonly prisma: PrismaService,
    ) {}

    private async own(raw: string, userId: number) {
        const row = await this.prisma.applicationPackage.findFirst({ where: { id: idOf(raw), userId } });
        if (!row) throw new NotFoundException();
        return row;
    }

    private consented = async (userId: number) => (await this.prisma.consent.count({ where: { userId, purpose: 'ai_processing', revokedAt: null } })) > 0;

    private async limited(req: Request, res: Response, key: string, max: number, windowMs: number): Promise<boolean> {
        const seconds = hit(key, max, windowMs);
        if (!seconds) return false;
        await this.inertia.redirectBack(req, res, { flash: { toast: { type: 'error', message: trans(resolveLocale(req), 'auth.throttle', { seconds }) } } });
        return true;
    }

    /** One shared allowance for everything that writes documents. */
    private busy = (req: Request, res: Response) => this.limited(req, res, `quick-apply|${req.user!.id}`, 20, HOUR);

    /** Whether the model was asked for, with the consent the box gives; null when the answer was already sent. */
    private async wantsAi(body: unknown, req: Request, res: Response): Promise<boolean | null> {
        const asked = (body ?? {}) as { use_ai?: unknown; ai_consent?: unknown };
        if (!ticked(asked.use_ai)) return false;
        const userId = req.user!.id;
        if (!(await this.consented(userId))) {
            if (!ticked(asked.ai_consent)) {
                await invalid(this.inertia, req, res, { ai_consent: trans(resolveLocale(req), 'validation.accepted', { attribute: 'ai_consent' }) });
                return null;
            }
            await grantConsent(this.prisma, userId, 'ai_processing');
        }
        return true;
    }

    @Post('jobs/:job/quick-apply')
    async start(@Param('job') raw: string, @Body() body: unknown, @Req() req: Request, @Res() res: Response) {
        const userId = req.user!.id;
        const job = await this.prisma.jobListing.findUnique({ where: { id: idOf(raw) }, select: { id: true, status: true } });
        if (!job || (job.status === 'flagged' && !req.user!.isAdmin)) throw new NotFoundException();
        if (job.status !== 'open' && job.status !== 'flagged') throw new HttpException('Gone', 410);
        if (await this.busy(req, res)) return;
        const locale = resolveLocale(req);
        const form = reader(body, locale);
        const tone = form.choice('tone', TONES, true);
        const length = form.choice('length', Object.keys(LENGTHS), true);
        if (Object.keys(form.errors).length || !tone || !length) return invalid(this.inertia, req, res, form.errors);
        const useAi = await this.wantsAi(body, req, res);
        if (useAi === null) return;

        const row = await withUserLock(this.prisma, userId, async (tx) => {
            const application = await tx.application.findUnique({ where: { userId_jobListingId: { userId, jobListingId: job.id } } });
            if (!application || application.status === 'saved') {
                const now = new Date();
                const data = { status: 'prepared', statusChangedAt: now, events: { create: { type: 'status_changed', status: 'prepared', occurredAt: now } } };
                if (application) await tx.application.update({ where: { id: application.id }, data });
                else await tx.application.create({ data: { userId, jobListingId: job.id, ...data } });
            }
            return tx.applicationPackage.create({ data: { userId, jobListingId: job.id, status: 'generating', language: locale, tone, length, useAi } });
        });
        generateLater(this.prisma, row.id, useAi);
        req.session.inertia = { flash: toast(req, 'quick_apply.started', 'info') };
        return this.inertia.redirect(res, `/applications/packages/${row.id}`);
    }

    @Get('applications/packages/:package')
    async show(@Param('package') raw: string, @Req() req: Request, @Res() res: Response) {
        const userId = req.user!.id;
        await failStale(this.prisma, idOf(raw), userId);
        const row = await this.own(raw, userId);
        const [job, match, history] = await Promise.all([
            this.prisma.jobListing.findUniqueOrThrow({ where: { id: row.jobListingId } }),
            this.prisma.jobMatch.findUnique({ where: { userId_jobListingId: { userId, jobListingId: row.jobListingId } } }),
            this.prisma.applicationPackage.findMany({ where: { userId, jobListingId: row.jobListingId, id: { not: row.id } }, orderBy: { id: 'desc' }, take: 20 }),
        ]);
        const resume = resumeOf(row.resume);
        let ats = null;
        if (resume) {
            const keys = warningsOf(row).map((warning) => warning.key);
            const readable = keys.includes('ats_unreadable') ? false : keys.includes('ats_missing') ? null : true;
            const needed = await requirementsOf(this.prisma, job);
            const master = resumeOf(row.masterResume);
            ats = { ...scoreResume(resume, needed, readable), before: master ? scoreResume(master, needed, readable).score : null };
        }
        await this.inertia.render(req, res, 'applications/Package', {
            package: {
                id: row.id,
                status: row.status,
                language: row.language,
                tone: row.tone,
                length: row.length,
                cover_letter: row.coverLetter && decrypt(row.coverLetter),
                resume,
                master_resume: resumeOf(row.masterResume),
                letter_source: row.letterSource,
                resume_source: row.resumeSource,
                warnings: warningsOf(row),
                error: row.error,
                approved_at: row.approvedAt?.toISOString() ?? null,
                created_at: row.createdAt.toISOString(),
            },
            ats,
            job: { id: job.id, slug: slug(job.title, job.company), title: job.title, company: job.company, apply_url: job.applyUrl, is_open: job.status === 'open' },
            missingKeywords: ((match?.result as unknown as MatchResult | undefined)?.missing_skills ?? []).filter((s) => s.required).map((s) => s.name),
            history: history.map((item) => ({ id: item.id, status: item.status, created_at: item.createdAt.toISOString() })),
        });
    }

    @Put('applications/packages/:package')
    async update(@Param('package') raw: string, @Body() body: unknown, @Req() req: Request, @Res() res: Response) {
        const row = await this.own(raw, req.user!.id);
        if (await this.limited(req, res, `edit|${req.user!.id}`, 30, 60_000)) return;
        const locale = resolveLocale(req);
        if (!['draft', 'approved'].includes(row.status)) return invalid(this.inertia, req, res, { package: trans(locale, 'quick_apply.not_editable') });
        const given = (body ?? {}) as { resume?: unknown };
        const resume = given.resume !== null && typeof given.resume === 'object' && !Array.isArray(given.resume) ? (given.resume as Record<string, unknown>) : null;
        const form = reader(body, locale);
        const letter = form.string('cover_letter', 8000);
        if (resume) {
            form.string('resume.summary', 1200);
            for (let i = 0, n = form.rows('resume.skills', 40); i < n; i++) form.string(`resume.skills.${i}`, 60);
            for (let i = 0, n = form.rows('resume.experience', 20); i < n; i++) {
                for (let j = 0, m = form.rows(`resume.experience.${i}.bullets`, 10); j < m; j++) form.string(`resume.experience.${i}.bullets.${j}`, 400);
            }
        }
        if (Object.keys(form.errors).length) return invalid(this.inertia, req, res, form.errors);
        await editPackage(this.prisma, row, letter, resume);
        return this.inertia.redirectBack(req, res, { flash: toast(req, 'quick_apply.package.saved') });
    }

    @Post('applications/packages/:package/approve')
    async approve(@Param('package') raw: string, @Req() req: Request, @Res() res: Response) {
        const row = await this.own(raw, req.user!.id);
        const { count } = await this.prisma.applicationPackage.updateMany({ where: { id: row.id, status: 'draft' }, data: { status: 'approved', approvedAt: new Date() } });
        if (!count) return invalid(this.inertia, req, res, { package: trans(resolveLocale(req), 'quick_apply.not_approvable') });
        return this.inertia.redirectBack(req, res, { flash: toast(req, 'quick_apply.package.approved') });
    }

    @Post('applications/packages/:package/applied')
    async applied(@Param('package') raw: string, @Req() req: Request, @Res() res: Response) {
        const userId = req.user!.id;
        const row = await this.own(raw, userId);
        await withUserLock(this.prisma, userId, async (tx) => {
            const key = { userId, jobListingId: row.jobListingId };
            const application = await tx.application.findUnique({ where: { userId_jobListingId: key } });
            if (application && pastApplying(application.status)) return;
            const now = new Date();
            const data = { status: 'applied', statusChangedAt: now, appliedAt: application?.appliedAt ?? now, events: { create: { type: 'status_changed', status: 'applied', occurredAt: now } } };
            if (application) await tx.application.update({ where: { id: application.id }, data });
            else await tx.application.create({ data: { ...key, ...data } });
        });
        return this.inertia.redirectBack(req, res, { flash: toast(req, 'quick_apply.package.marked_applied') });
    }

    @Post('applications/packages/:package/retry')
    async retry(@Param('package') raw: string, @Req() req: Request, @Res() res: Response) {
        const userId = req.user!.id;
        const row = await this.own(raw, userId);
        if (await this.busy(req, res)) return;
        const { count } = await this.prisma.applicationPackage.updateMany({ where: { id: row.id, status: 'failed' }, data: { status: 'generating', error: null } });
        if (!count) throw new HttpException('Conflict', 409);
        generateLater(this.prisma, row.id, row.useAi);
        return this.inertia.redirectBack(req, res);
    }

    @Delete('applications/packages/:package')
    async destroy(@Param('package') raw: string, @Req() req: Request, @Res() res: Response) {
        const row = await this.own(raw, req.user!.id);
        await this.prisma.applicationPackage.deleteMany({ where: { id: row.id } });
        req.session.inertia = { flash: toast(req, 'quick_apply.package.deleted') };
        return this.inertia.redirect(res, '/applications');
    }

    private async file(res: Response, row: { resume: string | null; jobListingId: number }, extension: string, body: string | Buffer, inline = false) {
        const job = await this.prisma.jobListing.findUniqueOrThrow({ where: { id: row.jobListingId }, select: { company: true } });
        const name = slug(resumeOf(row.resume)?.contact.name || 'cv', '') || 'cv';
        res.set({
            'Content-Type': extension === 'pdf' ? 'application/pdf' : 'text/plain; charset=UTF-8',
            'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${name}-${slug(job.company, '') || 'job'}.${extension}"`,
            'Cache-Control': 'private, no-store',
            // The browser's PDF viewer counts as a plugin, which the site-wide policy forbids.
            'Content-Security-Policy': "frame-ancestors 'self'",
        });
        res.send(body);
    }

    @Get('applications/packages/:package/letter.txt')
    async letter(@Param('package') raw: string, @Req() req: Request, @Res() res: Response) {
        const row = await this.own(raw, req.user!.id);
        if (row.coverLetter === null) throw new NotFoundException();
        await this.file(res, row, 'txt', decrypt(row.coverLetter));
    }

    @Get('applications/packages/:package/resume-preview.pdf')
    async preview(@Param('package') raw: string, @Query('template') template: unknown, @Req() req: Request, @Res() res: Response) {
        await this.pdf(raw, template, req, res, false);
    }

    @Get('applications/packages/:package/resume.pdf')
    async download(@Param('package') raw: string, @Query('template') template: unknown, @Req() req: Request, @Res() res: Response) {
        await this.pdf(raw, template, req, res, true);
    }

    private async pdf(raw: string, template: unknown, req: Request, res: Response, download: boolean) {
        const userId = req.user!.id;
        const row = await this.own(raw, userId);
        if (hit(`pdf|${userId}|${download}`, download ? 30 : 60, 60_000)) throw new HttpException('Too Many Requests', 429);
        // Only what the person approved leaves as a file.
        if (download && row.status !== 'approved') throw new HttpException('Forbidden', 403);
        const resume = resumeOf(row.resume);
        if (!resume) throw new NotFoundException();
        const chosen = TEMPLATES.includes(template as Template) ? (template as Template) : 'classic';
        await this.file(res, row, 'pdf', await renderResume(resume, row.language, chosen), !download);
    }

    @Get('spontaneous')
    async spontaneous(@Req() req: Request, @Res() res: Response) {
        const userId = req.user!.id;
        await this.inertia.render(req, res, 'applications/Spontaneous', {
            companies: await suggestedCompanies(this.prisma, userId),
            ai: { ai_available: await aiAvailable(this.prisma, userId), ai_consented: await this.consented(userId) },
        });
    }

    @Post('spontaneous/letter')
    async write(@Body() body: unknown, @Req() req: Request, @Res() res: Response) {
        const userId = req.user!.id;
        if (await this.busy(req, res)) return;
        const locale = resolveLocale(req);
        const form = reader(body, locale);
        const name = form.string('company', 255, { required: true });
        if (Object.keys(form.errors).length || !name) return invalid(this.inertia, req, res, form.errors);
        const company = (await suggestedCompanies(this.prisma, userId)).find((item) => item.company === name);
        if (!company) throw new NotFoundException();
        const useAi = await this.wantsAi(body, req, res);
        if (useAi === null) return;
        const language = req.user!.locale ?? locale;
        const profile = await this.prisma.profile.findUnique({ where: { userId } });
        const letter = await spontaneousLetter(this.prisma, userId, await buildResume(this.prisma, userId, language), company.company, company.skills, language, profile?.yearsExperience ?? null, useAi);
        return this.inertia.redirectBack(req, res, {
            flash: {
                ...(letter.aiError && { toast: { type: 'info', message: trans(locale, 'interview_prep.practice.ai_unavailable', { reason: trans(locale, `ai.errors.${letter.aiError}`) }) } }),
                letter: { company: company.company, text: letter.text, warnings: letter.warnings.map((warning) => trans(locale, `quick_apply.warnings.${warning.key}`, warning.params)) },
            },
        });
    }
}
