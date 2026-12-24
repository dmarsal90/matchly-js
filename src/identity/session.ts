import type { NextFunction, Request, Response } from 'express';
import type { PrismaService } from '../shared/prisma.service.js';

/** Loads the signed-in user for the request; a deleted account is signed out. */
export function loadUser(prisma: PrismaService) {
    return async (req: Request, _res: Response, next: NextFunction) => {
        try {
            if (req.session.userId) {
                req.user = (await prisma.user.findUnique({ where: { id: req.session.userId } })) ?? undefined;
                if (!req.user) delete req.session.userId;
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
