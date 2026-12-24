import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { assetVersion, browser, testApp } from './helpers.js';

let app: NestExpressApplication;
let visit: Record<string, string>;

beforeAll(async () => {
    app = await testApp();
    visit = { 'X-Inertia': 'true', 'X-Inertia-Version': await assetVersion(app), 'Accept-Language': 'es' };
});
afterAll(() => app.close());

describe('páginas públicas', () => {
    it.each([
        ['/', 'Welcome'],
        ['/privacy', 'legal/Privacy'],
        ['/terms', 'legal/Terms'],
    ])('%s sirve %s', async (path, component) => {
        const res = await request(app.getHttpServer()).get(path).set(visit).expect(200);
        expect(res.body.component).toBe(component);
        expect(res.body.props).toMatchObject({ name: 'Matchly', locale: 'es', auth: { user: null }, oauthProviders: [], reverb: null });
    });

    it('cambia el idioma y lo recuerda', async () => {
        const web = await browser(app);
        await web.get('/terms');
        expect((await web.send('put', '/locale', { locale: 'fr' }, '/terms')).status).toBe(303);
        expect((await web.get('/terms')).body.props.locale).toBe('fr');
    });

    it('rechaza un idioma desconocido', async () => {
        const web = await browser(app);
        await web.get('/terms');
        await web.send('put', '/locale', { locale: 'xx' }, '/terms');
        const res = await web.get('/terms');
        expect(res.body.props.locale).toBe('es');
        expect(res.body.props.errors.locale).toBeTruthy();
    });

    it('la primera visita lleva cabeceras de seguridad y metadatos', async () => {
        const res = await request(app.getHttpServer()).get('/terms').set('Accept-Language', 'es').expect(200);
        expect(res.headers['content-security-policy']).toMatch(/script-src 'self' 'nonce-/);
        expect(res.text).toContain('<html lang="es"');
        expect(res.text).toContain('<meta name="description"');
        // Forms return to the page they came from, which needs the Referer on same-origin requests.
        expect(res.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    });
});
