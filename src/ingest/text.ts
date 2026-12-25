import { createHash } from 'node:crypto';
import { decodeHTML } from 'entities';
import sanitizeHtml from 'sanitize-html';
import { type Period, type Salary, periodFrom, salaryFrom } from './draft.js';

/** The only markup a posting keeps; the detail page renders it as it is. */
export function sanitize(html: string): string {
    return sanitizeHtml(html, {
        allowedTags: ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 'ul', 'ol', 'li', 'a', 'h3', 'h4', 'h5', 'blockquote', 'code', 'pre', 'hr', 'table', 'thead', 'tbody', 'tr', 'th', 'td'],
        allowedAttributes: { a: ['href', 'target', 'rel'] },
        allowedSchemes: ['http', 'https', 'mailto'],
        allowProtocolRelative: false,
        transformTags: { h1: 'h3', h2: 'h3', h6: 'h5', a: sanitizeHtml.simpleTransform('a', { target: '_blank', rel: 'nofollow noopener noreferrer' }) },
    })
        .replace(/<p>(\s|&nbsp;|<br \/>)*<\/p>/gi, '')
        .trim();
}

const TRACKING = ['ref', 'referrer', 'source', 'src', 'gh_src', 'lever-source', 'lever-origin', 'fbclid', 'gclid', 'mc_cid', 'mc_eid', 'oga', 'trid', 'iis', 'iisn'];

/** The same page reached by different links gives the same string. */
export function canonicalUrl(url: string): string {
    if (!URL.canParse(url.trim())) return url.trim().toLowerCase();
    const parsed = new URL(url.trim());
    for (const key of [...parsed.searchParams.keys()]) {
        if (TRACKING.includes(key.toLowerCase()) || key.toLowerCase().startsWith('utm_')) parsed.searchParams.delete(key);
    }
    parsed.searchParams.sort();
    const query = parsed.searchParams.toString();
    // `#/jobs/1` is a page of its own in single-page sites; other fragments are anchors.
    const route = /^#!?\//.test(parsed.hash) ? parsed.hash : '';
    return `https://${parsed.host.replace(/^www\./, '')}${parsed.pathname.replace(/\/+$/, '')}${query ? `?${query}` : ''}${route}`;
}

const SUFFIXES = ['inc', 'incorporated', 'llc', 'ltd', 'limited', 'gmbh', 'ag', 'sa', 'sas', 'sl', 'srl', 'bv', 'oy', 'ab', 'plc', 'corp', 'corporation', 'co', 'company', 'pty', 'kg', 'se'];
const NOISE = ['remote', 'hybrid', 'mwd', 'fmd', 'mfd', 'wmd', 'gn', 'fully', 'anywhere', 'worldwide', 'f', 'm', 'w', 'd'];
const words = (value: string) => value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().split(/[^\p{L}\p{N}+#]+/u).filter(Boolean);

/** The same opening published twice gives the same value. */
export function fingerprint(title: string, company: string, city: string | null = null): string {
    const parts = [words(title).filter((w) => !NOISE.includes(w)), words(company).filter((w) => !SUFFIXES.includes(w)), words(city ?? '')];
    const key = parts.map((part) => part.join(' ')).filter((part, i) => i < 2 || part).join('|');
    return createHash('sha256').update(key).digest('hex').slice(0, 32);
}

const REPOST = /#J-\d+-Ljbffr\b/gi;
const AMOUNT = String.raw`(?:[$€£]\s?\d[\d.,]*\s?k?|\d[\d.,]*\s?k?\s?(?:[$€£]|(?:USD|EUR|GBP)\b)|\d{2,3}\s?k(?=\s?[-–]))`;
const UNIT = String.raw`(?:\s?(?:\/|per\s|por\s)?\s?(?:hr|hour|hora|day|día|month|mes|year|año|annum|yr|OTE|gross|bruto|brutos|b)\b\.?)*`;
const PAY_SUFFIX = new RegExp(String.raw`\s*(?:[-–—|,:]\s*|[(\[]\s*)((?:(?:up to|hasta)\s+)?${AMOUNT}(?:\s?(?:-|–|to|a)\s?(?:${AMOUNT}|\d[\d.,]*\s?k?))?${UNIT})\s*[)\]]?$`, 'iu');

export const stripRepostMark = (html: string) => html.replace(REPOST, '');

/** Takes the pay some boards glue to the end of the title out of it. */
export function splitTitle(raw: string): { title: string; salary: string | null } {
    const title = stripRepostMark(raw).trim();
    const match = PAY_SUFFIX.exec(title);
    return match && match.index > 0 ? { title: title.slice(0, match.index), salary: match[1] } : { title, salary: null };
}

function amount(raw: string, thousands: boolean): number | null {
    const text = raw.replace(/\s+/g, '');
    let value: number;
    let parts: RegExpExecArray | null;
    if (/^\d{1,3}(?:[.,]\d{3})+$/.test(text)) value = Number(text.replace(/[.,]/g, ''));
    else if ((parts = /^(\d+)[.,](\d{1,2})$/.exec(text))) value = Number(`${parts[1]}.${parts[2]}`);
    else if (/^\d+$/.test(text)) value = Number(text);
    else return null;
    return thousands ? value * 1000 : value;
}

export function parseSalary(text: string | null | undefined): Salary | null {
    text = text?.slice(0, 500);
    if (!text?.trim()) return null;
    const code = /\b(USD|EUR|GBP|CAD|AUD|CHF|BRL|MXN|INR|PLN|SEK|NOK|DKK|JPY|ARS|COP|CLP)\b/i.exec(text)?.[1].toUpperCase();
    const symbol = text.includes('R$') ? 'BRL' : [['$', 'USD'], ['€', 'EUR'], ['£', 'GBP'], ['¥', 'JPY'], ['₹', 'INR']].find(([s]) => text.includes(s))?.[1];
    const found = [...text.matchAll(/(\d+(?:[.,\s]\d+)*)\s*([kK])?/g)].map((m) => amount(m[1], Boolean(m[2]))).filter((v): v is number => v !== null && v >= 1).slice(0, 10);
    if (!found.length) return null;
    const max = Math.max(...found);
    const period: Period = periodFrom(text) ?? (max < 300 ? 'hour' : max < 20000 ? 'month' : 'year');
    return salaryFrom(Math.min(...found), found.length > 1 ? max : null, code ?? symbol ?? null, period);
}

const SUSPICIOUS: [string, RegExp][] = [
    ['off_platform_contact', /\b(?:contact|message|reach|text|dm|write to|apply|send (?:your )?(?:cv|resume))\b[^.]{0,40}?\b(?:on|via|through|over|at)\s+(?:telegram|whatsapp|signal|wechat|kik)\b|\b(?:telegram|whatsapp)\s*(?::|@|\+)\s*[@+]?\w/i],
    ['upfront_payment', /\b(registration|training|starter kit|application|processing)\s+fee\b|\bpay (?:for|a) (?:your )?(?:training|equipment|kit)\b/i],
    ['unrealistic_pay', /\b(earn|make)\s+(?:up to\s+)?[$€£]\s?\d{3,}[\d,]*\s*(?:\/|per|a)\s*(?:day|week)\b/i],
    ['money_mule', /\b(receive|process|transfer) (?:payments|funds|money) (?:on behalf|for (?:our|the) company)\b|\breshipping\b|\bpackage forwarding\b/i],
    ['personal_documents', /\b(send|provide) (?:a copy of )?(?:your )?(?:passport|ssn|social security|bank (?:account )?details)\b/i],
];

export function suspicionReasons(title: string, description: string): string[] {
    const text = `${title} ${decodeHTML(description.replace(/<[^<>]*>/g, ' '))}`;
    return SUSPICIOUS.filter(([, pattern]) => pattern.test(text)).map(([reason]) => reason);
}
