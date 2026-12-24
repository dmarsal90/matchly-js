import type { PrismaService } from '../shared/prisma.service.js';
import { type JobWithSource, withSource } from './resource.js';
import { maxAgeDays } from './search.js';

const EMPLOYER_BOARDS = ['greenhouse', 'lever', 'ashby', 'workable', 'smartrecruiters'];
const DAY = 86_400_000;

/** Every place to apply, across the copies of the posting, the employer's own first. */
export async function applyOptions(prisma: PrismaService, job: JobWithSource) {
    const listings = await prisma.jobListing.findMany({
        where: { OR: [{ id: job.id }, { duplicateOfId: job.id, status: 'open' }] },
        include: { ...withSource, applyOptions: true },
        orderBy: { id: 'asc' },
    });
    const options = new Map<string, { publisher: string; url: string; is_direct: boolean }>();
    const add = (publisher: string, url: string, direct: boolean) => {
        const key = url.replace(/^https?:\/\/(www\.)?/i, '').replace(/[#?].*$|\/$/g, '').toLowerCase();
        if (!options.has(key)) options.set(key, { publisher, url, is_direct: direct });
    };
    for (const listing of listings) {
        for (const option of listing.applyOptions) add(option.publisher, option.url, option.isDirect);
        const direct = EMPLOYER_BOARDS.includes(listing.source.key);
        add(direct ? listing.company : listing.source.name, listing.applyUrl, direct);
    }
    return [...options.values()].sort((a, b) => Number(b.is_direct) - Number(a.is_direct));
}

const percentile = (sorted: number[], fraction: number) => {
    const position = (sorted.length - 1) * fraction;
    const [low, high] = [Math.floor(position), Math.ceil(position)];
    return Math.round(sorted[low] + (sorted[high] - sorted[low]) * (position - low));
};

/** What similar open postings pay, when there are enough of them to say. */
export async function salaryBenchmark(prisma: PrismaService, job: JobWithSource) {
    if (!job.category) return null;
    const rows = await prisma.jobListing.findMany({
        where: {
            id: { not: job.id },
            status: 'open',
            duplicateOfId: null,
            sortAt: { gte: new Date(Date.now() - maxAgeDays() * DAY) },
            category: job.category,
            ...(job.seniority && { seniority: job.seniority }),
            salaryCurrency: job.salaryCurrency ?? { not: null },
            OR: [{ salaryAnnualMin: { not: null } }, { salaryAnnualMax: { not: null } }],
        },
        select: { salaryCurrency: true, salaryAnnualMin: true, salaryAnnualMax: true },
        take: 500,
    });
    const counts = new Map<string, number>();
    for (const row of rows) counts.set(row.salaryCurrency!, (counts.get(row.salaryCurrency!) ?? 0) + 1);
    const currency = job.salaryCurrency ?? [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
    const pay = rows
        .filter((row) => row.salaryCurrency === currency)
        .map((row) => {
            const ends = [row.salaryAnnualMin, row.salaryAnnualMax].filter((v) => v !== null).map(Number);
            return ends.reduce((sum, v) => sum + v, 0) / ends.length;
        })
        .sort((a, b) => a - b);
    if (pay.length < 5) return null;
    return { currency: currency!, low: percentile(pay, 0.25), median: percentile(pay, 0.5), high: percentile(pay, 0.75), sample: pay.length };
}

/** Hints that a posting may not be a real opening: it is old, or keeps being published again. */
export function ghostSignals(ageDays: number, otherListings: number) {
    const signals: string[] = [];
    let points = 0;
    if (ageDays >= 60) {
        signals.push('very_old');
        points += 2;
    } else if (ageDays >= 21) {
        signals.push('old');
        points += 1;
    }
    if (otherListings >= 2) {
        signals.push('reposted');
        points += 2;
    }
    return points >= 2 ? { level: points >= 3 ? 'high' : 'medium', signals } : null;
}

export async function ghostCheck(prisma: PrismaService, job: JobWithSource) {
    const week = 7 * DAY;
    const seen = job.firstSeenAt.getTime();
    const others = job.fingerprint
        ? await prisma.jobListing.count({ where: { fingerprint: job.fingerprint, id: { not: job.id }, OR: [{ firstSeenAt: { lt: new Date(seen - week) } }, { firstSeenAt: { gt: new Date(seen + week) } }] } })
        : 0;
    return ghostSignals(Math.floor((Date.now() - (job.postedAt ?? job.firstSeenAt).getTime()) / DAY), others);
}

// shortcut: nothing is read from the posting yet; phase 4 extracts the requirements.
export const noRequirements = {
    source: 'rules',
    prompt_version: null,
    required_skills: [],
    nice_to_have_skills: [],
    min_years_experience: null,
    seniority: null,
    languages: [],
    education: { degree_required: false, field: null },
    certifications: [],
    location: { exclusive: false, countries: [], regions: [], utc_offset_min: null, utc_offset_max: null },
    asks_for: {},
    language: null,
};
