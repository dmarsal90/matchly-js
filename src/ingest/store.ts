import { Prisma } from '../generated/prisma/client.js';
import type { PrismaService } from '../shared/prisma.service.js';
import type { Job } from './pipeline.js';

/** The source of postings captured by the browser extension. */
export const CAPTURED = 'extension';

/** Writes a batch of one source and says what happened to each. */
export async function upsert(prisma: PrismaService, sourceId: number, jobs: Job[], seenAt: Date) {
    const unique = new Map(jobs.map((job) => [job.externalId, job]));
    const existing = new Map(
        (await prisma.jobListing.findMany({ where: { sourceId, externalId: { in: [...unique.keys()] } }, select: { id: true, externalId: true, contentHash: true, status: true, closeReason: true } })).map((row) => [row.externalId, row]),
    );
    const result = { created: 0, updated: 0, unchanged: 0, duplicates: 0, failures: [] as string[] };

    const captures = (await prisma.source.findUnique({ where: { key: CAPTURED }, select: { id: true } }))?.id ?? 0;

    const write = async (externalId: string, job: Job) => {
        const data = { ...job.data, lastSeenAt: seenAt };
        const options = job.applyOptions;
        const known = existing.get(externalId);
        if (!known) {
            // The same opening from another source is kept as a copy of the first one.
            const original = await prisma.jobListing.findFirst({
                // A page someone captured never stands in for what a real source publishes.
                where: { sourceId: { not: sourceId }, source: { key: { not: CAPTURED } }, duplicateOfId: null, status: 'open', OR: [{ canonicalUrl: data.canonicalUrl }, { fingerprint: data.fingerprint }] },
                orderBy: { firstSeenAt: 'asc' },
                select: { id: true },
            });
            const status = data.flagReasons.length ? 'flagged' : 'open';
            const created = await prisma.jobListing.create({
                data: { ...data, sourceId, externalId, firstSeenAt: seenAt, sortAt: seenAt, status, duplicateOfId: original?.id ?? null, applyOptions: { create: options } },
            });
            // Captures of the same opening step aside once its source publishes it.
            if (!original && status === 'open' && sourceId !== captures) {
                await prisma.jobListing.updateMany({
                    where: { sourceId: captures, duplicateOfId: null, OR: [{ canonicalUrl: data.canonicalUrl }, { fingerprint: data.fingerprint }] },
                    data: { duplicateOfId: created.id },
                });
            }
            if (original) result.duplicates++;
            else if (status === 'open') result.created++;
            return;
        }
        const reopen = known.status === 'closed' && known.closeReason === 'removed_from_source';
        const changed = known.contentHash !== data.contentHash;
        // What was published clean goes back to review when new content looks like a scam.
        const flag = data.flagReasons.length > 0 && (reopen || (changed && known.status === 'open'));
        await prisma.jobListing.update({
            where: { id: known.id },
            data: {
                ...data,
                // Read again from the new text.
                ...(changed && { requirements: Prisma.DbNull }),
                ...(reopen && { status: 'open', closeReason: null, closedAt: null }),
                ...(flag && { status: 'flagged' }),
                ...(options.length && { applyOptions: { deleteMany: {}, create: options } }),
            },
        });
        if (changed || reopen) result.updated++;
        else result.unchanged++;
    };

    for (const [externalId, job] of unique) {
        try {
            await write(externalId, job);
        } catch (error) {
            // Nothing from the row: database errors quote the values they reject.
            result.failures.push(`${externalId}: could not be saved (${(error as { code?: string }).code ?? (error as Error).name})`);
        }
    }
    return result;
}

export const close = (prisma: PrismaService, where: object, reason: 'removed_from_source' | 'expired' | 'link_dead') =>
    prisma.jobListing.updateMany({ where: { ...where, status: 'open' }, data: { status: 'closed', closeReason: reason, closedAt: new Date() } }).then((r) => r.count);
