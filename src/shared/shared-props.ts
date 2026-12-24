import type { Request } from 'express';
import { locales, resolveLocale } from './i18n.js';

/** Props every page receives, with the names the Vue views already read. */
export function sharedProps(req: Request): Record<string, unknown> {
    const user = req.user;
    return {
        name: 'Matchly',
        locale: resolveLocale(req),
        supportedLocales: locales,
        auth: {
            user: user
                ? {
                      id: user.id,
                      name: user.name,
                      email: user.email,
                      email_verified_at: user.emailVerifiedAt?.toISOString() ?? null,
                      has_password: user.password !== null,
                      is_admin: user.isAdmin,
                      locale: user.locale,
                      two_factor_enabled: false,
                      avatar: null,
                  }
                : null,
        },
        oauthProviders: [],
        // shortcut: no notifications yet; count the unread ones when phase 6 adds them.
        notifications: user ? { unread: 0 } : null,
        sidebarOpen: req.cookies?.sidebar_state !== 'false',
        reverb: null,
        // What is not ported yet stays hidden in the views (phase 1).
        features: { passkeys: false, registration: false },
    };
}
