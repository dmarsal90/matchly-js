import type { NestExpressApplication } from '@nestjs/platform-express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { paginate, parsePage } from '../src/shared/paginate.js';
import { PrismaService } from '../src/shared/prisma.service.js';
import { browser, testApp } from './helpers.js';

let app: NestExpressApplication;
let prisma: PrismaService;

beforeAll(async () => {
    app = await testApp();
    prisma = app.get(PrismaService);
    await prisma.jobListing.deleteMany();
    await prisma.source.deleteMany();
    const source = await prisma.source.create({ data: { key: 'demo', name: 'Demo', homepageUrl: 'https://example.com' } });
    const job = (i: number, status = 'open') => ({ sourceId: source.id, title: `Puesto ${i}`, company: 'Ejemplo', applyUrl: 'https://example.com/apply', sortAt: new Date(2026, 0, 1, 0, i), status });
    await prisma.jobListing.createMany({ data: [...Array.from({ length: 45 }, (_, i) => job(i + 1)), job(46, 'closed'), job(47, 'flagged')] });
});
afterAll(() => app.close());

describe('paginación', () => {
    it('calcula los límites de cada página', () => {
        expect(paginate([1, 2, 3, 4, 5], 45, 3, 20).meta).toEqual({ current_page: 3, last_page: 3, per_page: 20, total: 45, from: 41, to: 45 });
        expect(paginate([], 0, 1, 20).meta).toMatchObject({ last_page: 1, from: null, to: null });
    });

    it.each(['abc', '-1', '0', '1.5', '99999999999999999999', ['2'], undefined])('la página %j es la 1', (raw) => {
        expect(parsePage(raw)).toBe(1);
    });
});

describe('GET /jobs', () => {
    const get = async (path: string) => (await browser(app)).get(path);

    it('lista las ofertas abiertas, las más nuevas primero', async () => {
        const res = await get('/jobs');
        expect(res.body.component).toBe('jobs/Index');
        expect(res.body.props.jobs.meta.total).toBe(45);
        expect(res.body.props.jobs.data).toHaveLength(20);
        expect(res.body.props.jobs.data[0]).toMatchObject({ title: 'Puesto 45', company: 'Ejemplo', salary: null, source: { key: 'demo' } });
        expect(res.body.props.viewer).toBeNull();
    });

    it('sirve la última página', async () => {
        expect((await get('/jobs?page=3')).body.props.jobs.meta).toMatchObject({ from: 41, to: 45, last_page: 3 });
    });

    it('una página inexistente viene vacía, sin error', async () => {
        const res = await get('/jobs?page=999999');
        expect(res.status).toBe(200);
        expect(res.body.props.jobs.data).toEqual([]);
    });
});
