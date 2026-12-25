import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { captureJob } from '../src/extension/capture.js';
import { encrypt } from '../src/identity/crypto.js';
import { toJob } from '../src/ingest/pipeline.js';
import type { Source } from '../src/ingest/source.js';
import { forget } from '../src/jobs/search.js';
import { openListings } from '../src/matching/matches.js';
import { upsert } from '../src/ingest/store.js';
import { canonicalUrl } from '../src/ingest/text.js';
import { hashPassword } from '../src/identity/password.js';
import { PrismaService } from '../src/shared/prisma.service.js';
import { browser, testApp } from './helpers.js';

const password = randomUUID();
let app: NestExpressApplication;
let prisma: PrismaService;
const clean = async () => {
    await prisma.user.deleteMany({ where: { email: { endsWith: '@extension.invalid' } } });
    await prisma.jobListing.deleteMany({ where: { canonicalUrl: { contains: 'captura.example.com' } } });
};

beforeAll(async () => {
    app = await testApp();
    prisma = app.get(PrismaService);
    await clean();
});
afterAll(async () => {
    await clean();
    await app.close();
});

async function signedIn(isAdmin = false) {
    const email = `ex-${randomUUID()}@extension.invalid`;
    const user = await prisma.user.create({ data: { name: 'Eva', email, locale: 'es', isAdmin, password: await hashPassword(password), emailVerifiedAt: new Date() } });
    const web = await browser(app);
    await web.get('/login');
    await web.send('post', '/login', { email, password });
    return { user, web };
}

describe('extensión y administración', () => {
    it('solo lee lo aprobado con su token y guarda la oferta capturada', async () => {
        const { user, web } = await signedIn();
        await web.send('post', '/settings/extension', { name: 'Portátil' }, '/settings/extension');
        const token = (await web.get('/settings/extension')).body.props.newToken as string;
        expect(token).toMatch(/^mtx_\w{40}$/);
        expect((await web.get('/settings/extension')).body.props.newToken).toBeNull();
        const api = (path: string, bearer = token) => request(app.getHttpServer()).get(`/api/extension/${path}`).set('Authorization', `Bearer ${bearer}`);
        const send = (path: string, body: object) => request(app.getHttpServer()).post(`/api/extension/${path}`).set('Authorization', `Bearer ${token}`).send(body);
        expect((await api('packages', 'mtx_falso')).status).toBe(401);

        const captured = await send('jobs', { url: `https://captura.example.com/${randomUUID()}`, title: 'Backend developer', company: 'Acme', description: 'Node.js and <b>SQL</b>' });
        expect(captured.status).toBe(200);
        expect((await send('jobs', { url: 'http://127.0.0.1/x', title: 'x', company: 'y' })).status).toBe(422);
        const jobListingId = captured.body.job_id as number;
        expect(await prisma.application.count({ where: { userId: user.id, jobListingId, status: 'saved' } })).toBe(1);

        const resume = { contact: { name: 'Eva Sol', email: 'eva@example.com', phone: null, location: null, links: [] }, headline: 'Dev', summary: null, skills: ['SQL'], experience: [], education: [], projects: [], languages: [], certifications: [] };
        const draft = await prisma.applicationPackage.create({ data: { userId: user.id, jobListingId, status: 'draft', language: 'es', tone: 'formal', length: 'short', resume: encrypt(JSON.stringify(resume)), coverLetter: encrypt('Hola') } });
        expect((await api(`packages/${draft.id}/fields`)).status).toBe(404);
        await prisma.applicationPackage.update({ where: { id: draft.id }, data: { status: 'approved', approvedAt: new Date() } });
        expect((await api('packages')).body.packages).toHaveLength(1);
        expect((await api(`packages/${draft.id}/fields`)).body.fields).toMatchObject({ first_name: 'Eva', last_name: 'Sol', cover_letter: 'Hola' });
        const answer = await send(`packages/${draft.id}/answer`, { question: '¿Por qué aquí?' });
        expect(answer.body).toMatchObject({ source: 'rules' });
        expect(answer.body.answer).toContain('Acme');
        expect((await api(`packages/${draft.id}/resume.pdf`)).headers['content-type']).toBe('application/pdf');

        // The browser's session is not a way in, another person's package does not exist, and a deleted token is dead.
        const other = await signedIn();
        expect((await other.web.get('/api/extension/packages')).status).toBe(401);
        await other.web.send('post', '/settings/extension', { name: 'Otro' }, '/settings/extension');
        const theirs = (await other.web.get('/settings/extension')).body.props.newToken as string;
        for (const path of ['fields', 'resume.pdf']) expect((await api(`packages/${draft.id}/${path}`, theirs)).status).toBe(404);
        const mine = await prisma.extensionToken.findFirstOrThrow({ where: { userId: user.id } });
        expect((await other.web.send('delete', `/settings/extension/${mine.id}`, {}, '/settings/extension')).status).toBe(403);
        await web.send('delete', `/settings/extension/${mine.id}`, {}, '/settings/extension');
        expect((await api('packages')).status).toBe(401);

        // What one person captured is not published: only they can open it.
        expect((await web.get(`/jobs/${jobListingId}`)).status).not.toBe(404);
        expect((await other.web.get(`/jobs/${jobListingId}`)).status).toBe(404);
        expect((await request(app.getHttpServer()).get('/sitemap.xml')).text).not.toContain(`/jobs/${jobListingId}/`);
        expect(await prisma.jobListing.count({ where: { AND: [openListings(), { id: jobListingId }] } })).toBe(0);
    });

    it('una captura no tapa lo que publica una fuente', async () => {
        const url = `https://captura.example.com/careers?gh_jid=${randomUUID()}`;
        const posting = { url, title: 'Captura data engineer', company: 'Captura Corp', description: 'x', location: null, posted: null };
        const fake = (await captureJob(prisma, 1, posting))!;
        const source = await prisma.source.upsert({ where: { key: 'captura-test' }, create: { key: 'captura-test', name: 'T', homepageUrl: 'https://example.com', requiresAttribution: false }, update: {} });
        const job = toJob({ key: 'captura-test', normalize: () => ({ title: posting.title, company: posting.company, description: 'real', applyUrl: url, locationText: null, postedAt: null }) } as unknown as Source, { id: '1', data: null }, new Date(0));
        if (typeof job === 'string') throw new Error(job);
        await upsert(prisma, source.id, [job], new Date());
        const real = await prisma.jobListing.findFirstOrThrow({ where: { sourceId: source.id } });
        expect(real.duplicateOfId).toBeNull();
        expect((await prisma.jobListing.findUniqueOrThrow({ where: { id: fake.id } })).duplicateOfId).toBe(real.id);
        expect((await captureJob(prisma, 1, posting))!.id).toBe(real.id);
        expect(canonicalUrl('https://a.com/?gh_jid=1')).not.toBe(canonicalUrl('https://a.com/?gh_jid=2'));
        expect(canonicalUrl('https://a.com/#/jobs/1')).not.toBe(canonicalUrl('https://a.com/#/jobs/2'));
    });

    it('el panel es solo para administradores, que moderan sin poder quitarse a sí mismos', async () => {
        const plain = await signedIn();
        expect((await plain.web.get('/admin/users')).status).toBe(403);
        const admin = await signedIn(true);
        for (const section of ['', '/jobs', '/sources', '/companies', '/runs', '/users']) expect((await admin.web.get(`/admin${section}`)).status).toBe(200);
        expect((await plain.web.send('post', `/admin/users/${admin.user.id}/admin`, {}, '/jobs')).status).toBe(403);
        expect((await admin.web.send('post', `/admin/users/${admin.user.id}/admin`, {}, '/admin/users')).status).toBe(403);
        await admin.web.send('delete', `/admin/users/${plain.user.id}`, {}, '/admin/users');
        expect(await prisma.user.count({ where: { id: plain.user.id } })).toBe(0);
        await admin.web.send('post', '/admin/companies', { platform: 'lever', identifier: '..', name: 'x' }, '/admin/companies');
        expect(await prisma.atsCompany.count({ where: { identifier: '..' } })).toBe(0);
    });

    it('las métricas web se suman por página y el panel las muestra', async () => {
        await prisma.webVital.deleteMany();
        const beacon = (body: object) => request(app.getHttpServer()).post('/vitals').send(body);
        expect((await beacon({ metric: 'LCP', page: 'jobs/Index', value: 2000 })).status).toBe(204);
        await beacon({ metric: 'LCP', page: 'jobs/Index', value: 4000 });
        await beacon({ metric: 'CLS', page: 'Welcome', value: 0.3 });
        for (const bad of [{ metric: 'FID', page: 'Welcome', value: 1 }, { metric: 'LCP', page: 'no/such', value: 1 }, { metric: 'LCP', page: 'Welcome', value: -1 }, { metric: 'LCP', page: 'Welcome', value: 'x' }]) expect((await beacon(bad)).status).toBe(422);
        const { web } = await signedIn(true);
        const rows = (await web.get('/admin/vitals')).body.props.rows.data.map((r: { cells: unknown[] }) => r.cells);
        expect(rows).toEqual([
            ['CLS', 'Welcome', 1, '0.300', '0.300', 'poor'],
            ['LCP', 'jobs/Index', 2, '3000 ms', '4000 ms', 'needs work'],
        ]);
    });

    it('la portada cuenta las ofertas abiertas por fuente', async () => {
        forget();
        const home = await (await browser(app)).get('/');
        const total = await prisma.jobListing.count({ where: openListings() });
        const sum = home.body.props.jobSources.reduce((n: number, s: { count: number }) => n + s.count, 0);
        expect(sum).toBe(total);
        expect(total).toBeGreaterThan(0);
    });

    it('todas las tablas tienen seguridad por filas, para que la API de datos de Supabase no las sirva', async () => {
        expect(await prisma.$queryRaw`SELECT tablename FROM pg_tables WHERE schemaname = current_schema() AND NOT rowsecurity`).toEqual([]);
    });

    it('el panel filtra y ordena, y edita y borra empresas', async () => {
        const { web } = await signedIn(true);
        const tag = `p${randomUUID().slice(0, 8)}`;
        const add = (name: string) => web.send('post', '/admin/companies', { platform: 'lever', identifier: `${tag}-${name}`, name: `${tag} ${name}` }, '/admin/companies');
        await add('b');
        await add('a');
        const names = async (query: string) => (await web.get(`/admin/companies?q=${tag}&${query}`)).body.props.rows.data.map((r: { cells: string[] }) => r.cells[0]);
        expect(await names('sort=name')).toEqual([`${tag} a`, `${tag} b`]);
        expect(await names('sort=-name')).toEqual([`${tag} b`, `${tag} a`]);
        expect(await names('platform=ashby')).toEqual([]);
        // Unknown values are ignored, not passed to the database.
        expect(await names('platform=nope&sort=websiteUrl')).toEqual([`${tag} a`, `${tag} b`]);
        for (const section of ['jobs?source=1&work_mode=remote&duplicate=no&sort=source', 'sources?sort=-jobs', 'runs?status=failed&sort=started', 'users?admin=yes&verified=no&sort=active']) expect((await web.get(`/admin/${section}`)).status).toBe(200);

        const [a, b] = await prisma.atsCompany.findMany({ where: { identifier: { startsWith: tag } }, orderBy: { identifier: 'asc' } });
        const update = (identifier: string) => web.send('post', `/admin/companies/${a!.id}`, { platform: 'lever', identifier, name: 'Nuevo' }, '/admin/companies');
        await update(b!.identifier);
        expect((await prisma.atsCompany.findUnique({ where: { id: a!.id } }))!.identifier).toBe(a!.identifier);
        await update(`${tag}-c`);
        expect(await prisma.atsCompany.findUnique({ where: { id: a!.id } })).toMatchObject({ identifier: `${tag}-c`, name: 'Nuevo' });

        const plain = await signedIn();
        expect((await plain.web.send('delete', `/admin/companies/${a!.id}`, {}, '/jobs')).status).toBe(403);
        await web.send('delete', `/admin/companies/${a!.id}`, {}, '/admin/companies');
        expect(await prisma.atsCompany.count({ where: { id: a!.id } })).toBe(0);
        await prisma.atsCompany.delete({ where: { id: b!.id } });
    });
});
