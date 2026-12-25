// What a posting asks for, read from its text by rules. The text is anybody's: it is capped and
// its blanks collapsed before any pattern runs.
import { decodeHTML } from 'entities';
import { REGIONS } from '../profile/options.js';
import { detectSkills, normalizeSkill, skillLabel } from '../profile/skill-catalog.js';

export interface Job {
    title: string;
    description: string;
    tags: string[];
    role: string | null;
    seniority: string | null;
    workMode: string;
    remoteScope: string | null;
    allowedRegions: string[];
    employmentType: string | null;
    salaryAnnualMin: number | null;
    salaryAnnualMax: number | null;
    salaryCurrency: string | null;
}

export interface Requirements {
    source: 'rules' | 'ai';
    prompt_version: string | null;
    required_skills: { skill: string; name: string; min_years: number | null }[];
    nice_to_have_skills: { skill: string; name: string }[];
    min_years_experience: number | null;
    seniority: string | null;
    languages: { code: string; level: string | null; required: boolean }[];
    education: { degree_required: boolean; field: string | null };
    certifications: string[];
    location: { exclusive: boolean; countries: string[]; regions: string[]; utc_offset_min: number | null; utc_offset_max: number | null };
    asks_for: Record<'cover_letter' | 'github' | 'portfolio' | 'salary_expectations' | 'additional_questions', boolean>;
    language: string | null;
}

export const plainText = (html: string) =>
    decodeHTML(
        html
            .slice(0, 100_000)
            .replace(/<(?:br|\/p|\/li|\/h\d|\/div)\s*\/?>/gi, '\n')
            .replace(/<li[^<>]*>/gi, '\n• ')
            .replace(/<[^<>]*>/g, ''),
    )
        .replace(/[^\S\n]+/g, ' ')
        .replace(/\n[ \n]*\n/g, '\n\n')
        .trim();

const NICE = /\b(nice[- ]to[- ]have|bonus|a plus|is a plus|plus\b|preferred|preferably|ideally|desirable|advantage|deseable|valorable|se valorar|valoramos|diferencial|desejável)\b/iu;
const YEARS = /(\d{1,2}) ?\+? ?(?:- ?\d{1,2} ?)?(?:years?|yrs|años|anos|ans|jahre)\b(.{0,60})/giu;
const LANGUAGE_WORDS: Record<string, string> = {
    english: 'en', inglés: 'en', ingles: 'en', inglês: 'en', spanish: 'es', español: 'es', espanol: 'es', castellano: 'es', espanhol: 'es',
    portuguese: 'pt', portugués: 'pt', português: 'pt', german: 'de', alemán: 'de', deutsch: 'de', alemão: 'de',
    french: 'fr', francés: 'fr', français: 'fr', francês: 'fr', italian: 'it', italiano: 'it', dutch: 'nl', neerlandés: 'nl',
    polish: 'pl', japanese: 'ja', mandarin: 'zh', chinese: 'zh', arabic: 'ar', russian: 'ru',
};
const LANGUAGE_NAMES = new RegExp(`(?<![\\p{L}])(${Object.keys(LANGUAGE_WORDS).join('|')})(?![\\p{L}])`, 'giu');
const LANGUAGE_CONTEXT = /(?<![\p{L}])(fluent|fluency|native|proficien|speak|written|spoken|level|c1|c2|b2|b1|business|professional|excellent|good|strong|fluid|nivel|fluido|fluente|nativo|hablar|dominio|avanzado|avançado|idioma|language)/iu;
const LEVELS: [RegExp, string][] = [
    [/\b(native|nativ|mother tongue|lengua materna)/, 'native'],
    [/\bc2\b/, 'C2'],
    [/\b(c1|fluent|fluency|fluid|fluido|fluente|excellent|excelente|advanced|avanzado|avançado)/, 'C1'],
    [/\b(b2|business|professional|profesional|profissional|good|strong|buen)/, 'B2'],
    [/\b(b1|intermediate|intermedio)/, 'B1'],
    [/\b(a2|basic|básico|basico)/, 'A2'],
];
const ZONES: Record<string, number> = { pst: -8, pdt: -7, mst: -7, cst: -6, est: -5, edt: -4, brt: -3, bst: 1, cet: 1, cest: 2, eet: 2, sgt: 8, jst: 9, aest: 10 };
const STOPWORDS: Record<string, string[]> = {
    en: ['the', 'and', 'with', 'you', 'our', 'for', 'will', 'are'],
    es: ['el', 'la', 'los', 'con', 'para', 'que', 'una', 'del'],
    pt: ['o', 'os', 'com', 'para', 'que', 'uma', 'você', 'não'],
    de: ['der', 'die', 'und', 'mit', 'wir', 'für', 'sie', 'ist'],
    fr: ['le', 'les', 'avec', 'pour', 'nous', 'vous', 'une', 'des'],
};

function skills(job: Job, lines: string[]) {
    const required = new Set<string>();
    const nice = new Set<string>();
    const years = new Map<string, number>();
    for (const line of lines) {
        const found = detectSkills(line).map(([slug]) => slug);
        if (!found.length) continue;
        for (const slug of found) (NICE.test(line) ? nice : required).add(slug);
        for (const match of line.matchAll(YEARS)) {
            for (const [slug] of detectSkills(match[2])) years.set(slug, Math.max(years.get(slug) ?? 0, Number(match[1])));
        }
    }
    for (const tag of job.tags) {
        const skill = normalizeSkill(tag);
        if (skill?.known) nice.add(skill.slug);
    }
    return {
        required_skills: [...required].slice(0, 25).map((skill) => ({ skill, name: skillLabel(skill), min_years: (years.get(skill) ?? 99) <= 20 ? years.get(skill)! : null })),
        nice_to_have_skills: [...nice].filter((skill) => !required.has(skill)).slice(0, 25).map((skill) => ({ skill, name: skillLabel(skill) })),
    };
}

function languages(lines: string[]) {
    const found = new Map<string, Requirements['languages'][number]>();
    for (const line of lines) {
        if (!LANGUAGE_CONTEXT.test(line)) continue;
        for (const match of line.matchAll(LANGUAGE_NAMES)) {
            const code = LANGUAGE_WORDS[match[1].toLowerCase()];
            const around = line.slice(Math.max(0, match.index - 40), match.index + 60).toLowerCase();
            if (code && !found.has(code)) found.set(code, { code, level: LEVELS.find(([pattern]) => pattern.test(around))?.[1] ?? null, required: !NICE.test(line) });
        }
    }
    return [...found.values()];
}

function timezones(text: string): [number | null, number | null] {
    const offsets = [
        ...[...text.matchAll(/\b(?:utc|gmt) ?([+\-−–] ?\d{1,2})/giu)].map((m) => Number(m[1].replace(/[−–]/, '-').replace(' ', ''))),
        ...[...text.toLowerCase().matchAll(/\b(pst|pdt|mst|cst|est|edt|brt|bst|cet|cest|eet|sgt|jst|aest)\b/g)].map((m) => ZONES[m[1]]),
    ].filter((offset) => offset >= -12 && offset <= 14);
    return offsets.length ? [Math.min(...offsets), Math.max(...offsets)] : [null, null];
}

function postingLanguage(text: string): string | null {
    const words = new Map<string, number>();
    for (const word of text.toLowerCase().split(/[^\p{L}]+/u)) words.set(word, (words.get(word) ?? 0) + 1);
    const [best] = Object.entries(STOPWORDS)
        .map(([language, list]): [string, number] => [language, list.reduce((sum, word) => sum + (words.get(word) ?? 0), 0)])
        .sort((a, b) => b[1] - a[1]);
    return best[1] > 2 ? best[0] : null;
}

export function extractRequirements(job: Job): Requirements {
    const text = `${job.title}\n${plainText(job.description)}`.slice(0, 100_000);
    const lines = text.split(/\n|(?<=[.;!?]) /).map((line) => line.trim().slice(0, 2000)).filter(Boolean);
    const has = (pattern: RegExp) => pattern.test(text);
    const countries = job.allowedRegions.filter((value) => value.length === 2);
    const [min, max] = timezones(text);

    let years: number | null = null;
    for (const line of lines) {
        if (NICE.test(line) || !/experience|experiencia|experiência|erfahrung|expérience/iu.test(line)) continue;
        for (const match of line.matchAll(YEARS)) if (Number(match[1]) <= 20) years = Math.max(years ?? 0, Number(match[1]));
    }

    return {
        source: 'rules',
        prompt_version: null,
        ...skills(job, lines),
        min_years_experience: years,
        seniority: job.seniority,
        languages: languages(lines),
        education: {
            degree_required: lines.some(
                (line) =>
                    /\b(bachelor|master'?s|degree|b\.?sc|m\.?sc|ph\.?d|licenciatura|grado universitario|t[ií]tulo universitario|ingenier[ií]a|gradua[cç][aã]o)\b/iu.test(line) &&
                    !NICE.test(line) &&
                    !/\b(or equivalent|equivalent experience|o experiencia equivalente)\b/iu.test(line),
            ),
            field: /\b(?:degree|bachelor'?s?|master'?s?|b\.?sc|m\.?sc) (?:degree )?in ([A-Z][\p{L}\d_ &-]{2,50}?)(?= (?:required|preferred|is|or|and|with|from)\b|[.,;\n(]|$)/u.exec(text)?.[1].trim() ?? null,
        },
        certifications: [
            ...new Set(
                [...text.matchAll(/\b(AWS Certified [A-Z][\w -]{2,40}|Certified Kubernetes (?:Administrator|Application Developer|Security Specialist)|CKA|CKAD|PMP|PRINCE2|CISSP|CISM|CompTIA \w+|Scrum Master|PSM ?I{1,3}|CSM|Google Cloud Certified[\w -]{0,40}|Azure (?:Fundamentals|Administrator|Developer|Solutions Architect)[\w -]{0,20})\b/g)].map((m) => m[1].trim()),
            ),
        ].slice(0, 10),
        location: {
            exclusive:
                job.remoteScope === 'country_restricted' ||
                (job.allowedRegions.length > 0 && has(/\b(only|must (be|reside|live)|residents?|based in|located in|authori[sz]ed to work|work authori[sz]ation|right to work|citizens?|eligible to work|solo (residentes|candidatos)|residir en)\b/iu)),
            countries,
            regions: job.allowedRegions.filter((value) => REGIONS.includes(value)),
            utc_offset_min: min,
            utc_offset_max: max,
        },
        asks_for: {
            cover_letter: has(/\b(cover letter|motivation(al)? letter|carta de presentaci[oó]n|carta de motivaci[oó]n|carta de apresenta[cç][aã]o)\b/iu),
            github: has(/\bgithub\b/iu),
            portfolio: has(/\b(portfolio|portafolio|portf[oó]lio|dribbble|behance)\b/iu),
            salary_expectations: has(/\b(salary (expectations?|requirements?)|expected salary|expectativa salarial|pretensi[oó]n salarial|pretens[aã]o salarial)\b/iu),
            additional_questions: has(/\b(screening questions|application questions|answer the (following|questions)|questions below|responde (a )?las siguientes preguntas)\b/iu),
        },
        language: postingLanguage(text),
    };
}
