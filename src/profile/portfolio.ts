import { decodeHTML } from 'entities';
import { AGENT, fetchPage, type Page } from '../shared/public-fetch.js';
import { ImportFailed } from './import-failed.js';
import { detectSkills, skillLabel } from './skill-catalog.js';

const PATHS = ['/projects', '/portfolio', '/work', '/about'];

/** Whether robots.txt lets us read a path: the longest matching rule wins, "allow" on a tie. */
export function robotsAllow(body: string, agent = AGENT): (path: string) => boolean {
    const groups = new Map<string, { allow: boolean; path: string }[]>();
    let current: string[] = [];
    let collecting = false;
    let total = 0;
    for (const raw of body.split(/\r?\n/)) {
        const line = raw.split('#')[0];
        const colon = line.indexOf(':');
        if (colon < 0) continue;
        const field = line.slice(0, colon).trim().toLowerCase();
        const value = line.slice(colon + 1).trim();
        if (field === 'user-agent') {
            if (collecting) [current, collecting] = [[], false];
            current.push(value.toLowerCase());
            for (const name of current) if (!groups.has(name)) groups.set(name, []);
        } else if ((field === 'allow' || field === 'disallow') && current.length) {
            collecting = true;
            if (total >= 500 || value.length > 200 || value.split('*').length > 6) continue;
            total++;
            for (const name of current) groups.get(name)!.push({ allow: field === 'allow', path: value });
        }
    }
    const own = [...groups].filter(([name]) => name !== '*' && name && agent.toLowerCase().includes(name)).flatMap(([, rules]) => rules);
    const rules = own.length ? own : (groups.get('*') ?? []);
    const matches = (pattern: string, path: string) =>
        new RegExp(`^${pattern.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\$(?!$)/g, '\\$').replaceAll('*', '.*')}`).test(path);

    return (path) => {
        const best = rules.filter((rule) => rule.path && matches(rule.path, path.slice(0, 500))).sort((a, b) => b.path.length - a.path.length || Number(b.allow) - Number(a.allow))[0];
        return !best || best.allow;
    };
}

/** The visible words of a page. Written without backtracking: the page is anybody's. */
export function pageText(html: string): string {
    const lower = html.toLowerCase();
    let text = '';
    let at = 0;
    const block = /<(script|style|noscript|svg)(?![a-z0-9])/g;
    for (let match = block.exec(lower); match; match = block.exec(lower)) {
        text += `${html.slice(at, match.index)} `;
        const end = lower.indexOf(`</${match[1]}`, match.index);
        const close = end < 0 ? -1 : lower.indexOf('>', end);
        at = close < 0 ? html.length : close + 1;
        block.lastIndex = at;
    }
    text += html.slice(at);
    return decodeHTML(text.replaceAll('<', ' <').replace(/<[^<>]*>/g, '')).replace(/\s+/g, ' ').trim().slice(0, 100_000);
}

export async function readPortfolio(address: string, fetch: (url: string) => Promise<Page | null> = fetchPage) {
    const url = new URL(address);
    const allows = robotsAllow((await fetch(`${url.origin}/robots.txt`))?.body ?? '');
    const targets = [url.href, ...(url.pathname === '/' ? PATHS.map((path) => url.origin + path) : [])];
    const mentions = new Map<string, number>();
    const read = new Set<string>();
    const deadline = Date.now() + 40_000;

    for (const target of targets) {
        if (Date.now() > deadline) break;
        if (!allows(new URL(target).pathname)) continue;
        const page = await fetch(target);
        // A redirect to another site is not this portfolio.
        if (!page || new URL(page.url).host !== url.host || read.has(page.url)) continue;
        read.add(page.url);
        for (const [slug, count] of detectSkills(pageText(page.body))) mentions.set(slug, (mentions.get(slug) ?? 0) + count);
    }
    if (!read.size) throw new ImportFailed('unavailable');
    const skills = [...mentions]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 40)
        .map(([skill, count]) => ({ skill, name: skillLabel(skill), level: null, years: null, last_used_year: null, evidence: { mentions: count } }));
    if (!skills.length) throw new ImportFailed('nothing_found');
    return { url: address, pages: [...read], skills };
}
