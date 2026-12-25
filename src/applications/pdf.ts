// The CV as a PDF, and whether a program reading it would find what matters.
import { createRequire } from 'node:module';
import { dirname } from 'node:path';
import pdfmake from 'pdfmake';
import { extractText, getDocumentProxy } from 'unpdf';
import { type Locale, locales, trans } from '../shared/i18n.js';
import { isEmptyResume, type Resume } from './resume.js';

export const TEMPLATES = ['classic', 'modern', 'compact'] as const;
export type Template = (typeof TEMPLATES)[number];

const fonts = `${dirname(createRequire(import.meta.url).resolve('pdfmake/package.json'))}/fonts/Roboto`;
pdfmake.setFonts({ Roboto: { normal: `${fonts}/Roboto-Regular.ttf`, bold: `${fonts}/Roboto-Medium.ttf`, italics: `${fonts}/Roboto-Italic.ttf`, bolditalics: `${fonts}/Roboto-MediumItalic.ttf` } });
// Nothing in a CV may make the server fetch an address or open a file.
pdfmake.setUrlAccessPolicy(() => false);
pdfmake.setLocalAccessPolicy((path: string) => path.startsWith(fonts));

const mm = (value: number) => value * 2.835;
const LOOKS = {
    classic: { margin: [16, 18], size: 10, leading: 1.15, name: 20, accent: '#1a1a1a', rule: '#999999', gap: 14 },
    modern: { margin: [18, 20], size: 10, leading: 1.25, name: 22, accent: '#1e3a8a', rule: '#1e3a8a', gap: 16 },
    compact: { margin: [13, 12], size: 9, leading: 1.05, name: 17, accent: '#1a1a1a', rule: '#999999', gap: 9 },
} as const;

export const localeFor = (language: string | null): Locale => (locales.includes(language as Locale) ? (language as Locale) : 'en');
export const sectionName = (language: string | null, key: string) => trans(localeFor(language), `quick_apply.resume.${key}`);

export function renderResume(resume: Resume, language: string | null, template: Template = 'classic'): Promise<Buffer> {
    const locale = localeFor(language);
    const t = (key: string) => sectionName(language, key);
    const look = LOOKS[template];
    const month = (value: string | null) => (value ? value.split('-').reverse().join('/') : '');
    const period = (from: string | null, to: string | null) => `${month(from)} – ${to === null ? t('present') : month(to)}`.replace(/^[ –]+|[ –]+$/g, '');
    const languageName = new Intl.DisplayNames([locale], { type: 'language' });
    const nameOf = (code: string) => {
        try {
            return languageName.of(code) ?? code;
        } catch {
            return code;
        }
    };
    // pdfmake rewrites the lists it is given.
    const list = (items: string[], margin?: number[]) => ({ ul: [...items], ...(margin && { margin }) });
    const width = 595.28 - mm(look.margin[0]) * 2;
    const meta = (text: string) => (text ? [{ text, style: 'meta' }] : []);
    const section = (key: string, body: object[]) =>
        body.length
            ? [
                  { text: t(key).toUpperCase(), style: 'section' },
                  { canvas: [{ type: 'line', x1: 0, y1: 0, x2: width, y2: 0, lineWidth: 0.7, lineColor: look.rule }], margin: [0, 1, 0, 5] },
                  ...body,
              ]
            : [];

    const document = {
        info: { title: resume.contact.name },
        pageSize: 'A4',
        pageMargins: [mm(look.margin[0]), mm(look.margin[1])],
        defaultStyle: { font: 'Roboto', fontSize: look.size, lineHeight: look.leading, color: '#1a1a1a' },
        styles: {
            name: { fontSize: look.name, bold: true, color: look.accent, margin: [0, 0, 0, 2] },
            headline: { fontSize: 11, color: '#444444', margin: [0, 0, 0, 5] },
            contact: { fontSize: 9, color: '#333333' },
            section: { fontSize: 11, bold: true, color: look.accent, characterSpacing: 0.5, margin: [0, look.gap, 0, 0] },
            item: { fontSize: 10.5, bold: true, margin: [0, 6, 0, 0] },
            meta: { fontSize: 9, color: '#555555', margin: [0, 0, 0, 2] },
        },
        content: [
            { text: resume.contact.name, style: 'name' },
            ...(resume.headline ? [{ text: resume.headline, style: 'headline' }] : []),
            { text: [resume.contact.email, resume.contact.phone, resume.contact.location, ...resume.contact.links.map((link) => link.url)].filter(Boolean).join(' · '), style: 'contact' },
            ...section('summary', resume.summary ? [{ text: resume.summary }] : []),
            ...section(
                'experience',
                resume.experience.flatMap((p) => [
                    { text: p.company ? `${p.title} — ${p.company}` : p.title, style: 'item' },
                    ...meta([period(p.started_on, p.finished_on), p.location].filter(Boolean).join(' · ')),
                    ...(p.bullets.length ? [list(p.bullets, [4, 1, 0, 0])] : []),
                ]),
            ),
            ...section('skills', resume.skills.length ? [{ text: resume.skills.join(' · ') }] : []),
            ...section(
                'education',
                resume.education.flatMap((e) => [{ text: e.degree ? `${e.degree} — ${e.school}` : e.school, style: 'item' }, ...meta(e.started_on || e.finished_on ? period(e.started_on, e.finished_on) : '')]),
            ),
            ...section('certifications', resume.certifications.length ? [list(resume.certifications.map((c) => (c.authority ? `${c.name} — ${c.authority}` : c.name)))] : []),
            ...section(
                'projects',
                resume.projects.flatMap((p) => [{ text: p.title, style: 'item' }, ...(p.description ? [{ text: p.description }] : []), ...meta(p.url ?? '')]),
            ),
            ...section('languages', resume.languages.length ? [{ text: resume.languages.map((l) => `${nameOf(l.code)} (${trans(locale, `profile.levels.${l.level}`)})`).join(' · ') }] : []),
        ],
    };
    return pdfmake.createPdf(document).getBuffer();
}

export async function atsCheck(resume: Resume, language: string | null): Promise<{ key: string; params: Record<string, string> }[]> {
    if (isEmptyResume(resume)) return [];
    const squash = (text: string) => text.replace(/\s+/g, '').toLowerCase();
    let text = '';
    try {
        const pdf = await getDocumentProxy(new Uint8Array(await renderResume(resume, language)));
        text = squash((await extractText(pdf, { mergePages: true })).text);
    } catch {
        text = '';
    }
    if (!text) return [{ key: 'ats_unreadable', params: {} }];
    const contact = { name: resume.contact.name, email: resume.contact.email, phone: resume.contact.phone };
    const missing = Object.entries(contact).filter(([, value]) => value && !text.includes(squash(value))).map(([field]) => field);
    for (const section of ['experience', 'skills', 'education'] as const) {
        if (resume[section].length && !text.includes(squash(sectionName(language, section)))) missing.push(section);
    }
    return missing.length ? [{ key: 'ats_missing', params: { items: missing.join(', ') } }] : [];
}
