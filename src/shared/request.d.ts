import type { Locale } from './i18n.js';

export interface SessionUser {
    id: number;
    name: string;
    email: string;
    emailVerifiedAt: Date | null;
    password: string | null;
    isAdmin: boolean;
    locale: string | null;
}

declare global {
    namespace Express {
        interface Request {
            user?: SessionUser;
        }
    }
}

declare module 'express-session' {
    interface SessionData {
        locale?: Locale;
        userId?: number;
    }
}
