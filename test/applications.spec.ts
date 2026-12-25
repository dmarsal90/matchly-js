import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { companyKey, discoverFacts, extractFacts } from '../src/applications/company.js';
import { hashPassword } from '../src/identity/password.js';
import { PrismaService } from '../src/shared/prisma.service.js';
import { browser, testApp } from './helpers.js';

const password = randomUUID();
let app: NestExpressApplication;
let prisma: PrismaService;
let jobId: number;
const clean = async () => {
    await prisma.user.deleteMany({ where: { email: { endsWith: '@candidatura.invalid' } } });
    await prisma.source.deleteMany({ where: { key: 'candidatura' } });
};

beforeAll(async () => {
    app = await testApp();
    prisma = app.get(PrismaService);
    await clean();
    const source = await prisma.source.create({ data: { key: 'candidatura', name: 'Candidatura', homepageUrl: 'https://example.com' } });
    jobId = (await prisma.jobListing.create({ data: { sourceId: source.id, externalId: '1', title: 'Dev', company: 'Acme, S.L.', applyUrl: 'https://example.com/1' } })).id;
});
afterAll(async () => {
    await clean();
    await app.close();
});

async function signedIn() {
    const email = `ana-${randomUUID()}@candidatura.invalid`;
    const user = await prisma.user.create({ data: { name: 'Ana', email, password: await hashPassword(password), emailVerifiedAt: new Date() } });
    const web = await browser(app);
    await web.get('/login');
    await web.send('post', '/login', { email, password });
    return { user, web };
}

describe('candidaturas', () => {
    it('guarda una oferta, sigue su historia y la protege de otras personas', async () => {
        const { user, web } = await signedIn();
        await web.send('post', `/jobs/${jobId}/save`, {}, '/jobs');
        expect((await web.get(`/jobs/${jobId}`)).body.props.job.tracking_status).toBe('saved');
        const { id } = await prisma.application.findFirstOrThrow({ where: { userId: user.id } });

        await web.send('patch', `/applications/${id}`, { status: 'applied', notes: 'Enviada' }, '/applications');
        await web.send('patch', `/applications/${id}/deadline`, { deadline: '2026-02-30' }, '/applications');
        let [card] = (await web.get('/applications')).body.props.applications;
        expect(card).toMatchObject({ status: 'applied', notes: 'Enviada', deadline_on: null, thank_you_draft: null });
        expect(card.follow_up_draft).toContain('Acme');

        await web.send('post', `/applications/${id}/events`, { type: 'interview', note: 'Primera' }, '/applications');
        await web.send('post', `/applications/${id}/events`, { type: 'interview' }, '/applications');
        await web.send('patch', `/applications/${id}/deadline`, { deadline: '2027-01-31' }, '/applications');
        [card] = (await web.get('/applications')).body.props.applications;
        expect(card).toMatchObject({ status: 'interview', deadline_on: '2027-01-31', follow_up_draft: null });
        expect(card.thank_you_draft).toContain('Ana');
        expect(card.events.filter((e: { type: string }) => e.type === 'interview').map((e: { round: number }) => e.round)).toEqual([1, 2]);

        const raw = await prisma.application.findUniqueOrThrow({ where: { id }, include: { events: true } });
        expect(JSON.stringify(raw)).not.toMatch(/Enviada|Primera/);

        const other = await signedIn();
        for (const [method, path] of [['patch', `/applications/${id}`], ['delete', `/applications/${id}`], ['post', `/applications/${id}/events`]] as const) {
            expect((await other.web.send(method, path, { status: 'saved', type: 'note' }, '/applications')).status).toBe(404);
        }
        expect((await other.web.get('/applications')).body.props.applications).toEqual([]);

        // Saving again takes it off the board.
        await web.send('post', `/jobs/${jobId}/save`, {}, '/jobs');
        expect(await prisma.application.count({ where: { userId: user.id } })).toBe(0);
    });

    it('guarda datos de una empresa y solo su dueño los toca', async () => {
        const { user, web } = await signedIn();
        await web.send('post', '/company-notes', { company: 'ACME', fact: 'Trabajan en remoto', source_url: 'http://127.0.0.1/x' }, `/jobs/${jobId}`);
        expect(await prisma.companyNote.count({ where: { userId: user.id } })).toBe(0);
        await web.send('post', '/company-notes', { company: 'ACME', fact: 'Trabajan en remoto' }, `/jobs/${jobId}`);
        // The same company however the posting writes it.
        const [note] = (await web.get(`/jobs/${jobId}`)).body.props.companyNotes;
        expect(note).toMatchObject({ fact: 'Trabajan en remoto', approved: true });
        const other = await signedIn();
        expect((await other.web.send('delete', `/company-notes/${note.id}`, {}, '/jobs')).status).toBe(404);
        expect((await other.web.get(`/jobs/${jobId}`)).body.props.companyNotes).toEqual([]);
    });

    it('propone datos de las páginas de la empresa, respetando robots y sin contactos', async () => {
        const { user } = await signedIn();
        const page = `<head><meta name="description" content="Acme builds warehouse software for small shops across Europe."></head>
            <nav><p>This navigation paragraph is long enough but must be left out of the facts.</p></nav>
            <p>Write to hello@acme.example to reach the whole team about anything you like.</p>
            <p>Our team of <b>twelve</b> people works remotely &amp; ships a release every week.</p>`;
        expect(extractFacts(page)).toEqual([
            'Acme builds warehouse software for small shops across Europe.',
            'Our team of twelve people works remotely & ships a release every week.',
        ]);
        expect(companyKey('Ácme, S.L.')).toBe(companyKey('ACME'));
        const asked: string[] = [];
        const result = await discoverFacts(prisma, user.id, 'Acme', 'https://acme.example/x', async (url) => {
            asked.push(new URL(url).pathname);
            if (url.endsWith('robots.txt')) return { url, body: 'User-agent: *\nDisallow: /about' };
            // /company is someone else's site by now.
            return { url: url.endsWith('/company') ? 'https://other.example/company' : url, body: page };
        });
        expect(asked).toEqual(['/robots.txt', '/', '/company', '/careers']);
        expect(result).toEqual({ added: 2, pages: 2 });
        const stored = await prisma.companyNote.findMany({ where: { userId: user.id, approved: false, origin: 'web' } });
        expect(stored).toHaveLength(2);
        expect(JSON.stringify(stored)).not.toContain('warehouse');
    });
});
