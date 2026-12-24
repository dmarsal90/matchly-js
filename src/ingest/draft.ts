import { decodeHTML } from 'entities';

export type Period = 'hour' | 'day' | 'week' | 'month' | 'year';
export const ANNUAL: Record<Period, number> = { hour: 2080, day: 260, week: 52, month: 12, year: 1 };
export interface Salary {
    min: number | null;
    max: number | null;
    currency: string | null;
    period: Period;
}

export interface ApplyOption {
    publisher: string;
    url: string;
    isDirect: boolean;
}

/** What a source says about one posting, before it is cleaned and classified. */
export interface Draft {
    title: string;
    company: string;
    description: string;
    applyUrl: string;
    sourceUrl?: string | null;
    companyLogoUrl?: string | null;
    categoryHint?: string | null;
    locationText?: string | null;
    workMode?: 'remote' | 'hybrid' | 'onsite' | null;
    remoteScope?: 'worldwide' | 'region' | 'country_restricted' | null;
    allowedRegions?: string[];
    employmentType?: string | null;
    seniority?: string | null;
    salary?: Salary | null;
    salaryText?: string | null;
    tags?: string[];
    postedAt?: Date | null;
    remoteByDefault?: boolean;
    city?: string | null;
    countryCode?: string | null;
    applyOptions?: ApplyOption[];
}

export function periodFrom(label: string | null | undefined): Period | null {
    const value = (label ?? '').toLowerCase();
    if (/hour|hr\b|hourly|\/h\b/.test(value)) return 'hour';
    if (/\bday|daily/.test(value)) return 'day';
    if (/week/.test(value)) return 'week';
    if (/month|monthly|\/mo\b/.test(value)) return 'month';
    return /year|annual|yearly|\/yr\b|p\.?a\.?/.test(value) ? 'year' : null;
}

export function salaryFrom(min: number | null, max: number | null, currency: string | null, period: Period | null = null): Salary | null {
    let low = min !== null && min > 0 && min < 1e11 ? min : null;
    let high = max !== null && max > 0 && max < 1e11 ? max : null;
    if (low === null && high === null) return null;
    if (low !== null && high !== null && low > high) [low, high] = [high, low];
    let unit: Period = period ?? 'year';
    const amount = (high ?? low)!;
    if ((unit === 'hour' && amount > 1000) || (unit === 'day' && amount > 5000) || (unit === 'week' && amount > 20000)) unit = amount >= 20000 ? 'year' : 'month';
    else if (unit === 'month' && amount > 100000) unit = 'year';
    const code = currency?.trim() ?? '';
    return { min: low, max: high, currency: /^[A-Za-z]{3}$/.test(code) ? code.toUpperCase() : null, period: unit };
}

export function employmentFrom(label: string | null | undefined): string | null {
    const value = (label ?? '').replace(/[^a-z]+/gi, '').toLowerCase();
    const has = (...words: string[]) => words.some((word) => value.includes(word));
    if (has('intern', 'praktik', 'trainee')) return 'internship';
    if (has('freelanc', 'selfemployed')) return 'freelance';
    if (has('contract')) return 'contract';
    if (has('temp') || (has('befristet') && !has('unbefristet'))) return 'temporary';
    if (has('parttime', 'teilzeit')) return 'part_time';
    return has('fulltime', 'permanent', 'vollzeit', 'unbefristet', 'regular') ? 'full_time' : null;
}

export function seniorityFrom(label: string | null | undefined): string | null {
    const value = (label ?? '').toLowerCase();
    const rules: [RegExp, string][] = [
        [/\b(intern|internship|trainee|student|werkstudent)\b/, 'intern'],
        [/\b(ceo|cto|cfo|coo|cmo|chief|vp|svp|evp|vice president|executive director)\b/, 'executive'],
        [/\b(director|head of)\b/, 'director'],
        [/\b(lead|staff|principal|architect)\b/, 'lead'],
        [/\b(manager|management)\b/, 'manager'],
        [/\b(senior|sr\.?|expert)\b/, 'senior'],
        [/\b(junior|jr\.?|entry[- ]level|graduate|entry)\b/, 'junior'],
        [/\b(mid[- ]?level|mid|intermediate|middle|associate)\b/, 'mid'],
    ];
    return rules.find(([pattern]) => pattern.test(value))?.[1] ?? null;
}

export function clean(value: string | null | undefined): string | null {
    return decodeHTML((value ?? '').replace(/<[^<>]*>/g, '')).replace(/\s+/g, ' ').trim() || null;
}

export function tags(values: string[], limit = 20): string[] {
    const out = new Set<string>();
    for (const value of values) {
        const tag = value.replace(/[-_]/g, ' ').trim().toLowerCase();
        if (tag && tag.length <= 40 && !['remote', 'remote job', 'jobs', 'other'].includes(tag)) out.add(tag);
    }
    return [...out].slice(0, limit);
}

export const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const paragraph = (text: string | null) => `<p>${escapeHtml(text ?? '')}</p>`;
export const lines = (text: string | null) => `<p>${escapeHtml(text ?? '').replace(/\r?\n/g, '<br>')}</p>`;
