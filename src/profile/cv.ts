import { strFromU8, unzipSync } from 'fflate';
import { extractText, getDocumentProxy } from 'unpdf';

export const PDF = 'application/pdf';
export const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const MAX_UNZIPPED = 50 * 1024 * 1024;

/** The type the bytes say they are, never the one the browser claims. */
export function cvType(content: Buffer, name: string): string | null {
    if (content.subarray(0, 5).toString('latin1') === '%PDF-') return /\.pdf$/i.test(name) ? PDF : null;
    return content.subarray(0, 4).toString('latin1') === 'PK\x03\x04' && /\.docx$/i.test(name) ? DOCX : null;
}

export const normalizeText = (text: string) =>
    text.replace(/[^\P{C}\n\t]/gu, '').replace(/[ \t]+/g, ' ').replace(/\n[ \n]*\n/g, '\n\n').trim().slice(0, 100_000);

function docxText(content: Buffer): string {
    let entries = 0;
    let total = 0;
    const files = unzipSync(content, {
        filter(file) {
            // Checked before anything is expanded.
            total += file.originalSize;
            if (++entries > 2000 || total > MAX_UNZIPPED) throw new Error('DOCX archive is too large.');
            return file.name === 'word/document.xml';
        },
    });
    const xml = files['word/document.xml'];
    if (!xml) throw new Error('DOCX archive has no document body.');
    return strFromU8(xml)
        .replace(/<\/w:p>|<w:br\s*\/>/g, '\n')
        .replace(/<w:tab\s*\/>/g, ' ')
        .replace(/<[^<>]*>/g, '')
        .replace(/&(lt|gt|quot|apos|amp);/g, (_, name) => ({ lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' })[name as 'lt']);
}

/** The text of a CV; throws when there is none to read (scanned pages are not supported). */
export async function cvText(content: Buffer, type: string): Promise<string> {
    let raw: string;
    if (type === DOCX) raw = docxText(content);
    else {
        const document = await getDocumentProxy(new Uint8Array(content));
        // shortcut: parsed in the request process; move to a worker if a hostile PDF ever stalls it.
        if (document.numPages > 50) throw new Error('The PDF has too many pages.');
        raw = (await extractText(document, { mergePages: false })).text.join('\n\n');
    }
    const text = normalizeText(raw);
    if (!text) throw new Error('No selectable text found (scanned images are not supported).');
    return text;
}
