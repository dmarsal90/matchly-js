import { randomBytes } from 'node:crypto';
import { generateSecret, generateURI, verify } from 'otplib';
import type { User } from '../generated/prisma/client.js';
import type { PrismaService } from '../shared/prisma.service.js';
import { decrypt, encrypt, safeEqual } from './crypto.js';

export const newSecret = () => generateSecret();
export const otpauthUrl = (email: string, secret: string) => generateURI({ issuer: 'Matchly', label: email, secret });
export const newRecoveryCodes = () => Array.from({ length: 8 }, () => `${randomBytes(5).toString('hex')}-${randomBytes(5).toString('hex')}`);
export const recoveryCodes = (user: User): string[] => (user.twoFactorRecoveryCodes ? (JSON.parse(decrypt(user.twoFactorRecoveryCodes)) as string[]) : []);
export const encryptCodes = (codes: string[]) => encrypt(JSON.stringify(codes));
export const secretOf = (user: User) => decrypt(user.twoFactorSecret!);

/** Accepts a current authenticator code once: the same or an older one is refused afterwards. */
export async function acceptCode(prisma: PrismaService, user: User, code: string): Promise<boolean> {
    if (!user.twoFactorSecret || !/^\d{6}$/.test(code)) return false;
    const result = await verify({ secret: secretOf(user), token: code, epochTolerance: 30 });
    if (!result.valid) return false;
    const { timeStep } = result as { timeStep: number };
    const { count } = await prisma.user.updateMany({
        where: { id: user.id, OR: [{ twoFactorLastStep: null }, { twoFactorLastStep: { lt: timeStep } }] },
        data: { twoFactorLastStep: timeStep },
    });
    return count === 1;
}

/** Uses up a recovery code, replacing it with a new one. */
export async function acceptRecoveryCode(prisma: PrismaService, user: User, code: string): Promise<boolean> {
    const codes = recoveryCodes(user);
    const index = codes.findIndex((known) => safeEqual(known, code));
    if (index < 0) return false;
    codes[index] = newRecoveryCodes()[0];
    const { count } = await prisma.user.updateMany({
        where: { id: user.id, twoFactorRecoveryCodes: user.twoFactorRecoveryCodes },
        data: { twoFactorRecoveryCodes: encryptCodes(codes) },
    });
    return count === 1;
}

export const TWO_FACTOR_OFF = { twoFactorSecret: null, twoFactorRecoveryCodes: null, twoFactorConfirmedAt: null, twoFactorLastStep: null };

/**
 * Whoever registered an address without proving it was theirs may not be its owner:
 * once the owner proves it, no earlier way into the account survives.
 */
export async function claim(prisma: PrismaService, userId: number, password: string | null): Promise<User> {
    // In one transaction: a sign-in running meanwhile sees either the old account, already revoked, or the new one.
    const [user] = await prisma.$transaction([
        prisma.user.update({ where: { id: userId }, data: { ...TWO_FACTOR_OFF, password, pendingEmail: null, emailVerifiedAt: new Date(), sessionVersion: { increment: 1 } } }),
        prisma.passkey.deleteMany({ where: { userId } }),
        prisma.socialAccount.deleteMany({ where: { userId } }),
        prisma.$executeRaw`DELETE FROM session WHERE sess->>'userId' = ${String(userId)}`,
    ]);
    return user;
}
