// Facts about a company: typed by the person, or suggested from the company's own public pages.
import { decodeHTML } from 'entities';
import sanitizeHtml from 'sanitize-html';
import { decrypt, encrypt } from '../identity/crypto.js';
import { robotsAllow } from '../profile/portfolio.js';
import type { PrismaService } from '../shared/prisma.service.js';
import { fetchPage, type Page } from '../shared/public-fetch.js';
import { withUserLock } from '../shared/user-lock.js';

const SUFFIXES = new Set(['inc', 'llc', 'ltd', 'gmbh', 'sl', 'slu', 'sa', 'srl', 'bv', 'ag', 'corp', 'co', 'limited', 'ltda', 'lda']);
export const MAX_NOTES = 20;
const MAX_SUGGESTIONS = 6;

/** "Acme, S.L." and "ACME" are the same company. */
export function companyKey(company: string): string {
    // Dots go first, so "S.L." is the suffix "sl".
    const words = company.normalize('NFKD').replace(/[\u0300-\u036f.]/g, '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    const kept = words.filter((word) => !SUFFIXES.has(word));
    return (kept.length ? kept : words).join('-').slice(0, 120);
}

const BOILERPLATE = /cookie|privacy|©|copyright|all rights reserved|terms of|sign up|subscribe|newsletter|log ?in|javascript|accept all|política de|aviso legal|todos los derechos|suscr[ií]bete/iu;
const CONTACT = /https?:\/\/|www\.|@[\w-]+\.|\+?\d[\d\s().-]{7,}/u;

function clean(raw: string): string | null {
    let text = decodeHTML(raw.replace(/<[^<>]*>/g, ' '))
        .replace(/[\p{Cc}\s]+/gu, ' ')
        .trim();
    // No contact data or links in a fact.
    if (text.length < 40 || BOILERPLATE.test(text) || CONTACT.test(text)) return null;
    if (text.length > 280) {
        const head = text.slice(0, 280);
        const end = Math.max(head.lastIndexOf('. '), head.lastIndexOf('! '), head.lastIndexOf('? '));
        text = end >= 40 ? head.slice(0, end + 1) : `${head.slice(0, head.lastIndexOf(' ')).replace(/[,;:]+$/, '')}…`;
    }
    return text.length >= 40 ? text : null;
}

/** Up to four sentences the page says about itself: its description and its paragraphs. */
export function extractFacts(html: string): string[] {
    const safe = sanitizeHtml(html, {
        allowedTags: ['meta', 'p'],
        allowedAttributes: { meta: ['name', 'property', 'content'] },
        nonTextTags: ['nav', 'footer', 'header', 'form', 'aside', 'script', 'style', 'noscript', 'textarea'],
    });
    const described = [...safe.matchAll(/<meta\b[^<>]*>/g)]
        .filter(([tag]) => /(name="description"|property="og:description")/.test(tag))
        .map(([tag]) => /content="([^"]*)"/.exec(tag)?.[1] ?? '');
    const paragraphs = [...safe.matchAll(/<p>([^]*?)<\/p>/g)].map((found) => found[1]);
    const facts = new Map<string, string>();
    for (const candidate of [...described, ...paragraphs]) {
        const fact = clean(candidate);
        if (fact && facts.size < 4 && !facts.has(fact.toLowerCase())) facts.set(fact.toLowerCase(), fact);
    }
    return [...facts.values()];
}

/** Suggestions wait for the person's approval before anything uses them. */
const knownFacts = async (prisma: Pick<PrismaService, 'companyNote'>, userId: number, key: string) =>
    new Set((await prisma.companyNote.findMany({ where: { userId, companyKey: key } })).map((note) => decrypt(note.fact).toLowerCase()));

export async function discoverFacts(prisma: PrismaService, userId: number, company: string, site: string, fetch: (url: string) => Promise<Page | null> = fetchPage) {
    const key = companyKey(company);
    const { origin, host } = new URL(site);
    const known = await knownFacts(prisma, userId, key);
    const room = Math.min(MAX_SUGGESTIONS, MAX_NOTES - known.size);
    if (!key || room <= 0) return { added: 0, pages: 0 };
    const allows = robotsAllow((await fetch(`${origin}/robots.txt`))?.body ?? '');
    const seen = new Set<string>();
    const found: { fact: string; sourceUrl: string }[] = [];
    const deadline = Date.now() + 40_000;
    for (const path of ['/', '/about', '/about-us', '/company', '/careers']) {
        if (found.length >= room || Date.now() > deadline) break;
        if (!allows(path)) continue;
        const page = await fetch(origin + path);
        // A redirect to another host (a social network, a parent company) is not their site.
        if (!page || new URL(page.url).host !== host || seen.has(page.url)) continue;
        seen.add(page.url);
        for (const fact of extractFacts(page.body)) {
            if (found.length >= room || known.has(fact.toLowerCase())) continue;
            known.add(fact.toLowerCase());
            found.push({ fact, sourceUrl: page.url.slice(0, 2048) });
        }
    }
    // The pages took a while: what is known and how much fits are asked again.
    const added = await withUserLock(prisma, userId, async (tx) => {
        const now = await knownFacts(tx, userId, key);
        const fresh = found.filter((note) => !now.has(note.fact.toLowerCase())).slice(0, Math.max(0, MAX_NOTES - now.size));
        await tx.companyNote.createMany({ data: fresh.map((note) => ({ ...note, fact: encrypt(note.fact), userId, companyKey: key, company, origin: 'web', approved: false })) });
        return fresh.length;
    });
    return { added, pages: seen.size };
}
