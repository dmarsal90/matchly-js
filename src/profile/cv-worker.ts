// Runs in its own thread, so a hostile file can be cut off. Imports only packages and uses only
// erasable TypeScript: under the tests Node loads this file as it is.
import { parentPort, workerData } from 'node:worker_threads';
import { strFromU8, unzipSync } from 'fflate';
import { extractText, getDocumentProxy } from 'unpdf';

const MAX_UNZIPPED = 50 * 1024 * 1024;
const ENTITIES: Record<string, string> = { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' };

function docxText(content: Uint8Array): string {
    let entries = 0;
    let bodies = 0;
    let total = 0;
    const files = unzipSync(content, {
        filter(file) {
            total += file.originalSize;
            if (++entries > 2000 || total > MAX_UNZIPPED) throw new Error('DOCX archive is too large.');
            if (file.name !== 'word/document.xml') return false;
            if (++bodies > 1) throw new Error('DOCX archive repeats its document body.');
            return true;
        },
    });
    const xml = files['word/document.xml'];
    if (!xml) throw new Error('DOCX archive has no document body.');
    return strFromU8(xml)
        .replace(/<\/w:p>|<w:br\s*\/>/g, '\n')
        .replace(/<w:tab\s*\/>/g, ' ')
        .replace(/<[^<>]*>/g, '')
        .replace(/&(?:#(\d{1,7})|#x([0-9a-fA-F]{1,6})|(lt|gt|quot|apos|amp));/g, (whole, decimal, hex, name) => {
            if (name) return ENTITIES[name];
            const point = decimal ? Number(decimal) : parseInt(hex, 16);
            return point <= 0x10ffff ? String.fromCodePoint(point) : whole;
        });
}

async function pdfText(content: Uint8Array): Promise<string> {
    const document = await getDocumentProxy(content);
    if (document.numPages > 50) throw new Error('The PDF has too many pages.');
    return (await extractText(document, { mergePages: false })).text.join('\n\n');
}

const { content, pdf } = workerData as { content: Uint8Array; pdf: boolean };
try {
    parentPort!.postMessage({ text: (pdf ? await pdfText(content) : docxText(content)).slice(0, 200_000) });
} catch (error) {
    parentPort!.postMessage({ error: (error as Error).message });
}
