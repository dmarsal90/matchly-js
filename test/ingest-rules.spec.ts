import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { classify, extractRegions } from '../src/ingest/classify.js';
import { clean, salaryFrom } from '../src/ingest/draft.js';
import { Http } from '../src/ingest/http.js';
import { isDead } from '../src/ingest/link-check.js';
import { toJob } from '../src/ingest/pipeline.js';
import type { Context, Source } from '../src/ingest/source.js';
import { allSources, enabled } from '../src/ingest/sources/index.js';
import { canonicalUrl, fingerprint, parseSalary, sanitize, splitTitle, suspicionReasons } from '../src/ingest/text.js';
import { isPublicIp, looksPublic, resolvePublic } from '../src/shared/public-url.js';

const fixture = (name: string) => readFileSync(new URL(`./fixtures/providers/${name}`, import.meta.url), 'utf8');

/** Runs a source against its recorded answers, without the network. */
async function run(key: string, answer: (url: string) => string, env: NodeJS.ProcessEnv = {}) {
    const source = allSources(env).find((s) => s.key === key)!;
    const send = vi.fn(async (url: URL | RequestInfo) => new Response(answer(String(url))));
    const context: Context = {
        http: new Http(1000, 1, send as typeof fetch, async () => {}),
        env,
        maxAgeDays: 100_000,
        failures: [],
        companies: async () => [{ id: 1, identifier: 'acme', name: 'Acme' }],
        companyDone: async () => {},
    };
    const jobs = [];
    for await (const raw of source.fetch(context)) jobs.push(toJob(source, raw, new Date(0)));
    return { jobs, failures: context.failures, urls: send.mock.calls.map((call) => String(call[0])) };
}

const KEYS = { JSEARCH_API_KEY: 'k', SERPAPI_API_KEY: 'k' };

describe('fuentes', () => {
    it.each([
        ['remotive', 'remotive.json'],
        ['remoteok', 'remoteok.json'],
        ['jobicy', 'jobicy.json'],
        ['himalayas', 'himalayas.json'],
        ['arbeitnow', 'arbeitnow.json'],
        ['puentetalent', 'puentetalent.json'],
        ['getonboard', 'getonboard.json'],
        ['remotelanders', 'remotelanders.json'],
        ['remotejobsorg', 'remotejobsorg.json'],
        ['workingnomads', 'workingnomads.json'],
        ['weworkremotely', 'weworkremotely.rss'],
        ['greenhouse', 'greenhouse.json'],
        ['lever', 'lever.json'],
        ['ashby', 'ashby.json'],
        ['workable', 'workable.json'],
        ['jsearch', 'jsearch.json'],
    ])('%s entiende su respuesta', async (key, file) => {
        const { jobs, failures } = await run(key, () => fixture(file), KEYS);
        const read = jobs.filter((job) => typeof job !== 'string');
        expect(failures).toEqual([]);
        expect(read.length).toBeGreaterThan(0);
        for (const job of read) {
            expect(job.externalId).toBeTruthy();
            expect(job.data.title && job.data.company).toBeTruthy();
            expect(job.data.applyUrl).toMatch(/^https?:\/\//);
            expect(job.data.description).not.toMatch(/<script|onerror=|javascript:/i);
        }
    });

    it('smartrecruiters pide el detalle de las remotas', async () => {
        const onsite = await run('smartrecruiters', () => fixture('smartrecruiters_list.json'));
        expect(onsite.jobs).toEqual([]);
        const remote = (file: string) => fixture(file).replaceAll('"remote": false', '"remote": true');
        const { jobs } = await run('smartrecruiters', (url) => remote(url.includes('/postings?') ? 'smartrecruiters_list.json' : 'smartrecruiters_detail.json'));
        expect(jobs.filter((job) => typeof job !== 'string').length).toBeGreaterThan(0);
    });

    it('serpapi sustituye a jsearch si se pide', async () => {
        const { jobs } = await run('jsearch', () => fixture('serpapi.json'), { ...KEYS, GOOGLE_FOR_JOBS_DRIVER: 'serpapi' });
        expect(jobs.some((job) => typeof job !== 'string' && job.applyOptions.length > 0)).toBe(true);
    });

    it('ninguna revienta con datos sin sentido', () => {
        for (const source of allSources(KEYS)) {
            for (const data of [null, {}, [], 'x', { title: {} }]) expect(source.normalize(data, '1')).toBeNull();
        }
    });

    it('las que necesitan clave quedan apagadas sin ella', () => {
        const on = (env: NodeJS.ProcessEnv) => allSources(env).filter((s) => enabled(s, env)).map((s) => s.key);
        expect(on({})).toContain('remotive');
        expect(on({})).not.toContain('adzuna');
        expect(on({ JOBS_REMOTIVE_ENABLED: 'false' })).not.toContain('remotive');
        expect(on({ JSEARCH_API_KEY: 'k' })).toEqual(expect.arrayContaining(['jsearch', 'linkedin', 'googlejobs', 'bingjobs']));
    });

    const plain = (draft: object) =>
        ({ normalize: () => ({ title: 'T', company: 'C', description: '', applyUrl: 'https://a.test/1', ...draft }) }) as unknown as Source;
    const read = (draft: object) => toJob(plain(draft), { id: '1', data: {} }, new Date(0));

    it('un texto enorme no bloquea la ejecución', () => {
        const started = Date.now();
        for (const huge of [`a${' '.repeat(400_000)}b`, '('.repeat(400_000), '<'.repeat(400_000)]) {
            read({ title: huge, description: huge, locationText: huge, salaryText: huge, company: huge });
        }
        clean('<'.repeat(400_000));
        parseSalary(`1${' 1'.repeat(200_000)}x`);
        expect(Date.now() - started).toBeLessThan(4000);
    });

    it('datos que la base de datos rechazaría no llegan a ella', () => {
        expect(read({ applyUrl: 'https://a.test/1\u0000' })).toBe('invalid_url');
        const job = toJob(plain({ applyOptions: [{ publisher: 'P\u0000', url: 'https://a.test/2', isDirect: false }], postedAt: new Date(NaN), salary: { min: 9e10, max: null, currency: 'USD', period: 'hour' } }), { id: 'x\u0000', data: {} }, new Date(0));
        expect(job).toMatchObject({ externalId: 'x', applyOptions: [{ publisher: 'P' }], data: { postedAt: null, salaryMin: null, salaryAnnualMin: null } });
    });

    it('smartrecruiters conserva lo leído si un detalle falla', async () => {
        const posting = (id: string) => ({ id, name: 'Dev', location: { remote: true }, postingUrl: `https://a.test/${id}`, company: { name: 'A' } });
        const { jobs, failures } = await run('smartrecruiters', (url) => {
            if (url.includes('/postings?')) return JSON.stringify({ content: [posting('1'), posting('2'), posting('3')] });
            return url.endsWith('/2') ? 'no es json' : JSON.stringify(posting(url.split('/').pop()!));
        });
        expect(jobs).toHaveLength(2);
        expect(failures).toHaveLength(1);
    });

    it('lever no parte la ciudad por la coma', async () => {
        const { jobs } = await run('lever', () => JSON.stringify([{ id: '1', text: 'Dev', hostedUrl: 'https://a.test/1', categories: { location: 'San Francisco, CA' } }]));
        expect(jobs[0]).toMatchObject({ data: { countryCode: 'US' } });
    });

    it('puente talent compone la dirección como la app original', () => {
        const source = allSources({}).find((s) => s.key === 'puentetalent')!;
        expect(source.normalize({ title: 'Senior Node.js Developer (C#) - Remote' }, '7')?.applyUrl).toBe('https://puentetalent.com/jobs/senior-nodejs-developer-c-remote-7');
    });

    it('una fuente rota no descarta las demás ofertas', () => {
        const broken = { normalize: () => { throw new Error('boom'); } } as unknown as Source;
        expect(toJob(broken, { id: '1', data: {} }, new Date(0))).toBe('normalizer_error');
    });
});

describe('limpieza', () => {
    it('deja solo el marcado permitido', () => {
        const html = sanitize('<h1 onclick="x()">A</h1><script>x()</script><img src=x onerror=x()><a href="javascript:x()">b</a><a href="//evil.test">c</a><p> </p>');
        expect(html).toBe('<h3>A</h3><a target="_blank" rel="nofollow noopener noreferrer">b</a><a target="_blank" rel="nofollow noopener noreferrer">c</a>');
    });

    it('iguala enlaces y ofertas repetidas', () => {
        expect(canonicalUrl('http://www.Example.com/job/1/?utm_source=x&b=2&a=1&ref=y')).toBe('https://example.com/job/1?a=1&b=2');
        expect(fingerprint('Senior Developer (Remote)', 'Acme Inc.')).toBe(fingerprint('Senior developer', 'acme'));
        expect(fingerprint('Developer', 'Acme', 'Madrid')).not.toBe(fingerprint('Developer', 'Acme'));
    });

    it('lee sueldos', () => {
        expect(parseSalary('$80k - $100k')).toEqual({ min: 80_000, max: 100_000, currency: 'USD', period: 'year' });
        expect(parseSalary('35 €/hora')).toMatchObject({ min: 35, currency: 'EUR', period: 'hour' });
        expect(parseSalary('competitive')).toBeNull();
        expect(salaryFrom(120_000, 90_000, 'usd', 'hour')).toEqual({ min: 90_000, max: 120_000, currency: 'USD', period: 'year' });
        expect(splitTitle('Backend Developer - $90k-$120k')).toEqual({ title: 'Backend Developer', salary: '$90k-$120k' });
    });

    it('marca las ofertas sospechosas', () => {
        expect(suspicionReasons('Assistant', '<p>Contact us on Telegram, there is a training fee</p>')).toEqual(['off_platform_contact', 'upfront_payment']);
        expect(suspicionReasons('Developer', '<p>We use Signal processing</p>')).toEqual([]);
    });
});

describe('clasificación', () => {
    const base = { title: 'Senior Frontend Developer', company: 'A', description: '', applyUrl: 'https://a.test/' };

    it('deduce modalidad, alcance, puesto y nivel', () => {
        expect(classify({ ...base, locationText: 'Remote - Europe' })).toMatchObject({ workMode: 'remote', remoteScope: 'region', allowedRegions: ['EUROPE'], role: 'frontend', category: 'software_development', seniority: 'senior', city: null });
        expect(classify({ ...base, locationText: 'Madrid, España' })).toMatchObject({ workMode: 'onsite', remoteScope: null, city: 'Madrid', countryCode: 'ES' });
        expect(classify({ ...base, locationText: 'Worldwide', remoteByDefault: true })).toMatchObject({ remoteScope: 'worldwide', allowedRegions: [] });
    });

    it('no toma una restricción por ciudad', () => {
        expect(classify({ ...base, locationText: 'USA Only', remoteByDefault: true })).toMatchObject({ city: null, countryCode: 'US' });
    });

    it('no confunde nombres de países parecidos', () => {
        expect(extractRegions('Nigeria')).toEqual(['NG']);
        expect(extractRegions('Austin, TX')).toEqual(['US']);
    });
});

describe('direcciones peligrosas', () => {
    it.each(['127.0.0.1', '10.1.2.3', '169.254.169.254', '192.168.0.1', '100.64.0.1', '0.0.0.0', '::1', '::', 'fc00::1', 'fe80::1', '::ffff:127.0.0.1', '64:ff9b::a9fe:a9fe', '2002:7f00:1::'])('%s no es pública', (ip) => {
        expect(isPublicIp(ip)).toBe(false);
    });

    it('rechaza direcciones internas escritas de cualquier forma', () => {
        for (const url of ['http://localhost/', 'http://0x7f.1/', 'http://2130706433/', 'http://[::1]/', 'http://intranet/', 'http://db.internal./', 'file:///etc/passwd', 'http://u:p@a.test/', 'http://a.test:22/']) {
            expect(looksPublic(url), url).toBe(false);
        }
        expect(looksPublic('https://example.com/job')).toBe(true);
        expect(isPublicIp('93.184.216.34')).toBe(true);
    });

    it('rechaza un nombre que resuelve a una dirección privada', async () => {
        await expect(resolvePublic('evil.test', async () => [{ address: '93.184.216.34', family: 4 }, { address: '10.0.0.1', family: 4 }])).rejects.toThrow();
    });

    it('cierra solo lo que claramente ya no existe, sin seguir a sitios internos', async () => {
        const site = (answers: Record<string, { status: number; location?: string }>) => vi.fn(async (url: URL) => answers[url.href] ?? { status: 200 });
        expect(await isDead('https://a.test/x', site({ 'https://a.test/x': { status: 404 } }))).toBe(true);
        expect(await isDead('https://a.test/x', site({ 'https://a.test/x': { status: 500 } }))).toBe(false);
        expect(await isDead('https://a.test/x', site({ 'https://a.test/x': { status: 302, location: '/404' } }))).toBe(true);
        const send = site({ 'https://a.test/x': { status: 302, location: 'http://127.0.0.1/' } });
        expect(await isDead('https://a.test/x', send)).toBe(false);
        expect(send).toHaveBeenCalledTimes(1);
    });
});

describe('peticiones', () => {
    it('reintenta lo pasajero y no filtra claves en el error', async () => {
        const send = vi.fn(async () => new Response('', { status: 503 }));
        const http = new Http(1000, 3, send as typeof fetch, async () => {});
        const error = await http.json('https://api.test/x', { query: { app_key: 'supersecreto' } }).catch((e: Error) => e);
        expect(send).toHaveBeenCalledTimes(3);
        expect((error as Error).message).toBe('Request to api.test/x failed (503)');
    });
});
