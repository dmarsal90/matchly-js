import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { publicTarget, resolvePublic } from '../shared/public-url.js';

// Boards that send removed postings somewhere else instead of answering 404.
const CLOSED = [/[?&]error=true\b/, /jobs\.lever\.co\/[^/]+\/?$/, /\/404\b/, /job-not-found|posting-not-found|position-filled/i];

export interface Answer {
    status: number;
    location?: string;
}

/** Headers only, connected to an address that was checked, so DNS cannot change it in between. */
export async function ask(url: URL, method: 'HEAD' | 'GET'): Promise<Answer> {
    const host = url.hostname.replace(/^\[|\]$/g, '');
    const pinned = await resolvePublic(host);
    const send = url.protocol === 'https:' ? httpsRequest : httpRequest;
    return new Promise((done, fail) => {
        const req = send(
            url,
            {
                method,
                headers: { 'User-Agent': `Matchly/1.0 (+${process.env.APP_URL ?? 'http://localhost'})` },
                signal: AbortSignal.timeout(15_000),
                lookup: (_host, options, callback) => (options.all ? (callback as (e: null, a: unknown[]) => void)(null, [pinned]) : callback(null, pinned.address, pinned.family)),
            },
            (res) => {
                done({ status: res.statusCode ?? 0, location: res.headers.location });
                res.destroy();
            },
        );
        req.on('error', fail);
        req.end();
    });
}

async function follow(url: string, method: 'HEAD' | 'GET', send: typeof ask) {
    let current = url;
    for (let hop = 0; hop <= 5; hop++) {
        const target = publicTarget(current);
        if (!target) throw new Error('Unsafe address');
        const answer = await send(target, method);
        if (answer.status < 300 || answer.status >= 400 || !answer.location) return { status: answer.status, url: current };
        current = new URL(answer.location, current).toString();
    }
    throw new Error('Too many redirects');
}

/** True only when the site clearly says the posting is gone; any doubt keeps it. */
export async function isDead(url: string, send = ask): Promise<boolean> {
    try {
        let answer = await follow(url, 'HEAD', send);
        if ([403, 404, 405, 410, 501].includes(answer.status)) answer = await follow(url, 'GET', send);
        if (answer.status === 404 || answer.status === 410) return true;
        return answer.url !== url && answer.status >= 200 && answer.status < 300 && CLOSED.some((pattern) => pattern.test(answer.url));
    } catch {
        return false;
    }
}
