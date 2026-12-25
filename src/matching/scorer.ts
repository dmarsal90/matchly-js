// How well a person fits a posting, from 0 to 100, with the reasons.
import type { MergedSkill } from '../profile/skills.js';
import { inRegion, within } from './regions.js';
import type { Job, Requirements } from './requirements.js';

export interface Candidate {
    skills: Map<string, MergedSkill>;
    yearsExperience: number | null;
    seniority: string | null;
    roles: string[];
    country: string | null;
    regions: string[];
    utcOffsetMin: number | null;
    utcOffsetMax: number | null;
    workModes: string[];
    employmentTypes: string[];
    languages: Map<string, string>;
    salaryAnnualMin: number | null;
    salaryCurrency: string | null;
    dealbreakers: string[];
    degrees: string[];
    certifications: string[];
}

export interface Reason {
    key: string;
    params: Record<string, string>;
}

export interface MatchResult {
    score: number;
    level: 'high' | 'medium' | 'low';
    eligible: boolean;
    ineligible_reasons: Reason[];
    breakdown: Record<string, { points: number; max: number; ratio: number; known: boolean }>;
    matched_skills: { skill: string; name: string; required: boolean; evidenced: boolean; level: number | null }[];
    missing_skills: { skill: string; name: string; required: boolean }[];
    suggestions: Reason[];
}

// The weights add up to 100, so they are the points of each category.
const WEIGHTS = { skills: 40, experience: 20, role: 15, location: 10, languages: 5, salary: 5, education: 5 };
const UNKNOWN = 0.5;
const SENIORITY = ['intern', 'junior', 'mid', 'senior', 'lead', 'manager', 'director', 'executive'];
const SENIORITY_YEARS = [0, 1, 3, 5, 7, 7, 10, 12];
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'native'];
// Roles in the same family count as half a fit; every role of job-options.ts has one.
export const ROLE_CATEGORY: Record<string, string> = {
    frontend: 'software_development', backend: 'software_development', fullstack: 'software_development', mobile: 'software_development',
    engineering_manager: 'software_development', devops: 'devops', data_engineer: 'data', data_scientist: 'data', data_analyst: 'data',
    machine_learning: 'data', qa: 'qa', security: 'security', designer: 'design', product_manager: 'product', project_manager: 'product',
    marketing: 'marketing', sales: 'sales', customer_support: 'customer_support', content_writer: 'writing', recruiter: 'human_resources',
    finance: 'finance', operations: 'operations',
};

const average = (values: number[]) => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null);
const round1 = (value: number) => Math.round(value * 10) / 10;

export function score(candidate: Candidate, job: Job, requirements: Requirements): MatchResult {
    const reasons: Reason[] = [];
    const reason = (key: string, params: Record<string, string> = {}) => reasons.push({ key, params });
    const dealbreaker = (name: string) => candidate.dealbreakers.includes(name);

    // Skills: a required one weighs three times a nice one; only declared counts a bit less.
    const matched: MatchResult['matched_skills'] = [];
    const missing: MatchResult['missing_skills'] = [];
    const credits = { required: [] as number[], nice: [] as number[] };
    const wanted = [
        ...requirements.required_skills.map((s) => ({ ...s, required: true })),
        ...requirements.nice_to_have_skills.map((s) => ({ ...s, min_years: null, required: false })),
    ];
    for (const { skill, name, min_years: minYears, required } of wanted) {
        const have = candidate.skills.get(skill);
        let credit = 0;
        if (have) {
            credit = have.level === null ? 0.7 : Math.min(1, have.level / 3);
            if (minYears && have.years !== null && have.years < minYears) credit *= Math.max(0.5, have.years / minYears);
            if (!have.has_evidence) credit *= 0.8;
            matched.push({ skill, name: have.name, required, evidenced: have.has_evidence, level: have.level });
        } else missing.push({ skill, name, required });
        credits[required ? 'required' : 'nice'].push(credit);
    }
    const [must, nice] = [average(credits.required), average(credits.nice)];
    const skillsRatio = must !== null && nice !== null ? 0.75 * must + 0.25 * nice : (must ?? nice ?? UNKNOWN);

    // Experience.
    const skillYears = requirements.required_skills.map((s) => s.min_years ?? 0).filter(Boolean);
    const seniority = requirements.seniority ?? job.seniority;
    const need = requirements.min_years_experience ?? (skillYears.length ? Math.ceil(Math.max(...skillYears)) : seniority ? (SENIORITY_YEARS[SENIORITY.indexOf(seniority)] ?? null) : null);
    let have = candidate.yearsExperience;
    if (have === null) {
        const years = [...candidate.skills.values()].map((s) => s.years ?? 0).filter(Boolean);
        have = years.length ? Math.floor(Math.max(...years)) : null;
    }
    const experienceRatio = need === null ? (have !== null ? 1 : UNKNOWN) : have === null ? UNKNOWN : need === 0 ? 1 : Math.min(1, have / need);

    // Role and seniority.
    const role = !job.role || !candidate.roles.length ? null : candidate.roles.includes(job.role) ? 1 : candidate.roles.some((r) => ROLE_CATEGORY[r] === ROLE_CATEGORY[job.role!]) ? 0.5 : 0;
    const gap = seniority && candidate.seniority ? Math.abs(SENIORITY.indexOf(seniority) - SENIORITY.indexOf(candidate.seniority)) : null;
    const level = gap === null ? null : ([1, 0.6, 0.2][gap] ?? 0);
    const roleKnown = role !== null || level !== null;

    // Place, time zone and way of working.
    if (job.workMode !== 'remote' && dealbreaker('remote_only')) reason('remote_only', { mode: job.workMode });
    const mode = !candidate.workModes.length || candidate.workModes.includes(job.workMode) ? 1 : 0.3;
    const countries = [...new Set([...requirements.location.countries, ...job.allowedRegions.filter((v) => v.length === 2)])];
    const regions = [...new Set([...requirements.location.regions, ...job.allowedRegions.filter((v) => v.length > 2 && v !== 'WORLDWIDE')])];
    let region = 1;
    let locationKnown = countries.length > 0 || regions.length > 0;
    if (locationKnown) {
        const fits = fitsLocation(candidate, countries, regions);
        if (fits === null) region = UNKNOWN;
        else if (!fits) {
            region = 0;
            if (requirements.location.exclusive) reason('location', { allowed: [...countries, ...regions].join(', ') });
            else if (dealbreaker('region_strict')) reason('region_strict');
        }
    }
    let timezone = 1;
    const { utc_offset_min: from, utc_offset_max: to } = requirements.location;
    if (from !== null && candidate.utcOffsetMin !== null) {
        locationKnown = true;
        const apart = Math.max(from, candidate.utcOffsetMin) - Math.min(to ?? from, candidate.utcOffsetMax ?? candidate.utcOffsetMin);
        timezone = apart <= 0 ? 1 : Math.max(0, 1 - apart / 6);
    }

    // Languages.
    const asked = requirements.languages.filter((l) => l.required);
    const missingLanguages: string[] = [];
    const languageCredits = asked.map((language) => {
        const known = candidate.languages.get(language.code);
        if (!known) {
            missingLanguages.push(language.code);
            return 0;
        }
        return LEVELS.indexOf(known) >= LEVELS.indexOf(language.level ?? 'B2') ? 1 : 0.5;
    });

    // Salary.
    let salaryRatio = UNKNOWN;
    let salaryKnown = false;
    if (job.salaryAnnualMin === null && job.salaryAnnualMax === null) {
        if (dealbreaker('salary_disclosed')) reason('salary_disclosed');
    } else if (candidate.salaryAnnualMin !== null && candidate.salaryCurrency !== null && job.salaryCurrency === candidate.salaryCurrency) {
        const offered = (job.salaryAnnualMax ?? job.salaryAnnualMin)!;
        salaryKnown = true;
        if (offered >= candidate.salaryAnnualMin) salaryRatio = 1;
        else {
            if (dealbreaker('salary_floor')) reason('salary_floor');
            salaryRatio = Math.max(0, offered / candidate.salaryAnnualMin);
        }
    }

    // Education.
    const parts: number[] = [];
    if (requirements.education.degree_required) parts.push(candidate.degrees.length ? 1 : UNKNOWN);
    if (requirements.certifications.length) {
        const held = candidate.certifications.map((c) => c.toLowerCase());
        const met = requirements.certifications.filter((c) => held.some((h) => h.includes(c.toLowerCase()) || c.toLowerCase().includes(h)));
        parts.push(met.length / requirements.certifications.length);
    }

    if (dealbreaker('employment_type_strict') && job.employmentType && candidate.employmentTypes.length && !candidate.employmentTypes.includes(job.employmentType)) {
        reason('employment_type', { type: job.employmentType });
    }

    const ratios: Record<keyof typeof WEIGHTS, [number, boolean]> = {
        skills: [skillsRatio, wanted.length > 0],
        experience: [experienceRatio, need !== null],
        role: [roleKnown ? 0.6 * (role ?? 0.7) + 0.4 * (level ?? 0.7) : UNKNOWN, roleKnown],
        location: [0.5 * region + 0.3 * timezone + 0.2 * mode, locationKnown],
        languages: [average(languageCredits) ?? 1, asked.length > 0],
        salary: [salaryRatio, salaryKnown],
        education: [average(parts) ?? 1, parts.length > 0],
    };
    const breakdown: MatchResult['breakdown'] = {};
    let points = 0;
    for (const [category, [ratio, known]] of Object.entries(ratios)) {
        const max = WEIGHTS[category as keyof typeof WEIGHTS];
        const earned = max * Math.max(0, Math.min(1, ratio));
        points += earned;
        breakdown[category] = { points: round1(earned), max, ratio: Math.round(ratio * 100) / 100, known };
    }

    const suggestions: Reason[] = [];
    const suggest = (key: string, params: Record<string, string> = {}) => suggestions.push({ key, params });
    const names = (list: { name: string }[]) => list.slice(0, 3).map((s) => s.name).join(', ');
    const absent = missing.filter((s) => s.required);
    if (absent.length) suggest('missing_skills', { skills: names(absent) });
    const unproven = matched.filter((s) => s.required && !s.evidenced);
    if (unproven.length) suggest('add_evidence', { skills: names(unproven) });
    const doubtful = matched.map((s) => candidate.skills.get(s.skill)!).find((s) => Math.abs(s.level_gap ?? 0) >= 2);
    if (doubtful) suggest('review_level', { skill: doubtful.name });
    if (have !== null && need !== null && have < need) suggest('experience_gap', { have: String(have), need: String(need) });
    for (const code of missingLanguages) suggest('language', { language: code });
    if (requirements.asks_for.cover_letter) suggest('cover_letter');

    const total = Math.round(points);
    return {
        score: total,
        level: total >= 75 ? 'high' : total >= 50 ? 'medium' : 'low',
        eligible: reasons.length === 0,
        ineligible_reasons: reasons,
        breakdown,
        matched_skills: matched,
        missing_skills: missing,
        suggestions,
    };
}

/** True or false when it can be told, null when the person only gave part of where they can work. */
function fitsLocation(candidate: Candidate, countries: string[], regions: string[]): boolean | null {
    const { country } = candidate;
    if (country && (countries.includes(country) || regions.some((region) => inRegion(region, country)))) return true;
    if (!candidate.regions.length) return country ? false : null;
    let unsure = false;
    for (const from of candidate.regions) {
        for (const allowed of regions) {
            if (within(from, allowed)) return true;
            if (within(allowed, from)) unsure = true;
        }
        if (countries.some((c) => inRegion(from, c))) unsure = true;
    }
    return unsure ? null : false;
}
