import { createHash } from 'node:crypto';
import { looksPublic } from '../shared/public-url.js';
import { classify } from './classify.js';
import { ANNUAL, type Draft, clean } from './draft.js';
import type { Raw, Source } from './source.js';
import { canonicalUrl, fingerprint, sanitize, splitTitle, stripRepostMark, suspicionReasons } from './text.js';

export type Skip = 'incomplete' | 'invalid_url' | 'stale' | 'normalizer_error';

const usable = (url: string) => url.length <= 2000 && looksPublic(url);
const cut = <T extends string | null | undefined>(text: T, length: number) => (typeof text === 'string' ? text.slice(0, length).replaceAll('\0', '') : null);

/** Turns what a source sent into the row to store, or says why not. */
export function toJob(source: Source, raw: Raw, cutoff: Date) {
    let draft: Draft | null;
    try {
        draft = source.normalize(raw.data, raw.id);
    } catch {
        return 'normalizer_error' as Skip;
    }
    if (!draft) return 'incomplete' as Skip;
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
        company: cut(draft.company, 255)!,
        companyLogoUrl: draft.companyLogoUrl && draft.companyLogoUrl.length <= 1000 && looksPublic(draft.companyLogoUrl) ? draft.companyLogoUrl : null,
        description: sanitize(stripRepostMark(draft.description).replaceAll('\0', '')),
        applyUrl: draft.applyUrl,
        sourceUrl: draft.sourceUrl ?? null,
        canonicalUrl: canonicalUrl(draft.applyUrl).slice(0, 2000),
        fingerprint: fingerprint(draft.title, draft.company, found.workMode === 'remote' ? null : found.city),
        category: found.category,
        role: found.role,
        workMode: found.workMode,
        remoteScope: found.remoteScope,
        allowedRegions: found.allowedRegions,
        location: cut(draft.locationText, 500),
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
        salaryText: cut(clean(draft.salaryText), 255),
        tags: draft.tags ?? [],
        postedAt: draft.postedAt ? new Date(Math.min(draft.postedAt.getTime(), now.getTime())) : null,
        flagReasons: [] as string[],
    };
    data.flagReasons = suspicionReasons(data.title, data.description);
    data.tags = data.tags.map((tag) => tag.replaceAll('\0', ''));
    return {
        externalId: raw.id.slice(0, 500),
        data: { ...data, contentHash: createHash('sha256').update([data.title, data.company, data.description, data.location ?? '', data.tags.join(','), data.applyUrl].join('\x1f')).digest('hex') },
        applyOptions: (draft.applyOptions ?? []).filter((option) => usable(option.url)),
    };
}

export type Job = Exclude<ReturnType<typeof toJob>, Skip>;
