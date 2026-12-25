// pdfmake draws with one font and in one direction: here each character gets a font that has it, and
// lines with Arabic or Hebrew are wrapped and ordered before they reach it.
import * as fontkit from 'fontkit';
import { createRequire } from 'node:module';
import { dirname } from 'node:path';

const resolve = createRequire(import.meta.url).resolve;
const roboto = `${dirname(resolve('pdfmake/package.json'))}/fonts/Roboto`;
const noto = (name: string, folder: string) => {
    const file = (weight: string) => resolve(`@expo-google-fonts/noto-sans-${name}/${weight}/${folder}_${weight}.ttf`);
    return { normal: file('400Regular'), bold: file('700Bold'), italics: file('400Regular'), bolditalics: file('700Bold') };
};

/** In order of preference: the first one with the character draws it. */
export const FONTS = {
    Roboto: { normal: `${roboto}/Roboto-Regular.ttf`, bold: `${roboto}/Roboto-Medium.ttf`, italics: `${roboto}/Roboto-Italic.ttf`, bolditalics: `${roboto}/Roboto-MediumItalic.ttf` },
    // Chinese and Japanese. shortcut: Japanese gets the Chinese shape of some characters; add noto-sans-jp if it matters.
    Han: noto('sc', 'NotoSansSC'),
    Hangul: noto('kr', 'NotoSansKR'),
    Arabic: noto('arabic', 'NotoSansArabic'),
    Hebrew: noto('hebrew', 'NotoSansHebrew'),
    Devanagari: noto('devanagari', 'NotoSansDevanagari'),
    Bengali: noto('bengali', 'NotoSansBengali'),
    Tamil: noto('tamil', 'NotoSansTamil'),
    Telugu: noto('telugu', 'NotoSansTelugu'),
    Thai: noto('thai', 'NotoSansThai'),
    Gujarati: noto('gujarati', 'NotoSansGujarati'),
    Gurmukhi: noto('gurmukhi', 'NotoSansGurmukhi'),
    Kannada: noto('kannada', 'NotoSansKannada'),
    Malayalam: noto('malayalam', 'NotoSansMalayalam'),
    Sinhala: noto('sinhala', 'NotoSansSinhala'),
    Khmer: noto('khmer', 'NotoSansKhmer'),
    Lao: noto('lao', 'NotoSansLao'),
    Myanmar: noto('myanmar', 'NotoSansMyanmar'),
    Armenian: noto('armenian', 'NotoSansArmenian'),
    Georgian: noto('georgian', 'NotoSansGeorgian'),
    Ethiopic: noto('ethiopic', 'NotoSansEthiopic'),
};
export const fontFiles = new Set(Object.values(FONTS).flatMap((family) => Object.values(family)));

type Family = keyof typeof FONTS;
const opened = new Map<string, fontkit.Font>();
const open = (path: string) => opened.get(path) ?? opened.set(path, fontkit.openSync(path)).get(path)!;
const chosen = new Map<number, Family | null>();

export function fontFor(character: string): Family | null {
    const code = character.codePointAt(0)!;
    let family = chosen.get(code);
    if (family === undefined) {
        family = (Object.keys(FONTS) as Family[]).find((name) => open(FONTS[name].normal).hasGlyphForCodePoint(code)) ?? null;
        chosen.set(code, family);
    }
    return family;
}

type Run = { text: string; font: Family };

/** Cuts a text where the font changes. What no font can draw, such as emoji, is left out. */
export function runs(text: string): Run[] {
    const out: Run[] = [];
    for (const character of text) {
        const last = out.at(-1);
        // Spaces and joiners stay with what precedes them, or shaping would break.
        const font = last && /[\s\p{M}\u200B-\u200D]/u.test(character) ? last.font : fontFor(character);
        if (!font) continue;
        if (last?.font === font) last.text += character;
        else out.push({ text: character, font });
    }
    return out;
}

const RTL = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;
const RTL_LETTER = /(?=[\p{L}])[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/u;
const MIRRORED: Record<string, string> = { '(': ')', ')': '(', '[': ']', ']': '[' };
// Scripts written without spaces between words, so lines need telling where to break.
const UNSPACED = /[\u0E00-\u0EFF\u1000-\u109F\u1780-\u17FF]/;
const words = new Intl.Segmenter(undefined, { granularity: 'word' });
const breakable = (text: string) => (UNSPACED.test(text) ? Array.from(words.segment(text), (part) => part.segment).join('\u200B') : text);

const directionOf = (word: string) => (RTL_LETTER.test(word) ? 'rtl' : /[\p{L}\p{N}]/u.test(word) ? 'ltr' : null);

// The shaper turns letters around by itself; brackets outside them have to be turned by hand.
const mirror = (run: Run): Run => (RTL.test(run.text) ? run : { ...run, text: [...run.text].map((c) => MIRRORED[c] ?? c).join('') });
// The shaper also turns Arabic digits around, which read left to right: turn them first.
const keepDigits = (run: Run): Run => (RTL_LETTER.test(run.text) ? run : { ...run, text: run.text.replace(/[\u0660-\u0669\u06F0-\u06F9]+/g, (digits) => [...digits].reverse().join('')) });

/** The words of one line as they are seen from left to right. */
function visual(line: string[], base: 'rtl' | 'ltr'): Run[] {
    const groups: { direction: string; words: string[] }[] = [];
    for (const word of line) {
        const direction = directionOf(word) ?? groups.at(-1)?.direction ?? base;
        if (groups.at(-1)?.direction === direction) groups.at(-1)!.words.push(word);
        else groups.push({ direction, words: [word] });
    }
    if (base === 'rtl') groups.reverse();
    const ordered = groups.flatMap((group) =>
        group.direction === 'ltr'
            ? group.words.map(runs)
            : group.words.toReversed().map((word) => runs(word).reverse().map(mirror))
    );
    // A space of its own, or the shaper would carry it to the wrong side of a reversed word.
    return ordered.flatMap((word, i) => (i ? [{ text: ' ', font: 'Roboto' as const }, ...word] : word)).map(keepDigits);
}

function wrap(paragraph: string, width: number, size: number, bold: boolean): string[][] {
    const measure = (run: Run) => {
        const font = open(FONTS[run.font][bold ? 'bold' : 'normal']);
        return (font.layout(run.text).advanceWidth * size) / font.unitsPerEm;
    };
    const space = measure({ text: ' ', font: 'Roboto' });
    const lines: string[][] = [[]];
    let used = 0;
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
        const length = runs(word).reduce((sum, run) => sum + measure(run), 0);
        if (lines.at(-1)!.length && used + space + length > width) {
            lines.push([]);
            used = 0;
        }
        used += (lines.at(-1)!.length ? space : 0) + length;
        lines.at(-1)!.push(word);
    }
    return lines;
}

/** A list pdfmake cannot draw: its bullets only go on the left. */
export function bulleted(items: string[], width: number, size: number) {
    if (!items.some((item) => RTL.test(item))) return null;
    return items.map((item) => {
        const shaped = shape(item, width - 12, size, false);
        const lines = 'stack' in shaped ? shaped.stack : [{ text: shaped.text }];
        const right = 'alignment' in shaped;
        const first = lines[0].text as Run[];
        const bullet = { text: right ? '  •' : '•  ', font: 'Roboto' as const };
        return { ...shaped, stack: [{ text: right ? [...first, bullet] : [bullet, ...first] }, ...lines.slice(1)] };
    });
}

/** What pdfmake is given for one piece of text: its runs, or the lines already laid out when it reads right to left. */
export function shape(text: string, width: number, size: number, bold: boolean): { text: Run[] } | { stack: { text: Run[] | string }[]; alignment?: 'right' } {
    if (!RTL.test(text)) return { text: runs(breakable(text)) };
    const first = [...text].map(directionOf).find(Boolean) ?? 'ltr';
    const lines = text.split('\n').flatMap((paragraph) => wrap(paragraph, width, size, bold));
    // shortcut: a short bidi, enough for names, titles and prose; use bidi-js if nested directions show up.
    return { stack: lines.map((line) => ({ text: line.length ? visual(line, first) : ' ' })), ...(first === 'rtl' && { alignment: 'right' as const }) };
}
