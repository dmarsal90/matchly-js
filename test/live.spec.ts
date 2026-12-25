import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { notify } from '../src/alerts/notify.js';
import { hashPassword } from '../src/identity/password.js';
import { PrismaService } from '../src/shared/prisma.service.js';
import { browser, testApp } from './helpers.js';

let app: NestExpressApplication;
let prisma: PrismaService;
const clean = () => prisma.user.deleteMany({ where: { email: { endsWith: '@vivo.invalid' } } });

beforeAll(async () => {
    app = await testApp();
    await app.listen(0, '127.0.0.1');
    prisma = app.get(PrismaService);
    await clean();
});
afterAll(async () => {
    await clean();
    await app.close();
});

describe('avisos en vivo', () => {
    it('llegan por el websocket solo a quien ha iniciado sesión desde la propia web', async () => {
        const password = randomUUID();
        const user = await prisma.user.create({ data: { name: 'Vi', email: `vi-${randomUUID()}@vivo.invalid`, password: await hashPassword(password), emailVerifiedAt: new Date() } });
        const web = await browser(app);
        await web.get('/login');
        await web.send('post', '/login', { email: user.email, password });
        const host = `127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;
        const open = (cookie: string, origin = `http://${host}`) => new WebSocket(`ws://${host}/live`, { headers: { Cookie: cookie, Origin: origin } });
        const status = (socket: WebSocket) =>
            new Promise<number>((done) => {
                socket.on('open', () => done(101));
                socket.on('unexpected-response', (_req, res) => done(res.statusCode!));
            });

        const session = `matchly_session=${encodeURIComponent(web.cookie('matchly_session')!)}`;
        expect(await status(open(''))).toBe(401);
        expect(await status(open(session, 'https://otra.example'))).toBe(401);
        const socket = open(session);
        expect(await status(socket)).toBe(101);
        const message = new Promise<string>((done) => socket.on('message', (data) => done(String(data))));
        await notify({ prisma, mailer: { send: async () => {} } }, user, { type: 'radar', company: 'Zeta' }, null);
        expect(JSON.parse(await message)).toMatchObject({ type: 'radar', company: 'Zeta', id: expect.any(String) });
        socket.close();
    });
});
