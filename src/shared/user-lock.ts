import type { Prisma } from '../generated/prisma/client.js';
import type { PrismaService } from './prisma.service.js';

/** Runs the work while holding the user's row, so changes to what they own happen one at a time. */
export function withUserLock<T>(prisma: PrismaService, userId: number, work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
        return work(tx);
    });
}
