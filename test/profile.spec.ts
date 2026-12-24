import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import { request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { hashPassword } from '../src/identity/password.js';
import { exportData, revokeConsent } from '../src/identity/privacy.js';
import { cvText, cvType, DOCX, PDF } from '../src/profile/cv.js';
import { normalizeSkill } from '../src/profile/skill-catalog.js';
import { PrismaService } from '../src/shared/prisma.service.js';
import { files } from '../src/shared/storage.js';
import { assetVersion, browser, testApp } from './helpers.js';

const password = randomUUID();
let app: NestExpressApplication;
let prisma: PrismaService;

/** A one-page PDF that says `text`. */
function pdf(text: string): Buffer {
    const stream = `BT /F1 12 Tf 20 100 Td (${text}) Tj ET`;
    const objects = [
        '<< /Type /Catalog /Pages 2 0 R >>',
        '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
        '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
        `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
        '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    ];
    let body = '%PDF-1.4\n';
    const offsets = objects.map((object, i) => {
        const at = body.length;
        body += `${i + 1} 0 obj\n${object}\nendobj\n`;
        return at;
    });
    const xref = body.length;
    body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
    return Buffer.from(`${body}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
}
const docx = (xml: string) => Buffer.from(zipSync({ 'word/document.xml': strToU8(xml) }));

beforeAll(async () => {
    app = await testApp();
    prisma = app.get(PrismaService);
});
const clean = () => prisma.user.deleteMany({ where: { email: { endsWith: '@perfil.invalid' } } });
beforeEach(clean);
afterAll(async () => {
    await clean();
    await app.close();
});

async function signedIn(name = 'eva') {
    const email = `${name}-${randomUUID()}@perfil.invalid`;
    const user = await prisma.user.create({ data: { name, email, password: await hashPassword(password), emailVerifiedAt: new Date() } });
    const web = await browser(app);
    await web.get('/login');
    await web.send('post', '/login', { email, password });
    return { user, web };
}

/** Multipart goes outside the JSON helper. */
async function upload(web: Awaited<ReturnType<typeof browser>>, content: Buffer, filename: string, consent = '1') {
    return web.upload('/profile/cv', { consent }, content, filename, { 'X-Inertia-Version': await assetVersion(app) });
}

describe('lectura de CV', () => {
    it('reconoce el tipo por el contenido y saca el texto', async () => {
        expect(cvType(pdf('x'), 'cv.pdf')).toBe(PDF);
        expect(cvType(Buffer.from('<html>'), 'cv.pdf')).toBeNull();
        expect(cvType(docx('<w:p/>'), 'cv.exe')).toBeNull();
        expect(await cvText(pdf('Ingeniera de datos'), PDF)).toContain('Ingeniera de datos');
        expect(await cvText(docx('<w:p><w:t>Uno &amp; dos</w:t></w:p><w:p><w:t>tres</w:t></w:p>'), DOCX)).toBe('Uno & dos\ntres');
        await expect(cvText(docx('<w:p/>'), DOCX)).rejects.toThrow('No selectable text');
    });

    it('no descomprime un archivo desmesurado', async () => {
        const bomb = Buffer.from(zipSync({ 'word/document.xml': new Uint8Array(51 * 1024 * 1024) }));
        await expect(cvText(bomb, DOCX)).rejects.toThrow('too large');
    });

    it('corta un archivo que tarda o pide demasiada memoria, y sigue leyendo otros', async () => {
        const huge = docx(`<w:p><w:t>${'a'.repeat(40 * 1024 * 1024)}</w:t></w:p>`);
        await expect(cvText(huge, DOCX, { timeoutMs: 1, maxGrowthBytes: 2 ** 40 })).rejects.toThrow('too long');
        await expect(cvText(huge, DOCX, { timeoutMs: 15_000, maxGrowthBytes: 1 })).rejects.toThrow('too much memory');
        expect(await cvText(docx('<w:p><w:t>Ingenier&#237;a</w:t></w:p>'), DOCX)).toBe('Ingeniería');
    });

    it('une las formas de escribir una habilidad', () => {
        expect(normalizeSkill(' JS ')).toMatchObject({ slug: 'javascript', label: 'JavaScript', known: true });
        expect(normalizeSkill('Cosa Rara++')).toEqual({ slug: 'cosa-raraplusplus', label: 'Cosa Rara++', known: false });
        expect(normalizeSkill('  ')).toBeNull();
    });
});

describe('bucket de Supabase', () => {
    afterAll(() => {
        vi.unstubAllEnvs();
        vi.unstubAllGlobals();
    });

    it('usa la API de Storage con la clave secreta y avisa si falla', async () => {
        const fetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => new Response('contenido'));
        vi.stubEnv('SUPABASE_URL', 'https://proyecto.supabase.invalid/');
        vi.stubEnv('SUPABASE_SECRET_KEY', 'clave');
        vi.stubGlobal('fetch', fetch);
        await files.put('cv/1/a', Buffer.from('x'));
        expect((await files.get('cv/1/a')).toString()).toBe('contenido');
        await files.remove(['cv/1/a']);
        expect(fetch.mock.calls.map(([url, init]) => [init.method, url])).toEqual(
            ['POST', 'GET', 'DELETE'].map((method) => [method, 'https://proyecto.supabase.invalid/storage/v1/object/cvs/cv/1/a']),
        );
        expect(fetch.mock.calls[0][1].headers).toMatchObject({ apikey: 'clave' });
        fetch.mockResolvedValueOnce(new Response('no', { status: 403 }));
        await expect(files.remove(['cv/1/a'])).rejects.toThrow('403');
    });
});

describe('perfil', () => {
    it('exige sesión', async () => {
        const res = await (await browser(app)).get('/profile');
        expect(res.headers.location).toBe('/login');
    });

    it('guarda lo válido, con el teléfono cifrado', async () => {
        const { user, web } = await signedIn();
        await web.send('put', '/profile', { headline: 'Dev', phone: '+34 600 000 000', country: 'ES', city: '', languages: [{ code: 'es', level: 'native' }], salary_min: '30000', salary_currency: 'EUR', salary_period: 'year', work_modes: ['remote'], employment_types: [] });
        const row = await prisma.profile.findUniqueOrThrow({ where: { userId: user.id } });
        expect(row).toMatchObject({ headline: 'Dev', city: null, salaryMin: 30000, workModes: ['remote'] });
        expect(row.phone).not.toContain('600');
        expect((await web.get('/profile')).body.props.profile).toMatchObject({ phone: '+34 600 000 000', languages: [{ code: 'es', level: 'native' }] });
    });

    it('rechaza lo que no vale sin guardar nada', async () => {
        const { user, web } = await signedIn();
        await web.send('put', '/profile', { country: 'XX', linkedin_url: 'https://evil.test/linkedin.com/', salary_min: 5, languages: [{ code: 'es', level: 'Z9' }] });
        const errors = (await web.get('/profile')).body.props.errors;
        expect(Object.keys(errors).sort()).toEqual(['country', 'employment_types', 'languages.0.level', 'linkedin_url', 'salary_currency', 'salary_period', 'work_modes']);
        expect(await prisma.profile.count({ where: { userId: user.id } })).toBe(0);
    });
});

describe('CV', () => {
    it('se guarda cifrado, lo descarga su dueña y nadie más', async () => {
        const { user, web } = await signedIn();
        await upload(web, pdf('Ingeniera'), 'mi cv ñ.pdf');
        const stored = await prisma.cvDocument.findFirstOrThrow({ where: { userId: user.id } });
        expect(stored).toMatchObject({ status: 'extracted', isPrimary: true, mimeType: PDF });
        expect((await files.get(stored.path)).includes('%PDF')).toBe(false);
        expect(stored.originalName).not.toContain('cv');
        expect(await prisma.consent.count({ where: { userId: user.id, purpose: 'cv_processing', revokedAt: null } })).toBe(1);

        const file = await web.get(`/profile/cv/${stored.id}`);
        expect(file.headers['content-type']).toBe(PDF);
        expect(file.headers['content-disposition']).toContain("filename*=UTF-8''mi%20cv%20%C3%B1.pdf");
        const other = await signedIn('otra');
        expect((await other.web.get(`/profile/cv/${stored.id}`)).status).toBe(404);
        await other.web.send('delete', `/profile/cv/${stored.id}`, {}, '/profile');
        expect(await prisma.cvDocument.count({ where: { id: stored.id } })).toBe(1);
    });

    it('rechaza sin consentimiento, con otro contenido o de más de 2 MB', async () => {
        const { user, web } = await signedIn();
        await upload(web, pdf('x'), 'cv.pdf', '0');
        await upload(web, Buffer.from('hola'), 'cv.pdf');
        await upload(web, Buffer.concat([pdf('x'), Buffer.alloc(2 * 1024 * 1024)]), 'cv.pdf');
        expect((await web.get('/profile')).body.props.errors.file).toBeTruthy();
        expect(await prisma.cvDocument.count({ where: { userId: user.id } })).toBe(0);
    });

    it('cambia el principal, lo exporta y lo borra al retirar el consentimiento', async () => {
        const { user, web } = await signedIn();
        await upload(web, pdf('uno'), 'uno.pdf');
        await upload(web, docx('<w:p><w:t>dos</w:t></w:p>'), 'dos.docx');
        const [first, second] = await prisma.cvDocument.findMany({ where: { userId: user.id }, orderBy: { id: 'asc' } });
        await web.send('patch', `/profile/cv/${second.id}/primary`, {}, '/profile');
        expect((await prisma.cvDocument.findUniqueOrThrow({ where: { id: first.id } })).isPrimary).toBe(false);

        const zip = unzipSync(await exportData(prisma, user.id));
        expect(JSON.parse(strFromU8(zip['data.json'])).sections.profile.cv_documents).toHaveLength(2);
        expect(strFromU8(zip[`files/profile/${second.id}-dos.docx`]).startsWith('PK')).toBe(true);

        await web.send('delete', `/profile/cv/${second.id}`, {}, '/profile');
        expect((await prisma.cvDocument.findUniqueOrThrow({ where: { id: first.id } })).isPrimary).toBe(true);
        await expect(files.get(second.path)).rejects.toThrow();
        await revokeConsent(prisma, user.id, 'cv_processing');
        expect(await prisma.cvDocument.count({ where: { userId: user.id } })).toBe(0);
        await expect(files.get(first.path)).rejects.toThrow();
    });
});

describe('carreras', () => {
    it('no pasa de cinco CV ni con subidas a la vez, y deja un solo principal', async () => {
        const { user, web } = await signedIn();
        await Promise.all(Array.from({ length: 8 }, (_, i) => upload(web, pdf(`cv ${i}`), `cv-${i}.pdf`)));
        expect(await prisma.cvDocument.count({ where: { userId: user.id } })).toBe(5);
        expect(await prisma.cvDocument.count({ where: { userId: user.id, isPrimary: true } })).toBe(1);
    });

    it('no guarda un CV si el consentimiento se retira mientras se lee', async () => {
        const { user, web } = await signedIn();
        const put = files.put;
        const spy = vi.spyOn(files, 'put').mockImplementation(async (path, content) => {
            await put(path, content);
            await revokeConsent(prisma, user.id, 'cv_processing');
        });
        await upload(web, pdf('tarde'), 'cv.pdf');
        spy.mockRestore();
        expect(await prisma.cvDocument.count({ where: { userId: user.id } })).toBe(0);
    });

    it('una subida lenta no revive una sesión cerrada', async () => {
        const { user, web } = await signedIn();
        const port = (app.getHttpServer().listen(0).address() as AddressInfo).port;
        const boundary = 'corte';
        const body = Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="consent"\r\n\r\n1\r\n--${boundary}--\r\n`);
        const cookie = ['matchly_session', 'XSRF-TOKEN'].map((name) => `${name}=${encodeURIComponent(web.cookie(name)!)}`).join('; ');
        const status = new Promise<number>((done) => {
            const req = request(
                { port, method: 'POST', path: '/profile/cv', headers: { cookie, 'X-XSRF-TOKEN': web.cookie('XSRF-TOKEN')!, 'Content-Type': `multipart/form-data; boundary=${boundary}`, 'Content-Length': body.length } },
                (res) => done(res.statusCode!),
            );
            req.write(body.subarray(0, 10));
            setTimeout(async () => {
                await prisma.$executeRaw`DELETE FROM session WHERE sess->>'userId' = ${String(user.id)}`;
                req.end(body.subarray(10));
            }, 500);
        });
        expect(await status).toBe(401);
        const rows = await prisma.$queryRaw<unknown[]>`SELECT sid FROM session WHERE sess->>'userId' = ${String(user.id)}`;
        expect(rows).toHaveLength(0);
    });
});

describe('cuestionario', () => {
    it('avanza por pasos y marca que se completó', async () => {
        const { user, web } = await signedIn();
        const step = (name: string, body: object) => web.send('put', `/onboarding/${name}`, body, '/onboarding');
        expect((await step('role', { target_roles: ['backend'], seniority: 'mid', years_experience: 4 })).headers.location).toBe('/onboarding?step=skills');
        await step('skills', { skills: [{ name: 'js', level: 4, years: '2.5', last_used_year: '' }, { name: 'JavaScript', level: 5 }] });
        await step('languages', { languages: [] });
        await step('location', { regions: ['EU'], utc_offset_min: 0, utc_offset_max: 2, work_modes: ['remote'], employment_types: [] });
        expect((await step('conditions', { salary_min: null, dealbreakers: ['remote_only'], dealbreaker_notes: ' ' })).headers.location).toBe('/profile/skills');
        const profile = await prisma.profile.findUniqueOrThrow({ where: { userId: user.id } });
        expect(profile).toMatchObject({ targetRoles: ['backend'], regions: ['EU'], dealbreakers: ['remote_only'], dealbreakerNotes: null });
        expect(profile.onboardingCompletedAt).not.toBeNull();
        expect(await prisma.userSkill.findMany({ where: { userId: user.id } })).toMatchObject([{ skill: 'javascript', level: 5 }]);
        expect((await web.get('/onboarding?step=skills')).body.props.answers.skills).toHaveLength(1);
        expect((await web.get('/jobs')).body.props.viewer.onboarding_completed).toBe(true);
    });

    it('valida cada paso', async () => {
        const { web } = await signedIn();
        await web.send('put', '/onboarding/location', { utc_offset_min: 3, utc_offset_max: 1, regions: ['MARTE'], work_modes: [], employment_types: [] }, '/onboarding');
        expect(Object.keys((await web.get('/onboarding')).body.props.errors).sort()).toEqual(['regions', 'utc_offset_max']);
        await web.send('put', '/onboarding/skills', {}, '/onboarding');
        expect((await web.get('/onboarding')).body.props.errors.skills).toBeTruthy();
        expect((await web.send('put', '/onboarding/otro', {})).status).toBe(404);
    });
});
