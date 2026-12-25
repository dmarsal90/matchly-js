// The maintenance commands: sources | recalculate [userId] | extract [ai] [limit] | courses
import 'dotenv/config';
import { AiUnavailable } from '../ai/gateway.js';
import { refineRequirements } from '../ai/features.js';
import { Prisma } from '../generated/prisma/client.js';
import { allSources, enabled } from '../ingest/sources/index.js';
import { matchingIdle, openListings, recalculate, requirementsOf, scoreEveryone } from '../matching/matches.js';
import { PrismaService } from '../shared/prisma.service.js';
import courses from '../../resources/courses.json' with { type: 'json' };

const [command, ...args] = process.argv.slice(2);
const prisma = new PrismaService();

async function sources() {
    const records = new Map((await prisma.source.findMany({ include: { _count: { select: { jobs: { where: { status: 'open' } } } } } })).map((s) => [s.key, s]));
    console.table(
        allSources().map((source) => {
            const record = records.get(source.key);
            return {
                source: source.key,
                config: enabled(source, process.env) ? 'on' : 'off',
                admin: record ? (record.enabled ? 'on' : 'off') : '-',
                open: record?._count.jobs ?? 0,
                lastFetch: record?.lastFetchedAt?.toISOString() ?? 'never',
                failures: record?.consecutiveFailures ?? 0,
                lastError: record?.lastError?.slice(0, 60) ?? '',
            };
        }),
    );
}

async function rescore(user?: string) {
    if (user === undefined) return console.log(`Rescored ${await scoreEveryone(prisma)} users.`);
    if (!/^\d{1,9}$/.test(user) || !(await prisma.user.count({ where: { id: Number(user) } }))) throw new Error('No user with that id.');
    recalculate(prisma, Number(user));
    await matchingIdle();
    console.log(`Rescored user ${user}.`);
}

/** Requirements of the visible postings that have none; with `ai`, the model reads those only the rules have read. */
async function extract(words: string[]) {
    const ai = words.includes('ai');
    const limit = Number(words.find((word) => /^\d{1,6}$/.test(word)) ?? 500) || 500;
    const none = { requirements: { equals: Prisma.DbNull } };
    const pending = ai ? { OR: [none, { NOT: { requirements: { path: ['source'], equals: 'ai' } } }] } : none;
    const jobs = await prisma.jobListing.findMany({ where: { AND: [openListings(), pending] }, orderBy: [{ sortAt: 'desc' }, { id: 'desc' }], take: limit });
    let done = 0;
    for (const job of jobs) {
        await requirementsOf(prisma, job);
        try {
            if (ai) await refineRequirements(prisma, job.id);
            done++;
        } catch (error) {
            // Out of budget or no provider: the next one would fail too.
            if (!(error instanceof AiUnavailable)) throw error;
            console.error(`Stopped: ${error.message}`);
            process.exitCode = 1;
            break;
        }
    }
    console.log(`Processed ${done} jobs.`);
}

/** Fetches every hand-picked learning resource and names the ones that no longer answer. */
async function checkCourses() {
    const urls = new Map(Object.entries(courses.catalog).flatMap(([skill, items]) => items.map((item) => [item[2]!, skill] as const)));
    const dead: { skill: string; url: string; status: number }[] = [];
    for (const [url, skill] of urls) {
        const status = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; link-check)' }, signal: AbortSignal.timeout(15_000) }).then(
            (response) => response.status,
            () => 0,
        );
        // 401, 403 and 429 are walls against robots: the page is still there.
        if (status === 404 || status === 410 || status === 0 || status >= 500) dead.push({ skill, url, status });
    }
    if (!dead.length) return console.log(`${urls.size} resources checked, all answer.`);
    console.table(dead);
    console.error(`${dead.length} of ${urls.size} resources do not answer.`);
    process.exitCode = 1;
}

try {
    if (command === 'sources') await sources();
    else if (command === 'recalculate') await rescore(args[0]);
    else if (command === 'extract') await extract(args);
    else if (command === 'courses') await checkCourses();
    else throw new Error('Say sources, recalculate [userId], extract [ai] [limit] or courses.');
} finally {
    await prisma.$disconnect();
}
