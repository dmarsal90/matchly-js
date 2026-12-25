import { aiAvailable } from '../ai/gateway.js';
import { Body, ConflictException, Controller, Delete, Get, NotFoundException, Param, Post, Put, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import type { Prisma } from '../generated/prisma/client.js';
import type { ProfileImport } from '../generated/prisma/client.js';
import { decrypt, encrypt } from '../identity/crypto.js';
import { invalid, throttled, toast } from '../identity/forms.js';
import { SignedIn, Verified } from '../identity/guards.js';
import { grantConsent } from '../identity/privacy.js';
import { enabledProviders } from '../identity/oauth.js';
import { InertiaService } from '../inertia/inertia.service.js';
import { jobOptions } from '../jobs/job-options.js';
import { resolveLocale, trans } from '../shared/i18n.js';
import { PrismaService } from '../shared/prisma.service.js';
import { withUserLock } from '../shared/user-lock.js';
import { looksPublic } from '../shared/public-url.js';
import { readFile } from './cv.js';
import { githubUsername } from './github.js';
import { startImport } from './imports.js';
import { type LinkedInArchive, mapExport } from './linkedin.js';
import { CURRENCIES, LANGUAGE_LEVELS, MAX_CV_KILOBYTES } from './options.js';
import { detectSkills, normalizeSkill, skillLabel, skillLabels } from './skill-catalog.js';
import { deleteSource, listingQuery, mergedSkills, refreshSearch, type SearchProfile, SOURCES, type Source, technologyNames } from './skills.js';
import { receive, stillSignedIn } from './upload.js';
import { reader } from './validate.js';

interface ImportedSkill {
    skill: string;
    name: string;
    level?: number | null;
    years?: number | null;
    last_used_year?: number | null;
    evidence?: Prisma.InputJsonValue | null;
}
type Payload = { skills?: ImportedSkill[] } & Record<string, unknown>;

const SECTIONS = ['positions', 'education', 'certifications', 'projects'];
const payloadOf = (row: ProfileImport): Payload => (row.payload ? (JSON.parse(decrypt(row.payload)) as Payload) : {});
const resource = (row: ProfileImport) => ({
    id: row.id,
    source: row.source,
    status: row.status,
    reference: row.reference,
    error: row.error,
    skills_count: payloadOf(row).skills?.length ?? 0,
    created_at: row.createdAt.toISOString(),
    confirmed_at: row.confirmedAt?.toISOString() ?? null,
});

@Controller('profile')
@UseGuards(SignedIn, Verified)
export class SkillsController {
    constructor(
        private readonly inertia: InertiaService,
        private readonly prisma: PrismaService,
    ) {}

    @Get('skills')
    async index(@Req() req: Request, @Res() res: Response) {
        const userId = req.user!.id;
        const profile = await this.prisma.profile.findUnique({ where: { userId } });
        const skills = await mergedSkills(this.prisma, userId);
        const imports = await this.prisma.profileImport.findMany({ where: { userId }, orderBy: { id: 'desc' } });
        const consents = await this.prisma.consent.findMany({ where: { userId, revokedAt: null } });
        const counts = await this.prisma.userSkill.groupBy({ by: ['source'], where: { userId }, _count: true });
        const github = await this.prisma.socialAccount.findFirst({ where: { userId, provider: 'github' } });
        const cv = await this.prisma.cvDocument.count({ where: { userId, isPrimary: true, status: 'extracted' } });
        const search = profile?.searchProfile as SearchProfile | null | undefined;
        const purpose: Record<string, string> = { cv: 'cv_processing', github: 'github_import', linkedin: 'linkedin_import', portfolio: 'portfolio_import' };

        await this.inertia.render(req, res, 'skills/Index', {
            skills,
            sources: Object.fromEntries(
                SOURCES.map((source) => {
                    const own = imports.filter((row) => row.source === source);
                    const confirmed = own.find((row) => row.status === 'confirmed');
                    const pending = own.find((row) => row.status !== 'confirmed');
                    return [
                        source,
                        {
                            skills_count: counts.find((row) => row.source === source)?._count ?? 0,
                            confirmed: confirmed ? resource(confirmed) : null,
                            pending: pending ? resource(pending) : null,
                            consented: !purpose[source] || consents.some((c) => c.purpose === purpose[source]),
                        },
                    ];
                }),
            ),
            onboardingCompleted: Boolean(profile?.onboardingCompletedAt),
            github: { linked_username: github?.nickname ?? null, suggested_username: profile?.githubUsername ?? github?.nickname ?? null, oauth_available: enabledProviders().includes('github') },
            portfolio: { suggested_url: profile?.portfolioUrl ?? null },
            cv: { ready: cv > 0 },
            searchProfile: search ? { ...search, technology_names: technologyNames(search, skills), listing_query: listingQuery(search) } : null,
            options: {
                roles: jobOptions.role,
                seniorities: jobOptions.seniority,
                workModes: jobOptions.work_mode,
                employmentTypes: jobOptions.type,
                currencies: CURRENCIES,
                skillSuggestions: skillLabels(),
                linkedinMaxKilobytes: MAX_CV_KILOBYTES,
                linkedinExportUrl: 'https://www.linkedin.com/mypreferences/d/download-my-data',
            },
        });
    }

    // With AI only when ticked and consented; otherwise the catalogue's skills, found by name.
    @Post('imports/cv')
    async analyzeCv(@Body() body: unknown, @Req() req: Request, @Res() res: Response) {
        const userId = req.user!.id;
        if (await throttled(this.inertia, req, res, `imports|${userId}`, 10, 'cv', 3_600_000)) return;
        const fail = (reason: string) => invalid(this.inertia, req, res, { cv: trans(resolveLocale(req), `skills.errors.${reason}`) });

        const asked = (body ?? {}) as { use_ai?: unknown; ai_consent?: unknown };
        const ticked = (value: unknown) => [true, 1, '1', 'on'].includes(value as boolean);
        if (ticked(asked.use_ai)) {
            if (!ticked(asked.ai_consent)) return invalid(this.inertia, req, res, { ai_consent: trans(resolveLocale(req), 'validation.accepted', { attribute: 'ai_consent' }) });
            const cv = await this.prisma.cvDocument.findFirst({ where: { userId, isPrimary: true, status: 'extracted' } });
            const consented = await this.prisma.consent.count({ where: { userId, purpose: 'cv_processing', revokedAt: null } });
            if (!cv?.extractedText || !consented) return fail('no_cv_text');
            await grantConsent(this.prisma, userId, 'ai_processing');
            if (await aiAvailable(this.prisma, userId)) {
                if (!(await startImport(this.prisma, userId, 'cv', String(cv.id)))) return invalid(this.inertia, req, res, { cv: trans(resolveLocale(req), 'skills.import.in_progress') });
                return this.inertia.redirectBack(req, res, { flash: toast(req, 'skills.sources.cv.started', 'info') });
            }
        }

        // Under the lock, so the CV read cannot be deleted or its consent withdrawn halfway.
        const found = await withUserLock(this.prisma, userId, async (tx) => {
            const consent = await tx.consent.count({ where: { userId, purpose: 'cv_processing', revokedAt: null } });
            const cv = consent ? await tx.cvDocument.findFirst({ where: { userId, isPrimary: true, status: 'extracted' } }) : null;
            if (!cv?.extractedText) return 'no_cv_text';
            const mentions = detectSkills(decrypt(cv.extractedText)).slice(0, 60);
            if (!mentions.length) return 'nothing_found';
            const skills = mentions.map(([skill, count]) => ({ skill, name: skillLabel(skill), level: null, years: null, last_used_year: null, evidence: { mentions: count } }));
            await tx.profileImport.deleteMany({ where: { userId, source: 'cv', status: { not: 'confirmed' } } });
            const payload = encrypt(JSON.stringify({ cv: { id: cv.id, name: decrypt(cv.originalName) }, skills }));
            return tx.profileImport.create({ data: { userId, source: 'cv', status: 'pending_review', reference: String(cv.id), payload } });
        });
        if (typeof found === 'string') return fail(found);
        return this.inertia.redirect(res, `/profile/imports/${found.id}`);
    }

    @Post('imports/linkedin')
    async linkedin(@Req() req: Request, @Res() res: Response) {
        const userId = req.user!.id;
        if (await throttled(this.inertia, req, res, `uploads|${userId}`, 20, 'file', 3_600_000)) return;
        const locale = resolveLocale(req);
        const fail = (field: string, key: string) => invalid(this.inertia, req, res, { [field]: trans(locale, key, { attribute: field, max: MAX_CV_KILOBYTES }) });

        const { gone, rule, consent, version, file } = await receive(this.prisma, req, res);
        if (gone) return res.status(401).json({ message: 'Unauthenticated.' });
        if (rule || !file) return fail('file', rule ?? 'validation.required');
        if (!consent) return fail('consent', 'validation.accepted');
        if (!/\.zip$/i.test(file.originalname) || file.buffer.subarray(0, 4).toString('latin1') !== 'PK\x03\x04') return fail('file', 'skills.errors.invalid_archive');

        await grantConsent(this.prisma, userId, 'linkedin_import');
        const archive = await readFile<LinkedInArchive>(file.buffer, 'linkedin').catch((problem: Error) => problem);
        // Reading can wait behind other files: a session closed meanwhile must not be saved back.
        if (!(await stillSignedIn(this.prisma, req, userId, version))) return res.status(401).json({ message: 'Unauthenticated.' });
        if (archive instanceof Error) {
            const unsafe = /unsafe_archive|too long|too much memory/.test(archive.message);
            return fail('file', `skills.errors.${unsafe ? 'unsafe_archive' : 'invalid_archive'}`);
        }
        if (!archive.names.length) return fail('file', 'skills.errors.not_a_linkedin_export');
        const data = mapExport(archive.files);
        if (!data.skills.length && !data.positions.length && !data.profile && !data.education.length) return fail('file', 'skills.errors.nothing_found');

        const payload = encrypt(JSON.stringify({ ...data, files: archive.names, skipped_files: archive.skipped }));
        const row = await withUserLock(this.prisma, userId, async (tx) => {
            const user = await tx.user.count({ where: { id: userId, sessionVersion: version } });
            const consented = await tx.consent.count({ where: { userId, purpose: 'linkedin_import', revokedAt: null } });
            if (!user || !consented) return null;
            await tx.profileImport.deleteMany({ where: { userId, source: 'linkedin', status: { not: 'confirmed' } } });
            return tx.profileImport.create({ data: { userId, source: 'linkedin', status: 'pending_review', payload } });
        });
        if (!row) return fail('file', 'http-statuses.409');
        return this.inertia.redirect(res, `/profile/imports/${row.id}`);
    }

    @Post('imports/github')
    async github(@Body() body: unknown, @Req() req: Request, @Res() res: Response) {
        const form = reader(body, resolveLocale(req));
        const input = form.string('username', 255, { required: true });
        const username = input && githubUsername(input);
        if (input && !username) form.errors.username = trans(resolveLocale(req), 'skills.github.invalid_username');
        return this.start(req, res, form, body, 'github', username ?? '', 'skills.github.started');
    }

    @Post('imports/portfolio')
    async portfolio(@Body() body: unknown, @Req() req: Request, @Res() res: Response) {
        const form = reader(body, resolveLocale(req));
        const url = form.string('url', 255, { required: true });
        if (url && !(url.toLowerCase().startsWith('https://') && looksPublic(url))) form.fail('url', 'url');
        return this.start(req, res, form, body, 'portfolio', url ?? '', 'skills.portfolio.started');
    }

    /** Consent, throttle and the "one at a time" rule shared by the imports read in the background. */
    private async start(req: Request, res: Response, form: ReturnType<typeof reader>, body: unknown, source: 'github' | 'portfolio', reference: string, message: string) {
        const userId = req.user!.id;
        const consent = (body as { consent?: unknown } | undefined)?.consent;
        if (![true, 1, '1', 'on'].includes(consent as boolean)) form.fail('consent', 'accepted');
        if (Object.keys(form.errors).length) return invalid(this.inertia, req, res, form.errors);
        if (await throttled(this.inertia, req, res, `imports|${userId}`, 10, 'import', 3_600_000)) return;

        // All accounts share the server's GitHub request allowance.
        if (source === 'github' && (await throttled(this.inertia, req, res, 'github-all', 15, 'import', 3_600_000))) return;

        await grantConsent(this.prisma, userId, `${source}_import`);
        // The "summarise with AI" box is its own consent.
        const summarize = (body as { ai_summary?: unknown } | undefined)?.ai_summary;
        if (source === 'github' && [true, 1, '1', 'on'].includes(summarize as boolean)) await grantConsent(this.prisma, userId, 'ai_processing');
        if (!(await startImport(this.prisma, userId, source, reference))) return invalid(this.inertia, req, res, { import: trans(resolveLocale(req), 'skills.import.in_progress') });
        return this.inertia.redirectBack(req, res, { flash: toast(req, message, 'info') });
    }

    @Get('imports/:import')
    async show(@Param('import') id: string, @Req() req: Request, @Res() res: Response) {
        const row = await this.find(req, id);
        if (row.status !== 'pending_review') return this.inertia.redirect(res, '/profile/skills');
        const profile = await this.prisma.profile.findUnique({ where: { userId: row.userId } });
        await this.inertia.render(req, res, 'skills/ReviewImport', {
            review: { id: row.id, source: row.source, reference: row.reference, created_at: row.createdAt.toISOString(), data: payloadOf(row) },
            currentHeadline: profile?.headline ?? null,
            languageLevels: LANGUAGE_LEVELS,
        });
    }

    @Post('imports/:import/confirm')
    async confirm(@Param('import') id: string, @Body() body: unknown, @Req() req: Request, @Res() res: Response) {
        const { id: importId, userId } = await this.find(req, id);
        const locale = resolveLocale(req);
        const form = reader(body, locale);
        const input = (body ?? {}) as { skills?: unknown; items?: Record<string, unknown> };
        form.present('skills');
        const count = form.rows('skills', 200);
        const chosen = new Set(Array.from({ length: count }, (_, i) => form.string(`skills.${i}`, 64, { required: true })));
        const headline = form.string('headline', 120);
        const languages = form.languages();
        const kept = (section: string): unknown[] => {
            const indexes = input.items?.[section];
            return Array.isArray(indexes) ? indexes.filter(Number.isInteger) : [];
        };
        if (Object.keys(form.errors).length) return invalid(this.inertia, req, res, form.errors);

        const done = await withUserLock(this.prisma, userId, async (tx) => {
            const row = await tx.profileImport.findFirst({ where: { id: importId, userId, status: 'pending_review' } });
            if (!row) return false;
            const source = row.source as Source;
            const payload = payloadOf(row);
            payload.skills = (payload.skills ?? []).filter((skill) => chosen.has(skill.skill));
            for (const section of SECTIONS) {
                const items = payload[section];
                if (Array.isArray(items)) payload[section] = items.filter((_, index) => kept(section).includes(index));
            }

            await tx.profileImport.deleteMany({ where: { userId, source, id: { not: row.id } } });
            await tx.userSkill.deleteMany({ where: { userId, source } });
            await tx.userSkill.createMany({
                data: payload.skills.map((skill) => ({
                    userId,
                    source,
                    skill: skill.skill,
                    name: skill.name,
                    level: skill.level ?? null,
                    years: skill.years ?? null,
                    lastUsedYear: skill.last_used_year ?? null,
                    evidence: skill.evidence ?? undefined,
                })),
                skipDuplicates: true,
            });
            await tx.profileImport.update({ where: { id: row.id }, data: { status: 'confirmed', confirmedAt: new Date(), payload: encrypt(JSON.stringify(payload)) } });

            const profile = (await tx.profile.findUnique({ where: { userId } })) ?? (await tx.profile.create({ data: { userId } }));
            const update: Prisma.ProfileUpdateInput = {};
            if (source === 'github' && !profile.githubUsername) update.githubUsername = row.reference?.slice(0, 39);
            if (source === 'portfolio' && !profile.portfolioUrl) update.portfolioUrl = row.reference;
            if (source === 'linkedin') {
                if (headline) update.headline = headline;
                const known = profile.languages as { code: string; level: string }[];
                update.languages = [...known, ...languages.filter((added) => !known.some((l) => l.code === added.code))];
            }
            await tx.profile.update({ where: { userId }, data: update });
            return true;
        });
        if (!done) return invalid(this.inertia, req, res, { import: trans(locale, 'skills.import.not_reviewable') });
        await refreshSearch(this.prisma, userId);
        req.session.inertia = { flash: toast(req, 'skills.import.confirmed') };
        return this.inertia.redirect(res, '/profile/skills');
    }

    @Delete('imports/:import')
    async discard(@Param('import') id: string, @Req() req: Request, @Res() res: Response) {
        const row = await this.find(req, id);
        const { count } = await withUserLock(this.prisma, row.userId, (tx) => tx.profileImport.deleteMany({ where: { id: row.id, status: { not: 'confirmed' } } }));
        if (!count) throw new ConflictException();
        req.session.inertia = { flash: toast(req, 'skills.import.discarded') };
        return this.inertia.redirect(res, '/profile/skills');
    }

    @Delete('sources/:source')
    async destroySource(@Param('source') source: string, @Req() req: Request, @Res() res: Response) {
        if (!SOURCES.includes(source as Source)) throw new NotFoundException();
        await deleteSource(this.prisma, req.user!.id, source as Source);
        const locale = resolveLocale(req);
        req.session.inertia = { flash: { toast: { type: 'success', message: trans(locale, 'skills.sources.deleted', { source: trans(locale, `skills.sources.${source}.title`) }) } } };
        return this.inertia.redirect(res, '/profile/skills');
    }

    @Put('search')
    async updateSearch(@Body() body: unknown, @Req() req: Request, @Res() res: Response) {
        const userId = req.user!.id;
        const form = reader(body, resolveLocale(req));
        form.present('roles', 'technologies', 'seniorities', 'work_modes', 'employment_types');
        const count = form.rows('technologies', 15);
        const technologies = Array.from({ length: count }, (_, i) => form.string(`technologies.${i}`, 60, { required: true }));
        const salaryMin = form.number('salary_min', 0, 10_000_000);
        const currency = form.choice('salary_currency', CURRENCIES, salaryMin !== null);
        const search: SearchProfile = {
            roles: form.choices('roles', jobOptions.role, { max: 5 }),
            technologies: [...new Set(technologies.flatMap((name) => normalizeSkill(name ?? '')?.slug ?? []))],
            seniorities: form.choices('seniorities', jobOptions.seniority),
            work_modes: form.choices('work_modes', jobOptions.work_mode),
            employment_types: form.choices('employment_types', jobOptions.type),
            salary_min: salaryMin,
            salary_currency: salaryMin === null ? null : currency,
            edited: true,
        };
        if (Object.keys(form.errors).length) return invalid(this.inertia, req, res, form.errors);

        const searchProfile = search as unknown as Prisma.InputJsonObject;
        await withUserLock(this.prisma, userId, (tx) => tx.profile.upsert({ where: { userId }, create: { userId, searchProfile }, update: { searchProfile } }));
        return this.inertia.redirectBack(req, res, { flash: toast(req, 'skills.search_profile.saved') });
    }

    @Post('search/regenerate')
    async regenerate(@Req() req: Request, @Res() res: Response) {
        await refreshSearch(this.prisma, req.user!.id, true);
        return this.inertia.redirectBack(req, res, { flash: toast(req, 'skills.search_profile.regenerated') });
    }

    private async find(req: Request, raw: string) {
        const id = /^\d{1,9}$/.test(raw) ? Number(raw) : 0;
        const row = await this.prisma.profileImport.findFirst({ where: { id, userId: req.user!.id } });
        if (!row) throw new NotFoundException();
        return row;
    }
}
