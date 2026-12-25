import type { NestExpressApplication } from '@nestjs/platform-express';
import { unzipSync } from 'fflate';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hashPassword } from '../src/identity/password.js';
import { deleteAccount, exportData, revokeConsent } from '../src/identity/privacy.js';
import { matchingIdle, scoreEveryone } from '../src/matching/matches.js';
import { jobOptions } from '../src/jobs/job-options.js';
import { ROLE_CATEGORY } from '../src/matching/scorer.js';
import { inRegion } from '../src/matching/regions.js';
import { extractRequirements, type Job } from '../src/matching/requirements.js';
import { PrismaService } from '../src/shared/prisma.service.js';
import { browser, testApp } from './helpers.js';

const password = randomUUID();
let app: NestExpressApplication;
let prisma: PrismaService;
let sourceId: number;
const clean = async () => {
    await prisma.user.deleteMany({ where: { email: { endsWith: '@encaje.invalid' } } });
    await prisma.source.deleteMany({ where: { key: 'encaje' } });
};

const description = `<p>We are hiring. You will work with our team.</p><ul>
<li>5+ years of experience with PHP and Laravel</li><li>Vue is a plus</li>
<li>Fluent English</li><li>Please include a cover letter. Candidates must be based in the EU.</li></ul>`;
const listing = (externalId: string, data: object = {}) => ({
    sourceId,
    externalId,
    title: 'Backend developer',
    company: 'Ejemplo',
    description,
    applyUrl: `https://example.com/${externalId}`,
    role: 'backend',
    category: 'software',
    allowedRegions: ['EU'],
    sortAt: new Date(),
    ...data,
});

beforeAll(async () => {
    app = await testApp();
    prisma = app.get(PrismaService);
    await clean();
    sourceId = (await prisma.source.create({ data: { key: 'encaje', name: 'Encaje', homepageUrl: 'https://example.com' } })).id;
    await prisma.jobListing.createMany({
        data: [
            listing('php', { tags: ['php'], salaryCurrency: 'EUR', salaryAnnualMax: 60_000 }),
            listing('go', { title: 'Go developer', description: '<p>Go and Kubernetes required.</p>', role: 'devops', category: 'devops' }),
            listing('presencial', { title: 'Oficina', workMode: 'onsite', description: '<p>PHP</p>' }),
        ],
    });
});
afterAll(async () => {
    await clean();
    await app.close();
});

async function signedIn() {
    const email = `ana-${randomUUID()}@encaje.invalid`;
    const user = await prisma.user.create({ data: { name: 'Ana', email, password: await hashPassword(password), emailVerifiedAt: new Date() } });
    const web = await browser(app);
    await web.get('/login');
    await web.send('post', '/login', { email, password });
    return { user, web };
}

describe('compatibilidad', () => {
    it('lee de la oferta lo que pide, sin atascarse con texto hostil', () => {
        const job = { title: 'Dev', description, tags: [], allowedRegions: ['EU'], seniority: null, remoteScope: null } as unknown as Job;
        const found = extractRequirements(job);
        expect(found.required_skills.map((s) => [s.skill, s.min_years])).toEqual(expect.arrayContaining([['php', 5], ['laravel', 5]]));
        expect(found.nice_to_have_skills.map((s) => s.skill)).toContain('vue');
        expect(found.languages).toEqual([{ code: 'en', level: 'C1', required: true }]);
        expect(found).toMatchObject({ min_years_experience: 5, language: 'en', location: { exclusive: true, regions: ['EU'] }, asks_for: { cover_letter: true, github: false } });

        const started = Date.now();
        for (const hostile of ['<'.repeat(100_000), '\n '.repeat(50_000), 'php 1 years '.repeat(20_000), 'degree in A'.repeat(20_000)]) extractRequirements({ ...job, description: hostile });
        expect(Date.now() - started).toBeLessThan(8000);
        expect([inRegion('EMEA', 'es'), inRegion('LATAM', 'ES')]).toEqual([true, false]);
    });

    it('puntúa las ofertas al añadir una habilidad y las muestra', async () => {
        const { user, web } = await signedIn();
        expect((await web.get('/jobs?source=encaje')).body.props.viewer.has_matches).toBe(false);

        await prisma.profile.create({ data: { userId: user.id, country: 'ES', targetRoles: ['backend'], dealbreakers: ['remote_only'], yearsExperience: 6 } });
        await web.send('put', '/onboarding/skills', { skills: [{ name: 'PHP', level: 4 }] }, '/onboarding');
        await matchingIdle();

        const list = (await web.get('/jobs?source=encaje&tab=recommended')).body.props;
        expect(list.viewer).toMatchObject({ has_matches: true, search_query: { role: 'backend' } });
        expect(list.jobs.data.map((j: { title: string }) => j.title)).toEqual(['Backend developer', 'Go developer']);
        expect(list.jobs.data[0].match).toMatchObject({ eligible: true });
        expect(list.ineligible.reasons.remote_only).toBeGreaterThanOrEqual(1); // counts every source
        expect((await web.get('/jobs?source=encaje&tab=recommended&ineligible=1&work_mode=onsite')).body.props.jobs.data).toHaveLength(1);
        expect((await web.get(`/jobs?source=encaje&min_score=${list.jobs.data[0].match.score}`)).body.props.jobs.data).toHaveLength(1);

        const show = (await web.get(`/jobs/${list.jobs.data[0].id}`)).body.props;
        expect(show.match.matched_skills[0]).toMatchObject({ skill: 'php', evidenced: false });
        expect(show.match.verdict.recommendation).toMatch(/apply|caution/);
        expect(show.requirements.min_years_experience).toBe(5);

        const market = (await web.get('/market')).body;
        expect(market.component).toBe('market/Index');
        expect(market.props.skills[0]).toMatchObject({ skill: 'php', own: true });

        const data = JSON.parse(Buffer.from(unzipSync(await exportData(prisma, user.id))['data.json']).toString());
        expect(data.sections.matches.scores.length).toBeGreaterThanOrEqual(2);

        expect(await scoreEveryone(prisma)).toBeGreaterThanOrEqual(1);
        await deleteAccount(prisma, user);
        expect(await prisma.jobMatch.count({ where: { userId: user.id } })).toBe(0);
    });

    it('cada rol tiene su familia', () => {
        expect(jobOptions.role.filter((role) => !ROLE_CATEGORY[role])).toEqual([]);
    });

    it('retirar un consentimiento borra las puntuaciones, y la ficha puntúa sola', async () => {
        const { user, web } = await signedIn();
        await prisma.userSkill.create({ data: { userId: user.id, source: 'github', skill: 'php', name: 'PHP', level: 3 } });
        await prisma.consent.create({ data: { userId: user.id, purpose: 'github_import', policyVersion: 'x', grantedAt: new Date() } });
        const job = await prisma.jobListing.findFirstOrThrow({ where: { sourceId, externalId: 'php' } });
        expect((await web.get(`/jobs/${job.id}`)).body.props.match.matched_skills[0]).toMatchObject({ skill: 'php' });

        await revokeConsent(prisma, user.id, 'github_import');
        expect(await prisma.jobMatch.count({ where: { userId: user.id } })).toBe(0);
    });

    it('sin sesión no hay pestaña de recomendadas ni mercado', async () => {
        const web = await browser(app);
        const props = (await web.get('/jobs?source=encaje&tab=recommended&sort=match')).body.props;
        expect(props.filters).toMatchObject({ tab: null, sort: 'newest' });
        expect((await web.get('/market')).headers.location).toBe('/login');
    });
});
