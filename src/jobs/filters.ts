import { jobOptions } from './job-options.js';

export interface JobFilters {
    q: string | null;
    work_mode: string[];
    scope: string[];
    type: string[];
    role: string[];
    category: string[];
    seniority: string[];
    source: string[];
    tag: string[];
    posted: string | null;
    from: string | null;
    to: string | null;
    salary_min: number | null;
    currency: string | null;
    sort: string;
    group: string | null;
    per_page: number;
    // These three only exist for a signed-in viewer, whose scores they use.
    tab: 'recommended' | null;
    min_score: number | null;
    ineligible: boolean;
    country: string | null;
    city: string | null;
}

type Query = Record<string, unknown>;

const one = (query: Query, key: string): string => (typeof query[key] === 'string' ? (query[key] as string).trim() : '');

function list(query: Query, key: string, accept: (value: string) => boolean): string[] {
    const raw = query[key];
    const values = Array.isArray(raw) ? raw : typeof raw === 'string' ? raw.split(',') : [];
    return [...new Set(values.filter((v): v is string => typeof v === 'string').map((v) => v.trim()).filter(accept))].slice(0, 40);
}

const oneOf = (values: readonly string[], value: string) => (values.includes(value) ? value : null);

function date(value: string): string | null {
    const parsed = new Date(`${value}T00:00:00Z`);
    // PostgreSQL has no year 0.
    return /^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value) ? value : null;
}

/** Turns a query string into filters; whatever does not fit is ignored, never an error. */
export function parseFilters(query: Query, defaultPerPage = 20, signedIn = false): JobFilters {
    const known = (key: 'work_mode' | 'scope' | 'type' | 'role' | 'category' | 'seniority') => list(query, key, (v) => jobOptions[key].includes(v));
    const q = one(query, 'q').replace(/\s+/g, ' ').replaceAll('\0', '').slice(0, 200) || null;
    const salary = /^\d{1,9}$/.test(one(query, 'salary_min')) ? Number(one(query, 'salary_min')) : null;
    const perPage = Number(one(query, 'per_page'));
    const recommended = signedIn && one(query, 'tab') === 'recommended';
    const minScore = signedIn && /^\d{1,3}$/.test(one(query, 'min_score')) ? Math.min(100, Number(one(query, 'min_score'))) : 0;
    // The recommended tab is ordered by score unless another order is picked.
    const sort = oneOf(jobOptions.sort, one(query, 'sort')) ?? (recommended ? 'match' : 'newest');
    const country = one(query, 'country');
    return {
        q,
        work_mode: known('work_mode'),
        scope: known('scope'),
        type: known('type'),
        role: known('role'),
        category: known('category'),
        seniority: known('seniority'),
        source: list(query, 'source', (v) => /^[a-z0-9_-]{1,40}$/.test(v)),
        tag: list(query, 'tag', (v) => /^[\p{L}\p{N} .#+-]{1,40}$/u.test(v)).slice(0, 10),
        posted: oneOf(jobOptions.posted, one(query, 'posted')),
        from: date(one(query, 'from')),
        to: date(one(query, 'to')),
        salary_min: salary,
        currency: /^[A-Za-z]{3}$/.test(one(query, 'currency')) ? one(query, 'currency').toUpperCase() : null,
        // Relevance needs something to be relevant to; match needs someone to match.
        sort: (sort === 'relevance' && !q) || (sort === 'match' && !signedIn) ? 'newest' : sort,
        group: oneOf(jobOptions.group, one(query, 'group')),
        per_page: jobOptions.per_page.includes(perPage) ? perPage : defaultPerPage,
        tab: recommended ? 'recommended' : null,
        min_score: minScore || null,
        ineligible: recommended && one(query, 'ineligible') === '1',
        country: /^[A-Za-z]{2}$/.test(country) ? country.toUpperCase() : null,
        city: one(query, 'city').replaceAll('\0', '').slice(0, 80) || null,
    };
}
