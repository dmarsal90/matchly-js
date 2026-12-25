import type { NestExpressApplication } from '@nestjs/platform-express';
import { createHash, randomUUID } from 'node:crypto';
import { request as httpRequest } from 'node:http';
import { generate } from 'otplib';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { hashPassword, newPasswordError } from '../src/identity/password.js';
import { prune } from '../src/identity/privacy.js';
import { type Mail, Mailer } from '../src/shared/mailer.js';
import { PrismaService } from '../src/shared/prisma.service.js';
import { browser, testApp } from './helpers.js';

const password = randomUUID();
const newPassword = randomUUID();
const wrong = randomUUID();
const tooShort = wrong.slice(0, 5);
let app: NestExpressApplication;
let prisma: PrismaService;
const sent: Mail[] = [];
const link = () => /http:\/\/[^/\s]+(\/\S+)/.exec(sent.at(-1)!.text)![1];
const code = (secret: string, offset = 0) => generate({ secret, epoch: Math.floor(Date.now() / 1000) + offset });

beforeAll(async () => {
    app = await testApp();
    prisma = app.get(PrismaService);
    app.get(Mailer).send = async (mail) => void sent.push(mail);
});
beforeEach(async () => {
    await prisma.user.deleteMany({ where: { email: { endsWith: '@cuentas.invalid' } } });
    await prisma.passwordResetToken.deleteMany({});
});
afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { endsWith: '@cuentas.invalid' } } });
    await app.close();
});

const make = async (email: string, data: object = {}) =>
    prisma.user.create({ data: { name: 'Eva', email, password: await hashPassword(password), emailVerifiedAt: new Date(), ...data } });

async function guest() {
    const web = await browser(app);
    await web.get('/login');
    return web;
}

async function signedIn(email: string) {
    const web = await guest();
    await web.send('post', '/login', { email, password });
    return web;
}

describe('registro y verificación', () => {
    it('crea la cuenta, envía el enlace y solo el enlace intacto verifica', async () => {
        const web = await guest();
        const res = await web.send('post', '/register', { name: 'Eva', email: ' Eva1@Cuentas.invalid ', password, password_confirmation: password });
        expect(res.headers.location).toBe('/jobs');
        expect(sent.at(-1)!.to).toBe('eva1@cuentas.invalid');
        expect((await web.get('/settings/appearance')).headers.location).toBe('/email/verify');

        expect((await web.get(`${link()}x`)).status).toBe(403);
        expect((await web.get(link())).headers.location).toBe('/settings/appearance?verified=1');
        expect((await web.get('/settings/appearance')).body.component).toBe('settings/Appearance');
    });

    it('valida y no repite correos', async () => {
        await make('nueva2@cuentas.invalid');
        const web = await guest();
        await web.send('post', '/register', { name: '', email: 'nueva2@cuentas.invalid', password: tooShort, password_confirmation: tooShort }, '/register');
        const { errors } = (await web.get('/register')).body.props;
        expect(Object.keys(errors).sort()).toEqual(['email', 'name', 'password']);
    });
});

describe('recuperar la contraseña', () => {
    it('responde igual exista o no la cuenta', async () => {
        await make('eva3@cuentas.invalid');
        const answers = [];
        for (const email of ['eva3@cuentas.invalid', 'nadie@cuentas.invalid']) {
            const web = await guest();
            await web.send('post', '/forgot-password', { email }, '/forgot-password');
            answers.push((await web.get('/forgot-password')).body.props.status);
        }
        expect(answers[0]).toBeTruthy();
        expect(answers[1]).toBe(answers[0]);
    });

    it('cambia la clave con un enlace de un solo uso y cierra las demás sesiones', async () => {
        await make('eva4@cuentas.invalid');
        const other = await signedIn('eva4@cuentas.invalid');
        const web = await guest();
        await web.send('post', '/forgot-password', { email: 'eva4@cuentas.invalid' }, '/forgot-password');
        await vi.waitFor(() => expect(sent.at(-1)!.subject).toMatch(/Restablecer/));
        const token = /reset-password\/([^?]+)/.exec(sent.at(-1)!.text)![1];
        const body = { token, email: 'eva4@cuentas.invalid', password: newPassword, password_confirmation: newPassword };

        expect((await web.send('post', '/reset-password', body)).headers.location).toBe('/login');
        expect((await other.get('/settings/profile')).headers.location).toBe('/login');
        await web.send('post', '/reset-password', body, '/reset-password/x');
        expect((await web.get('/forgot-password')).body.props.errors.email).toBeTruthy();
    });
});

describe('cuenta registrada con un correo ajeno', () => {
    it('al recuperar la contraseña no sobrevive ningún acceso anterior', async () => {
        const { id } = await make('ajeno@cuentas.invalid', { emailVerifiedAt: null, twoFactorConfirmedAt: new Date() });
        await prisma.socialAccount.create({ data: { userId: id, provider: 'google', providerUserId: 'intruso' } });
        await prisma.passkey.create({ data: { userId: id, name: 'k', credentialId: `p-${id}`, publicKey: Buffer.from('x') } });
        const web = await guest();
        await web.send('post', '/forgot-password', { email: 'ajeno@cuentas.invalid' }, '/forgot-password');
        await vi.waitFor(() => expect(sent.at(-1)!.to).toBe('ajeno@cuentas.invalid'));
        const token = /reset-password\/([^?]+)/.exec(sent.at(-1)!.text)![1];
        await web.send('post', '/reset-password', { token, email: 'ajeno@cuentas.invalid', password: newPassword, password_confirmation: newPassword });

        const user = await prisma.user.findUniqueOrThrow({ where: { id }, include: { passkeys: true, socialAccounts: true } });
        expect([user.passkeys, user.socialAccounts, user.twoFactorConfirmedAt]).toEqual([[], [], null]);
        expect(user.emailVerifiedAt).not.toBeNull();
    });
});

describe('cambio de correo a la vez que la verificación', () => {
    it('una petición lenta no deja verificada una dirección sin probar', async () => {
        const web = await guest();
        await web.send('post', '/register', { name: 'Eva', email: 'lenta@cuentas.invalid', password, password_confirmation: password }, '/register');
        const verification = link();
        await app.listen(0);
        const { port } = app.getHttpServer().address() as { port: number };
        const body = JSON.stringify({ name: 'Eva', email: 'victima@cuentas.invalid' });
        const cookie = ['matchly_session', 'XSRF-TOKEN'].map((name) => `${name}=${encodeURIComponent(web.cookie(name)!)}`).join('; ');
        const slow = httpRequest({ port, method: 'PATCH', path: '/settings/profile', headers: { cookie, 'x-xsrf-token': web.cookie('XSRF-TOKEN')!, 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) } });
        const done = new Promise((resolve) => slow.on('response', (res) => res.resume().on('end', resolve)));
        slow.flushHeaders();
        await new Promise((resolve) => setTimeout(resolve, 300));
        await web.get(verification);
        slow.end(body);
        await done;

        const user = await prisma.user.findFirstOrThrow({ where: { email: { in: ['lenta@cuentas.invalid', 'victima@cuentas.invalid'] } } });
        expect(user.emailVerifiedAt !== null && user.email === 'victima@cuentas.invalid').toBe(false);
    });
});

describe('sesiones revocadas', () => {
    it('no reviven aunque vuelvan a guardarse', async () => {
        await make('revive@cuentas.invalid');
        const stolen = await signedIn('revive@cuentas.invalid');
        const sid = stolen.cookie('matchly_session')!.slice(2).split('.')[0];
        const row = await prisma.session.findUniqueOrThrow({ where: { sid } });
        const owner = await signedIn('revive@cuentas.invalid');
        await owner.send('put', '/settings/password', { current_password: password, password: newPassword, password_confirmation: newPassword }, '/settings/security');
        // Una petición que seguía en curso vuelve a escribir su sesión.
        await prisma.session.create({ data: { sid, sess: row.sess!, expire: row.expire } });
        expect((await stolen.get('/settings/profile')).headers.location).toBe('/login');
        expect((await owner.get('/settings/profile')).body.component).toBe('settings/Profile');
    });
});

describe('doble factor', () => {
    it('se activa tras confirmar la clave y después se exige al entrar', async () => {
        await make('eva5@cuentas.invalid');
        const web = await signedIn('eva5@cuentas.invalid');
        expect((await web.send('post', '/user/two-factor-authentication')).headers.location).toBe('/user/confirm-password');
        await web.send('post', '/user/confirm-password', { password });
        await web.send('post', '/user/two-factor-authentication', {}, '/settings/security');
        const { secretKey } = (await web.get('/user/two-factor-secret-key')).body;
        expect((await web.get('/user/two-factor-qr-code')).body.svg).toContain('<svg');
        const stored = await prisma.user.findUniqueOrThrow({ where: { email: 'eva5@cuentas.invalid' } });
        expect(stored.twoFactorSecret).not.toContain(secretKey);
        const first = await code(secretKey, -30);
        await web.send('post', '/user/confirmed-two-factor-authentication', { code: first });
        const codes = (await web.get('/user/two-factor-recovery-codes')).body as string[];
        expect(codes).toHaveLength(8);

        const login = await signedIn('eva5@cuentas.invalid');
        expect((await login.get('/settings/profile')).headers.location).toBe('/login');
        await login.send('post', '/login', { email: 'eva5@cuentas.invalid', password });
        // El mismo código no vale dos veces.
        await login.send('post', '/two-factor-challenge', { code: first });
        expect((await login.get('/two-factor-challenge')).body.props.errors.code).toBeTruthy();
        expect((await login.send('post', '/two-factor-challenge', { code: await code(secretKey) })).headers.location).not.toBe('/two-factor-challenge');
        expect((await login.get('/terms')).body.props.auth.user.email).toBe('eva5@cuentas.invalid');

        const rescue = await guest();
        await rescue.send('post', '/login', { email: 'eva5@cuentas.invalid', password });
        await rescue.send('post', '/two-factor-challenge', { recovery_code: codes[0] });
        expect((await rescue.get('/terms')).body.props.auth.user).not.toBeNull();
        const again = await guest();
        await again.send('post', '/login', { email: 'eva5@cuentas.invalid', password });
        await again.send('post', '/two-factor-challenge', { recovery_code: codes[0] });
        expect((await again.get('/terms')).body.props.auth.user).toBeNull();
    });
});

describe('acceso con Google', () => {
    beforeAll(() => {
        process.env.GOOGLE_CLIENT_ID = 'id-de-prueba';
        process.env.GOOGLE_CLIENT_SECRET = randomUUID();
    });
    afterAll(() => {
        delete process.env.GOOGLE_CLIENT_ID;
        delete process.env.GOOGLE_CLIENT_SECRET;
        vi.unstubAllGlobals();
    });

    const provider = (profile: object) =>
        vi.stubGlobal('fetch', vi.fn(async (url: string) => Response.json(url.includes('token') ? { access_token: 'abc' } : profile)));

    async function come(web: Awaited<ReturnType<typeof guest>>, tamper = '') {
        const start = await web.get('/auth/google/redirect');
        const state = new URL(start.headers.location).searchParams.get('state');
        return web.get(`/auth/google/callback?code=c&state=${state}${tamper}`);
    }

    it('exige el state y un correo verificado', async () => {
        provider({ sub: '1', email: 'eva6@cuentas.invalid', email_verified: false });
        for (const tamper of ['x', '']) {
            const web = await guest();
            expect((await come(web, tamper)).headers.location).toBe('/login');
            expect((await web.get('/login')).body.props.errors.email).toBeTruthy();
        }
        expect(await prisma.user.findUnique({ where: { email: 'eva6@cuentas.invalid' } })).toBeNull();
    });

    it('una cuenta sin verificar pierde la clave de quien la registró', async () => {
        await make('eva7@cuentas.invalid', { emailVerifiedAt: null, twoFactorConfirmedAt: new Date() });
        provider({ sub: '1', email: 'eva7@cuentas.invalid', email_verified: true, name: 'Eva' });
        const web = await guest();
        await come(web);
        const user = await prisma.user.findUniqueOrThrow({ where: { email: 'eva7@cuentas.invalid' } });
        expect([user.password, user.twoFactorConfirmedAt]).toEqual([null, null]);
        expect((await web.get('/terms')).body.props.auth.user.email).toBe('eva7@cuentas.invalid');
    });

    it('no enlaza a una cuenta sin verificar', async () => {
        const { id } = await make('suelta@cuentas.invalid', { emailVerifiedAt: null });
        provider({ sub: '7', email: 'otra-persona@cuentas.invalid', email_verified: true });
        const web = await signedIn('suelta@cuentas.invalid');
        await come(web);
        expect(await prisma.socialAccount.count({ where: { userId: id } })).toBe(0);
    });

    it('no se salta el doble factor', async () => {
        await make('eva8@cuentas.invalid', { twoFactorConfirmedAt: new Date() });
        provider({ sub: '1', email: 'eva8@cuentas.invalid', email_verified: true });
        const web = await guest();
        expect((await come(web)).headers.location).toBe('/two-factor-challenge');
        expect((await web.get('/terms')).body.props.auth.user).toBeNull();
    });
});

describe('ajustes y datos personales', () => {
    it('el correo no cambia hasta abrir el enlace enviado al nuevo', async () => {
        const { id } = await make('cambio@cuentas.invalid', { createdAt: new Date(Date.now() - 400 * 86_400_000) });
        const web = await signedIn('cambio@cuentas.invalid');
        // Without typing the password again the address cannot be changed.
        expect((await web.send('patch', '/settings/profile', { name: 'X', email: 'nuevo@cuentas.invalid' })).headers.location).toBe('/user/confirm-password');
        expect((await prisma.user.findUniqueOrThrow({ where: { id } })).pendingEmail).toBeNull();
        await web.send('post', '/user/confirm-password', { password });
        await web.send('patch', '/settings/profile', { name: 'Eva M', email: 'nuevo@cuentas.invalid' });
        let user = await prisma.user.findUniqueOrThrow({ where: { id } });
        expect([user.name, user.email, user.emailVerifiedAt !== null]).toEqual(['Eva M', 'cambio@cuentas.invalid', true]);
        expect(sent.at(-1)!.to).toBe('nuevo@cuentas.invalid');
        await prune(prisma);

        await web.get(link());
        user = await prisma.user.findUniqueOrThrow({ where: { id } });
        expect([user.email, user.pendingEmail]).toEqual(['nuevo@cuentas.invalid', null]);
    });

    it('registra el consentimiento, exporta y borra la cuenta con la clave', async () => {
        const { id } = await make('eva10@cuentas.invalid');
        const web = await signedIn('eva10@cuentas.invalid');
        await web.send('put', '/settings/privacy/consent', { purpose: 'ai_processing', granted: true }, '/settings/privacy');
        expect(await prisma.consent.count({ where: { userId: id, revokedAt: null } })).toBe(1);

        const zip = await web.get('/settings/privacy/export');
        expect(zip.headers['content-type']).toContain('application/zip');

        await web.send('delete', '/settings/profile', { password: wrong });
        expect(await prisma.user.findUnique({ where: { id } })).not.toBeNull();
        expect((await web.send('delete', '/settings/profile', { password })).headers.location).toBe('/');
        expect(await prisma.user.findUnique({ where: { id } })).toBeNull();
        expect(await prisma.consent.count({ where: { userId: id } })).toBe(0);
    });

    it('entiende los formularios que envían POST con _method', async () => {
        await make('metodo@cuentas.invalid');
        const web = await signedIn('metodo@cuentas.invalid');
        await web.send('post', '/settings/profile?_method=PATCH', { name: 'Otro nombre', email: 'metodo@cuentas.invalid' });
        expect((await prisma.user.findUniqueOrThrow({ where: { email: 'metodo@cuentas.invalid' } })).name).toBe('Otro nombre');
    });

    it('sin un reto emitido no se acepta ninguna llave', async () => {
        const web = await guest();
        const spy = vi.spyOn(prisma.passkey, 'findUnique');
        expect((await web.send('post', '/passkeys/login', { credential: { id: 'x' } })).status).toBe(422);
        expect(spy).not.toHaveBeenCalled();
    });

    it('nadie borra la llave de acceso de otra persona', async () => {
        const owner = await make('otra@cuentas.invalid');
        const key = await prisma.passkey.create({ data: { userId: owner.id, name: 'k', credentialId: `c-${owner.id}`, publicKey: Buffer.from('x') } });
        await make('eva11@cuentas.invalid');
        const web = await signedIn('eva11@cuentas.invalid');
        await web.send('post', '/user/confirm-password', { password });
        await web.send('delete', `/user/passkeys/${key.id}`);
        expect(await prisma.passkey.count({ where: { id: key.id } })).toBe(1);
    });

    it('sin sesión, los ajustes y sus acciones piden entrar', async () => {
        const res = await request(app.getHttpServer()).get('/settings/privacy/export').set('Accept', 'text/html');
        expect(res.headers.location).toBe('/login');
        expect((await request(app.getHttpServer()).get('/user/two-factor-secret-key').set('Accept', 'application/json')).status).toBe(401);
    });

    it('poda solo las cuentas antiguas sin verificar', async () => {
        const old = new Date(Date.now() - 40 * 86_400_000);
        await make('vieja@cuentas.invalid', { emailVerifiedAt: null, createdAt: old });
        await make('eva13@cuentas.invalid', { createdAt: old });
        await prune(prisma);
        expect((await prisma.user.findMany({ where: { email: { endsWith: '@cuentas.invalid' } } })).map((u) => u.email)).toEqual(['eva13@cuentas.invalid']);
    });
});

describe('contraseñas en producción', () => {
    afterAll(() => {
        vi.unstubAllEnvs();
        vi.unstubAllGlobals();
    });

    it('exige complejidad y rechaza las filtradas', async () => {
        vi.stubEnv('NODE_ENV', 'production');
        // Dos claves que cumplen las reglas; la respuesta simulada da la primera por filtrada.
        const [leaked, fresh] = [`Aa1!${randomUUID()}`, `Aa1!${randomUUID()}`];
        const hash = createHash('sha1').update(leaked).digest('hex').toUpperCase();
        vi.stubGlobal('fetch', vi.fn(async () => new Response(`${hash.slice(5)}:42\r\n`)));
        expect(await newPasswordError('es', 'sololetrasminusculas', 'sololetrasminusculas')).toBeTruthy();
        expect(await newPasswordError('es', leaked, leaked)).toMatch(/filtración/);
        expect(await newPasswordError('es', fresh, fresh)).toBeUndefined();
    });
});
