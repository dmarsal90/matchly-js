import type { NestExpressApplication } from '@nestjs/platform-express';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/shared/prisma.service.js';
import { browser, testApp } from './helpers.js';

const password = randomUUID();
const emails = ['ana@test.invalid', 'lim@test.invalid'];
let app: NestExpressApplication;
let prisma: PrismaService;

beforeAll(async () => {
    app = await testApp();
    prisma = app.get(PrismaService);
    await prisma.user.deleteMany({ where: { email: { in: emails } } });
    for (const email of emails) await prisma.user.create({ data: { name: 'Ana', email, password: await bcrypt.hash(password, 12) } });
});
afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { in: emails } } });
    await app.close();
});

async function guest() {
    const web = await browser(app);
    await web.get('/login');
    return web;
}

describe('login', () => {
    it('ofrece recuperar la contraseña', async () => {
        const res = await (await browser(app)).get('/login');
        expect(res.body.component).toBe('auth/Login');
        expect(res.body.props.canResetPassword).toBe(true);
    });

    it('entra, cambia el id de sesión y /dashboard lleva a /jobs', async () => {
        const web = await guest();
        await web.send('put', '/locale', { locale: 'es' }, '/login');
        const before = web.cookie('matchly_session');
        const res = await web.send('post', '/login', { email: '  Ana@Test.invalid ', password });
        expect(res.status).toBe(303);
        expect(res.headers.location).toBe('/dashboard');
        expect(web.cookie('matchly_session')).not.toBe(before);
        expect((await web.get('/dashboard')).headers.location).toBe('/jobs');
        expect((await web.get('/terms')).body.props.auth.user.email).toBe('ana@test.invalid');
    });

    it('no revela si la cuenta existe', async () => {
        for (const email of ['ana@test.invalid', 'nadie@test.invalid']) {
            const web = await guest();
            await web.send('post', '/login', { email, password: 'mala' });
            expect((await web.get('/login')).body.props.errors.email).toBe('Estas credenciales no coinciden con nuestros registros.');
        }
    });

    it('limita a 5 intentos por minuto', async () => {
        const web = await guest();
        for (let i = 0; i < 5; i++) await web.send('post', '/login', { email: 'lim@test.invalid', password: 'mala' });
        await web.send('post', '/login', { email: 'lim@test.invalid', password });
        const res = await web.get('/login');
        expect(res.body.props.errors.email).toMatch(/Demasiados intentos/);
        expect(res.body.props.auth.user).toBeNull();
    });

    it('sin token CSRF avisa y no abre sesión', async () => {
        const res = await request(app.getHttpServer()).post('/login').set('Referer', '/login').send({ email: 'ana@test.invalid', password });
        expect(res.status).toBe(303);
        expect(res.headers.location).toBe('/login');
        const cookies = ([res.headers['set-cookie']].flat() as string[]).map((line) => line.split(';')[0]).join('; ');
        const after = await request(app.getHttpServer()).get('/dashboard').set('Cookie', cookies);
        expect(after.headers.location).toBe('/login');
    });

    it('un envío desde otro sitio se rechaza sin tocar las cookies de sesión', async () => {
        const res = await request(app.getHttpServer()).post('/logout').set('Sec-Fetch-Site', 'cross-site');
        expect(res.status).toBe(403);
        expect([res.headers['set-cookie']].flat().join()).not.toContain('matchly_session');
    });

    it('salir invalida la cookie anterior', async () => {
        const web = await guest();
        await web.send('post', '/login', { email: 'ana@test.invalid', password });
        const old = web.cookie('matchly_session')!;
        expect((await web.send('post', '/logout')).headers.location).toBe('/');
        const res = await request(app.getHttpServer()).get('/dashboard').set('Cookie', `matchly_session=${encodeURIComponent(old)}`);
        expect(res.headers.location).toBe('/login');
    });

    it('limita los intentos de una misma IP aunque cambie el correo', async () => {
        const web = await guest();
        for (let i = 0; i < 31; i++) await web.send('post', '/login', { email: `otro${i}@test.invalid`, password: 'mala' });
        expect((await web.get('/login')).body.props.errors.email).toMatch(/Demasiados intentos/);
    }, 60_000);
});
