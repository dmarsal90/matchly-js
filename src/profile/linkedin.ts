// Turns the CSV files of LinkedIn's own data export into what the review screen shows.
import { detectSkills, normalizeSkill, skillLabel } from './skill-catalog.js';

export interface LinkedInArchive {
    files: Record<string, string>;
    names: string[];
    skipped: number;
}

const MAX_ROWS = 500;
const COLUMNS = {
    profile: ['headline', 'summary', 'industry', 'geo location', 'websites'],
    positions: ['company name', 'title', 'description', 'location', 'started on', 'finished on'],
    education: ['school name', 'start date', 'end date', 'degree name', 'notes'],
    skills: ['name'],
    languages: ['name', 'proficiency'],
    certifications: ['name', 'url', 'authority', 'started on', 'finished on'],
    projects: ['title', 'description', 'url', 'started on', 'finished on'],
};

function records(text: string, delimiter: string): string[][] {
    const rows: string[][] = [[]];
    let cell = '';
    let quoted = false;
    for (let i = 0; i < text.length && rows.length <= MAX_ROWS * 2; i++) {
        const c = text[i];
        if (quoted) {
            if (c !== '"') cell += c;
            else if (text[i + 1] === '"') cell += text[++i];
            else quoted = false;
        } else if (c === '"' && cell === '') quoted = true;
        else if (c === delimiter || c === '\n') {
            rows.at(-1)!.push(cell.trim());
            cell = '';
            if (c === '\n') rows.push([]);
        } else cell += c;
    }
    rows.at(-1)!.push(cell.trim());
    return rows;
}

/** Rows as objects with the wanted columns; LinkedIn puts some notes before the header. */
export function csvRows<K extends string>(text: string, expected: readonly K[]): Record<K, string>[] {
    const clean = text.replace(/^\uFEFF/, '').replaceAll('\0', '');
    let all: string[][] = [];
    let at = -1;
    for (const delimiter of [',', ';']) {
        all = records(clean, delimiter);
        at = all.findIndex((row) => row.some((cell) => expected.includes(cell.toLowerCase() as K)));
        if (at >= 0) break;
    }
    if (at < 0) return [];
    const header = all[at].map((cell) => cell.toLowerCase());
    return all
        .slice(at + 1)
        .filter((row) => row.some(Boolean))
        .slice(0, MAX_ROWS)
        .map((row) => Object.fromEntries(expected.map((column) => [column, row[header.indexOf(column)] ?? ''])) as Record<K, string>);
}

const MONTHS = ['jan ene janv gen', 'feb fev fév févr', 'mar mär mars', 'apr abr avr', 'may mai mag', 'jun juin giu', 'jul juil lug', 'aug ago août', 'sep sept set', 'oct out okt ott', 'nov', 'dec dic dez déc'].map((names) => names.split(' '));
const monthOf = (name: string) => MONTHS.findIndex((names) => names.includes(name)) + 1;

/** `2021-03`, `2021` or null. */
export function linkedinDate(raw: string): string | null {
    const value = raw.trim().toLowerCase().slice(0, 40);
    const year = /\b((?:19|20)\d{2})\b/.exec(value)?.[1];
    if (!year) return null;
    const numeric = Number(new RegExp(`\\b(\\d{1,2})[/.-]${year}`).exec(value)?.[1]);
    const name = new RegExp(`(\\p{L}+)\\.?\\s+${year}`, 'u').exec(value)?.[1];
    const month = numeric >= 1 && numeric <= 12 ? numeric : name ? monthOf(name) || monthOf(name.slice(0, 3)) : 0;
    return month ? `${year}-${String(month).padStart(2, '0')}` : year;
}

/** Years covered and the year it ended. */
function span(start: string | null, end: string | null): [number, number | null] {
    const months = (value: string, fallback: number) => Number(value.slice(0, 4)) * 12 + (value.length > 4 ? Number(value.slice(5)) : fallback) - 1;
    const endYear = end ? Number(end.slice(0, 4)) : null;
    if (!start) return [0, endYear];
    const now = new Date();
    const to = end ? months(end, 12) + 1 : now.getUTCFullYear() * 12 + now.getUTCMonth();
    const from = months(start, 1);
    if (to < from) return [0, endYear];
    return [Math.round(((to - from) / 12) * 10) / 10, endYear ?? now.getUTCFullYear()];
}

function levelFromYears(years: number, lastUsed: number | null): number {
    const level = years >= 6 ? 5 : years >= 3 ? 4 : years >= 1 ? 3 : 2;
    return lastUsed !== null && new Date().getUTCFullYear() - lastUsed >= 3 ? level - 1 : level;
}

const LANGUAGE_CODES = 'en es pt fr de it nl pl ro uk ru tr ar he hi bn ur zh ja ko vi th id ms fil sv no da fi cs sk hu el bg hr sr ca eu gl sw'.split(' ');
const languageNames = new Map<string, string>();
for (const locale of ['en', 'es', 'pt', 'fr', 'de', 'it', 'nl']) {
    const names = new Intl.DisplayNames([locale], { type: 'language' });
    for (const code of LANGUAGE_CODES) {
        const name = names.of(code)!.toLowerCase();
        if (name !== code && !languageNames.has(name)) languageNames.set(name, code);
    }
}
for (const [name, code] of [['mandarin', 'zh'], ['mandarín', 'zh'], ['cantonese', 'zh'], ['filipino', 'fil'], ['tagalog', 'fil'], ['norwegian', 'no']]) languageNames.set(name, code);

export function languageCode(name: string): string | null {
    const key = name.trim().toLowerCase();
    if (LANGUAGE_CODES.includes(key)) return key;
    // "English (US)": the base language is enough.
    return languageNames.get(key) ?? languageNames.get(key.split(/[([]/)[0].trim()) ?? null;
}

const LEVELS: [RegExp, string][] = [
    [/native|nativ|bilingu|biling/u, 'native'],
    [/full professional|profesional complet|profissional complet|professionnelle complète/u, 'C2'],
    [/limited|limitad|básica profesional|basica profesional|limitée/u, 'B1'],
    [/elementary|elemental|elementar|básic|basic|élémentaire/u, 'A2'],
    [/professional|profesional|profissional|professionnel/u, 'C1'],
];

const text = (value: string, max: number) => value.replace(/<[^<>]*>/g, '').replace(/[ \t]+/g, ' ').trim().slice(0, max) || null;
const url = (value: string) => (/^https?:\/\/\S+$/i.test(value.trim()) && value.trim().length <= 500 ? value.trim() : null);

interface Position {
    title: string;
    company: string | null;
    description: string | null;
    location: string | null;
    started_on: string | null;
    finished_on: string | null;
}

/** The listed skills, plus those named in the positions with the years spent in them. */
export function skillsFrom(listed: Map<string, string>, positions: Position[]) {
    const usage = new Map<string, { years: number; last: number; positions: string[] }>();
    for (const position of positions) {
        const [years, endYear] = span(position.started_on, position.finished_on);
        for (const [slug] of detectSkills(`${position.title} ${position.description ?? ''}`)) {
            const used = usage.get(slug) ?? { years: 0, last: 0, positions: [] };
            used.years += years;
            used.last = Math.max(used.last, endYear ?? 0);
            used.positions.push(position.company ? `${position.title} · ${position.company}` : position.title);
            usage.set(slug, used);
        }
    }
    // No more than one confirmation accepts.
    return [...new Set([...listed.keys(), ...usage.keys()])].slice(0, 200).map((skill) => {
        const used = usage.get(skill);
        const years = used ? Math.min(25, Math.round(used.years * 2) / 2) : 0;
        const lastUsed = used?.last || null;
        return {
            skill,
            name: listed.get(skill) ?? skillLabel(skill),
            level: used ? levelFromYears(years, lastUsed) : null,
            years: years || null,
            last_used_year: lastUsed,
            evidence: { listed: listed.has(skill), positions: [...new Set(used?.positions)].slice(0, 5) },
        };
    });
}

export function mapExport(files: Record<string, string>) {
    const rows = <S extends keyof typeof COLUMNS>(section: S) => csvRows(files[section] ?? '', COLUMNS[section] as (typeof COLUMNS)[S]) as Record<(typeof COLUMNS)[S][number], string>[];
    const dates = (start: string, end: string) => ({ started_on: linkedinDate(start), finished_on: linkedinDate(end) });

    const about = rows('profile')[0] as Record<string, string> | undefined;
    const profile = about && {
        headline: text(about.headline, 120),
        summary: text(about.summary, 3000),
        industry: text(about.industry, 100),
        location: text(about['geo location'], 120),
        websites: [...new Set(about.websites.match(/https?:\/\/[^\s,\][]+/gi) ?? [])].filter((link) => link.length <= 500).slice(0, 5),
    };
    const positions: Position[] = (rows('positions') as Record<string, string>[]).flatMap((row) => {
        const title = text(row.title, 150);
        if (!title) return [];
        return [{ title, company: text(row['company name'], 150), description: text(row.description, 3000), location: text(row.location, 120), ...dates(row['started on'], row['finished on']) }];
    });
    const listed = new Map<string, string>();
    for (const row of rows('skills') as Record<string, string>[]) {
        const skill = normalizeSkill(row.name);
        if (skill && !listed.has(skill.slug)) listed.set(skill.slug, skill.label);
    }

    const codes = new Set<string>();
    return {
        profile: profile && Object.values(profile).some((v) => (Array.isArray(v) ? v.length : v)) ? profile : null,
        positions,
        education: (rows('education') as Record<string, string>[]).flatMap((row) => {
            const school = text(row['school name'], 150);
            return school ? [{ school, degree: text(row['degree name'], 150), notes: text(row.notes, 1000), ...dates(row['start date'], row['end date']) }] : [];
        }),
        skills: skillsFrom(listed, positions),
        languages: (rows('languages') as Record<string, string>[]).flatMap((row) => {
            const name = text(row.name, 60);
            const level = LEVELS.find(([pattern]) => pattern.test(row.proficiency.toLowerCase()))?.[1] ?? null;
            if (!name) return [];
            // A second name for the same language keeps no code, so the review cannot send it twice.
            const found = languageCode(name);
            const code = found && !codes.has(found) ? found : null;
            if (code) codes.add(code);
            return [{ name, code, level }];
        }),
        certifications: (rows('certifications') as Record<string, string>[]).flatMap((row) => {
            const name = text(row.name, 200);
            return name ? [{ name, authority: text(row.authority, 150), url: url(row.url), ...dates(row['started on'], row['finished on']) }] : [];
        }),
        projects: (rows('projects') as Record<string, string>[]).flatMap((row) => {
            const title = text(row.title, 200);
            return title ? [{ title, description: text(row.description, 2000), url: url(row.url), ...dates(row['started on'], row['finished on']) }] : [];
        }),
    };
}
