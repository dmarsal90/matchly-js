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

function run<T>(content: Buffer, kind: 'pdf' | 'docx' | 'linkedin', { timeoutMs, maxGrowthBytes }: Limits): Promise<T> {
    return new Promise((done, fail) => {
        const worker = new Worker(WORKER, { workerData: { content: new Uint8Array(content), kind }, resourceLimits: { maxOldGenerationSizeMb: 256 } });
        const start = process.memoryUsage.rss();
        const stop = (problem: string) => {
            fail(new Error(problem));
            void worker.terminate();
        };
        const timer = setTimeout(() => stop('The file took too long to read.'), timeoutMs);
        // The heap limit does not cover the buffers that hold inflated streams.
        const memory = setInterval(() => process.memoryUsage.rss() - start > maxGrowthBytes && stop('The file needs too much memory to read.'), 50);
        worker.once('message', (answer: { result?: T; error?: string }) => (answer.error === undefined ? done(answer.result!) : fail(new Error(answer.error))));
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
const LIMITS: Limits = { timeoutMs: 15_000, maxGrowthBytes: 256 * 1024 * 1024 };
let queue: Promise<unknown> = Promise.resolve();

/** Runs one hostile-file reader at a time, in its own thread. */
export function readFile<T>(content: Buffer, kind: 'pdf' | 'docx' | 'linkedin', limits: Limits = LIMITS): Promise<T> {
    const turn = queue.then(() => run<T>(content, kind, limits));
    queue = turn.catch(() => {});
    return turn;
}

/** The text of a CV; throws when there is none to read (scanned pages are not supported). */
export async function cvText(content: Buffer, type: string, limits?: Limits): Promise<string> {
    const text = normalizeText(await readFile<string>(content, type === PDF ? 'pdf' : 'docx', limits));
    if (!text) throw new Error('No selectable text found (scanned images are not supported).');
    return text;
}
