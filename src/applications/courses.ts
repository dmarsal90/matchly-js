import { skillType } from '../profile/skill-catalog.js';
import data from '../../resources/courses.json' with { type: 'json' };

export interface Course {
    title: string;
    provider: string;
    url: string;
    price: string;
    curated: boolean;
}
const catalog = data.catalog as unknown as Record<string, [string, string, string, string][]>;
const search = Object.values(data.search) as { title: string; provider: string; url: string; price: string }[];
const hours = data.hours as Record<string, number>;

/** The curated courses of a skill and searches for it, free ones first. */
export function coursesFor(slug: string, name: string): Course[] {
    const all: Course[] = [
        ...(Object.hasOwn(catalog, slug) ? catalog[slug] : []).map(([title, provider, url, price]) => ({ title, provider, url, price, curated: true })),
        ...search.map((s) => ({ title: `${s.title}: ${name}`, provider: s.provider, url: s.url.replace('{query}', encodeURIComponent(name)), price: s.price, curated: false })),
    ];
    return [...all.filter((c) => c.price === 'free').slice(0, 4), ...all.filter((c) => c.price !== 'free').slice(0, 3)];
}

export const hoursFor = (slug: string) => hours[skillType(slug) ?? 'default'] ?? hours.default ?? 20;
