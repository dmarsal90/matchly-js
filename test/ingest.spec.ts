import type { NestExpressApplication } from '@nestjs/platform-express';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { checkLinks, closeExpired, ingest, waiting } from '../src/ingest/run.js';
import type { Source } from '../src/ingest/source.js';
import { PrismaService } from '../src/shared/prisma.service.js';
import { testApp } from './helpers.js';

let app: NestExpressApplication;
let prisma: PrismaService;

type Item = { id: string; title: string; company?: string; url?: string; text?: string; options?: string[] };

/** A source that answers with whatever the test says. */
const fake = (key: string, items: () => Item[], extra: Partial<Source> = {}): Source => ({
    key,
    name: key,
    homepage: 'https://example.com',
    interval: 60,
    rate: 1000,
    async *fetch() {
        for (const item of items()) yield { id: item.id, data: item };
    },
    normalize(data) {
        const item = data as Item;
        return {
            title: item.title,
            company: item.company ?? 'Acme',
            description: item.text ?? '<p>Texto</p>',
            applyUrl: item.url ?? `https://${key}.example.com/${item.id}`,
            locationText: 'Remote',
            applyOptions: item.options?.map((url) => ({ publisher: 'P', url, isDirect: false })),
        };
    },
    ...extra,
});

const job = (externalId: string, source = 'uno') => prisma.jobListing.findFirstOrThrow({ where: { externalId, source: { key: source } }, include: { applyOptions: true } });

beforeAll(async () => {
    app = await testApp();
    prisma = app.get(PrismaService);
});
beforeEach(async () => {
    await prisma.jobListing.deleteMany();
    await prisma.source.deleteMany();
});
afterAll(() => app.close());

describe('ingesta', () => {
    it('crea, actualiza y cierra lo que desaparece', async () => {
        let items: Item[] = [{ id: '1', title: 'Uno', options: ['https://a.example.com/1', 'http://127.0.0.1/'] }, { id: '2', title: 'Dos' }, { id: '3', title: '' }];
        const source = fake('uno', () => items);
        expect(await ingest(prisma, source)).toMatchObject({ fetched: 3, created: 2, skipped: 1 });
        expect((await job('1')).applyOptions.map((o) => o.url)).toEqual(['https://a.example.com/1']);

        items = [{ id: '1', title: 'Uno', text: '<p>Nuevo</p>' }];
        expect(await ingest(prisma, source)).toMatchObject({ updated: 1, closed: 1 });
        expect(await job('2')).toMatchObject({ status: 'closed', closeReason: 'removed_from_source' });

        items = [{ id: '1', title: 'Uno', text: '<p>Nuevo</p>' }, { id: '2', title: 'Dos' }];
        expect(await ingest(prisma, source)).toMatchObject({ unchanged: 1, updated: 1 });
        expect(await job('2')).toMatchObject({ status: 'open', closeReason: null });
    });

    it('enlaza la misma oferta de otra fuente como copia y aparta las sospechosas', async () => {
        await ingest(prisma, fake('uno', () => [{ id: '1', title: 'Backend Developer' }]));
        const report = await ingest(prisma, fake('dos', () => [{ id: '9', title: 'Backend developer (remote)' }, { id: '10', title: 'Otro', text: 'Pay a training fee' }]));
        expect(report).toMatchObject({ created: 0, duplicates: 1, flagged: 1 });
        expect((await job('9', 'dos')).duplicateOfId).toBe((await job('1')).id);
        expect((await job('10', 'dos')).status).toBe('flagged');
    });

    it('una oferta publicada que se vuelve sospechosa deja de verse', async () => {
        const base: Item[] = [{ id: '1', title: 'Uno' }, { id: '2', title: 'Dos' }, { id: '3', title: 'Tres' }];
        let items = base;
        const source = fake('uno', () => items);
        await ingest(prisma, source);
        items = [{ ...base[0], text: 'Pay a training fee' }, base[1], { ...base[2], url: 'https://otro.example.com/3' }];
        expect(await ingest(prisma, source)).toMatchObject({ updated: 2, flagged: 1 });
        expect(await job('1')).toMatchObject({ status: 'flagged', flagReasons: ['upfront_payment'] });
        // Once someone approves it, the same content stays approved.
        await prisma.jobListing.update({ where: { id: (await job('1')).id }, data: { status: 'open' } });
        await ingest(prisma, source);
        expect((await job('1')).status).toBe('open');
        // Gone and back with something suspicious: not reopened as it was.
        items = [base[0]];
        await ingest(prisma, source);
        items = [base[0], { ...base[1], text: 'Pay a training fee' }];
        await ingest(prisma, source);
        expect(await job('2')).toMatchObject({ status: 'flagged', closeReason: null, closedAt: null });
    });

    it('no cierra nada tras un fallo parcial, una búsqueda o una respuesta vacía', async () => {
        await ingest(prisma, fake('uno', () => [{ id: '1', title: 'Uno' }]));
        const other = [{ id: '2', title: 'Dos' }];
        await ingest(prisma, fake('uno', () => other, { async *fetch(context) { context.failures.push('x'); yield { id: '2', data: other[0] }; } }));
        await ingest(prisma, fake('uno', () => other, { sample: true }));
        await ingest(prisma, fake('uno', () => []));
        expect((await job('1')).status).toBe('open');
    });

    it('no deja dos ejecuciones de la misma fuente a la vez', async () => {
        let release!: () => void;
        const gate = new Promise<void>((done) => (release = done));
        const slow = fake('uno', () => [], { async *fetch() { await gate; yield { id: '1', data: { id: '1', title: 'Uno' } }; } });
        const first = ingest(prisma, slow);
        await new Promise((done) => setTimeout(done, 100));
        expect(await ingest(prisma, slow)).toBeNull();
        release();
        expect(await first).toMatchObject({ created: 1 });
        expect(await ingest(prisma, slow)).toMatchObject({ unchanged: 1 });
    });

    it('una fila que no se puede guardar no tumba la fuente ni cierra nada', async () => {
        await ingest(prisma, fake('uno', () => [{ id: '1', title: 'Uno' }]));
        const bad = fake('uno', () => [{ id: '2', title: 'Dos' }, { id: '3', title: 'Tres' }], {
            normalize: (data) => ({ title: (data as Item).title, company: 'A', description: '', applyUrl: 'https://a.example.com/x', locationText: 'Remote', employmentType: (data as Item).id === '2' ? 'x'.repeat(99) : null }),
        });
        const report = await ingest(prisma, bad);
        expect(report).toMatchObject({ created: 1, closed: 0 });
        expect(report!.failures).toHaveLength(1);
        expect((await job('1')).status).toBe('open');
        expect(await job('3')).toBeTruthy();
    });

    it('apunta el fallo y espera cada vez más', async () => {
        const broken = fake('uno', () => [], { fetch: () => { throw new Error('caída'); } });
        await expect(ingest(prisma, broken)).rejects.toThrow('caída');
        const source = await prisma.source.findUniqueOrThrow({ where: { key: 'uno' } });
        expect(source).toMatchObject({ consecutiveFailures: 1, lastError: 'caída' });
        expect(await prisma.ingestionRun.findFirstOrThrow()).toMatchObject({ status: 'failed' });
        expect(await waiting(prisma, broken)).toMatch(/not due/);
        expect(await waiting(prisma, broken, true)).toBeNull();
        expect(await waiting(prisma, { ...broken, monthlyLimit: 1 }, true)).toBe('free plan used up');
        await prisma.source.update({ where: { key: 'uno' }, data: { enabled: false } });
        expect(await waiting(prisma, broken, true)).toBe('disabled by an admin');
    });

    it('cierra las caducadas y las de enlace muerto', async () => {
        await ingest(prisma, fake('uno', () => [{ id: '1', title: 'Uno' }, { id: '2', title: 'Dos' }, { id: '3', title: 'Tres' }]));
        await prisma.jobListing.update({ where: { id: (await job('1')).id }, data: { sortAt: new Date(Date.now() - 90 * 86_400_000) } });
        expect(await closeExpired(prisma)).toBe(1);
        expect(await checkLinks(prisma, 200, async (url) => url.endsWith('/2'), async () => {})).toEqual({ checked: 2, closed: 1 });
        expect((await job('2')).closeReason).toBe('link_dead');
        expect((await job('3')).linkCheckedAt).not.toBeNull();
    });

    it('comprueba todos los enlaces de un mismo sitio, a su ritmo', async () => {
        const items = Array.from({ length: 35 }, (_, i) => ({ id: String(i), title: `T${i}`, url: `https://same.example.com/${i}` }));
        await ingest(prisma, fake('uno', () => items));
        let waits = 0;
        expect(await checkLinks(prisma, undefined, async () => false, async () => { waits++; })).toEqual({ checked: 35, closed: 0 });
        expect(waits).toBe(34);
        expect(await prisma.jobListing.count({ where: { linkCheckedAt: null } })).toBe(0);
    });
});
