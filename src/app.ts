import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import connectPg from 'connect-pg-simple';
import cookieParser from 'cookie-parser';
import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import type { NextFunction, Request, Response } from 'express';
import session from 'express-session';
import helmet from 'helmet';
import { AppModule } from './app.module.js';
import type { Env } from './config/env.js';
import { serveLive } from './alerts/live.js';
import { CSRF, type Csrf } from './identity/csrf.js';
import { loadUser } from './identity/session.js';
import { recalculate } from './matching/matches.js';
import { PrismaService } from './shared/prisma.service.js';
import { refuseUnreadable } from './shared/unreadable.js';

export async function createApp(env: Env): Promise<NestExpressApplication> {
    const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: ['error', 'warn'] });
    app.enableShutdownHooks();
    // The hosting's proxies, needed for secure cookies and the client address that rate limits use.
    if (env.production) app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS) || 1);

    app.use((_req: Request, res: Response, next: NextFunction) => {
        res.locals.nonce = randomBytes(16).toString('base64');
        next();
    });
    app.use(
        helmet({
            contentSecurityPolicy: {
                directives: {
                    scriptSrc: ["'self'", (_req, res) => `'nonce-${(res as Response).locals.nonce}'`],
                    styleSrc: ["'self'", "'unsafe-inline'"],
                    imgSrc: ["'self'", 'data:', 'https:'],
                    upgradeInsecureRequests: env.production ? [] : null,
                },
            },
            strictTransportSecurity: env.production,
            referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
        }),
    );
    app.useStaticAssets(resolve('public'), { index: false });
    app.use(cookieParser());
    // Read the body first: otherwise a slowly sent request acts later on a user loaded long before.
    app.useBodyParser('json');
    app.useBodyParser('urlencoded', { extended: true });
    app.use(refuseUnreadable);
    // The copied views post their forms the Laravel way: POST with the real verb in ?_method.
    app.use((req: Request, _res: Response, next: NextFunction) => {
        const verb = req.method === 'POST' ? String(req.query._method ?? '').toUpperCase() : '';
        if (['PUT', 'PATCH', 'DELETE'].includes(verb)) req.method = verb;
        next();
    });

    const PgStore = connectPg(session);
    const sessions = session({
            name: 'matchly_session',
            secret: env.appKey,
            resave: false,
            saveUninitialized: false,
            rolling: true,
            store: new PgStore({ conString: env.databaseUrl }),
            cookie: { httpOnly: true, sameSite: 'lax', secure: env.production, maxAge: 120 * 60 * 1000 },
        });
    app.use(sessions);
    const user = loadUser(app.get(PrismaService));
    app.use(user);
    const closeLive = serveLive(app.getHttpServer(), sessions, user);
    // Open sockets would keep the server from closing.
    const close = app.close.bind(app);
    app.close = () => {
        closeLive();
        return close();
    };
    app.use(app.get<Csrf>(CSRF).middleware);
    // The bell shows how many notices are waiting.
    const notices = app.get(PrismaService);
    app.use((req: Request, _res: Response, next: NextFunction) => {
        if (!req.user || req.method !== 'GET') return next();
        notices.notification.count({ where: { userId: req.user.id, readAt: null } }).then((count) => {
            req.unread = count;
            next();
        }, next);
    });
    // Whatever changed what is known about a person, their scores follow.
    const prisma = app.get(PrismaService);
    app.use((req: Request, res: Response, next: NextFunction) => {
        const userId = req.user?.id;
        if (userId && req.method !== 'GET' && /^\/(profile|skills|onboarding|settings)(\/|\?|$)/i.test(req.originalUrl)) {
            // 'close' also fires when the client leaves before the answer.
            res.on('close', () => {
                if (res.statusCode < 400) recalculate(prisma, userId);
            });
        }
        next();
    });
    return app;
}
