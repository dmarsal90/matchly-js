import { createHash } from 'node:crypto';
import { Global, Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { AuthController } from './identity/auth.controller.js';
import { JobsController } from './jobs/jobs.controller.js';
import { HaltFilter } from './identity/guards.js';
import { OAuthController } from './identity/oauth.controller.js';
import { PasskeyController } from './identity/passkey.controller.js';
import { PasswordController } from './identity/password.controller.js';
import { SettingsController } from './identity/settings.controller.js';
import { TwoFactorController } from './identity/two-factor.controller.js';
import { HttpMailer, Mailer } from './shared/mailer.js';
import { CSRF, csrf } from './identity/csrf.js';
import { InertiaService } from './inertia/inertia.service.js';
import { readManifest } from './inertia/root.js';
import { ProfileController } from './profile/profile.controller.js';
import { SkillsController } from './profile/skills.controller.js';
import { AiSettingsController } from './ai/settings.controller.js';
import { ApplicationsController } from './applications/applications.controller.js';
import { AlertsController } from './alerts/alerts.controller.js';
import { NotificationsController } from './alerts/notifications.controller.js';
import { TasksController } from './tasks/tasks.controller.js';
import { AdminController } from './admin/admin.controller.js';
import { ExtensionApiController, ExtensionSettingsController } from './extension/extension.controller.js';
import { InsightsController } from './applications/insights.controller.js';
import { InterviewController } from './applications/interview.controller.js';
import { PackagesController } from './applications/packages.controller.js';
import { MarketController } from './matching/market.controller.js';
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
@Module({ providers: [PrismaService, inertia, { provide: Mailer, useClass: HttpMailer }], exports: [PrismaService, InertiaService, Mailer] })
export class SharedModule {}

const csrfProvider = {
    provide: CSRF,
    useFactory: (service: InertiaService) => csrf(process.env.APP_KEY!, process.env.NODE_ENV === 'production', service),
    inject: [InertiaService],
};

@Module({
    imports: [SharedModule],
    controllers: [PagesController, AuthController, PasswordController, TwoFactorController, PasskeyController, OAuthController, SettingsController, JobsController, ProfileController, SkillsController, MarketController, AiSettingsController, ApplicationsController, PackagesController, InterviewController, InsightsController, AlertsController, NotificationsController, TasksController, AdminController, ExtensionApiController, ExtensionSettingsController],
    providers: [csrfProvider, { provide: APP_FILTER, useClass: HaltFilter }],
})
export class AppModule {}
