import { Prisma } from '../generated/prisma/client.js';
import type { PrismaService } from '../shared/prisma.service.js';
import { CAPTURED } from '../ingest/store.js';
import type { JobFilters } from './filters.js';

export const maxAgeDays = () => Number(process.env.JOBS_MAX_AGE_DAYS) || 30;
const since = (hours: number) => new Date(Date.now() - hours * 3_600_000);

/** What anyone may see in lists: open, not a duplicate and recent. */
export const visible = () => Prisma.sql`j.status = 'open' AND j.duplicate_of_id IS NULL AND j.sort_at >= ${since(maxAgeDays() * 24)} AND j.source_id NOT IN (SELECT id FROM sources WHERE key = ${CAPTURED})`;

function where(filters: JobFilters, viewerId?: number, among?: number[]): Prisma.Sql {
    const and: Prisma.Sql[] = [visible()];
    if (among) and.push(Prisma.sql`j.id = ANY(${among})`);
    const any = (column: string, values: string[]) => {
        if (values.length) and.push(Prisma.sql`j.${Prisma.raw(column)} = ANY(${values})`);
    };
    if (filters.q) {
        const like = `%${filters.q.replace(/[\\%_]/g, '\\$&')}%`;
        and.push(Prisma.sql`(j.search_vector @@ websearch_to_tsquery('simple', ${filters.q}) OR j.title ILIKE ${like})`);
    }
    any('work_mode', filters.work_mode);
    // On-site jobs only show when asked for, or when looking at a place.
    if (!filters.work_mode.length && !filters.country && !filters.city) and.push(Prisma.sql`j.work_mode <> 'onsite'`);
    if (filters.country) and.push(Prisma.sql`j.country_code = ${filters.country}`);
    if (filters.city) and.push(Prisma.sql`lower(j.city) = lower(${filters.city})`);
    any('remote_scope', filters.scope);
    any('employment_type', filters.type);
    any('role', filters.role);
    any('category', filters.category);
    any('seniority', filters.seniority);
    if (filters.source.length) and.push(Prisma.sql`j.source_id IN (SELECT id FROM sources WHERE key = ANY(${filters.source}))`);
    if (filters.tag.length) and.push(Prisma.sql`j.tags @> ${filters.tag.map((tag) => tag.toLowerCase())}`);
    if (filters.posted) and.push(Prisma.sql`j.sort_at >= ${since(Number.parseInt(filters.posted, 10) * (filters.posted.endsWith('d') ? 24 : 1))}`);
    if (filters.from) and.push(Prisma.sql`j.sort_at >= ${new Date(`${filters.from}T00:00:00Z`)}`);
    if (filters.to) and.push(Prisma.sql`j.sort_at <= ${new Date(`${filters.to}T23:59:59.999Z`)}`);
    if (filters.salary_min !== null) {
        and.push(Prisma.sql`COALESCE(j.salary_annual_max, j.salary_annual_min) >= ${filters.salary_min}`);
        if (filters.currency) and.push(Prisma.sql`j.salary_currency = ${filters.currency}`);
    }
    if (viewerId && (filters.tab || filters.min_score)) {
        const eligible = filters.tab && !filters.ineligible ? Prisma.sql`AND m.eligible` : Prisma.empty;
        const score = filters.min_score ? Prisma.sql`AND m.score >= ${filters.min_score}` : Prisma.empty;
        and.push(Prisma.sql`EXISTS (SELECT 1 FROM job_matches m WHERE m.job_listing_id = j.id AND m.user_id = ${viewerId} ${eligible} ${score})`);
    }
    return Prisma.join(and, ' AND ');
}

// Column names are fixed here, never taken from the request.
const GROUPS: Record<string, { key: Prisma.Sql; join: Prisma.Sql }> = {
    category: { key: Prisma.sql`COALESCE(j.category, '')`, join: Prisma.empty },
    role: { key: Prisma.sql`COALESCE(j.role, '')`, join: Prisma.empty },
    source: { key: Prisma.sql`s.key`, join: Prisma.sql`JOIN sources s ON s.id = j.source_id` },
};

export async function groupCounts(prisma: PrismaService, filters: JobFilters, viewerId?: number): Promise<Record<string, number> | null> {
    if (!filters.group) return null;
    const { key, join } = GROUPS[filters.group];
    const rows = await prisma.$queryRaw<{ key: string; total: number }[]>`
        SELECT ${key} AS key, count(*)::int AS total FROM job_listings j ${join} WHERE ${where(filters, viewerId)} GROUP BY 1 ORDER BY total DESC, key`;
    return Object.fromEntries(rows.map((row) => [row.key, row.total]));
}

/** One page of ids in order, and how many match in all. */
export async function searchIds(prisma: PrismaService, filters: JobFilters, page: number, groups: Record<string, number> | null, viewerId?: number) {
    const order: Prisma.Sql[] = [];
    // The largest groups come first, so a page does not mix them.
    if (filters.group && groups) order.push(Prisma.sql`array_position(${Object.keys(groups)}::text[], ${GROUPS[filters.group].key}::text)`);
    if (filters.sort === 'relevance') order.push(Prisma.sql`ts_rank_cd(j.search_vector, websearch_to_tsquery('simple', ${filters.q})) DESC`);
    if (filters.sort === 'salary') order.push(Prisma.sql`COALESCE(j.salary_annual_max, j.salary_annual_min) DESC NULLS LAST`);
    if (filters.sort === 'match') order.push(Prisma.sql`COALESCE((SELECT m.score FROM job_matches m WHERE m.job_listing_id = j.id AND m.user_id = ${viewerId}), -1) DESC`);
    order.push(Prisma.sql`j.sort_at DESC`, Prisma.sql`j.id DESC`);
    const condition = where(filters, viewerId);
    const join = filters.group ? GROUPS[filters.group].join : Prisma.empty;

    const [rows, [{ total }]] = await Promise.all([
        prisma.$queryRaw<{ id: number }[]>`SELECT j.id FROM job_listings j ${join} WHERE ${condition} ORDER BY ${Prisma.join(order)} LIMIT ${filters.per_page} OFFSET ${(page - 1) * filters.per_page}`,
        prisma.$queryRaw<{ total: number }[]>`SELECT count(*)::int AS total FROM job_listings j WHERE ${condition}`,
    ]);
    return { ids: rows.map((row) => row.id), total };
}

/** Which of these postings the filters let through. */
export const matchingIds = async (prisma: PrismaService, filters: JobFilters, among: number[], viewerId: number) =>
    (await prisma.$queryRaw<{ id: number }[]>`SELECT j.id FROM job_listings j WHERE ${where(filters, viewerId, among)} ORDER BY j.sort_at DESC, j.id DESC`).map((row) => row.id);

const memo = new Map<string, { until: number; value: Promise<unknown> }>();

/** Keeps a costly answer for a while; a failure is not kept. */
export function remember<T>(key: string, seconds: number, make: () => Promise<T>): Promise<T> {
    const hit = memo.get(key);
    if (hit && hit.until > Date.now()) return hit.value as Promise<T>;
    const value = make().catch((error: unknown) => {
        memo.delete(key);
        throw error;
    });
    memo.set(key, { until: Date.now() + seconds * 1000, value });
    return value;
}
export const forget = () => memo.clear();

export const popularTags = (prisma: PrismaService) =>
    remember('tags', 600, async () => {
        const rows = await prisma.$queryRaw<{ tag: string }[]>`
            SELECT tag FROM job_listings j, unnest(j.tags) AS tag WHERE ${visible()} GROUP BY tag ORDER BY count(*) DESC, tag LIMIT 30`;
        return rows.map((row) => row.tag);
    });

export const places = (prisma: PrismaService) =>
    remember('places', 600, () =>
        prisma.$queryRaw<{ city: string; country: string | null }[]>`
            SELECT city, country_code AS country FROM job_listings j WHERE ${visible()} AND city IS NOT NULL GROUP BY city, country_code ORDER BY count(*) DESC, city LIMIT 1000`,
    );
