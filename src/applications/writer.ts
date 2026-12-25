// Tailors the CV and writes the letter. Rules always work; the model only rephrases what is there.
import { sourceText } from '../ai/features.js';
import { AiUnavailable, runAi } from '../ai/gateway.js';
import { decrypt } from '../identity/crypto.js';
import { plainText, type Requirements } from '../matching/requirements.js';
import { detectSkills, normalizeSkill, skillLabel } from '../profile/skill-catalog.js';
import { locales, trans, transChoice } from '../shared/i18n.js';
import type { PrismaService } from '../shared/prisma.service.js';
import { companyKey } from './company.js';
import { atsCheck, localeFor } from './pdf.js';
import { cleanResume, type Resume, resumeText } from './resume.js';

export const TONES = ['formal', 'friendly', 'enthusiastic'] as const;
export type Tone = (typeof TONES)[number];
export const LENGTHS = { short: [120, 180], medium: [200, 280], long: [300, 400] } as const;
export type Length = keyof typeof LENGTHS;
export interface Warning {
    key: string;
    params: Record<string, string>;
}
export interface Posting {
    title: string;
    company: string;
    description: string;
}

const slugOf = (name: string) => normalizeSkill(name)?.slug ?? name.toLowerCase();
const found = (text: string) => detectSkills(text).map(([slug]) => slug);
const limit = (text: string, max: number) => (text.length > max ? `${text.slice(0, max).trimEnd()}...` : text);
export const wordCount = (text: string) => text.match(/[\p{L}\p{N}'’-]+/gu)?.length ?? 0;
/** The skills a CV shows, listed or mentioned. */
const shown = (resume: Resume) => new Set([...found(resumeText(resume)), ...resume.skills.map(slugOf)]);

/** Puts what the posting asks for first; adds nothing. */
export function rulesTailor(master: Resume, jobSkills: string[]): Resume {
    const rank = new Map(jobSkills.map((skill, i) => [skill, i]));
    const at = (name: string) => rank.get(slugOf(name)) ?? Number.MAX_SAFE_INTEGER;
    const relevance = (bullet: string) => found(bullet).filter((slug) => rank.has(slug)).length;
    const have = shown(master);
    return cleanResume({
        ...master,
        summary: master.summary ?? master.headline,
        skills: [...master.skills].sort((a, b) => at(a) - at(b)),
        experience: master.experience.map((p) => ({ ...p, bullets: [...p.bullets].sort((a, b) => relevance(b) - relevance(a)) })),
        keywords: [...new Set(jobSkills.filter((slug) => have.has(slug)).map(skillLabel))],
    });
}

export async function tailorResume(prisma: PrismaService, userId: number, master: Resume, job: Posting, requirements: Requirements, language: string, useAi: boolean) {
    const base = rulesTailor(master, [...requirements.required_skills, ...requirements.nice_to_have_skills].map((s) => s.skill));
    const rules = { resume: base, source: 'rules', aiError: null as string | null };
    if (!useAi || (!master.experience.length && !master.skills.length)) return rules;
    const input = JSON.stringify({
        language,
        job: {
            title: job.title,
            company: job.company,
            required_skills: requirements.required_skills.map((s) => s.name),
            nice_to_have_skills: requirements.nice_to_have_skills.map((s) => s.name),
            description: limit(plainText(job.description), 3000),
        },
        cv: {
            headline: master.headline,
            summary: master.summary,
            skills: master.skills,
            experience: master.experience.map(({ title, company, started_on, finished_on, bullets }, index) => ({ index, title, company, started_on, finished_on, bullets })),
        },
    });
    let data;
    try {
        data = (await runAi(prisma, 'tailor_cv', input, userId)).data as { summary: string | null; skills: string[]; experience: { index: number; bullets: string[] }[]; keywords: string[] };
    } catch (error) {
        if (!(error instanceof AiUnavailable)) throw error;
        return { ...rules, aiError: error.reason as string | null };
    }
    const source = sourceText(resumeText(master));
    const own = new Map(master.skills.map((skill) => [slugOf(skill), skill]));
    const chosen = [...new Set(data.skills.map((name) => own.get(slugOf(name))).filter((s): s is string => s !== undefined))];
    const experience = [...base.experience];
    for (const item of data.experience) {
        const original = master.experience[item.index];
        if (!original) continue;
        const position = sourceText([original.title, original.company ?? '', ...original.bullets].join('\n'));
        const faithful = item.bullets.filter((bullet) => position.overlap(bullet) >= 0.6);
        if (faithful.length) experience[item.index] = { ...original, bullets: faithful };
    }
    const keywords = data.keywords.filter(source.contains);
    // A summary rephrases, so it is held to the technologies and figures of the CV, not to its words.
    const have = shown(master);
    const undated = { ...master, experience: master.experience.map((p) => ({ ...p, started_on: null, finished_on: null })) };
    const figures = new Set(resumeText(undated).match(/\d+/g));
    const honest = (summary: string) => found(summary).every((slug) => have.has(slug)) && (summary.match(/\d+/g) ?? []).every((figure) => figures.has(figure));
    const resume = cleanResume({
        ...base,
        summary: data.summary && honest(data.summary) ? data.summary : base.summary,
        skills: [...chosen, ...base.skills.filter((skill) => !chosen.includes(skill))],
        experience,
        keywords: keywords.length ? keywords : base.keywords,
    });
    return { resume, source: 'ai', aiError: null as string | null };
}

export async function approvedFacts(prisma: PrismaService, userId: number, company: string): Promise<string[]> {
    const key = companyKey(company);
    if (!key) return [];
    const notes = await prisma.companyNote.findMany({ where: { userId, companyKey: key, approved: true }, orderBy: { id: 'asc' }, take: 5 });
    return notes.map((note) => decrypt(note.fact).replace(/[\s.]+$/, '').trim()).filter(Boolean);
}

export function letterWarnings(letter: string, resume: Resume, years: number | null): Warning[] {
    const warnings: Warning[] = [];
    const have = shown(resume);
    const unbacked = found(letter).filter((slug) => !have.has(slug));
    if (unbacked.length) warnings.push({ key: 'unbacked_skills', params: { skills: unbacked.map(skillLabel).sort((a, b) => a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' })).join(', ') } });
    if (years !== null) {
        const claimed = Math.max(0, ...[...letter.matchAll(/\b(\d{1,2})\s*\+?\s*(?:years?|años|anos|ans|jahre)(?![\p{L}])/giu)].map((match) => Number(match[1])));
        if (claimed > years) warnings.push({ key: 'years_claim', params: { claimed: String(claimed), have: String(years) } });
    }
    return warnings;
}

export const REVIEW_KEYS = ['letter_length', 'letter_company', 'letter_placeholder', 'cv_missing_required', 'ats_unreadable', 'ats_missing'];

export async function reviewDraft(resume: Resume, letter: string, job: Posting, requirements: Requirements, language: string, length: Length): Promise<Warning[]> {
    const warnings: Warning[] = [];
    if (/\[[^\]\n]{2,40}\]|\{\{[^{}]*\}\}|lorem ipsum|<[a-z ]+>/iu.test(letter)) warnings.push({ key: 'letter_placeholder', params: {} });
    const [min, max] = LENGTHS[length];
    const words = wordCount(letter);
    if (words < Math.floor(min * 0.8) || words > Math.ceil(max * 1.2)) warnings.push({ key: 'letter_length', params: { words: String(words), target: `${min}-${max}` } });
    if (!letter.toLowerCase().includes(job.company.toLowerCase())) warnings.push({ key: 'letter_company', params: { company: job.company } });
    const have = shown(resume);
    const absent = requirements.required_skills.filter((s) => !have.has(s.skill));
    if (absent.length) warnings.push({ key: 'cv_missing_required', params: { skills: absent.slice(0, 5).map((s) => s.name).join(', ') } });
    return [...warnings, ...(await atsCheck(resume, language))];
}

function fit(resume: Resume, requirements: Requirements) {
    const own = new Map(resume.skills.map((skill) => [slugOf(skill), skill]));
    const all = [...requirements.required_skills, ...requirements.nice_to_have_skills];
    const matched = [...new Map(all.flatMap((s) => (own.has(s.skill) ? [[s.skill, own.get(s.skill)!] as const] : []))).values()];
    const missing = requirements.required_skills.filter((s) => !own.has(s.skill)).map((s) => s.name);
    const level = !all.length ? 'unknown' : !matched.length ? 'low' : matched.length / all.length >= 0.5 ? 'high' : 'medium';
    return { level, matched, missing };
}

/** The model is asked for the language by its English name. */
const languageName = (language: string) => {
    try {
        return new Intl.DisplayNames(['en'], { type: 'language' }).of(language) ?? language;
    } catch {
        return language;
    }
};

export interface LetterRequest {
    resume: Resume;
    job: Posting;
    requirements: Requirements;
    language: string;
    tone: Tone;
    length: Length;
    years: number | null;
    facts: string[];
}

export function templateLetter({ resume, job, requirements, language, tone, length, years, facts }: LetterRequest): string {
    const locale = localeFor(language);
    const t = (key: string, params: Record<string, string> = {}) => trans(locale, `quick_apply.letter.${key}`, params);
    const skills = fit(resume, requirements).matched.slice(0, 3);
    const skillList = skills.length < 2 ? skills.join('') : `${skills.slice(0, -1).join(', ')} ${t('and')} ${skills.at(-1)}`;
    const { company } = job;
    const current = resume.experience[0];
    const clip = (bullet: string) => {
        const text = bullet.trim();
        return text.length > 180 ? `${text.slice(0, 180).trimEnd()}…` : text.replace(/[.;]+$/, '');
    };
    const experience: string[] = [];
    if (current?.company) {
        const role = t(current.finished_on === null ? 'current_role' : 'last_role', { title: current.title, company: current.company });
        experience.push(years ? `${role} ${transChoice(locale, 'quick_apply.letter.years', years)}` : role);
    }
    const perRole = { short: 1, medium: 2, long: 3 }[length];
    const highlights = (current?.bullets ?? []).slice(0, perRole + 1).map(clip);
    if (highlights.length) experience.push(t('highlights', { items: highlights.join('; ') }));
    const area = skills[0] ?? current?.title ?? resume.headline ?? job.title;
    const closing = [...facts.slice(0, 2).map((fact) => t('company_fact', { company, fact })), t('motivation', { area }), t(`close.${tone}`, { company }), ...(tone === 'formal' ? [t('thanks')] : [])];
    const compose = () =>
        [
            t(`greeting.${tone}`, { company }),
            skills.length ? t('intro_matched', { title: job.title, company, skills: skillList }) : t('intro_generic', { title: job.title, company }),
            experience.join(' '),
            skills.length ? t('fit_matched', { skills: skillList }) : t('fit_generic'),
            closing.join(' '),
            `${t(`sign_off.${tone}`)}\n${resume.contact.name}`,
        ].join('\n\n');
    // More of the CV until the letter is as long as asked.
    const extras = (current?.bullets ?? []).slice(perRole + 1, perRole + 3).map((bullet) => t('highlights', { items: clip(bullet) }));
    for (const p of resume.experience.slice(1, 3)) {
        if (p.company && p.bullets[0]) {
            const item = clip(p.bullets[0]);
            extras.push(t('earlier_role', { title: p.title, company: p.company, item: item.charAt(0).toLowerCase() + item.slice(1) }));
        }
    }
    if (resume.projects[0]) extras.push(t('project', { project: resume.projects[0].title }));
    const school = resume.education[0];
    if (school) extras.push(t('education', { education: [school.degree, school.school].filter(Boolean).join(' · ') }));
    for (const extra of extras) {
        if (wordCount(compose()) >= LENGTHS[length][0]) break;
        experience.push(extra);
    }
    return compose();
}

async function letterWithAi(prisma: PrismaService, userId: number, request: LetterRequest): Promise<string> {
    const { resume, job, requirements, language, tone, length, years, facts } = request;
    const [min, max] = LENGTHS[length];
    const { level, matched, missing } = fit(resume, requirements);
    const input = {
        language: languageName(language),
        tone,
        length_words: `${min}-${max}`,
        fit: { level, matched_skills: matched, missing_required_skills: missing },
        candidate: {
            name: resume.contact.name,
            headline: resume.headline,
            summary: resume.summary,
            years_of_experience: years,
            skills: resume.skills,
            experience: resume.experience.slice(0, 5).map((p) => ({ title: p.title, company: p.company, from: p.started_on, to: p.finished_on ?? 'present', highlights: p.bullets.slice(0, 3) })),
            education: resume.education.map((e) => [e.degree, e.school].filter(Boolean).join(' · ')),
        },
        job: {
            title: job.title,
            company: job.company,
            company_facts: facts,
            requirements: { required_skills: requirements.required_skills.map((s) => s.name), nice_to_have_skills: requirements.nice_to_have_skills.map((s) => s.name) },
            description: limit(plainText(job.description), 3000),
        },
    };
    let revision: object | undefined;
    let best = '';
    let bestGap = Number.MAX_SAFE_INTEGER;
    for (let attempt = 0; attempt < 3; attempt++) {
        const data = (await runAi(prisma, 'cover_letter', JSON.stringify({ ...input, revision }), userId)).data as { greeting: string; body: string; closing: string };
        const body = data.body.trim();
        const words = wordCount(body);
        const gap = Math.max(0, min - words, words - max);
        if (gap < bestGap) {
            bestGap = gap;
            const named = data.greeting.toLowerCase().includes(job.company.toLowerCase()) || !locales.includes(language as (typeof locales)[number]);
            const greeting = named ? data.greeting : trans(localeFor(language), `quick_apply.letter.greeting.${tone}`, { company: job.company });
            best = [greeting, body, `${data.closing}\n${resume.contact.name}`].join('\n\n').trim();
        }
        if (!gap) break;
        const problem =
            words < min
                ? `The body has ${words} words, which is too short. Rewrite it with between ${min} and ${max} words by adding relevant, true detail from candidate and job (no padding, no invented facts).`
                : `The body has ${words} words, which is too long. Rewrite it with between ${min} and ${max} words, cutting what does not strengthen the application.`;
        revision = { previous_body: body, problem };
    }
    return best;
}

export async function writeLetter(prisma: PrismaService, userId: number, request: LetterRequest, useAi: boolean) {
    let aiError: string | null = null;
    if (useAi) {
        try {
            const text = await letterWithAi(prisma, userId, request);
            const warnings = letterWarnings(text, request.resume, request.years);
            if (fit(request.resume, request.requirements).level === 'low') warnings.push({ key: 'weak_fit', params: {} });
            return { text, source: 'ai', warnings, aiError };
        } catch (error) {
            if (!(error instanceof AiUnavailable)) throw error;
            aiError = error.reason;
        }
    }
    return { text: templateLetter(request), source: 'rules', warnings: [] as Warning[], aiError };
}

/** A letter to a company with no open posting. */
export async function spontaneousLetter(prisma: PrismaService, userId: number, resume: Resume, company: string, skills: string[], language: string, years: number | null, useAi: boolean) {
    const facts = await approvedFacts(prisma, userId, company);
    let aiError: string | null = null;
    if (useAi) {
        try {
            const input = JSON.stringify({
                language: languageName(language),
                tone: 'friendly',
                length_words: '120-220',
                candidate: { name: resume.contact.name, headline: resume.headline, skills: resume.skills, experience: resume.experience.slice(0, 4) },
                job: { spontaneous: true, company, company_facts: facts, technologies: skills },
                fit: { matched_skills: skills, missing_required_skills: [], level: 'medium' },
            });
            const data = (await runAi(prisma, 'cover_letter', input, userId)).data as { greeting: string; body: string; closing: string };
            const text = [data.greeting, data.body, `${data.closing}\n${resume.contact.name}`].join('\n\n').trim();
            return { text, warnings: letterWarnings(text, resume, years), aiError };
        } catch (error) {
            if (!(error instanceof AiUnavailable)) throw error;
            aiError = error.reason;
        }
    }
    const locale = localeFor(language);
    const t = (key: string, params: Record<string, string> = {}) => trans(locale, `quick_apply.spontaneous.${key}`, params);
    const current = resume.experience[0];
    const text = [
        t('greeting', { company }),
        t('intro', { company, skills: skills.slice(0, 3).join(', ') }),
        current?.company ? t('role', { title: current.title, company: current.company }) : null,
        ...facts.slice(0, 1).map((fact) => trans(locale, 'quick_apply.letter.company_fact', { company, fact })),
        t('close'),
        `${t('sign')}\n${resume.contact.name}`,
    ]
        .filter(Boolean)
        .join('\n\n');
    return { text, warnings: [] as Warning[], aiError };
}

/** Five checks of twenty points. */
export function scoreResume(resume: Resume, requirements: Requirements, pdfReadable: boolean | null) {
    const have = shown(resume);
    const names = (present: boolean) => requirements.required_skills.filter((s) => have.has(s.skill) === present).map((s) => s.name);
    const keywords = { matched: names(true), missing: names(false) };
    const total = requirements.required_skills.length;
    const positions = resume.experience.length;
    const dated = resume.experience.filter((p) => p.started_on !== null).length;
    const all = resume.experience.flatMap((p) => p.bullets);
    const figures = all.length ? all.filter((bullet) => /\d/.test(bullet)).length / all.length : 0;
    const check = (key: string, points: number, params: Record<string, string> = {}) => ({ key, points: Math.floor(points), max: 20, params });
    const checks = [
        check('sections', Math.round((20 * [resume.experience, resume.skills, resume.education].filter((list) => list.length).length) / 3)),
        check('dates', positions ? Math.round((20 * dated) / positions) : 0, { count: String(positions - dated) }),
        check('results', Math.round(20 * Math.min(1, figures / 0.5))),
        check('keywords', total ? Math.round((20 * keywords.matched.length) / total) : 20, { missing: keywords.missing.slice(0, 5).join(', ') }),
        check('pdf', pdfReadable === true ? 20 : pdfReadable === null ? 10 : 0),
    ];
    return { score: checks.reduce((sum, item) => sum + item.points, 0), checks, keywords };
}
