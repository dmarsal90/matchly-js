import { COUNTRY_CODES } from './countries.js';
import { type Draft, seniorityFrom } from './draft.js';

const ALIASES: Record<string, string> = {
    usa: 'US', 'u.s.': 'US', 'u.s.a.': 'US', 'united states of america': 'US', uk: 'GB', 'u.k.': 'GB', 'great britain': 'GB', britain: 'GB',
    england: 'GB', scotland: 'GB', wales: 'GB', 'northern ireland': 'GB', uae: 'AE', 'south korea': 'KR', korea: 'KR', russia: 'RU',
    'czech republic': 'CZ', holland: 'NL', 'the netherlands': 'NL', 'ivory coast': 'CI', vietnam: 'VN', turkey: 'TR', deutschland: 'DE',
    españa: 'ES', brasil: 'BR', méxico: 'MX', schweiz: 'CH', österreich: 'AT',
};
const US_STATES = 'alabama,alaska,arizona,arkansas,california,colorado,connecticut,delaware,florida,hawaii,idaho,illinois,indiana,iowa,kansas,kentucky,louisiana,maine,maryland,massachusetts,michigan,minnesota,mississippi,missouri,montana,nebraska,nevada,new hampshire,new jersey,new mexico,new york,north carolina,north dakota,ohio,oklahoma,oregon,pennsylvania,rhode island,south carolina,south dakota,tennessee,texas,utah,vermont,virginia,washington,west virginia,wisconsin,wyoming,district of columbia'.split(',');
const US_CODES = 'AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC'.split(' ');
const PROVINCES = ['ON', 'QC', 'BC', 'AB', 'MB', 'SK', 'NS', 'NB', 'NL', 'PE'];
const REGIONS: [RegExp, string][] = [
    [/\b(emea)\b/, 'EMEA'],
    [/\b(european union)\b/, 'EU'],
    [/\b(europe|european|europa|cet|cest)\b/, 'EUROPE'],
    [/\b(north america|northern america|norteamérica)\b/, 'NORTH_AMERICA'],
    [/\b(latam|latin america|south america|central america|latinoamérica|america latina|américa latina|caribbean)\b/, 'LATAM'],
    [/\b(americas)\b/, 'AMERICAS'],
    [/\b(apac|asia[- ]pacific)\b/, 'APAC'],
    [/\b(asia|southeast asia|south asia)\b/, 'ASIA'],
    [/\b(africa)\b/, 'AFRICA'],
    [/\b(middle east|mena)\b/, 'MIDDLE_EAST'],
    [/\b(oceania|anz)\b/, 'OCEANIA'],
];
const REGION_CODES = new Set(REGIONS.map(([, code]) => code));
const WORLDWIDE = /\b(worldwide|world[- ]?wide|anywhere|global(ly)?|international|any (location|country|timezone)|weltweit|en cualquier lugar|todo el mundo|mundial)\b/;

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Country names in the languages postings use, the longest first so "Niger" does not eat "Nigeria".
const NAMES: [string, RegExp, string][] = (() => {
    const names = new Map(Object.entries(ALIASES));
    for (const locale of ['en', 'es', 'de', 'pt', 'fr']) {
        const display = new Intl.DisplayNames([locale], { type: 'region' });
        for (const code of COUNTRY_CODES) {
            const name = display.of(code);
            if (name && name !== code) names.set(name.toLowerCase(), code);
        }
    }
    return [...names]
        .sort((a, b) => b[0].length - a[0].length)
        .map(([name, code]) => [name, new RegExp(`(?<!\\p{L})${escape(name)}(?!\\p{L})`, 'u'), code]);
})();

export const isWorldwide = (text: string | null | undefined) => WORLDWIDE.test((text ?? '').toLowerCase());

/** Countries and regions named in free text, in the order they appear. */
export function extractRegions(text: string | null | undefined): string[] {
    if (!text?.trim()) return [];
    let lower = text.toLowerCase();
    const found = new Map<string, number>();
    const add = (code: string, at: number) => found.has(code) || found.set(code, at);
    for (const [name, pattern, code] of NAMES) {
        const match = lower.includes(name) ? pattern.exec(lower) : null;
        if (!match) continue;
        add(code, match.index);
        lower = lower.slice(0, match.index) + ' '.repeat(name.length) + lower.slice(match.index + name.length);
    }
    for (const state of US_STATES) {
        const at = lower.indexOf(state);
        if (at >= 0 && new RegExp(`(?<!\\p{L})${state}(?!\\p{L})`, 'u').test(lower)) add('US', at);
    }
    for (const [pattern, region] of REGIONS) {
        const match = pattern.exec(lower);
        if (match) add(region, match.index);
    }
    if (found.has('EU')) found.delete('EUROPE');
    if (found.has('NORTH_AMERICA') || found.has('LATAM')) found.delete('AMERICAS');
    for (const match of text.matchAll(/(?<![A-Za-z])([A-Z]{2})(?![A-Za-z])/g)) {
        const code = match[1];
        const afterComma = /,\s*$/.test(text.slice(0, match.index));
        const iso =
            code === 'UK' ? 'GB' : code === 'EU' ? 'EU' : afterComma && PROVINCES.includes(code) ? 'CA' : afterComma && US_CODES.includes(code) ? 'US' : COUNTRY_CODES.includes(code) ? code : null;
        if (iso) add(iso, match.index);
    }
    return [...found].sort((a, b) => a[1] - b[1]).map(([code]) => code);
}

export function resolveRegion(value: string): string | null {
    const text = value.trim();
    if (/^[A-Za-z]{2}$/.test(text)) {
        const code = text.toUpperCase();
        return code === 'UK' ? 'GB' : code === 'EU' || COUNTRY_CODES.includes(code) ? code : null;
    }
    return extractRegions(text)[0] ?? null;
}

const ROLES: [RegExp, string, string][] = [
    [/\bengineering manager|head of engineering|vp of engineering|director of engineering\b/, 'engineering_manager', 'software_development'],
    [/\b(machine learning|ml|ai|deep learning|llm|nlp|computer vision)\b.*\b(engineer|scientist|researcher|developer)\b|\bmlops\b/, 'machine_learning', 'data'],
    [/\bdata scien/, 'data_scientist', 'data'],
    [/\bdata engineer|analytics engineer|etl\b|big data/, 'data_engineer', 'data'],
    [/\b(data|business intelligence|bi|business|product|marketing) analyst\b|\bdata analytics\b/, 'data_analyst', 'data'],
    [/\b(devops|sre|site reliability|platform engineer|infrastructure engineer|cloud engineer|systems? administrator|sysadmin|kubernetes)\b/, 'devops', 'devops'],
    [/\b(security|appsec|infosec|cyber|penetration|pentest|soc analyst)\b/, 'security', 'security'],
    [/\b(qa|quality assurance|test automation|sdet|tester|testing engineer)\b/, 'qa', 'qa'],
    [/\b(ios|android|mobile|react native|flutter|swift|kotlin)\b.*\b(developer|engineer)\b/, 'mobile', 'software_development'],
    [/\b(full[- ]?stack)\b/, 'fullstack', 'software_development'],
    [/\b(front[- ]?end|ui engineer|ui developer|react developer|vue developer|angular developer|web developer)\b/, 'frontend', 'software_development'],
    [/\b(back[- ]?end|api engineer|server[- ]side|php|laravel|django|rails|golang|java|node\.?js|python|ruby|\.net|c#|scala|elixir|rust)\b.*\b(developer|engineer)\b|\bback[- ]?end\b/, 'backend', 'software_development'],
    [/\b(ux|ui|product designer|graphic designer|visual designer|web designer|brand designer|motion designer|designer|illustrator)\b/, 'designer', 'design'],
    [/\b(product manager|product owner|head of product|group product manager)\b/, 'product_manager', 'product'],
    [/\b(project manager|program manager|scrum master|delivery manager|agile coach)\b/, 'project_manager', 'product'],
    [/\b(recruit|talent acquisition|sourcer|people partner|hr\b|human resources)/, 'recruiter', 'human_resources'],
    [/\b(customer support|customer success|customer service|support specialist|support engineer|technical support|helpdesk|help desk|service desk|customer care|customer experience)\b/, 'customer_support', 'customer_support'],
    [/\b(account executive|account director|enterprise account|sales|business development|bdr|sdr|account manager|partnerships)\b/, 'sales', 'sales'],
    [/\b(marketing|seo|growth|social media|community manager|ppc|demand generation|brand manager)\b/, 'marketing', 'marketing'],
    [/\b(copywriter|content writer|technical writer|writer|editor|content strategist|content manager)\b/, 'content_writer', 'writing'],
    [/\b(accountant|accounting|finance|financial|controller|bookkeep|payroll|tax)\b/, 'finance', 'finance'],
    [/\b(operations|ops manager|office manager|assistant|administrative)\b/, 'operations', 'operations'],
    [/\b(software engineer|software developer|developer|programmer)\b/, 'backend', 'software_development'],
];
const CATEGORY_HINTS: [RegExp, string][] = [
    [/software|develop|programming|engineering|frontend|backend|full[- ]?stack|\bit\b|tech/, 'software_development'],
    [/devops|sysadmin|infrastructure/, 'devops'],
    [/data|analytics|machine learning|\bai\b/, 'data'],
    [/\bqa\b|quality/, 'qa'],
    [/security/, 'security'],
    [/design|ux|ui/, 'design'],
    [/product/, 'product'],
    [/marketing|seo|social media/, 'marketing'],
    [/sales|business development/, 'sales'],
    [/customer|support|service/, 'customer_support'],
    [/writ|content|copy|editor/, 'writing'],
    [/\bhr\b|human resources|recruit|people|talent/, 'human_resources'],
    [/financ|accounting/, 'finance'],
    [/legal|law/, 'legal'],
    [/teach|education|tutor/, 'education'],
    [/health|medical|nurs|clinic/, 'healthcare'],
    [/operations|admin|assistant|project/, 'operations'],
];

const HYBRID = /(?<!\p{L})(hybrid|hybride|híbrido|hibrido|teilweise remote|partially remote)(?!\p{L})/u;
const REMOTE = /(?<!\p{L})(remote|remotely|anywhere|worldwide|work from home|wfh|telecommut\p{L}*|distributed|home[- ]?based|home ?office|remoto|teletrabajo|fernarbeit|homeoffice|à distance|remota)(?!\p{L})/u;
const ONSITE = /(?<!\p{L})(on[- ]?site|in[- ]office|office[- ]based|vor ort|presencial|in person)(?!\p{L})/u;

function place(draft: Draft): { city: string | null; countryCode: string | null } {
    const segments = (draft.locationText ?? '').split(/[,;|/]|\s[-–]\s|\(|\)/).map((s) => s.trim()).filter(Boolean);
    let city: string | null = draft.city ?? segments[0] ?? null;
    // Feeds write "USA Only" where a city would go.
    const lower = city?.toLowerCase().replace(/\s+only$/, '') ?? '';
    const notACity =
        lower.length < 3 ||
        lower.length > 80 ||
        REMOTE.test(lower) ||
        HYBRID.test(lower) ||
        ONSITE.test(lower) ||
        isWorldwide(lower) ||
        NAMES.some(([name]) => name === lower) ||
        REGIONS.some(([pattern]) => pattern.test(lower));
    if (notACity) city = null;
    const codes = draft.countryCode ? [resolveRegion(draft.countryCode)] : extractRegions(draft.locationText);
    return { city, countryCode: codes.find((code): code is string => code !== null && !REGION_CODES.has(code)) ?? null };
}

/** Work mode, where it is open to, role and level, read from what the source said. */
export function classify(draft: Draft) {
    const markers = [...draft.title.matchAll(/[([]([^)\]]*)[)\]]|\s[-–|:]\s*([^-–|:]*\b(?:remote|hybrid|on[- ]?site)\b[^-–|:]*)$/gi)].map((m) => m[1] ?? m[2]).join(' ');
    const location = [draft.locationText, markers].filter(Boolean).join(' | ');
    const lower = location.toLowerCase();
    const workMode = draft.workMode ?? (HYBRID.test(lower) ? 'hybrid' : REMOTE.test(lower) ? 'remote' : ONSITE.test(lower) ? 'onsite' : draft.remoteByDefault ? 'remote' : 'onsite');
    const explicit = (draft.allowedRegions ?? []).map(resolveRegion).filter((code): code is string => code !== null);
    const allowed = [...new Set([...explicit, ...extractRegions(location)])];
    const scope =
        allowed.length === 0 ? (isWorldwide(location) ? 'worldwide' : null) : allowed.some((code) => REGION_CODES.has(code)) ? 'region' : 'country_restricted';
    const title = draft.title.toLowerCase();
    const role = ROLES.find(([pattern]) => pattern.test(title));
    const hint = draft.categoryHint?.trim().toLowerCase();
    return {
        ...place(draft),
        workMode,
        remoteScope: workMode === 'onsite' ? null : (draft.remoteScope ?? scope),
        allowedRegions: isWorldwide(location) && !explicit.length ? [] : allowed,
        role: role?.[1] ?? null,
        category: role?.[2] ?? (hint ? (CATEGORY_HINTS.find(([pattern]) => pattern.test(hint))?.[1] ?? 'other') : null),
        seniority: draft.seniority ?? seniorityFrom(draft.title),
    };
}
