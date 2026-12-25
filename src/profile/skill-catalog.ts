import data from './skills.json' with { type: 'json' };

interface Entry {
    label: string;
    type?: string;
    aliases?: string[];
    roles?: string[];
}
const catalog = data.catalog as unknown as Record<string, Entry>;

const keys = (name: string) => {
    const key = name.trim().toLowerCase();
    const unversioned = key.replace(/[\s-]*v?\d+(\.\d+)*(\.x)?$/, '').trim();
    return [...new Set([key, ...[key, unversioned].filter(Boolean).flatMap((k) => [k, k.replace(/[. _-]/g, '')])])].filter(Boolean);
};

const index = new Map<string, string>();
for (const [slug, entry] of Object.entries(catalog)) {
    for (const name of [slug, entry.label, ...(entry.aliases ?? [])]) {
        for (const key of keys(name)) if (!index.has(key)) index.set(key, slug);
    }
}

/** The same skill however it was written; an unknown one keeps its own name. */
export function normalizeSkill(raw: string): { slug: string; label: string; known: boolean } | null {
    const name = raw.replace(/\s+/g, ' ').replaceAll('\0', '').trim();
    if (!name || name.length > 60) return null;
    const found = keys(name).map((key) => index.get(key)).find(Boolean);
    if (found) return { slug: found, label: catalog[found].label, known: true };
    const slug = name.replaceAll('#', 'sharp').replaceAll('+', 'plus').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}\s-]+/gu, '').replace(/[\s-]+/g, '-').replace(/^-|-$/g, '');
    return slug ? { slug: slug.slice(0, 64), label: name, known: false } : null;
}

export const skillLabels = () => Object.values(catalog).map((entry) => entry.label).sort((a, b) => a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' }));

export const skillLabel = (slug: string) => catalog[slug]?.label ?? slug;
export const skillRoles = (slug: string): string[] => catalog[slug]?.roles ?? [];

// Very short names match too much free text, unless a sign makes them unmistakable (C#, C++).
const patterns = Object.entries(catalog).flatMap(([slug, entry]) => {
    const terms = ((entry as Entry & { detect?: string[] }).detect ?? [entry.label, ...(entry.aliases ?? [])]).filter((term) => term.length > 2 || /[#+]/.test(term));
    if (!terms.length) return [];
    const either = terms.map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
    return [[slug, new RegExp(`(?<![\\p{L}\\p{N}_+#./-])(?:${either})(?![\\p{L}\\p{N}_+#]|\\.[\\p{L}\\p{N}])`, 'giu')] as const];
});

/** Known skills named in a text, the most mentioned first. */
export const detectSkills = (text: string): [string, number][] =>
    patterns
        .map(([slug, pattern]): [string, number] => [slug, text.match(pattern)?.length ?? 0])
        .filter(([, count]) => count > 0)
        .sort((a, b) => b[1] - a[1]);

const packages = data.packages as unknown as Record<string, Record<string, string>>;

/** The skill a dependency stands for, if any. A trailing `*` in the catalogue matches a prefix. */
export function packageSkill(ecosystem: string, name: string): string | null {
    const map = packages[ecosystem] ?? {};
    const key = name.trim().toLowerCase();
    if (Object.hasOwn(map, key)) return map[key];
    return Object.entries(map).find(([pattern]) => pattern.endsWith('*') && key.startsWith(pattern.slice(0, -1)))?.[1] ?? null;
}

export const isIgnoredLanguage = (language: string) => (data.ignored_languages as string[]).includes(language);
export const skillType = (slug: string): string | undefined => (Object.hasOwn(catalog, slug) ? catalog[slug].type : undefined);
