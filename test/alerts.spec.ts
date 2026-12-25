import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { matchNewJobs, sendDeadlines, sendDigests, sendFollowUps, sendRadar } from '../src/alerts/send.js';
import { writingIdle } from '../src/applications/background.js';
import { hashPassword } from '../src/identity/password.js';
import { Prisma } from '../src/generated/prisma/client.js';
import type { Mail } from '../src/shared/mailer.js';
import { PrismaService } from '../src/shared/prisma.service.js';
import { browser, testApp } from './helpers.js';

// The daily task checks links over the network.
vi.mock('../src/ingest/run.js', async (original) => ({ ...(await original<object>()), checkLinks: async () => ({ checked: 0, closed: 0 }) }));
const password = randomUUID();
const sent: Mail[] = [];
const mailer = { send: async (mail: Mail) => void sent.push(mail) };
let app: NestExpressApplication;
let prisma: PrismaService;
let sourceId: number;
const clean = async () => {
    await prisma.user.deleteMany({ where: { email: { endsWith: '@alertas.invalid' } } });
    await prisma.source.deleteMany({ where: { key: 'alertas' } });
};
const posting = async (title: string, company = 'Zeta, S.L.') =>
    prisma.jobListing.create({ data: { sourceId, externalId: randomUUID(), title, company, description: 'x', applyUrl: 'https://example.com', workMode: 'remote', firstSeenAt: new Date(Date.now() + 1000), sortAt: new Date() } });

beforeAll(async () => {
    app = await testApp();
    prisma = app.get(PrismaService);
    await clean();
    sourceId = (await prisma.source.create({ data: { key: 'alertas', name: 'Alertas', homepageUrl: 'https://example.com' } })).id;
});
afterAll(async () => {
    delete process.env.CRON_SECRET;
    await clean();
    await app.close();
});

async function signedIn() {
    const email = `ana-${randomUUID()}@alertas.invalid`;
    const user = await prisma.user.create({ data: { name: 'Ana', email, locale: 'es', password: await hashPassword(password), emailVerifiedAt: new Date() } });
    const web = await browser(app);
    await web.get('/login');
    await web.send('post', '/login', { email, password });
    return { user, web };
}

describe('alertas y avisos', () => {
    it('avisa una sola vez, resume a diario y permite darse de baja desde el correo', async () => {
        const { user, web } = await signedIn();
        const form = { name: 'Zurdo', filters: { q: 'zurdoterm', evil: 'x' }, email: true };
        await web.send('post', '/alerts', { ...form, frequency: 'immediate' }, '/alerts');
        expect(await prisma.savedSearch.count({ where: { userId: user.id } })).toBe(0); // falta el consentimiento
        await web.send('post', '/alerts', { ...form, frequency: 'immediate', email_consent: true }, '/alerts');
        await web.send('post', '/alerts', { name: 'Diaria', filters: { q: 'zurdoterm' }, frequency: 'daily', email: false }, '/alerts');
        const job = await posting('Zurdoterm developer');
        const to = { prisma, mailer };
        // One broken alert does not silence the others.
        await prisma.savedSearch.create({ data: { userId: user.id, name: 'Rota', filters: Prisma.JsonNull, frequency: 'immediate' } });
        expect(await matchNewJobs(to, [job.id])).toBe(2);
        expect(await matchNewJobs(to, [job.id])).toBe(0);
        expect(sent).toHaveLength(1);
        expect(sent[0].text).toContain('Zurdoterm developer');
        expect(await sendDigests(to, 'daily')).toBe(1);
        expect(await sendDigests(to, 'daily')).toBe(0);
        expect(sent).toHaveLength(1); // la diaria no pidió correo

        await prisma.savedSearch.deleteMany({ where: { userId: user.id, name: 'Rota' } });
        const { props } = (await web.get('/alerts')).body;
        expect(props.alerts[1]).toMatchObject({ name: 'Zurdo', filters: { q: 'zurdoterm' }, matches: 1, pending: 0 });
        expect((await web.get('/notifications/latest')).body.unread).toBe(2);

        const link = new URL(sent[0].headers!['List-Unsubscribe'].slice(1, -1));
        expect((await request(app.getHttpServer()).post(`${link.pathname}?expires=9999999999&signature=falsa`)).status).toBe(403);
        expect((await request(app.getHttpServer()).post(link.pathname + link.search)).status).toBe(204);
        expect((await prisma.savedSearch.findUniqueOrThrow({ where: { id: props.alerts[1].id } })).email).toBe(false);

        const other = await signedIn();
        expect((await other.web.send('delete', `/alerts/${props.alerts[0].id}`, {}, '/alerts')).status).toBe(403);
        const [notice] = (await web.get('/notifications/latest')).body.notifications;
        expect((await other.web.send('post', `/notifications/${notice.id}/read`, {}, '/notifications')).status).toBe(404);
        await web.send('post', '/notifications/read-all', {}, '/notifications');
        expect((await web.get('/notifications')).body.props.notifications.data.every((n: { read_at: string }) => n.read_at)).toBe(true);
    });

    it('sigue una empresa y recuerda plazos y seguimientos una sola vez', async () => {
        const { user, web } = await signedIn();
        await web.send('post', '/radar', { company: 'ZETA' }, '/radar');
        await web.send('post', '/radar', { company: 'zeta, s.l.' }, '/radar');
        expect((await web.get('/radar')).body.props.companies).toHaveLength(1);
        await prisma.followedCompany.updateMany({ where: { userId: user.id }, data: { lastCheckedAt: new Date(Date.now() - 1000) } });
        const job = await posting('Otra oferta');
        const to = { prisma, mailer };
        const notices = () => prisma.notification.findMany({ where: { userId: user.id } });
        await web.send('post', '/radar', { company: '...' }, '/radar');
        expect((await web.get('/radar')).body.props.companies).toHaveLength(1);
        expect((await web.send('post', `/notifications/${'-'.repeat(36)}/read`, {}, '/radar')).status).toBe(404);
        await sendRadar(to);
        expect(await notices()).toHaveLength(1);
        expect((await web.get(`/jobs/${job.id}`)).body.props.followedCompanyId).not.toBeNull();

        const ago = new Date(Date.now() - 20 * 86_400_000);
        await prisma.application.create({ data: { userId: user.id, jobListingId: job.id, status: 'applied', statusChangedAt: ago, appliedAt: ago, deadlineOn: new Date(new Date().toISOString().slice(0, 10)) } });
        await sendFollowUps(to);
        await sendFollowUps(to);
        await sendDeadlines(to);
        await sendDeadlines(to);
        expect((await notices()).map((n) => (n.data as { type: string }).type).sort()).toEqual(['deadline', 'follow_up', 'radar']);
    });

    it('solo atiende las tareas programadas con el secreto', async () => {
        const call = (authorization: string) => request(app.getHttpServer()).post('/tasks/daily').set('Authorization', authorization);
        delete process.env.CRON_SECRET;
        expect((await call('Bearer ')).status).toBe(404);
        process.env.CRON_SECRET = randomUUID() + randomUUID();
        expect((await call('Bearer otro')).status).toBe(401);
        expect((await call(`Bearer ${process.env.CRON_SECRET}`)).status).toBe(202);
        await writingIdle();
    });
});
