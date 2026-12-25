// The insights as one HTML file: no scripts and nothing from outside, so it opens the same anywhere.
import { type Locale, trans } from '../shared/i18n.js';
import type { PrismaService } from '../shared/prisma.service.js';
import { advise, categoryName, funnel, skillGaps } from './insights.js';

const STYLE = `:root{color-scheme:light dark;--fg:#1a1a1a;--muted:#5c5c5c;--line:#d6d6d6;--soft:#f4f4f5;--link:#1d4ed8}
@media (prefers-color-scheme:dark){:root{--fg:#ececec;--muted:#a3a3a3;--line:#3a3a3a;--soft:#1f1f1f;--link:#8ab4ff}body{background:#111}}
body{font:16px/1.5 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:var(--fg);max-width:52rem;margin:0 auto;padding:1.5rem 1rem 3rem}
h1{font-size:1.6rem;margin:0 0 .25rem}h2{font-size:1.2rem;margin:2rem 0 .5rem;padding-bottom:.25rem;border-bottom:1px solid var(--line)}h3{font-size:1rem;margin:1.25rem 0 .25rem}
a{color:var(--link)}.muted{color:var(--muted);font-size:.9rem}table{border-collapse:collapse;width:100%;margin:.5rem 0 1rem;font-size:.95rem}
th,td{text-align:left;padding:.35rem .5rem;border-bottom:1px solid var(--line)}td.n,th.n{text-align:right;font-variant-numeric:tabular-nums}
.card{background:var(--soft);border-radius:.5rem;padding:.75rem 1rem;margin:.75rem 0}ul{padding-left:1.25rem;margin:.25rem 0}
.tag{display:inline-block;font-size:.75rem;border:1px solid var(--line);border-radius:999px;padding:0 .5rem;margin-right:.25rem}
@media print{body{max-width:none;padding:0}a{color:inherit}}`;

const e = (value: unknown) => String(value).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const table = (head: string[], rows: (string | number)[][], caption = '') =>
    `<table>${caption && `<caption class="muted" style="text-align:left">${e(caption)}</caption>`}<thead><tr>${head.map((h, i) => `<th${i ? ' class="n"' : ''}>${e(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((cell, i) => `<td${i ? ' class="n"' : ''}>${e(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;

export async function insightsHtml(prisma: PrismaService, userId: number, name: string | null, locale: Locale) {
    const [figures, gaps] = [await funnel(prisma, userId), await skillGaps(prisma, userId)];
    const ideas = advise(figures, locale);
    const t = (key: string, params: Record<string, string | number> = {}) => trans(locale, `insights.${key}`, Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])));
    const p = (text: string, muted = false) => `<p${muted ? ' class="muted"' : ''}>${e(text)}</p>`;
    const out = [`<h1>${e(t('report.title'))}</h1>`, p(`${name ? `${name} · ` : ''}${t('report.generated', { date: new Intl.DateTimeFormat(locale, { dateStyle: 'long' }).format(new Date()) })}`, true), p(t('report.offline'), true), `<h2>${e(t('funnel.title'))}</h2>`];

    if (!figures.applied) out.push(p(t('funnel.empty')));
    else {
        const stage = (key: string) => t(`funnel.stages.${key}`);
        out.push(table([t('funnel.stage'), t('funnel.count')], figures.stages.map((s) => [stage(s.key), s.count]), t('funnel.stages_table')));
        out.push(`<ul>${figures.conversion.map((s) => `<li>${e(s.rate === null ? t('funnel.conversion_none', { from: stage(s.from), to: stage(s.to) }) : t('funnel.conversion', { from: stage(s.from), to: stage(s.to), rate: s.rate }))}</li>`).join('')}</ul>`);
        const { first_response_days: response, first_interview_days: interview } = figures.timing;
        if (response === null) out.push(p(t('funnel.timing_none')));
        else out.push(p(t('funnel.timing_response', { days: response })), interview === null ? '' : p(t('funnel.timing_interview', { days: interview })));
        const c = figures.calibration;
        if (c.interview_score !== null && c.closed_score !== null) out.push(`<div class="card"><strong>${e(t('funnel.calibration.title'))}</strong>${p(t('funnel.calibration.summary', { interview: c.interview_score, closed: c.closed_score }))}</div>`);
        out.push(`<h3>${e(t('funnel.outcomes'))}</h3><ul>${Object.entries(figures.outcomes).filter(([, n]) => n > 0).map(([key, n]) => `<li>${e(t(`funnel.outcome.${key}`))}: ${n}</li>`).join('')}</ul>`);
        for (const group of ['by_source', 'by_category'] as const) {
            if (!figures[group].length) continue;
            out.push(`<h3>${e(t(`funnel.${group}`))}</h3>`, table([t('funnel.name'), t('funnel.applied'), t('funnel.interviews'), t('funnel.offers')], figures[group].map((row) => [group === 'by_category' ? categoryName(locale, row.name) : row.name, row.applied, row.interviews, row.offers])));
        }
        if (figures.applied < 10) out.push(p(t('funnel.small_sample'), true));
    }

    if (ideas.length) out.push(`<h2>${e(t('experiments.title'))}</h2><ul>${ideas.map((idea) => `<li>${e(t(`experiments.${idea.key}`, idea.params))}</li>`).join('')}</ul>`);

    out.push(`<h2>${e(t('skill_gaps.title'))}</h2>`);
    if (!gaps.skills.length) out.push(p(t('skill_gaps.empty')));
    else {
        out.push(p(t('skill_gaps.basis', { jobs: gaps.jobs, tracked: gaps.tracked }), true));
        out.push(table([t('skill_gaps.skill'), t('skill_gaps.jobs'), t('skill_gaps.required'), t('skill_gaps.only_gap'), t('report.hours')], gaps.skills.map((s) => [s.name, s.jobs, s.required, s.only_gap, `≈ ${s.hours}`])));
        out.push(p(t('report.hours_note'), true), `<h3>${e(t('report.courses'))}</h3><ul>`);
        for (const skill of gaps.skills) {
            const free = skill.courses.filter((c) => c.price === 'free' && c.curated);
            if (free.length) out.push(`<li><strong>${e(skill.name)}</strong>: ${free.map((c) => `<a href="${e(c.url)}" rel="noopener noreferrer nofollow">${e(c.title)}</a> <span class="muted">(${e(c.provider)})</span>`).join(' · ')}</li>`);
        }
        out.push('</ul>');
    }

    if (gaps.closest.length) out.push(`<h2>${e(t('closest.title'))}</h2>`);
    for (const job of gaps.closest) {
        out.push(`<div class="card"><strong>${e(job.title)} · ${e(job.company)}</strong><span class="muted"> — ${e(t('closest.score', { score: job.score }))}</span><ul>${job.missing.map((s) => `<li>${e(s.name)} <span class="tag">${e(t(s.required ? 'closest.required' : 'closest.nice'))}</span> <span class="muted">≈ ${s.hours} h</span></li>`).join('')}</ul></div>`);
    }

    out.push(`<p class="muted" style="margin-top:2rem">Matchly</p>`);
    const title = `${t('report.title')}${name ? ` · ${name}` : ''}`;
    return `<!DOCTYPE html>\n<html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${e(title)}</title><style>${STYLE}</style></head><body>${out.join('\n')}</body></html>\n`;
}
