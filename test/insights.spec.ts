import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { coursesFor, hoursFor } from '../src/applications/courses.js';
import { calendar, studyPlan } from '../src/applications/study-plan.js';
import { hashPassword } from '../src/identity/password.js';
import { prune } from '../src/identity/privacy.js';
import { PrismaService } from '../src/shared/prisma.service.js';
import { browser, testApp } from './helpers.js';

const password = randomUUID();
let app: NestExpressApplication;
let prisma: PrismaService;
let jobId: number;
const clean = async () => {
    await prisma.user.deleteMany({ where: { email: { endsWith: '@informe.invalid' } } });
    await prisma.source.deleteMany({ where: { key: 'informe' } });
};

beforeAll(async () => {
    app = await testApp();
    prisma = app.get(PrismaService);
    await clean();
    const source = await prisma.source.create({ data: { key: 'informe', name: 'Informe', homepageUrl: 'https://example.com' } });
    jobId = (await prisma.jobListing.create({ data: { sourceId: source.id, externalId: '1', title: '<script>alert(1)</script>', company: 'Acme', description: 'We need PHP.', applyUrl: 'https://example.com/1' } })).id;
});
afterAll(async () => {
    await clean();
    await app.close();
});

async function signedIn() {
    const email = `ines-${randomUUID()}@informe.invalid`;
    const user = await prisma.user.create({ data: { name: 'Inés', email, locale: 'es', password: await hashPassword(password), emailVerifiedAt: new Date() } });
    const appliedAt = new Date(Date.now() - 20 * 86_400_000);
    await prisma.application.create({
        data: { userId: user.id, jobListingId: jobId, status: 'interview', statusChangedAt: new Date(), appliedAt, events: { create: { type: 'status_changed', status: 'interview', occurredAt: new Date() } } },
    });
    const missing = { missing_skills: [{ skill: 'kubernetes', name: 'Kubernetes', required: true }] };
    await prisma.jobMatch.create({ data: { userId: user.id, jobListingId: jobId, score: 70, level: 'high', eligible: true, result: missing, computedAt: new Date() } });
    const web = await browser(app);
    await web.get('/login');
    await web.send('post', '/login', { email, password });
    return { user, web };
}

describe('informes', () => {
    it('muestra huecos y embudo, comparte un informe sin sesión y lo revoca', async () => {
        const { web, user } = await signedIn();
        const { props } = (await web.get('/insights?hours=10')).body;
        expect(props.skillGaps.skills[0]).toMatchObject({ skill: 'kubernetes', only_gap: 1, tracked: 1 });
        expect(props.funnel.stages[1]).toEqual({ key: 'interview', count: 1 });
        expect(props.funnel.timing.first_response_days).toBe(20);
        expect(props.experiments.map((i: { key: string }) => i.key)).toContain('follow_up_sooner');
        expect(props.studyPlan.hours_per_week).toBe(10);
        expect((await web.get('/insights/plan.ics')).text).toContain('BEGIN:VEVENT');

        await web.send('post', '/insights/share', { days: 7, with_name: false }, '/insights');
        const url = (await web.get('/insights')).body.props.newShareUrl as string;
        expect((await web.get('/insights')).body.props.newShareUrl).toBeNull();
        const path = new URL(url).pathname;
        const shared = await request(app.getHttpServer()).get(path);
        expect(shared.status).toBe(200);
        expect(shared.text).toContain('Kubernetes');
        expect(shared.text).not.toContain('<script>');
        expect(shared.text).not.toContain('Inés');
        expect(shared.headers['x-robots-tag']).toContain('noindex');
        const report = await prisma.sharedReport.findFirstOrThrow({ where: { userId: user.id } });
        expect(report.html).not.toContain('Kubernetes');
        expect(report.views).toBe(1);

        const other = await signedIn();
        expect((await other.web.send('delete', `/insights/share/${report.id}`, {}, '/insights')).status).toBe(403);
        await web.send('delete', `/insights/share/${report.id}`, {}, '/insights');
        expect((await request(app.getHttpServer()).get(path)).status).toBe(404);
        await prisma.sharedReport.create({ data: { userId: user.id, tokenHash: 'x'.repeat(64), html: 'x', expiresAt: new Date(Date.now() - 1000) } });
        await prune(prisma);
        expect(await prisma.sharedReport.count({ where: { userId: user.id } })).toBe(0);
    });

    it('no tropieza con una habilidad que se llame como algo de JavaScript', () => {
        expect(coursesFor('constructor', 'Constructor').every((course) => !course.curated)).toBe(true);
        expect(hoursFor('constructor')).toBe(hoursFor('nada'));
    });

    it('reparte las horas en cuatro semanas y dobla las líneas del calendario sin partir letras', () => {
        const plan = studyPlan([{ skill: 'a', name: 'A', hours: 30, courses: [] }, { skill: 'b', name: 'B', hours: 5, courses: [] }], 5, new Date('2026-12-25T10:00:00Z'));
        expect(plan.weeks.map((w) => [w.starts_on, w.total])).toEqual([['2026-12-28', 5], ['2027-01-04', 5], ['2027-01-11', 5], ['2027-01-18', 5]]);
        expect(plan.continues).toEqual([{ name: 'A', hours: 10 }]);
        expect(plan.left_out).toEqual(['B']);
        const ics = calendar('Matchly', new Date(0), [{ uid: 'x', date: '2026-12-28', summary: 'ñ;'.repeat(60), description: '', url: null }]);
        expect(ics.split('\r\n').every((line) => Buffer.byteLength(line) <= 75)).toBe(true);
        expect(ics.replaceAll('\r\n ', '')).toContain(`SUMMARY:${'ñ\\;'.repeat(60)}`);
    });
});
