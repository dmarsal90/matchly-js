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

/** The LinkedIn CSVs that are wanted, as text. Nothing else is inflated and nothing touches the disk. */
function linkedinFiles(content: Uint8Array) {
    const wanted = new Set(['profile', 'positions', 'education', 'skills', 'languages', 'certifications', 'projects']);
    const chosen = new Map<string, { name: string; bytes: number }>();
    const depth = (name: string) => name.split('/').length;
    let entries = 0;
    let total = 0;
    let skipped = 0;
    unzipSync(content, {
        filter(file) {
            total += file.originalSize;
            if (++entries > 10_000 || total > MAX_UNZIPPED) throw new Error('unsafe_archive');
            const key = /(?:^|\/)([^/]+)\.csv$/i.exec(file.name)?.[1].toLowerCase();
            if (!key || !wanted.has(key)) {
                skipped++;
                return false;
            }
            const current = chosen.get(key);
            // A stored entry yields its packed size, whatever it declares.
            if (!current || depth(file.name) < depth(current.name)) chosen.set(key, { name: file.name, bytes: Math.max(file.originalSize, file.size) });
            return false;
        },
    });
    // Parsed outside this thread, so what gets there must be small; real exports are far below this.
    if ([...chosen.values()].reduce((sum, file) => sum + file.bytes, 0) > 2 * 1024 * 1024) throw new Error('unsafe_archive');
    const names = new Set([...chosen.values()].map((file) => file.name));
    const inflated = unzipSync(content, { filter: (file) => names.delete(file.name) });
    const files: Record<string, string> = {};
    for (const [key, { name }] of chosen) files[key] = decode(inflated[name]);
    return { files, names: [...chosen.values()].map(({ name }) => name.split('/').pop()!), skipped };
}

function decode(bytes: Uint8Array): string {
    const bom = (bytes[0] << 8) | bytes[1];
    if (bom === 0xfffe || bom === 0xfeff) return new TextDecoder(bom === 0xfffe ? 'utf-16le' : 'utf-16be').decode(bytes);
    try {
        return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
        return new TextDecoder('windows-1252').decode(bytes);
    }
}

async function pdfText(content: Uint8Array): Promise<string> {
    const document = await getDocumentProxy(content);
    if (document.numPages > 50) throw new Error('The PDF has too many pages.');
    return (await extractText(document, { mergePages: false })).text.join('\n\n');
}

const { content, kind } = workerData as { content: Uint8Array; kind: 'pdf' | 'docx' | 'linkedin' };
try {
    const result = kind === 'linkedin' ? linkedinFiles(content) : (kind === 'pdf' ? await pdfText(content) : docxText(content)).slice(0, 200_000);
    parentPort!.postMessage({ result });
} catch (error) {
    parentPort!.postMessage({ error: (error as Error).message });
}
