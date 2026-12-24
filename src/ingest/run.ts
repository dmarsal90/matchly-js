import { maxAgeDays } from '../jobs/search.js';
import type { PrismaService } from '../shared/prisma.service.js';
import { Http } from './http.js';
import { isDead } from './link-check.js';
import { type Job, toJob } from './pipeline.js';
import type { Context, Source } from './source.js';
import { close, upsert } from './store.js';

const DAY = 86_400_000;

const register = (prisma: PrismaService, source: Source) => {
    const data = { name: source.name, homepageUrl: source.homepage, termsUrl: source.terms ?? null, requiresAttribution: source.attribution ?? true };
    return prisma.source.upsert({ where: { key: source.key }, create: { key: source.key, ...data }, update: data });
};

/** Why this source should not run now, or null. Failures push the next run further away. */
export async function waiting(prisma: PrismaService, source: Source, force = false): Promise<string | null> {
    const row = await prisma.source.findUnique({ where: { key: source.key } });
    if (!row) return null;
    if (!row.enabled) return 'disabled by an admin';
    if (source.monthlyLimit) {
        const used = await prisma.ingestionRun.count({ where: { sourceId: row.id, startedAt: { gte: new Date(Date.now() - 30 * DAY) } } });
        if (used >= source.monthlyLimit) return 'free plan used up';
    }
    if (force || !row.lastFetchedAt) return null;
    const next = row.lastFetchedAt.getTime() + source.interval * 2 ** Math.min(row.consecutiveFailures, 5) * 60_000;
    // A minute of slack, so a scheduler on the same period does not skip every other time.
    return next - 60_000 > Date.now() ? `not due until ${new Date(next).toISOString()}` : null;
}

export async function ingest(prisma: PrismaService, source: Source, { env = process.env as NodeJS.ProcessEnv, http = new Http(source.rate, source.monthlyLimit ? 1 : 3) } = {}) {
    const { id: sourceId } = await register(prisma, source);
    const startedAt = new Date();
    // Taken in one statement; a run that died lets go after two hours.
    const lock = await prisma.source.updateMany({ where: { id: sourceId, OR: [{ lockedUntil: null }, { lockedUntil: { lt: startedAt } }] }, data: { lockedUntil: new Date(startedAt.getTime() + DAY / 12) } });
    if (!lock.count) return null;
    await prisma.source.update({ where: { id: sourceId }, data: { lastFetchedAt: startedAt } });
    const run = await prisma.ingestionRun.create({ data: { sourceId, status: 'running', startedAt } });
    const report = { fetched: 0, created: 0, updated: 0, unchanged: 0, skipped: 0, duplicates: 0, flagged: 0, closed: 0 };
    const skipReasons: Record<string, number> = {};
    const context: Context = {
        http,
        env,
        maxAgeDays: maxAgeDays(),
        failures: [],
        companies: (platform) => prisma.atsCompany.findMany({ where: { platform, enabled: true }, orderBy: { identifier: 'asc' }, select: { id: true, identifier: true, name: true } }),
        companyDone: async (id, jobs, error) => {
            await prisma.atsCompany.update({ where: { id }, data: { lastFetchedAt: new Date(), lastError: error?.slice(0, 2000) ?? null, ...(error === null && { lastJobCount: jobs }) } });
        },
    };

    try {
        const cutoff = new Date(startedAt.getTime() - context.maxAgeDays * DAY);
        let batch: Job[] = [];
        const flush = async () => {
            const result = await upsert(prisma, sourceId, batch, startedAt);
            for (const key of ['created', 'updated', 'unchanged', 'duplicates'] as const) report[key] += result[key];
            context.failures.push(...result.failures);
            batch = [];
        };
        for await (const raw of source.fetch(context)) {
            report.fetched++;
            const job = toJob(source, raw, cutoff);
            if (typeof job === 'string') {
                skipReasons[job] = (skipReasons[job] ?? 0) + 1;
                report.skipped++;
                continue;
            }
            if (job.data.flagReasons.length) report.flagged++;
            batch.push(job);
            if (batch.length >= 100) await flush();
        }
        await flush();
        // Only a complete, successful pass can tell that a posting is gone.
        if (!context.failures.length && report.fetched > 0 && !source.sample) {
            report.closed = await close(prisma, { sourceId, lastSeenAt: { lt: startedAt } }, 'removed_from_source');
        }
        const failures = context.failures.slice(0, 50);
        await prisma.ingestionRun.update({ where: { id: run.id }, data: { ...report, status: failures.length ? 'partial' : 'succeeded', failures, skipReasons, finishedAt: new Date() } });
        await prisma.source.update({ where: { id: sourceId }, data: { lastSucceededAt: new Date(), consecutiveFailures: 0, lastError: failures.join('\n').slice(0, 2000) || null } });
        return { ...report, failures };
    } catch (error) {
        const message = (error as Error).message.slice(0, 2000);
        await prisma.ingestionRun.update({ where: { id: run.id }, data: { ...report, status: 'failed', error: message, finishedAt: new Date() } });
        await prisma.source.update({ where: { id: sourceId }, data: { consecutiveFailures: { increment: 1 }, lastError: message } });
        throw error;
    } finally {
        await prisma.source.update({ where: { id: sourceId }, data: { lockedUntil: null } });
    }
}

export const closeExpired = (prisma: PrismaService) => close(prisma, { sortAt: { lt: new Date(Date.now() - maxAgeDays() * DAY) } }, 'expired');

const pause = () => new Promise<void>((done) => setTimeout(done, 2000));

/** Asks the sites of the postings checked longest ago whether they are still there. */
export async function checkLinks(prisma: PrismaService, limit = 2000, dead = isDead, wait = pause) {
    const interval = Number(process.env.JOBS_LINK_CHECK_INTERVAL_DAYS) || 3;
    const jobs = await prisma.jobListing.findMany({
        where: { status: 'open', duplicateOfId: null, OR: [{ linkCheckedAt: null }, { linkCheckedAt: { lt: new Date(Date.now() - interval * DAY) } }] },
        orderBy: { linkCheckedAt: { sort: 'asc', nulls: 'first' } },
        take: limit,
        select: { id: true, applyUrl: true },
    });
    const hosts = new Map<string, typeof jobs>();
    for (const job of jobs) {
        const host = URL.canParse(job.applyUrl) ? new URL(job.applyUrl).host : '';
        hosts.set(host, [...(hosts.get(host) ?? []), job]);
    }
    let closed = 0;
    // Sites side by side; each one is asked at most thirty times a minute.
    await Promise.all(
        [...hosts.values()].map(async (group) => {
            for (const [index, job] of group.entries()) {
                if (index) await wait();
                if (await dead(job.applyUrl)) closed += await close(prisma, { id: job.id }, 'link_dead');
                await prisma.jobListing.update({ where: { id: job.id }, data: { linkCheckedAt: new Date() } });
            }
        }),
    );
    return { checked: jobs.length, closed };
}
