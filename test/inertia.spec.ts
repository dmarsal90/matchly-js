import express from 'express';
import session from 'express-session';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { InertiaService } from '../src/inertia/inertia.service.js';

function demo() {
    const inertia = new InertiaService({ version: () => 'v1' });
    inertia.share(() => ({ name: 'Matchly' }));
    const app = express();
    app.use(session({ secret: 'test', resave: false, saveUninitialized: false }));
    app.get('/demo', (req, res) => inertia.render(req, res, 'Demo', { a: 1, b: () => 2, title: String(req.query.title ?? '') }));
    app.patch('/demo', (req, res) => inertia.redirectBack(req, res, { errors: { a: 'mal' }, flash: { toast: 'hola' } }));
    return app;
}

const visit = { 'X-Inertia': 'true', 'X-Inertia-Version': 'v1' };
const pageFrom = (html: string) => JSON.parse(html.match(/<script data-page="app" type="application\/json">(.*?)<\/script>/s)![1]);

describe('InertiaService', () => {
    it('primera visita devuelve HTML con la página incrustada', async () => {
        const res = await request(demo()).get('/demo').expect(200).expect('Content-Type', /html/);
        expect(pageFrom(res.text)).toMatchObject({ component: 'Demo', url: '/demo', version: 'v1', props: { a: 1, b: 2, name: 'Matchly', errors: {} } });
    });

    it('visita Inertia devuelve JSON', async () => {
        const res = await request(demo()).get('/demo').set(visit).expect(200).expect('X-Inertia', 'true').expect('Vary', /X-Inertia/);
        expect(res.body.component).toBe('Demo');
    });

    it('versión antigua fuerza recarga', async () => {
        await request(demo()).get('/demo').set({ ...visit, 'X-Inertia-Version': 'vieja' }).expect(409).expect('X-Inertia-Location', '/demo');
    });

    it('recarga parcial solo devuelve lo pedido y errors', async () => {
        const res = await request(demo()).get('/demo').set({ ...visit, 'X-Inertia-Partial-Component': 'Demo', 'X-Inertia-Partial-Data': 'a' });
        expect(res.body.props).toEqual({ a: 1, errors: {} });
    });

    it('redirige con 303 y entrega errores y flash una sola vez', async () => {
        const agent = request.agent(demo());
        await agent.patch('/demo').set('Referer', '/demo').set(visit).expect(303).expect('Location', '/demo');
        const first = await agent.get('/demo').set(visit);
        expect(first.body.props.errors).toEqual({ a: 'mal' });
        expect(first.body.flash).toEqual({ toast: 'hola' });
        const second = await agent.get('/demo').set(visit);
        expect(second.body.props.errors).toEqual({});
        expect(second.body.flash).toEqual({});
    });

    it('no redirige fuera del sitio', async () => {
        await request(demo()).patch('/demo').set('Referer', 'https://evil.example/x').expect(303).expect('Location', '/x');
        await request(demo()).patch('/demo').set('Referer', 'https://evil.example//evil.example').expect(303).expect('Location', '/');
    });

    it('guarda la sesión antes de enviar la redirección', async () => {
        let saved = false;
        let savedWhenSent: boolean | undefined;
        class SlowStore extends session.MemoryStore {
            set(sid: string, data: session.SessionData, done?: () => void) {
                setTimeout(() => super.set(sid, data, () => ((saved = true), done?.())), 50);
            }
        }
        const inertia = new InertiaService({ version: () => 'v1' });
        const app = express();
        app.use(session({ secret: 'test', resave: false, saveUninitialized: false, store: new SlowStore() }));
        app.post('/x', (req, res) => {
            const writeHead = res.writeHead.bind(res);
            res.writeHead = ((...args: Parameters<typeof writeHead>) => ((savedWhenSent ??= saved), writeHead(...args))) as typeof writeHead;
            return inertia.redirectBack(req, res, { flash: { toast: 'hola' } });
        });
        await request(app).post('/x').expect(303);
        expect(savedWhenSent).toBe(true);
    });

    it('un Referer mal formado vuelve a la portada', async () => {
        await request(demo()).patch('/demo').set('Referer', 'http://[').expect(303).expect('Location', '/');
    });

    it('escapa el HTML de las props', async () => {
        const evil = '</script><script>alert(1)</script>';
        const res = await request(demo()).get('/demo').query({ title: evil });
        expect(res.text).not.toContain('<script>alert(1)');
        expect(pageFrom(res.text).props.title).toBe(evil);
    });
});
