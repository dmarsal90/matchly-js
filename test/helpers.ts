import 'dotenv/config';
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
