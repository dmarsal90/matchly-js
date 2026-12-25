// One full pass: fetch every due source, score, announce the new postings and refine their requirements.
import { matchNewJobs } from '../alerts/send.js';
import type { Delivery } from '../alerts/notify.js';
import { aiConfig } from '../ai/config.js';
import { refineRequirements } from '../ai/features.js';
import { aiAvailable } from '../ai/gateway.js';
import { Prisma } from '../generated/prisma/client.js';
import { forget } from '../jobs/search.js';
import { openListings, scoreEveryone } from '../matching/matches.js';
import { ingest, waiting } from './run.js';
import { allSources, enabled } from './sources/index.js';

/** Returns whether any source failed. */
export async function ingestAll({ prisma, mailer }: Delivery, args: string[] = [], log: (line: string) => void = console.log): Promise<boolean> {
    const named = args.filter((a) => !a.startsWith('--'));
    const sources = allSources();
    const unknown = named.filter((key) => !sources.some((s) => s.key === key));
    if (unknown.length) throw new Error(`Unknown source ${unknown.join(', ')}. Available: ${sources.map((s) => s.key).join(', ')}`);
    const startedAt = new Date();
    let failed = false;
    // Sources run side by side; each keeps its own pace.
    await Promise.all(
        sources
            .filter((s) => (named.length ? named.includes(s.key) : enabled(s, process.env)))
            .map(async (source) => {
                try {
                    const missing = (source.needs ?? []).filter((name) => !process.env[name]);
                    const reason = missing.length ? `needs ${missing.join(', ')}` : await waiting(prisma, source, args.includes('--force') || named.length > 0);
                    if (reason) return log(`${source.key}: ${reason}`);
                    const done = await ingest(prisma, source);
                    if (!done) return log(`${source.key}: already running`);
                    const { failures, ...report } = done;
                    log(`${source.key}: ${Object.entries(report).map(([k, v]) => `${k} ${v}`).join(', ')}`);
                    for (const failure of failures) log(`${source.key}: ${failure}`);
                } catch (error) {
                    log(`${source.key}: failed: ${(error as Error).message}`);
                    failed = true;
                }
            }),
    );
    forget();
    log(`scored for ${await scoreEveryone(prisma)} users`);
    const added = await prisma.jobListing.findMany({ where: { AND: [openListings(), { firstSeenAt: { gte: startedAt } }] }, select: { id: true } });
    log(`alerts matched: ${await matchNewJobs({ prisma, mailer }, added.map((j) => j.id))}`);
    // shortcut: at most 200 a run; the next run takes the rest.
    if (aiConfig().jobRequirements === 'all' && (await aiAvailable(prisma))) {
        const pending = await prisma.jobListing.findMany({ where: { AND: [openListings(), { OR: [{ requirements: { equals: Prisma.DbNull } }, { requirements: { path: ['source'], equals: 'rules' } }] }] }, select: { id: true }, orderBy: { id: 'desc' }, take: 200 });
        let refined = 0;
        for (const job of pending) {
            try {
                if (await refineRequirements(prisma, job.id)) refined++;
            } catch (error) {
                log(`requirements of ${job.id} not refined: ${(error as Error).message}`);
                if ((error as Error).message === 'budget_exceeded') break;
            }
        }
        log(`refined ${refined} postings`);
    }
    return failed;
}
