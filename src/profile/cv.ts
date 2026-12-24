import { Worker } from 'node:worker_threads';

export const PDF = 'application/pdf';
export const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

/** The type the bytes say they are, never the one the browser claims. */
export function cvType(content: Buffer, name: string): string | null {
    if (content.subarray(0, 5).toString('latin1') === '%PDF-') return /\.pdf$/i.test(name) ? PDF : null;
    return content.subarray(0, 4).toString('latin1') === 'PK\x03\x04' && /\.docx$/i.test(name) ? DOCX : null;
}

export const normalizeText = (text: string) =>
    text.replace(/[^\P{C}\n\t]/gu, '').replace(/[ \t]+/g, ' ').replace(/\n[ \n]*\n/g, '\n\n').trim().slice(0, 100_000);

const WORKER = new URL(import.meta.url.endsWith('.ts') ? './cv-worker.ts' : './cv-worker.js', import.meta.url);

function read(content: Buffer, type: string, { timeoutMs, maxGrowthBytes }: Limits): Promise<string> {
    return new Promise((done, fail) => {
        const worker = new Worker(WORKER, { workerData: { content: new Uint8Array(content), pdf: type === PDF }, resourceLimits: { maxOldGenerationSizeMb: 256 } });
        const start = process.memoryUsage.rss();
        const stop = (problem: string) => {
            fail(new Error(problem));
            void worker.terminate();
        };
        const timer = setTimeout(() => stop('The file took too long to read.'), timeoutMs);
        // The heap limit does not cover the buffers that hold inflated streams.
        const memory = setInterval(() => process.memoryUsage.rss() - start > maxGrowthBytes && stop('The file needs too much memory to read.'), 50);
        worker.once('message', (answer: { text?: string; error?: string }) => (answer.error === undefined ? done(answer.text!) : fail(new Error(answer.error))));
        worker.once('error', fail);
        worker.once('exit', () => {
            clearTimeout(timer);
            clearInterval(memory);
            fail(new Error('The file could not be read.'));
        });
    });
}

interface Limits {
    timeoutMs: number;
    maxGrowthBytes: number;
}
let queue: Promise<unknown> = Promise.resolve();

/** The text of a CV; throws when there is none to read (scanned pages are not supported). One file at a time. */
export async function cvText(content: Buffer, type: string, limits: Limits = { timeoutMs: 15_000, maxGrowthBytes: 256 * 1024 * 1024 }): Promise<string> {
    const turn = queue.then(() => read(content, type, limits));
    queue = turn.catch(() => {});
    const text = normalizeText(await turn);
    if (!text) throw new Error('No selectable text found (scanned images are not supported).');
    return text;
}
