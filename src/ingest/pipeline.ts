import { createHash } from 'node:crypto';
import { looksPublic } from '../shared/public-url.js';
import { classify } from './classify.js';
import { ANNUAL, type Draft, clean } from './draft.js';
import type { Raw, Source } from './source.js';
import { canonicalUrl, fingerprint, sanitize, splitTitle, stripRepostMark, suspicionReasons } from './text.js';

export type Skip = 'incomplete' | 'invalid_url' | 'stale' | 'normalizer_error';

const usable = (url: string) => url.length <= 2000 && !url.includes('\0') && looksPublic(url);
const cut = <T extends string | null | undefined>(text: T, length: number) => (typeof text === 'string' ? text.replaceAll('\0', '').slice(0, length) : null);
/** One line of bounded length: the rules below are not safe on endless text. */
const line = (text: string | null | undefined, length = 1000) => text?.slice(0, 20_000).replace(/\s+/g, ' ').replaceAll('\0', '').trim().slice(0, length) ?? null;
const MAX_HTML = 100_000;
const MAX_ANNUAL = 1e12;

/** Keeps only what the rest of the pipeline and the database can take. */
function bounded(draft: Draft): Draft {
    const { salary } = draft;
    return {
        ...draft,
        title: line(draft.title)!,
        company: line(draft.company, 255)!,
        description: draft.description.slice(0, MAX_HTML).replaceAll('\0', ''),
        locationText: line(draft.locationText, 500),
        categoryHint: line(draft.categoryHint, 200),
        salaryText: line(draft.salaryText, 255),
        city: line(draft.city, 200),
        countryCode: line(draft.countryCode, 100),
        allowedRegions: draft.allowedRegions?.slice(0, 50).map((region) => line(region, 100)!),
        tags: draft.tags?.map((tag) => tag.replaceAll('\0', '')),
        postedAt: draft.postedAt && !Number.isNaN(draft.postedAt.getTime()) ? draft.postedAt : null,
        // Absurd amounts would not fit the column.
        salary: salary && Math.max(salary.min ?? 0, salary.max ?? 0) * ANNUAL[salary.period] < MAX_ANNUAL ? salary : null,
    };
}

function build(draft: Draft, externalId: string, cutoff: Date) {
    const split = splitTitle(draft.title);
    draft = { ...draft, title: split.title, salaryText: draft.salaryText ?? (draft.salary ? null : split.salary) };
    if (!draft.title.trim() || !draft.company.trim()) return 'incomplete' as Skip;
    if (!usable(draft.applyUrl) || (draft.sourceUrl && !usable(draft.sourceUrl))) return 'invalid_url' as Skip;
    const now = new Date();
    if (draft.postedAt && draft.postedAt < cutoff) return 'stale' as Skip;

    const { salary } = draft;
    const found = classify(draft);
    const data = {
        title: cut(draft.title, 500)!,
        company: draft.company,
        companyLogoUrl: draft.companyLogoUrl && draft.companyLogoUrl.length <= 1000 && usable(draft.companyLogoUrl) ? draft.companyLogoUrl : null,
        description: sanitize(stripRepostMark(draft.description)),
        applyUrl: draft.applyUrl,
        sourceUrl: draft.sourceUrl ?? null,
        canonicalUrl: canonicalUrl(draft.applyUrl).slice(0, 2000),
        fingerprint: fingerprint(draft.title, draft.company, found.workMode === 'remote' ? null : found.city),
        category: found.category,
        role: found.role,
        workMode: found.workMode,
        remoteScope: found.remoteScope,
        allowedRegions: found.allowedRegions,
        location: draft.locationText ?? null,
        city: cut(found.city, 80),
        countryCode: found.countryCode,
        employmentType: draft.employmentType ?? null,
        seniority: found.seniority,
        salaryMin: salary?.min ?? null,
        salaryMax: salary?.max ?? null,
        salaryCurrency: salary?.currency ?? null,
        salaryPeriod: salary?.period ?? null,
        salaryAnnualMin: salary?.min != null ? salary.min * ANNUAL[salary.period] : null,
        salaryAnnualMax: salary?.max != null ? salary.max * ANNUAL[salary.period] : null,
        salaryText: clean(draft.salaryText),
        tags: draft.tags ?? [],
        postedAt: draft.postedAt ? new Date(Math.min(draft.postedAt.getTime(), now.getTime())) : null,
        flagReasons: [] as string[],
    };
    data.flagReasons = suspicionReasons(data.title, data.description);
    return {
        externalId,
        // The canonical address, so tracking tokens in links are not a change.
        data: { ...data, contentHash: createHash('sha256').update([data.title, data.company, data.description, data.location ?? '', data.tags.join(','), data.canonicalUrl].join('\x1f')).digest('hex') },
        applyOptions: (draft.applyOptions ?? []).filter((option) => usable(option.url)).map((option) => ({ ...option, publisher: cut(option.publisher, 120)! })),
    };
}

/** Turns what a source sent into the row to store, or says why not. */
export function toJob(source: Source, raw: Raw, cutoff: Date) {
    try {
        const draft = source.normalize(raw.data, raw.id);
        return draft ? build(bounded(draft), cut(raw.id, 500)!, cutoff) : ('incomplete' as Skip);
    } catch {
        return 'normalizer_error' as Skip;
    }
}

export type Job = Exclude<ReturnType<typeof toJob>, Skip>;
