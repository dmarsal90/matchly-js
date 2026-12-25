import type { NextFunction, Request, Response } from 'express';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { InertiaService } from '../inertia/inertia.service.js';
import { resolveLocale, trans } from '../shared/i18n.js';
import { wantsJson } from './guards.js';

const COOKIE = 'XSRF-TOKEN';
export const CSRF = Symbol('CSRF');

/**
 * Signed double-submit token, tied to the signed-in user, so anonymous visitors need no stored session.
 * The names are the ones the Inertia client already uses.
 */
export function csrf(key: string, secure: boolean, inertia: InertiaService) {
    const sign = (nonce: string, userId: number | undefined) =>
        createHmac('sha256', key).update(`csrf:${nonce}:${userId ?? ''}`).digest('base64url');

    const issue = (req: Request, res: Response) => {
        const nonce = randomBytes(18).toString('base64url');
        res.cookie(COOKIE, `${nonce}.${sign(nonce, req.session.userId)}`, { sameSite: 'lax', secure, path: '/' });
    };

    const valid = (token: unknown, userId: number | undefined) => {
        if (typeof token !== 'string') return false;
        const [nonce, mac] = token.split('.');
        const expected = Buffer.from(sign(nonce, userId));
        const given = Buffer.from(mac ?? '');
        return given.length === expected.length && timingSafeEqual(given, expected);
    };

    const middleware = (req: Request, res: Response, next: NextFunction) => {
        // Mail programs and the scheduler post without a session: a signed link and a secret stand for it.
        if ((req.path.startsWith('/api/extension/') || (/^\/(tasks\/[a-z]+|alerts\/\d+\/unsubscribe)$/.test(req.path) && req.method === 'POST'))) return next();

        const writes = !['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.path !== '/vitals';
        // Another site's form arrives without our cookies; answering with new ones would sign the person out.
        if (writes && req.get('Sec-Fetch-Site') === 'cross-site') {
            res.status(403).end();
            return;
        }

        const cookie: unknown = req.cookies?.[COOKIE];
        const current = valid(cookie, req.session.userId);
        if (!current) issue(req, res);

        // sendBeacon cannot set headers; that endpoint is anonymous and stores nothing about the user.
        if (!writes) return next();
        if (current && req.get('X-XSRF-TOKEN') === cookie) return next();

        if (wantsJson(req)) {
            res.status(419).json({ message: trans(resolveLocale(req), 'http-statuses.419') });
            return;
        }
        inertia.redirectBack(req, res, { flash: { toast: { type: 'error', message: trans(resolveLocale(req), 'http-statuses.419') } } }).catch(next);
    };

    return { middleware, issue };
}

export type Csrf = ReturnType<typeof csrf>;
