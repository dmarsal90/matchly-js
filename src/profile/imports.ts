// Imports that read the network: the request only records them; the reading happens afterwards.
import { Logger } from '@nestjs/common';
import { decrypt, encrypt } from '../identity/crypto.js';
import type { PrismaService } from '../shared/prisma.service.js';
import { withUserLock } from '../shared/user-lock.js';
import { structureCv, summarizeGithub } from '../ai/features.js';
import { readGithub } from './github.js';
import { ImportFailed } from './import-failed.js';
import { readPortfolio } from './portfolio.js';

const STALE_MS = 15 * 60_000;
const PURPOSE = { github: 'github_import', portfolio: 'portfolio_import', cv: 'cv_processing' } as const;
const running = new Set<Promise<void>>();
/** Resolves when nothing is being read; for the tests. */
export const importsIdle = async () => void (await Promise.all(running));

async function read(prisma: PrismaService, userId: number, source: keyof typeof PURPOSE, reference: string) {
    if (source === 'portfolio') return { payload: await readPortfolio(reference), reference };
    const aiConsent = async () => (await prisma.consent.count({ where: { userId, purpose: 'ai_processing', revokedAt: null } })) > 0;
    if (source === 'cv') {
        const cv = (await aiConsent()) ? await prisma.cvDocument.findFirst({ where: { id: Number(reference), userId } }) : null;
        if (!cv?.extractedText) throw new ImportFailed('no_cv_text');
        return { payload: await structureCv(prisma, userId, { id: cv.id, name: decrypt(cv.originalName), text: decrypt(cv.extractedText) }), reference };
    }
    // The linked account's token is used only for that same account.
    const account = await prisma.socialAccount.findFirst({ where: { userId, provider: 'github' } });
    const token = account?.token && account.nickname?.toLowerCase() === reference.toLowerCase() ? decrypt(account.token) : null;
    const payload = await readGithub(reference, token);
    // The summary is opt-in and optional: the import never depends on it.
    // Asked after the reading, which takes a while: the consent may be gone.
    const summary = (await aiConsent()) ? await summarizeGithub(prisma, userId, payload.repositories) : null;
    return { payload: { ...payload, summary }, reference: payload.username };
}

async function run(prisma: PrismaService, id: number, userId: number, source: keyof typeof PURPOSE, reference: string) {
    let data: { status: string; payload?: string; error?: string; reference?: string };
    let withoutSummary = '';
    try {
        const result = await read(prisma, userId, source, reference);
        withoutSummary = encrypt(JSON.stringify({ ...result.payload, summary: null }));
        data = { status: 'pending_review', payload: encrypt(JSON.stringify(result.payload)), reference: result.reference };
    } catch (error) {
        if (!(error instanceof ImportFailed)) new Logger('imports').error(`${source} import ${id} failed: ${(error as Error).message}`);
        data = { status: 'failed', error: error instanceof ImportFailed ? error.reason : 'unavailable' };
    }
    // Consent may have been withdrawn, or the import replaced, while reading.
    await withUserLock(prisma, userId, async (tx) => {
        const purposes = source === 'cv' ? [PURPOSE.cv, 'ai_processing'] : [PURPOSE[source]];
        const consented = (await tx.consent.count({ where: { userId, purpose: { in: purposes }, revokedAt: null } })) === purposes.length;
        const aiGone = source === 'github' && data.payload && !(await tx.consent.count({ where: { userId, purpose: 'ai_processing', revokedAt: null } }));
        if (aiGone) data.payload = withoutSummary;
        if (consented) await tx.profileImport.updateMany({ where: { id, status: 'processing' }, data });
        else await tx.profileImport.deleteMany({ where: { id } });
    });
}

/** The new import's id, or null when one is already being read. */
export async function startImport(prisma: PrismaService, userId: number, source: keyof typeof PURPOSE, reference: string): Promise<number | null> {
    const row = await withUserLock(prisma, userId, async (tx) => {
        const busy = await tx.profileImport.count({ where: { userId, source, status: 'processing', createdAt: { gt: new Date(Date.now() - STALE_MS) } } });
        if (busy) return null;
        await tx.profileImport.deleteMany({ where: { userId, source, status: { not: 'confirmed' } } });
        return tx.profileImport.create({ data: { userId, source, status: 'processing', reference } });
    });
    if (!row) return null;
    // shortcut: runs inside the web process (free hosts have no workers); a restart leaves it "processing" and it can be started again after 15 minutes.
    const task = run(prisma, row.id, userId, source, reference)
        .catch((error: Error) => new Logger('imports').error(error.message))
        .finally(() => running.delete(task));
    running.add(task);
    return row.id;
}
