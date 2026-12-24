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
