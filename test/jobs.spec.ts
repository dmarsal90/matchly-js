import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ghostSignals } from '../src/jobs/detail.js';
import { parseFilters } from '../src/jobs/filters.js';
import { paginate, parsePage } from '../src/shared/paginate.js';
import { PrismaService } from '../src/shared/prisma.service.js';
import { browser, testApp } from './helpers.js';

let app: NestExpressApplication;
let prisma: PrismaService;
let sourceId: number;
const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000);

const job = (i: number, data: object = {}) => ({
    sourceId,
    externalId: `t-${i}`,
    title: `Puesto ${i}`,
    company: 'Ejemplo',
    applyUrl: `https://example.com/apply/${i}`,
    sortAt: ago(100 - i),
    ...data,
});

beforeAll(async () => {
    app = await testApp();
    prisma = app.get(PrismaService);
    await prisma.jobListing.deleteMany();
    await prisma.source.deleteMany();
    sourceId = (await prisma.source.create({ data: { key: 'demo', name: 'Demo', homepageUrl: 'https://example.com' } })).id;
    await prisma.jobListing.createMany({
        data: [
            ...Array.from({ length: 45 }, (_, i) => job(i + 1)),
            job(46, { status: 'closed' }),
            job(47, { status: 'flagged' }),
            job(48, { sortAt: ago(24 * 90) }),
        ],
    });
});
afterAll(() => app.close());

const get = async (path: string) => (await browser(app)).get(path);
const titles = async (query: string) => ((await get(`/jobs?${query}`)).body.props.jobs.data as { title: string }[]).map((row) => row.title);

describe('paginación', () => {
    it('calcula los límites de cada página', () => {
        expect(paginate([1, 2, 3, 4, 5], 45, 3, 20).meta).toEqual({ current_page: 3, last_page: 3, per_page: 20, total: 45, from: 41, to: 45 });
        expect(paginate([], 0, 1, 20).meta).toMatchObject({ last_page: 1, from: null, to: null });
    });

    it.each(['abc', '-1', '0', '1.5', '99999999999999999999', ['2'], undefined])('la página %j es la 1', (raw) => {
        expect(parsePage(raw)).toBe(1);
    });
});

describe('filtros', () => {
    it('ignora lo que no reconoce', () => {
        const parsed = parseFilters({ work_mode: 'remote,luna', from: '2026-02-31', salary_min: '-5', per_page: '7', sort: 'relevance', country: 'esp' });
        expect(parsed).toMatchObject({ work_mode: ['remote'], from: null, salary_min: null, per_page: 20, sort: 'newest', country: null });
    });

    it('avisa de ofertas viejas o republicadas', () => {
        expect(ghostSignals(30, 0)).toBeNull();
        expect(ghostSignals(30, 2)).toEqual({ level: 'high', signals: ['old', 'reposted'] });
        expect(ghostSignals(60, 0)).toEqual({ level: 'medium', signals: ['very_old'] });
    });
});

describe('GET /jobs', () => {
    it('lista solo las abiertas y recientes, las más nuevas primero', async () => {
        const res = await get('/jobs');
        expect(res.body.component).toBe('jobs/Index');
        expect(res.body.props.jobs.meta.total).toBe(45);
        expect(res.body.props.jobs.data).toHaveLength(20);
        expect(res.body.props.jobs.data[0]).toMatchObject({ title: 'Puesto 45', salary: null, source: { key: 'demo' } });
        expect(res.body.props.viewer).toBeNull();
    });

    it('sirve la última página y una inexistente viene vacía', async () => {
        expect((await get('/jobs?page=3')).body.props.jobs.meta).toMatchObject({ from: 41, to: 45, last_page: 3 });
        const res = await get('/jobs?page=999999');
        expect(res.status).toBe(200);
        expect(res.body.props.jobs.data).toEqual([]);
    });

    it('busca en título, empresa, etiquetas y descripción', async () => {
        await prisma.jobListing.update({ where: { sourceId_externalId: { sourceId, externalId: 't-3' } }, data: { tags: ['rust'], description: '<p>Trabajo con grafeno</p>' } });
        expect(await titles('q=grafeno')).toEqual(['Puesto 3']);
        expect(await titles('q=rust')).toEqual(['Puesto 3']);
        expect(await titles('tag=RUST')).toEqual(['Puesto 3']);
        expect(await titles('q=uesto+45')).toEqual(['Puesto 45']);
    });

    it('trata comillas y comodines como texto', async () => {
        for (const q of ["'; DROP TABLE job_listings;--", '%', '_', '"']) {
            expect((await get(`/jobs?q=${encodeURIComponent(q)}`)).body.props.jobs.meta.total).toBe(0);
        }
        expect(await prisma.jobListing.count()).toBe(48);
    });

    it('filtra por sueldo y ordena por él, con los que no lo dicen al final', async () => {
        const set = (id: string, amount: number) =>
            prisma.jobListing.update({ where: { sourceId_externalId: { sourceId, externalId: id } }, data: { salaryAnnualMin: amount, salaryCurrency: 'EUR' } });
        await set('t-5', 90_000);
        await set('t-9', 50_000);
        expect(await titles('salary_min=40000&currency=eur&sort=salary')).toEqual(['Puesto 5', 'Puesto 9']);
        expect((await titles('sort=salary')).slice(0, 3)).toEqual(['Puesto 5', 'Puesto 9', 'Puesto 45']);
    });

    it('agrupa de mayor a menor', async () => {
        await prisma.jobListing.updateMany({ where: { externalId: { in: ['t-1', 't-2'] } }, data: { category: 'data' } });
        const res = await get('/jobs?group=category');
        expect(res.body.props.groups).toEqual({ '': 43, data: 2 });
        expect(res.body.props.jobs.data[0].category).toBeNull();
    });

    it('las presenciales solo salen si se piden', async () => {
        await prisma.jobListing.update({ where: { sourceId_externalId: { sourceId, externalId: 't-7' } }, data: { workMode: 'onsite', city: 'Madrid', countryCode: 'ES' } });
        expect((await get('/jobs')).body.props.jobs.meta.total).toBe(44);
        expect(await titles('work_mode=onsite')).toEqual(['Puesto 7']);
        expect(await titles('city=madrid')).toEqual(['Puesto 7']);
    });
});

describe('detalle de una oferta', () => {
    const find = (externalId: string) => prisma.jobListing.findUniqueOrThrow({ where: { sourceId_externalId: { sourceId, externalId } } });

    it('muestra la descripción y dónde solicitar, sin contar dos veces el mismo enlace', async () => {
        const main = await find('t-20');
        await prisma.jobListing.update({ where: { id: (await find('t-21')).id }, data: { duplicateOfId: main.id } });
        await prisma.jobApplyOption.create({ data: { jobListingId: main.id, publisher: 'Web', url: 'https://www.example.com/apply/20/', isDirect: true } });
        const res = await get(`/jobs/${main.id}/lo-que-sea`);
        expect(res.body.component).toBe('jobs/Show');
        expect(res.body.props.job).toHaveProperty('description');
        expect(res.body.props.applyOptions.map((o: { publisher: string }) => o.publisher)).toEqual(['Web', 'Demo']);
        const copy = await request(app.getHttpServer()).get(`/jobs/${(await find('t-21')).id}`);
        expect([copy.status, copy.headers.location]).toEqual([301, `/jobs/${main.id}`]);
    });

    it.each(['999999', 'abc', '1e3'])('%s no existe', async (id) => {
        expect((await request(app.getHttpServer()).get(`/jobs/${id}`)).status).toBe(404);
    });

    it('una oferta marcada solo la ve un administrador', async () => {
        expect((await request(app.getHttpServer()).get(`/jobs/${(await find('t-47')).id}`)).status).toBe(404);
    });

    it('el sitemap lista las visibles y robots.txt lo anuncia', async () => {
        const xml = (await request(app.getHttpServer()).get('/sitemap.xml')).text;
        expect(xml).toContain(`/jobs/${(await find('t-45')).id}/puesto-45-ejemplo</loc>`);
        expect(xml).not.toContain('puesto-46-');
        expect((await request(app.getHttpServer()).get('/robots.txt')).text).toContain('/sitemap.xml');
    });
});
