export interface SessionUser {
    id: number;
    name: string;
    email: string;
    emailVerifiedAt: Date | null;
    password: string | null;
    isAdmin: boolean;
    locale: string | null;
}

export {};

declare global {
    namespace Express {
        interface Request {
            user?: SessionUser;
        }
    }
}

declare module 'express-session' {
    interface SessionData {
        userId?: number;
        locale?: string;
    }
}
