import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import { extractText, getDocumentProxy } from 'unpdf';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { packagesIdle } from '../src/applications/packages.js';
import { cleanResume } from '../src/applications/resume.js';
import type { Requirements } from '../src/matching/requirements.js';
import { letterWarnings, tailorResume, templateLetter } from '../src/applications/writer.js';
import { encrypt } from '../src/identity/crypto.js';
import { hashPassword } from '../src/identity/password.js';
import { PrismaService } from '../src/shared/prisma.service.js';
import { browser, testApp } from './helpers.js';

const password = randomUUID();
let app: NestExpressApplication;
let prisma: PrismaService;
let jobId: number;
const clean = async () => {
    await prisma.user.deleteMany({ where: { email: { endsWith: '@paquete.invalid' } } });
    await prisma.source.deleteMany({ where: { key: 'paquete' } });
};

beforeAll(async () => {
    app = await testApp();
    prisma = app.get(PrismaService);
    await clean();
    const source = await prisma.source.create({ data: { key: 'paquete', name: 'Paquete', homepageUrl: 'https://example.com' } });
    jobId = (await prisma.jobListing.create({ data: { sourceId: source.id, externalId: '1', title: 'Backend developer', company: 'Acme', description: '<p>We need PHP and Kubernetes.</p>', applyUrl: 'https://example.com/1', tags: ['php'] } })).id;
});
afterAll(async () => {
    await clean();
    await app.close();
});

async function signedIn() {
    const email = `eva-${randomUUID()}@paquete.invalid`;
    const user = await prisma.user.create({ data: { name: 'Eva Ruiz', email, locale: 'es', password: await hashPassword(password), emailVerifiedAt: new Date() } });
    await prisma.profile.create({ data: { userId: user.id, headline: 'Backend developer', yearsExperience: 4 } });
    await prisma.userSkill.create({ data: { userId: user.id, skill: 'php', name: 'PHP', source: 'declared' } });
    const positions = [{ title: 'PHP developer', company: 'Tienda', description: 'Maintained the shop. Built the API with PHP.', started_on: '2020', finished_on: null }];
    await prisma.profileImport.create({ data: { userId: user.id, source: 'linkedin', status: 'confirmed', payload: encrypt(JSON.stringify({ positions })) } });
    const web = await browser(app);
    await web.get('/login');
    await web.send('post', '/login', { email, password });
    return { user, web };
}

describe('candidatura rápida', () => {
    it('prepara CV y carta, se edita, se aprueba y solo entonces se descarga', async () => {
        const { user, web } = await signedIn();
        await web.send('post', `/jobs/${jobId}/quick-apply`, { tone: 'formal', length: 'short' }, `/jobs/${jobId}`);
        await packagesIdle();
        const row = await prisma.applicationPackage.findFirstOrThrow({ where: { userId: user.id } });
        expect(row.status).toBe('draft');
        expect(row.coverLetter + row.resume!).not.toMatch(/Acme|Tienda/);
        expect((await prisma.application.findFirstOrThrow({ where: { userId: user.id } })).status).toBe('prepared');

        const url = `/applications/packages/${row.id}`;
        const { props } = (await web.get(url)).body;
        expect(props.package.cover_letter).toContain('Acme');
        expect(props.package.cover_letter).not.toContain('Kubernetes');
        expect(props.package.resume.experience[0].bullets).toEqual(['Built the API with PHP.', 'Maintained the shop.']);
        expect(props.package.warnings.map((w: { key: string }) => w.key)).toContain('cv_missing_required');
        expect(props.package.warnings.map((w: { key: string }) => w.key)).not.toContain('ats_missing');
        expect(props.ats.keywords).toEqual({ matched: ['PHP'], missing: ['Kubernetes'] });
        expect((await web.get(`${url}/resume.pdf`)).status).toBe(403);
        const preview = await web.download(`${url}/resume-preview.pdf?template=modern`);
        expect(preview.headers['content-type']).toBe('application/pdf');
        const pdf = await getDocumentProxy(new Uint8Array(preview.body as Buffer));
        expect((await extractText(pdf, { mergePages: true })).text).toContain('Eva Ruiz');

        // Titles and employers are not editable; bullets and the letter are.
        const resume = { ...props.package.resume, experience: [{ title: 'CTO', bullets: ['Built the API with PHP.'] }] };
        await web.send('put', url, { cover_letter: 'Hola Acme, sé Kubernetes desde hace 10 años.', resume }, url);
        const edited = (await web.get(url)).body.props.package;
        expect(edited.resume.experience[0]).toMatchObject({ title: 'PHP developer', bullets: ['Built the API with PHP.'] });
        expect(edited.warnings.map((w: { key: string }) => w.key)).toEqual(expect.arrayContaining(['unbacked_skills', 'years_claim', 'letter_length']));

        await web.send('post', `${url}/approve`, {}, url);
        expect((await web.get(`${url}/resume.pdf`)).headers['content-disposition']).toBe('attachment; filename="eva-ruiz-acme.pdf"');
        expect((await web.get(`${url}/letter.txt`)).text).toContain('Kubernetes');
        await web.send('post', `${url}/applied`, {}, url);
        const [card] = (await web.get('/applications')).body.props.applications;
        expect(card).toMatchObject({ status: 'applied', package: { id: row.id, status: 'approved' } });

        const other = await signedIn();
        for (const path of [url, `${url}/letter.txt`, `${url}/resume-preview.pdf`]) expect((await other.web.get(path)).status).toBe(404);
        expect((await other.web.send('delete', url, {}, '/applications')).status).toBe(404);
    });

    it('propone empresas y escribe una carta espontánea', async () => {
        const { web } = await signedIn();
        const { companies } = (await web.get('/spontaneous')).body.props;
        expect(companies.map((c: { company: string }) => c.company)).toContain('Acme');
        await web.send('post', '/spontaneous/letter', { company: 'Acme' }, '/spontaneous');
        const page = (await web.get('/spontaneous')).body;
        expect(page.flash.letter.text).toContain('Acme');
        expect(page.flash.letter.text).toContain('Eva Ruiz');
        expect((await web.send('post', '/spontaneous/letter', { company: 'Nobody' }, '/spontaneous')).status).toBe(404);
    });

    it('no toca la solicitud de otra persona ni llama a la IA sin permiso', async () => {
        const owner = await signedIn();
        const stuck = await prisma.applicationPackage.create({ data: { userId: owner.user.id, jobListingId: jobId, status: 'generating', language: 'es', tone: 'formal', length: 'short' } });
        await prisma.$executeRaw`UPDATE application_packages SET updated_at = now() - interval '1 hour' WHERE id = ${stuck.id}`;
        const other = await signedIn();
        expect((await other.web.get(`/applications/packages/${stuck.id}`)).status).toBe(404);
        expect((await prisma.applicationPackage.findUniqueOrThrow({ where: { id: stuck.id } })).status).toBe('generating');
        expect((await owner.web.get(`/applications/packages/${stuck.id}`)).body.props.package.status).toBe('failed');

        const fetched = vi.fn<typeof fetch>(async () => new Response('{}', { status: 500 }));
        vi.stubGlobal('fetch', fetched);
        try {
            await other.web.send('post', `/jobs/${jobId}/quick-apply`, { tone: 'formal', length: 'short', use_ai: true }, `/jobs/${jobId}`);
            expect((await other.web.get(`/jobs/${jobId}`)).body.props.errors.ai_consent).toBeTruthy();
            await prisma.consent.create({ data: { userId: other.user.id, purpose: 'ai_processing', policyVersion: '1', grantedAt: new Date() } });
            await other.web.send('post', `/jobs/${jobId}/quick-apply`, { tone: 'formal', length: 'short', use_ai: false }, `/jobs/${jobId}`);
            await packagesIdle();
            const row = await prisma.applicationPackage.findFirstOrThrow({ where: { userId: other.user.id } });
            await prisma.applicationPackage.update({ where: { id: row.id }, data: { status: 'failed' } });
            await other.web.send('post', `/applications/packages/${row.id}/retry`, {}, `/applications/packages/${row.id}`);
            await packagesIdle();
            expect(fetched).not.toHaveBeenCalled();
        } finally {
            vi.unstubAllGlobals();
        }
    });

    it('descarta un resumen con cifras que el CV no tiene y corta la carta con puntos suspensivos', async () => {
        const { user } = await signedIn();
        const master = cleanResume({ experience: [{ title: 'Dev', company: 'Tienda', started_on: '2020', finished_on: '2025', bullets: ['integración '.repeat(25)] }], skills: ['PHP'] });
        const posting = { title: 'Backend', company: 'Acme', description: 'PHP' };
        const needed = { required_skills: [], nice_to_have_skills: [], language: 'es' } as unknown as Requirements;
        const answer = JSON.stringify({ summary: 'PHP developer with 20 years of experience leading a team of 5.', skills: ['PHP'], experience: [], keywords: [] });
        vi.stubEnv('GEMINI_API_KEY', 'test-only');
        vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: answer }] } }], usageMetadata: {} })));
        try {
            const tailored = await tailorResume(prisma, user.id, master, posting, needed, 'en', true);
            expect(tailored).toMatchObject({ source: 'ai', resume: { summary: null } });
        } finally {
            vi.unstubAllGlobals();
            vi.unstubAllEnvs();
        }
        const letter = templateLetter({ resume: master, job: posting, requirements: needed, language: 'es', tone: 'formal', length: 'short', years: 5, facts: [] });
        expect(letter).toContain('integr');
        expect(letter).toContain('…');
    });

    it('limpia lo que no es un CV y avisa de lo que la carta afirma sin respaldo', () => {
        const resume = cleanResume({ contact: { name: '<b>Eva</b>', links: [{ label: 'x', url: 'javascript:alert(1)' }] }, experience: [{ company: 'sin título' }], skills: ['PHP', 'PHP', 7] });
        expect(resume).toMatchObject({ contact: { name: 'Eva', links: [] }, experience: [], skills: ['PHP'] });
        expect(letterWarnings('PHP y Docker, 6 años', resume, 4).map((w) => w.key)).toEqual(['unbacked_skills', 'years_claim']);
    });
});
