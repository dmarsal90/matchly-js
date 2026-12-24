import type { NextFunction, Request, Response } from 'express';
import type { PrismaService } from '../shared/prisma.service.js';

/** Loads the signed-in user for the request; a deleted account is signed out. */
export function loadUser(prisma: PrismaService) {
    return async (req: Request, _res: Response, next: NextFunction) => {
        try {
            if (req.session.userId) {
                req.user = (await prisma.user.findUnique({ where: { id: req.session.userId } })) ?? undefined;
                if (!req.user) delete req.session.userId;
                else if (!req.user.lastActiveAt || Date.now() - req.user.lastActiveAt.getTime() > 24 * 60 * 60 * 1000) {
                    await prisma.user.update({ where: { id: req.user.id }, data: { lastActiveAt: new Date() } });
                }
            }
            next();
        } catch (error) {
            next(error);
        }
    };
}

export function regenerate(req: Request): Promise<void> {
    return new Promise((done, fail) => req.session.regenerate((error) => (error ? fail(error) : done())));
}

export function destroy(req: Request): Promise<void> {
    return new Promise((done, fail) => req.session.destroy((error) => (error ? fail(error) : done())));
}

/** Signs a user in with a new session id, so a planted one is useless. */
export async function signIn(req: Request, userId: number, remember: boolean): Promise<void> {
    const { locale, intended } = req.session;
    await regenerate(req);
    Object.assign(req.session, { userId, locale, intended });
    if (remember) req.session.cookie.maxAge = 30 * 24 * 60 * 60 * 1000;
}

/** Ends the user's sessions on every device, except the given one. */
export async function signOutEverywhere(prisma: PrismaService, userId: number, keep = ''): Promise<void> {
    await prisma.$executeRaw`DELETE FROM session WHERE sess->>'userId' = ${String(userId)} AND sid <> ${keep}`;
}

export function takeIntended(req: Request, fallback: string): string {
    const url = req.session.intended ?? fallback;
    delete req.session.intended;
    return url;
}
