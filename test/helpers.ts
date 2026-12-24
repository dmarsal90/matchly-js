import 'dotenv/config';
import request from 'supertest';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';

export async function testApp(): Promise<NestExpressApplication> {
    const app = await createApp(loadEnv(process.env));
    await app.init();
    return app;
}

export const assetVersion = async (app: NestExpressApplication) => {
    const { InertiaService } = await import('../src/inertia/inertia.service.js');
    return app.get(InertiaService).version;
};

/** A browser-like client: keeps cookies and sends the CSRF token back, as Inertia does. */
export async function browser(app: NestExpressApplication) {
    const agent = request.agent(app.getHttpServer());
    const visit = { 'X-Inertia': 'true', 'X-Inertia-Version': await assetVersion(app), 'Accept-Language': 'es' };
    const cookies = new Map<string, string>();
    const keep = (res: request.Response) => {
        for (const line of ([res.headers['set-cookie']].flat().filter(Boolean) as string[])) {
            const [pair] = line.split(';');
            cookies.set(pair.slice(0, pair.indexOf('=')), decodeURIComponent(pair.slice(pair.indexOf('=') + 1)));
        }
        return res;
    };
    return {
        cookie: (name: string) => cookies.get(name),
        get: async (path: string) => keep(await agent.get(path).set(visit)),
        send: async (method: 'post' | 'put' | 'patch' | 'delete', path: string, body: object = {}, referer = path) =>
            keep(await agent[method](path).set(visit).set('Referer', referer).set('X-XSRF-TOKEN', cookies.get('XSRF-TOKEN') ?? '').send(body)),
    };
}
