import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import { strFromU8, unzipSync } from 'fflate';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { encrypt, encryptBytes } from '../src/identity/crypto.js';
import { hashPassword } from '../src/identity/password.js';
import { exportData, grantConsent, revokeConsent } from '../src/identity/privacy.js';
import { detectSkills } from '../src/profile/skill-catalog.js';
import { type Claim, mergeSkills, suggestSearch } from '../src/profile/skills.js';
import { PrismaService } from '../src/shared/prisma.service.js';
import { files } from '../src/shared/storage.js';
import { browser, testApp } from './helpers.js';

const password = randomUUID();
let app: NestExpressApplication;
let prisma: PrismaService;
const clean = () => prisma.user.deleteMany({ where: { email: { endsWith: '@saber.invalid' } } });

beforeAll(async () => {
    app = await testApp();
    prisma = app.get(PrismaService);
});
beforeEach(clean);
afterAll(async () => {
    await clean();
    await app.close();
});

async function signedIn(name = 'eva') {
    const email = `${name}-${randomUUID()}@saber.invalid`;
    const user = await prisma.user.create({ data: { name, email, password: await hashPassword(password), emailVerifiedAt: new Date() } });
    const web = await browser(app);
    await web.get('/login');
    await web.send('post', '/login', { email, password });
    return { user, web };
}

/** A CV already read, without going through the upload. */
async function withCv(userId: number, text: string) {
    await grantConsent(prisma, userId, 'cv_processing');
    await files.put(`cv/${userId}/x`, Buffer.from(encryptBytes(Buffer.from(text))));
    await prisma.cvDocument.create({ data: { userId, path: `cv/${userId}/x`, originalName: encrypt('cv.pdf'), mimeType: 'application/pdf', size: 1, isPrimary: true, status: 'extracted', extractedText: encrypt(text) } });
}

const claim = (skill: string, source: string, more: Partial<Claim> = {}): Claim => ({ skill, name: skill, source, level: null, years: null, lastUsedYear: null, ...more });

describe('perfil de habilidades', () => {
    it('une las fuentes: manda el nivel declarado y cada fuente suma confianza', () => {
        const [php, go] = mergeSkills([claim('php', 'declared', { level: 5 }), claim('php', 'github', { level: 3, name: 'Php' }), claim('go', 'cv')]);
        expect(php).toMatchObject({ skill: 'php', name: 'php', level: 5, evidence_level: 3, level_gap: 2, confidence: 0.95, sources: ['declared', 'github'] });
        expect(go).toMatchObject({ level: null, confidence: 0.7, has_evidence: true });
    });

    it('propone una búsqueda con los roles deducidos y el salario anual', () => {
        const skills = mergeSkills([claim('php', 'declared', { level: 4 }), claim('vue', 'declared', { level: 4 }), claim('react', 'declared', { level: 1 })]);
        const base = { targetRoles: [], workModes: [], employmentTypes: [], salaryMin: 2000, salaryCurrency: 'EUR', salaryPeriod: 'month' };
        const search = suggestSearch(base, skills)!;
        expect(search).toMatchObject({ salary_min: 24000, salary_currency: 'EUR', edited: false });
        expect(search.roles).toContain('fullstack');
        expect(search.technologies).not.toContain('react');
        expect(suggestSearch({ ...base, salaryMin: null }, [])).toBeNull();
    });

    it('reconoce habilidades en un texto sin confundir palabras', () => {
        const found = Object.fromEntries(detectSkills('PHP y php. TypeScript, C#. Voy a la gala; phpunit no.'));
        expect(found.php).toBe(2);
        expect(found).toHaveProperty('typescript');
        expect(found).not.toHaveProperty('go');
    });
});

describe('analizar el CV y revisar', () => {
    it('propone, guarda solo lo elegido y arma la búsqueda', async () => {
        const { user, web } = await signedIn();
        await withCv(user.id, 'PHP, Laravel y TypeScript. PHP.');
        const started = await web.send('post', '/profile/imports/cv', {}, '/profile/skills');
        const url = started.headers.location;
        expect(url).toMatch(/^\/profile\/imports\/\d+$/);
        const review = (await web.get(url)).body.props.review;
        expect(review.data.skills.map((s: { skill: string }) => s.skill)).toContain('php');
        expect((await prisma.profileImport.findFirstOrThrow({ where: { userId: user.id } })).payload).not.toContain('php');

        const other = await signedIn('otra');
        expect((await other.web.get(url)).status).toBe(404);
        expect((await other.web.send('post', `${url}/confirm`, { skills: ['php'] })).status).toBe(404);

        await web.send('post', `${url}/confirm`, { skills: ['php'] }, url);
        expect(await prisma.userSkill.findMany({ where: { userId: user.id } })).toMatchObject([{ skill: 'php', source: 'cv' }]);
        const props = (await web.get('/profile/skills')).body.props;
        expect(props.skills).toMatchObject([{ skill: 'php', sources: ['cv'] }]);
        expect(props.sources.cv).toMatchObject({ skills_count: 1, consented: true, pending: null });
        expect(props.searchProfile).toMatchObject({ technologies: ['php'], technology_names: ['PHP'] });
        expect((await web.send('delete', url, {}, url)).status).toBe(409);

        const zip = unzipSync(await exportData(prisma, user.id));
        expect(JSON.parse(strFromU8(zip['data.json'])).sections.profile.imports[0].data.skills).toHaveLength(1);

        await revokeConsent(prisma, user.id, 'cv_processing');
        expect(await prisma.userSkill.count({ where: { userId: user.id } })).toBe(0);
        expect(await prisma.profileImport.count({ where: { userId: user.id } })).toBe(0);
        expect((await web.get('/profile/skills')).body.props.searchProfile).toBeNull();
    });

    it('con el consentimiento retirado no analiza, aunque el archivo no se haya podido borrar', async () => {
        const { user, web } = await signedIn();
        await withCv(user.id, 'PHP');
        await prisma.userSkill.create({ data: { userId: user.id, source: 'cv', skill: 'php', name: 'PHP' } });
        const spy = vi.spyOn(files, 'remove').mockRejectedValue(new Error('bucket caído'));
        await expect(revokeConsent(prisma, user.id, 'cv_processing')).rejects.toThrow('bucket');
        spy.mockRestore();
        expect(await prisma.userSkill.count({ where: { userId: user.id } })).toBe(0);
        await web.send('post', '/profile/imports/cv', {}, '/profile/skills');
        expect((await web.get('/profile/skills')).body.props.errors.cv).toBeTruthy();
        expect(await prisma.profileImport.count({ where: { userId: user.id } })).toBe(0);
    });

    it('ignora índices que no son números', async () => {
        const { user, web } = await signedIn();
        const row = await prisma.profileImport.create({ data: { userId: user.id, source: 'linkedin', status: 'pending_review', payload: encrypt(JSON.stringify({ skills: [], positions: ['a', 'b'] })) } });
        const res = await web.send('post', `/profile/imports/${row.id}/confirm`, { skills: [], items: { positions: [{ valueOf: 1, toString: 1 }, 1] } });
        expect(res.status).toBe(303);
    });

    it('avisa si no hay CV legible', async () => {
        const { web } = await signedIn();
        await web.send('post', '/profile/imports/cv', {}, '/profile/skills');
        expect((await web.get('/profile/skills')).body.props.errors.cv).toBeTruthy();
    });
});

describe('búsqueda', () => {
    it('lo editado a mano se respeta hasta pedir que se regenere', async () => {
        const { web } = await signedIn();
        const edited = { roles: ['backend'], technologies: ['js', 'JavaScript'], seniorities: [], work_modes: ['remote'], employment_types: [], salary_min: null, salary_currency: 'EUR' };
        await web.send('put', '/profile/search', edited, '/profile/skills');
        await web.send('put', '/onboarding/role', { target_roles: ['frontend'], seniority: 'mid', years_experience: 2 }, '/onboarding');
        const read = async () => (await web.get('/profile/skills')).body.props.searchProfile;
        expect(await read()).toMatchObject({ roles: ['backend'], technologies: ['javascript'], salary_currency: null, edited: true });
        await web.send('post', '/profile/search/regenerate', {}, '/profile/skills');
        expect(await read()).toMatchObject({ roles: ['frontend'], edited: false });
        await web.send('put', '/profile/search', { roles: ['nada'] }, '/profile/skills');
        expect((await web.get('/profile/skills')).body.props.errors.roles).toBeTruthy();
        expect((await web.send('delete', '/profile/sources/otra', {}, '/profile/skills')).status).toBe(404);
    });
});
