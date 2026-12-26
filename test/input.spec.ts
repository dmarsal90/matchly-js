import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hashPassword } from '../src/identity/password.js';
import { PrismaService } from '../src/shared/prisma.service.js';
import { browser, testApp } from './helpers.js';

const password = randomUUID();
let app: NestExpressApplication;
let prisma: PrismaService;
const clean = () => prisma.user.deleteMany({ where: { email: { endsWith: '@entrada.invalid' } } });

beforeAll(async () => {
    app = await testApp();
    prisma = app.get(PrismaService);
    await clean();
});
afterAll(async () => {
    await clean();
    await app.close();
});

// Each of these used to answer 500.
describe('entradas que no salen de ningún formulario', () => {
    it('rechaza el carácter nulo, también anidado', async () => {
        const web = await browser(app);
        await web.get('/login');
        for (const body of [{ email: 'a\u0000@entrada.invalid', password }, { email: 'a@entrada.invalid', password, deep: [{ name: 'a\u0000' }] }, { email: 'a@entrada.invalid', password, 'a\u0000': 1 }]) {
            expect((await web.send('post', '/login', body)).status).toBe(400);
        }
    });

    it('ignora fechas del año 0 e identificadores enormes', async () => {
        const email = `ana-${randomUUID()}@entrada.invalid`;
        await prisma.user.create({ data: { name: 'Ana', email, password: await hashPassword(password), emailVerifiedAt: new Date() } });
        const web = await browser(app);
        await web.get('/login');
        await web.send('post', '/login', { email, password });
        for (const query of ['from=0000-01-01', 'to=0000-01-01']) expect((await web.get(`/jobs?${query}`)).status).toBe(200);
        await web.send('post', '/user/confirm-password', { password });
        expect((await web.send('delete', '/user/passkeys/999999999999', {})).status).toBe(303);
        expect((await web.send('post', '/insights/share', { days: { toString: 1 } })).status).toBe(303);
    });

    it('recuerda el idioma en que se vio el registro, para los correos', async () => {
        const email = `fr-${randomUUID()}@entrada.invalid`;
        const web = await browser(app);
        await web.get('/register');
        await web.send('post', '/register', { name: 'Ana', email, password, password_confirmation: password }, '/register', { 'Accept-Language': 'fr-FR' });
        expect(await prisma.user.findUniqueOrThrow({ where: { email } })).toMatchObject({ locale: 'fr' });
    });

    it('dos registros a la vez con el mismo correo no fallan', async () => {
        const email = `dos-${randomUUID()}@entrada.invalid`;
        const visitors = await Promise.all([1, 2, 3].map(async () => {
            const web = await browser(app);
            await web.get('/register');
            return web;
        }));
        const answers = await Promise.all(visitors.map((web) => web.send('post', '/register', { name: 'Ana', email, password, password_confirmation: password })));
        expect(answers.map((a) => a.status)).toEqual([303, 303, 303]);
        expect(await prisma.user.count({ where: { email } })).toBe(1);
    });
});
