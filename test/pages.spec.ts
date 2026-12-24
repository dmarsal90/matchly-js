import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { assetVersion, testApp } from './helpers.js';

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
        const agent = request.agent(app.getHttpServer());
        await agent.put('/locale').set(visit).set('Referer', '/terms').send({ locale: 'fr' }).expect(303);
        expect((await agent.get('/terms').set(visit)).body.props.locale).toBe('fr');
    });

    it('rechaza un idioma desconocido', async () => {
        const agent = request.agent(app.getHttpServer());
        await agent.put('/locale').set(visit).send({ locale: 'xx' }).expect(303);
        const res = await agent.get('/terms').set(visit);
        expect(res.body.props.locale).toBe('es');
        expect(res.body.props.errors.locale).toBeTruthy();
    });

    it('la primera visita lleva cabeceras de seguridad y metadatos', async () => {
        const res = await request(app.getHttpServer()).get('/terms').set('Accept-Language', 'es').expect(200);
        expect(res.headers['content-security-policy']).toMatch(/script-src 'self' 'nonce-/);
        expect(res.text).toContain('<html lang="es"');
        expect(res.text).toContain('<meta name="description"');
    });
});
