import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import { strToU8, zipSync } from 'fflate';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hashPassword } from '../src/identity/password.js';
import { csvRows, languageCode, linkedinDate, mapExport } from '../src/profile/linkedin.js';
import { PrismaService } from '../src/shared/prisma.service.js';
import { assetVersion, browser, testApp } from './helpers.js';

const password = randomUUID();
let app: NestExpressApplication;
let prisma: PrismaService;
const clean = () => prisma.user.deleteMany({ where: { email: { endsWith: '@enlace.invalid' } } });

const positions = 'Company Name,Title,Description,Location,Started On,Finished On\nAcme,Backend,"APIs en PHP, ""Laravel"" y\nMySQL",Madrid,Jan 2018,Dec 2023\n';
const zip = (files: Record<string, string>) => Buffer.from(zipSync(Object.fromEntries(Object.entries(files).map(([name, text]) => [name, strToU8(text)]))));

beforeAll(async () => {
    app = await testApp();
    prisma = app.get(PrismaService);
    await clean();
});
afterAll(async () => {
    await clean();
    await app.close();
});

describe('exportación de LinkedIn', () => {
    it('lee CSV con comillas, saltos de línea y notas antes de la cabecera', () => {
        expect(csvRows('Notes:\n\n"First Name";"Name"\nx;"a;b"\n', ['name'])).toEqual([{ name: 'a;b' }]);
        expect(csvRows(positions, ['title', 'description'])[0].description).toBe('APIs en PHP, "Laravel" y\nMySQL');
    });

    it('entiende fechas e idiomas en varias lenguas', () => {
        expect(linkedinDate('ene 2020')).toBe('2020-01');
        expect(linkedinDate('3/2021')).toBe('2021-03');
        expect(linkedinDate('2019')).toBe('2019');
        expect(linkedinDate('ayer')).toBeNull();
        expect(languageCode('Inglés (EE. UU.)')).toBe('en');
    });

    it('deduce años y nivel de los puestos', () => {
        const data = mapExport({ positions, skills: 'Name\nPHP\nCocina\n', languages: 'Name,Proficiency\nSpanish,Native or bilingual proficiency\n' });
        expect(data.skills.find((s) => s.skill === 'php')).toMatchObject({ years: 6, level: 4, last_used_year: 2023, evidence: { listed: true, positions: ['Backend · Acme'] } });
        expect(data.skills.find((s) => s.skill === 'laravel')).toMatchObject({ evidence: { listed: false } });
        expect(data.skills.find((s) => s.skill === 'cocina')).toMatchObject({ level: null, years: null });
        expect(data.languages).toEqual([{ name: 'Spanish', code: 'es', level: 'native' }]);
    });

    it('no propone nada que la confirmación rechace', () => {
        const skills = `Name\n${Array.from({ length: 300 }, (_, i) => `Cosa ${i}`).join('\n')}\n`;
        const data = mapExport({ skills, languages: 'Name\nSpanish\nEspañol\n', profile: `Headline,Websites\n${'a'.repeat(200)},https://${'b'.repeat(600)}\n` });
        expect(data.skills).toHaveLength(200);
        expect(data.languages.map((l) => l.code)).toEqual(['es', null]);
        expect(data.profile).toMatchObject({ headline: 'a'.repeat(120), websites: [] });
    });

    it('sube el ZIP, deja revisarlo y aplica titular e idiomas', async () => {
        const email = `eva-${randomUUID()}@enlace.invalid`;
        const user = await prisma.user.create({ data: { name: 'Eva', email, password: await hashPassword(password), emailVerifiedAt: new Date() } });
        const web = await browser(app);
        await web.get('/login');
        await web.send('post', '/login', { email, password });
        const send = async (content: Buffer, name = 'linkedin.zip') => web.upload('/profile/imports/linkedin', { consent: '1' }, content, name, { 'X-Inertia-Version': await assetVersion(app) });
        const error = async () => (await web.get('/profile/skills')).body.props.errors.file as string | undefined;

        await send(Buffer.from('no es un zip'));
        expect(await error()).toBeTruthy();
        await send(zip({ 'fotos.txt': 'x' }));
        expect(await error()).toBeTruthy();
        await send(zip({ 'Positions.csv': 'x'.repeat(6 * 1024 * 1024) }));
        expect(await error()).toBeTruthy();
        // Small files that add up to too much text to parse.
        await send(zip({ 'Positions.csv': 'x'.repeat(1.5 * 1024 * 1024), 'Skills.csv': 'x'.repeat(1.5 * 1024 * 1024) }));
        expect(await error()).toBeTruthy();
        expect(await prisma.profileImport.count({ where: { userId: user.id } })).toBe(0);

        const ok = await send(zip({ 'Basic/Positions.csv': positions, 'Profile.csv': 'Headline,Websites\nDev <b>PHP</b>,https://yo.invalid\n', 'Connections.csv': 'secreto' }));
        const url = ok.headers.location;
        const review = (await web.get(url)).body.props.review;
        expect(review).toMatchObject({ source: 'linkedin', data: { files: ['Positions.csv', 'Profile.csv'], skipped_files: 1, profile: { headline: 'Dev PHP' } } });
        expect(JSON.stringify(review)).not.toContain('secreto');

        await web.send('post', `${url}/confirm`, { skills: ['php'], items: { positions: [0] }, headline: 'Dev PHP', languages: [{ code: 'es', level: 'native' }] }, url);
        expect(await prisma.profile.findUniqueOrThrow({ where: { userId: user.id } })).toMatchObject({ headline: 'Dev PHP', languages: [{ code: 'es', level: 'native' }] });
        expect(await prisma.userSkill.findMany({ where: { userId: user.id } })).toMatchObject([{ skill: 'php', source: 'linkedin' }]);
    });
});
