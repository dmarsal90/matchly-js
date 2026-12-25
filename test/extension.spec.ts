import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { encrypt } from '../src/identity/crypto.js';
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
});
