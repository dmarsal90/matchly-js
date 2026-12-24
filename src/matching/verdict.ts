import type { MatchResult } from './scorer.js';

const WEIGHTS = { match: 0.4, north_star: 0.2, compensation: 0.1, culture: 0.1, red_flags: 0.2 };
const SOURCES = { match: ['skills', 'experience', 'languages', 'education'], north_star: ['role'], compensation: ['salary'], culture: ['location'] };
const grade = (ratio: number) => Math.round((1 + 4 * Math.max(0, Math.min(1, ratio))) * 10) / 10;

/** Apply, think twice or skip: a 1–5 grade over the same data as the score. */
export function verdict(result: MatchResult, possiblyStale = false) {
    const dimensions: Record<string, { grade: number | null; known: boolean }> = {};
    for (const [dimension, categories] of Object.entries(SOURCES)) {
        const known = categories.map((c) => result.breakdown[c]).filter((item) => item?.known);
        const weight = known.reduce((sum, item) => sum + item.max, 0);
        dimensions[dimension] = weight ? { grade: grade(known.reduce((sum, item) => sum + item.max * item.ratio, 0) / weight), known: true } : { grade: null, known: false };
    }

    const flags = result.ineligible_reasons.map((r) => r.key);
    const required = [...result.matched_skills, ...result.missing_skills].filter((s) => s.required).length;
    if (required && result.missing_skills.filter((s) => s.required).length / required >= 0.5) flags.push('missing_required');
    if (possiblyStale) flags.push('possibly_stale');
    dimensions.red_flags = { grade: grade(Math.max(0, 1 - 0.4 * flags.length)), known: true };

    let total = 0;
    let weight = 0;
    for (const [dimension, item] of Object.entries(dimensions)) {
        if (item.grade === null) continue;
        total += item.grade * WEIGHTS[dimension as keyof typeof WEIGHTS];
        weight += WEIGHTS[dimension as keyof typeof WEIGHTS];
    }
    let overall = Math.round((total / weight) * 10) / 10;
    if (!result.eligible) overall = Math.min(overall, 2.9);
    return { grade: overall, recommendation: !result.eligible || overall < 3 ? 'skip' : overall < 4 ? 'caution' : 'apply', dimensions, flags };
}
