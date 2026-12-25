import 'dotenv/config';
import { forget } from '../jobs/search.js';
import { aiConfig } from '../ai/config.js';
import { refineRequirements } from '../ai/features.js';
import { aiAvailable } from '../ai/gateway.js';
import { Prisma } from '../generated/prisma/client.js';
import { openListings, scoreEveryone } from '../matching/matches.js';
import { PrismaService } from '../shared/prisma.service.js';
import { checkLinks, closeExpired, ingest, waiting } from './run.js';
import { allSources, enabled } from './sources/index.js';

// Usage: ingest [--force] [source…] | close-expired | check-links
const [command, ...args] = process.argv.slice(2);
const prisma = new PrismaService();
try {
    if (command === 'close-expired') console.log(`closed ${await closeExpired(prisma)} expired postings`);
    else if (command === 'check-links') console.log(await checkLinks(prisma));
    else if (command === 'ingest') {
        const named = args.filter((a) => !a.startsWith('--'));
        const sources = allSources();
        const unknown = named.filter((key) => !sources.some((s) => s.key === key));
        if (unknown.length) throw new Error(`Unknown source ${unknown.join(', ')}. Available: ${sources.map((s) => s.key).join(', ')}`);
        const picked = sources.filter((s) => (named.length ? named.includes(s.key) : enabled(s, process.env)));
        // Sources run side by side; each keeps its own pace.
        await Promise.all(
            picked.map(async (source) => {
                try {
                    const missing = (source.needs ?? []).filter((name) => !process.env[name]);
                    const reason = missing.length ? `needs ${missing.join(', ')}` : await waiting(prisma, source, args.includes('--force') || named.length > 0);
                    if (reason) return console.log(`${source.key}: ${reason}`);
                    const done = await ingest(prisma, source);
                    if (!done) return console.log(`${source.key}: already running`);
                    const { failures, ...report } = done;
                    console.log(`${source.key}: ${Object.entries(report).map(([k, v]) => `${k} ${v}`).join(', ')}`);
                    for (const failure of failures) console.log(`${source.key}: ${failure}`);
                } catch (error) {
                    console.error(`${source.key}: failed: ${(error as Error).message}`);
                    process.exitCode = 1;
                }
            }),
        );
        console.log(`scored for ${await scoreEveryone(prisma)} users`);
        // shortcut: at most 200 a run; the next run takes the rest.
        if (aiConfig().jobRequirements === 'all' && (await aiAvailable(prisma))) {
            const pending = await prisma.jobListing.findMany({ where: { AND: [openListings(), { OR: [{ requirements: { equals: Prisma.DbNull } }, { requirements: { path: ['source'], equals: 'rules' } }] }] }, select: { id: true }, orderBy: { id: 'desc' }, take: 200 });
            let refined = 0;
            for (const job of pending) {
                try {
                    if (await refineRequirements(prisma, job.id)) refined++;
                } catch (error) {
                    console.log(`requirements of ${job.id} not refined: ${(error as Error).message}`);
                    if ((error as Error).message === 'budget_exceeded') break;
                }
            }
            console.log(`refined ${refined} postings`);
        }
    } else throw new Error('Say ingest, close-expired or check-links.');
} finally {
    forget();
    await prisma.$disconnect();
}
