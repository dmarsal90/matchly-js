const RETRY = new Set([408, 425, 429, 500, 502, 503, 504]);

export interface RequestOptions {
    query?: Record<string, string | number | null | undefined>;
    headers?: Record<string, string>;
    body?: BodyInit;
    accept?: string;
}

/** Requests of one source: spaced to its rate, retried when the failure may pass. */
export class Http {
    private next = 0;

    constructor(
        private readonly perMinute: number,
        private readonly tries = 3,
        private readonly send: typeof fetch = fetch,
        private readonly sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms)),
    ) {}

    async text(url: string, { query = {}, headers = {}, body, accept = 'application/json' }: RequestOptions = {}): Promise<string> {
        const target = new URL(url);
        for (const [key, value] of Object.entries(query)) if (value !== null && value !== undefined && value !== '') target.searchParams.set(key, String(value));
        // Query strings carry API keys, so errors name the host and path only.
        const where = `${target.host}${target.pathname.startsWith('/api/') && target.host === 'jooble.org' ? '/api/…' : target.pathname}`;

        for (let attempt = 1; ; attempt++) {
            const wait = this.next - Date.now();
            if (wait > 0) await this.sleep(wait);
            this.next = Date.now() + 60_000 / this.perMinute;
            let status: number;
            try {
                const response = await this.send(target, {
                    method: body ? 'POST' : 'GET',
                    body,
                    headers: { 'User-Agent': `Matchly/1.0 (+${process.env.APP_URL ?? 'http://localhost'})`, Accept: accept, ...headers },
                    signal: AbortSignal.timeout(20_000),
                });
                if (response.ok) return await response.text();
                status = response.status;
            } catch {
                status = 0;
            }
            if (attempt >= this.tries || (status !== 0 && !RETRY.has(status))) throw new Error(`Request to ${where} failed (${status || 'no response'})`);
            await this.sleep(500 * 2 ** (attempt - 1));
        }
    }

    async json(url: string, options?: RequestOptions): Promise<unknown> {
        const text = await this.text(url, options);
        try {
            const data: unknown = JSON.parse(text);
            if (data !== null && typeof data === 'object') return data;
        } catch {
            // Reported below.
        }
        throw new Error(`${new URL(url).host} did not answer with JSON`);
    }
}
