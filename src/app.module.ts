import { createHash } from 'node:crypto';
import { Global, Module } from '@nestjs/common';
import { InertiaService } from './inertia/inertia.service.js';
import { readManifest } from './inertia/root.js';
import { PagesController } from './pages/pages.controller.js';
import { PrismaService } from './shared/prisma.service.js';
import { sharedProps } from './shared/shared-props.js';

const inertia = {
    provide: InertiaService,
    useFactory: () => {
        const version = createHash('sha256').update(readManifest()).digest('hex').slice(0, 16);
        const service = new InertiaService({ version: () => version });
        service.share(sharedProps);
        return service;
    },
};

@Global()
@Module({ providers: [PrismaService, inertia], exports: [PrismaService, InertiaService] })
export class SharedModule {}

@Module({ imports: [SharedModule], controllers: [PagesController] })
export class AppModule {}
