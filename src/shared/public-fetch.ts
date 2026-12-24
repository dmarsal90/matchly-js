// Fetches a page somebody else chose: every hop is checked and the connection goes to the checked address.
import { request as http, type IncomingMessage } from 'node:http';
import { request as https } from 'node:https';
import { publicTarget, resolvePublic } from './public-url.js';

const MAX_BYTES = 400_000;
export const AGENT = 'MatchlyBot';

export interface Page {
    url: string;
    body: string;
}

function open(url: URL, address: { address: string; family: number }, signal: AbortSignal): Promise<IncomingMessage> {
    return new Promise((done, fail) => {
        const send = url.protocol === 'https:' ? https : http;
        send(url, {
            signal,
            agent: false,
            headers: { 'User-Agent': `${AGENT}/1.0 (+${process.env.APP_URL ?? 'http://localhost'})`, Accept: 'text/html,text/plain;q=0.9', 'Accept-Encoding': 'identity' },
            lookup: (_host, options, callback) => (options.all ? callback(null, [address]) : callback(null, address.address, address.family)),
        }, done)
            // Without this a "101 Switching Protocols" answer settles nothing.
            .on('upgrade', (_response, socket) => {
                socket.destroy();
                fail(new Error('Unexpected protocol switch'));
            })
            .on('error', fail)
            .end();
    });
}

/** The text of a public page, or null when it cannot be had. At most three redirects. */
export async function fetchPage(address: string): Promise<Page | null> {
    let current = address;
    try {
        const signal = AbortSignal.timeout(6000);
        for (let hop = 0; hop <= 3; hop++) {
            const url = publicTarget(current);
            if (!url) return null;
            const response = await open(url, await resolvePublic(url.hostname.replace(/^\[|\]$/g, '')), signal);
            const status = response.statusCode ?? 0;
            const type = String(response.headers['content-type'] ?? '').toLowerCase();
            if (status >= 300 && status < 400 && response.headers.location) {
                response.destroy();
                current = new URL(response.headers.location, url).href;
                continue;
            }
            if (status !== 200 || (type && !type.includes('text/')) || (response.headers['content-encoding'] ?? 'identity') !== 'identity') {
                response.destroy();
                return null;
            }
            const chunks: Buffer[] = [];
            let size = 0;
            for await (const chunk of response as AsyncIterable<Buffer>) {
                chunks.push(chunk);
                if ((size += chunk.length) >= MAX_BYTES) break;
            }
            return { url: current, body: Buffer.concat(chunks).subarray(0, MAX_BYTES).toString('utf8') };
        }
    } catch {
        // Unreachable, too slow or not public: all the same to the caller.
    }
    return null;
}
