import { Body, Controller, Delete, Get, NotFoundException, Param, Patch, Post, Put, Query, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import multer from 'multer';
import { randomUUID } from 'node:crypto';
import { decrypt, decryptBytes, encrypt, encryptBytes } from '../identity/crypto.js';
import { invalid, throttled, toast } from '../identity/forms.js';
import { SignedIn, Verified } from '../identity/guards.js';
import { grantConsent } from '../identity/privacy.js';
import { InertiaService } from '../inertia/inertia.service.js';
import { jobOptions } from '../jobs/job-options.js';
import { COUNTRY_CODES } from '../ingest/countries.js';
import { resolveLocale, trans } from '../shared/i18n.js';
import { PrismaService } from '../shared/prisma.service.js';
import { files } from '../shared/storage.js';
import { withUserLock } from '../shared/user-lock.js';
import { cvText, cvType, PDF } from './cv.js';
import { CURRENCIES, DEALBREAKERS, LANGUAGE_LEVELS, MAX_CV_KILOBYTES, MAX_CVS, MAX_SKILLS, REGIONS, SALARY_PERIODS, STEPS } from './options.js';
import { normalizeSkill, skillLabels } from './skill-catalog.js';
import { refreshSearch } from './skills.js';
import { reader } from './validate.js';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_CV_KILOBYTES * 1024, files: 1, fields: 5, parts: 8 }, defParamCharset: 'utf8' }).single('file');
const receive = (req: Request, res: Response) => new Promise<unknown>((done) => upload(req, res, done));
const reload = (req: Request) => new Promise<boolean>((done) => req.session.reload((error) => done(!error)));

const countries = (locale: string) => {
    const names = new Intl.DisplayNames([locale], { type: 'region' });
    const collator = new Intl.Collator(locale);
    return Object.fromEntries(COUNTRY_CODES.map((code) => [code, names.of(code) ?? code]).sort((a, b) => collator.compare(a[1], b[1])));
};

@Controller()
@UseGuards(SignedIn, Verified)
export class ProfileController {
    constructor(
        private readonly inertia: InertiaService,
        private readonly prisma: PrismaService,
    ) {}

    @Get('profile')
    async edit(@Req() req: Request, @Res() res: Response) {
        const userId = req.user!.id;
        const profile = await this.prisma.profile.findUnique({ where: { userId } });
        const documents = await this.prisma.cvDocument.findMany({ where: { userId }, orderBy: { id: 'desc' }, omit: { path: true, extractedText: true } });
        await this.inertia.render(req, res, 'profile/Edit', {
            profile: {
                headline: profile?.headline ?? null,
                phone: profile?.phone ? decrypt(profile.phone) : null,
                country: profile?.country ?? null,
                city: profile?.city ?? null,
                github_username: profile?.githubUsername ?? null,
                linkedin_url: profile?.linkedinUrl ?? null,
                portfolio_url: profile?.portfolioUrl ?? null,
                languages: profile?.languages ?? [],
                salary_min: profile?.salaryMin ?? null,
                salary_currency: profile?.salaryCurrency ?? null,
                salary_period: profile?.salaryPeriod ?? null,
                work_modes: profile?.workModes ?? [],
                employment_types: profile?.employmentTypes ?? [],
            },
            cvDocuments: documents.map((document) => ({
                id: document.id,
                name: decrypt(document.originalName),
                size: document.size,
                type: document.mimeType === PDF ? 'pdf' : 'docx',
                status: document.status,
                is_primary: document.isPrimary,
                error: document.error,
                uploaded_at: document.createdAt.toISOString(),
            })),
            options: {
                countries: countries(resolveLocale(req)),
                currencies: CURRENCIES,
                languageLevels: LANGUAGE_LEVELS,
                salaryPeriods: SALARY_PERIODS,
                workModes: jobOptions.work_mode,
                employmentTypes: jobOptions.type,
                maxCvKilobytes: MAX_CV_KILOBYTES,
            },
        });
    }

    @Put('profile')
    async update(@Body() body: unknown, @Req() req: Request, @Res() res: Response) {
        const form = reader(body, resolveLocale(req));
        form.present('languages', 'work_modes', 'employment_types');
        const phone = form.string('phone', 30, { pattern: /^\+?[0-9 ().-]{6,30}$/ });
        const linkedinUrl = form.string('linkedin_url', 255, { pattern: /^https:\/\/([a-z]{2,3}\.)?linkedin\.com\//i });
        const portfolioUrl = form.string('portfolio_url', 255, { pattern: /^https:\/\/[^\s/]+\.[^\s/]+(\/\S*)?$/i });
        const salaryMin = form.number('salary_min', 0, 10_000_000);
        const data = {
            headline: form.string('headline', 120),
            phone: phone && encrypt(phone),
            country: form.choice('country', COUNTRY_CODES),
            city: form.string('city', 80),
            githubUsername: form.string('github_username', 39, { pattern: /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/ }),
            linkedinUrl,
            portfolioUrl,
            languages: form.languages(),
            salaryMin,
            salaryCurrency: form.choice('salary_currency', CURRENCIES, salaryMin !== null),
            salaryPeriod: form.choice('salary_period', SALARY_PERIODS, salaryMin !== null),
            workModes: form.choices('work_modes', jobOptions.work_mode),
            employmentTypes: form.choices('employment_types', jobOptions.type),
        };
        if (Object.keys(form.errors).length) return invalid(this.inertia, req, res, form.errors);

        const userId = req.user!.id;
        await this.prisma.profile.upsert({ where: { userId }, create: { userId, ...data }, update: data });
        await refreshSearch(this.prisma, userId);
        req.session.inertia = { flash: toast(req, 'profile.saved') };
        return this.inertia.redirect(res, '/profile');
    }

    @Post('profile/cv')
    async storeCv(@Req() req: Request, @Res() res: Response) {
        const userId = req.user!.id;
        // Before the body is read, so a flood costs little.
        if (await throttled(this.inertia, req, res, `uploads|${userId}`, 20, 'file', 3_600_000)) return;
        const locale = resolveLocale(req);
        const fail = (field: string, key: string, values: Record<string, string | number> = {}) =>
            invalid(this.inertia, req, res, { [field]: trans(locale, key, { attribute: field, ...values }) });

        const error = await receive(req, res);
        if (error) {
            const tooBig = (error as { code?: string }).code === 'LIMIT_FILE_SIZE';
            return fail('file', tooBig ? 'validation.max.file' : 'validation.uploaded', { max: MAX_CV_KILOBYTES });
        }
        // A file can take minutes to arrive: the session may have ended meanwhile, and must not be saved back.
        const version = req.user!.sessionVersion;
        const alive = (await reload(req)) && req.session.userId === userId && (await this.prisma.user.count({ where: { id: userId, sessionVersion: version } })) === 1;
        if (!alive) {
            (req as { session?: unknown }).session = undefined;
            return res.status(401).json({ message: 'Unauthenticated.' });
        }
        const file = req.file;
        if (!file) return fail('file', 'validation.required');
        if (!['1', 'true', 'on', 'yes'].includes(String(req.body?.consent))) return fail('consent', 'validation.accepted');
        const name = file.originalname.replace(/^.*[/\\]/, '').replaceAll('\0', '').slice(-255);
        const mimeType = cvType(file.buffer, name);
        if (!mimeType) return fail('file', 'profile.cv.invalid_file');
        if ((await this.prisma.cvDocument.count({ where: { userId } })) >= MAX_CVS) return fail('file', 'profile.cv.too_many', { max: MAX_CVS });

        await grantConsent(this.prisma, userId, 'cv_processing');
        const read = await cvText(file.buffer, mimeType).then(
            (text) => ({ status: 'extracted', extractedText: encrypt(text), extractedAt: new Date() }),
            (problem: Error) => ({ status: 'failed', error: problem.message.slice(0, 500) }),
        );
        const path = `cv/${userId}/${randomUUID()}`;
        await files.put(path, encryptBytes(file.buffer));
        // Reading took a while: the account, the consent and the limit are checked again under the lock.
        const saved = await withUserLock(this.prisma, userId, async (tx) => {
            const user = await tx.user.count({ where: { id: userId, sessionVersion: version } });
            const consent = await tx.consent.count({ where: { userId, purpose: 'cv_processing', revokedAt: null } });
            if (!user || !consent || (await tx.cvDocument.count({ where: { userId } })) >= MAX_CVS) return false;
            const isPrimary = (await tx.cvDocument.count({ where: { userId, isPrimary: true } })) === 0;
            await tx.cvDocument.create({ data: { userId, path, originalName: encrypt(name), mimeType, size: file.size, isPrimary, ...read } });
            return true;
        }).catch(async (problem) => {
            await files.remove([path]);
            throw problem;
        });
        if (!saved) {
            await files.remove([path]);
            return fail('file', 'http-statuses.409');
        }
        return this.inertia.redirectBack(req, res, { flash: toast(req, 'profile.cv.uploaded') });
    }

    @Get('profile/cv/:cv')
    async download(@Param('cv') id: string, @Req() req: Request, @Res() res: Response) {
        const document = await this.find(req, id);
        res.set({ 'Content-Type': document.mimeType, 'Cache-Control': 'private, no-store' });
        res.attachment(decrypt(document.originalName));
        res.type(document.mimeType).send(decryptBytes(await files.get(document.path)));
    }

    @Patch('profile/cv/:cv/primary')
    async primary(@Param('cv') id: string, @Req() req: Request, @Res() res: Response) {
        const { id: cv } = await this.find(req, id);
        const userId = req.user!.id;
        await withUserLock(this.prisma, userId, async (tx) => {
            if (!(await tx.cvDocument.count({ where: { userId, id: cv } }))) return;
            await tx.cvDocument.updateMany({ where: { userId }, data: { isPrimary: false } });
            await tx.cvDocument.updateMany({ where: { userId, id: cv }, data: { isPrimary: true } });
        });
        return this.inertia.redirectBack(req, res);
    }

    @Delete('profile/cv/:cv')
    async destroyCv(@Param('cv') id: string, @Req() req: Request, @Res() res: Response) {
        const document = await this.find(req, id);
        const userId = req.user!.id;
        // The file first: if the bucket fails, the row stays and deleting can be tried again.
        await files.remove([document.path]);
        await withUserLock(this.prisma, userId, async (tx) => {
            await tx.cvDocument.deleteMany({ where: { id: document.id, userId } });
            if (await tx.cvDocument.count({ where: { userId, isPrimary: true } })) return;
            const next = await tx.cvDocument.findFirst({ where: { userId }, orderBy: { id: 'desc' }, select: { id: true } });
            if (next) await tx.cvDocument.update({ where: { id: next.id }, data: { isPrimary: true } });
        });
        return this.inertia.redirectBack(req, res, { flash: toast(req, 'profile.cv.deleted') });
    }

    @Get('onboarding')
    async onboarding(@Query('step') wanted: unknown, @Req() req: Request, @Res() res: Response) {
        const userId = req.user!.id;
        const profile = await this.prisma.profile.findUnique({ where: { userId } });
        const skills = await this.prisma.userSkill.findMany({ where: { userId, source: 'declared' }, orderBy: { id: 'asc' } });
        await this.inertia.render(req, res, 'onboarding/Questionnaire', {
            step: typeof wanted === 'string' && STEPS.includes(wanted) ? wanted : 'role',
            steps: STEPS,
            completed: Boolean(profile?.onboardingCompletedAt),
            answers: {
                target_roles: profile?.targetRoles ?? [],
                seniority: profile?.seniority ?? null,
                years_experience: profile?.yearsExperience ?? null,
                skills: skills.map((s) => ({ name: s.name, level: s.level ?? 3, years: s.years?.toNumber() ?? null, last_used_year: s.lastUsedYear })),
                languages: profile?.languages ?? [],
                regions: profile?.regions ?? [],
                utc_offset_min: profile?.utcOffsetMin ?? null,
                utc_offset_max: profile?.utcOffsetMax ?? null,
                work_modes: profile?.workModes ?? [],
                employment_types: profile?.employmentTypes ?? [],
                salary_min: profile?.salaryMin ?? null,
                salary_currency: profile?.salaryCurrency ?? null,
                salary_period: profile?.salaryPeriod ?? null,
                dealbreakers: profile?.dealbreakers ?? [],
                dealbreaker_notes: profile?.dealbreakerNotes ?? null,
            },
            options: {
                roles: jobOptions.role,
                seniorities: jobOptions.seniority,
                skillSuggestions: skillLabels(),
                maxSkills: MAX_SKILLS,
                currentYear: new Date().getUTCFullYear(),
                languageLevels: LANGUAGE_LEVELS,
                regions: REGIONS,
                workModes: jobOptions.work_mode,
                employmentTypes: jobOptions.type,
                currencies: CURRENCIES,
                salaryPeriods: SALARY_PERIODS,
                dealbreakers: DEALBREAKERS,
            },
        });
    }

    @Put('onboarding/:step')
    async answer(@Param('step') step: string, @Body() body: unknown, @Req() req: Request, @Res() res: Response) {
        if (!STEPS.includes(step)) throw new NotFoundException();
        const userId = req.user!.id;
        const form = reader(body, resolveLocale(req));
        let data: Record<string, unknown> = {};
        const skills = new Map<string, { source: string; skill: string; name: string; level: number; years: number | null; lastUsedYear: number | null }>();

        const lists = { role: [], skills: ['skills'], languages: ['languages'], location: ['regions', 'work_modes', 'employment_types'], conditions: ['dealbreakers'] };
        form.present(...lists[step as keyof typeof lists]);

        if (step === 'role') {
            data = {
                targetRoles: form.choices('target_roles', jobOptions.role, { min: 1, max: 3 }),
                seniority: form.choice('seniority', jobOptions.seniority, true),
                yearsExperience: form.number('years_experience', 0, 50, { required: true }),
            };
        } else if (step === 'skills') {
            const count = form.rows('skills', MAX_SKILLS);
            for (let i = 0; i < count; i++) {
                const name = form.string(`skills.${i}.name`, 60, { required: true });
                const level = form.number(`skills.${i}.level`, 1, 5, { required: true });
                const years = form.number(`skills.${i}.years`, 0, 50, { integer: false });
                const lastUsedYear = form.number(`skills.${i}.last_used_year`, 1980, new Date().getUTCFullYear());
                const skill = name ? normalizeSkill(name) : null;
                if (skill && level) skills.set(skill.slug, { source: 'declared', skill: skill.slug, name: skill.label, level, years: years === null ? null : Math.round(years * 10) / 10, lastUsedYear });
            }
        } else if (step === 'languages') {
            data = { languages: form.languages() };
        } else if (step === 'location') {
            const min = form.number('utc_offset_min', -12, 14);
            const max = form.number('utc_offset_max', -12, 14);
            if (min !== null && max !== null && max < min) form.fail('utc_offset_max', 'gte.numeric', { value: min });
            data = {
                regions: form.choices('regions', REGIONS),
                utcOffsetMin: min,
                utcOffsetMax: max,
                workModes: form.choices('work_modes', jobOptions.work_mode),
                employmentTypes: form.choices('employment_types', jobOptions.type),
            };
        } else {
            const salaryMin = form.number('salary_min', 0, 10_000_000);
            const currency = form.choice('salary_currency', CURRENCIES, salaryMin !== null);
            const period = form.choice('salary_period', SALARY_PERIODS, salaryMin !== null);
            data = {
                salaryMin,
                salaryCurrency: salaryMin === null ? null : currency,
                salaryPeriod: salaryMin === null ? null : period,
                dealbreakers: form.choices('dealbreakers', DEALBREAKERS),
                dealbreakerNotes: form.string('dealbreaker_notes', 500),
            };
        }
        if (Object.keys(form.errors).length) return invalid(this.inertia, req, res, form.errors);

        const before = await this.prisma.profile.findUnique({ where: { userId }, select: { onboardingCompletedAt: true } });
        const next = STEPS[STEPS.indexOf(step) + 1];
        if (!next && !before?.onboardingCompletedAt) data.onboardingCompletedAt = new Date();
        await withUserLock(this.prisma, userId, async (tx) => {
            if (step === 'skills') {
                await tx.userSkill.deleteMany({ where: { userId, source: 'declared' } });
                await tx.userSkill.createMany({ data: [...skills.values()].map((row) => ({ userId, ...row })) });
            }
            await tx.profile.upsert({ where: { userId }, create: { userId, ...data }, update: data });
        });
        await refreshSearch(this.prisma, userId);
        if (next) return this.inertia.redirect(res, `/onboarding?step=${next}`);
        req.session.inertia = { flash: toast(req, before?.onboardingCompletedAt ? 'onboarding.saved' : 'onboarding.completed') };
        return this.inertia.redirect(res, '/profile/skills');
    }

    private async find(req: Request, raw: string) {
        const id = /^\d{1,9}$/.test(raw) ? Number(raw) : 0;
        const document = await this.prisma.cvDocument.findFirst({ where: { id, userId: req.user!.id } });
        if (!document) throw new NotFoundException();
        return document;
    }
}
