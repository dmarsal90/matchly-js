import type { Request, Response } from 'express';
import { renderRoot } from './root.js';

export interface Page {
    component: string;
    props: Record<string, unknown>;
    url: string;
    version: string;
    flash: Record<string, unknown>;
}

interface Flashed {
    errors?: Record<string, string>;
    flash?: Record<string, unknown>;
    status?: string;
}

declare module 'express-session' {
    interface SessionData {
        inertia?: Flashed;
        userId?: number;
        version?: number;
        locale?: string;
        intended?: string;
        passwordConfirmedAt?: number;
        twoFactorLogin?: { userId: number; version: number; remember: boolean; expires: number };
        webauthn?: string;
        shareUrl?: string;
        extensionToken?: string;
        oauth?: { provider: string; state: string; verifier: string; return?: string };
    }
}

export interface InertiaOptions {
    version: () => string;
    root?: (page: Page, req: Request, res: Response) => string;
}

type Share = (req: Request) => Record<string, unknown> | Promise<Record<string, unknown>>;

/** Server side of the Inertia v3 protocol, limited to what the copied views use. */
export class InertiaService {
    private readonly shares: Share[] = [];

    constructor(private readonly options: InertiaOptions) {}

    get version(): string {
        return this.options.version();
    }

    share(share: Share): void {
        this.shares.push(share);
    }

    async render(req: Request, res: Response, component: string, props: Record<string, unknown>): Promise<void> {
        const version = this.version;
        const isVisit = req.get('X-Inertia') === 'true';
        res.vary('X-Inertia');

        // Stale assets: reload the page, keeping the flashed data for that visit.
        if (isVisit && req.method === 'GET' && (req.get('X-Inertia-Version') ?? '') !== version) {
            res.status(409).set('X-Inertia-Location', req.originalUrl).end();
            return;
        }

        const flashed = req.session?.inertia ?? {};
        if (req.session) delete req.session.inertia;

        let all: Record<string, unknown> = {};
        for (const share of this.shares) Object.assign(all, await share(req));
        const errors = flashed.errors ?? {};
        const bag = req.get('X-Inertia-Error-Bag');
        all = { ...all, ...props, errors: bag && Object.keys(errors).length ? { [bag]: errors } : errors };

        const partial = req.get('X-Inertia-Partial-Component') === component;
        const list = (header: string) => (req.get(header) ?? '').split(',').filter(Boolean);
        const only = partial ? list('X-Inertia-Partial-Data') : [];
        const except = partial ? list('X-Inertia-Partial-Except') : [];

        const resolved: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(all)) {
            if (key !== 'errors' && ((only.length && !only.includes(key)) || except.includes(key))) continue;
            resolved[key] = typeof value === 'function' ? await value() : value;
        }

        const page: Page = { component, props: resolved, url: req.originalUrl, version, flash: flashed.flash ?? {} };

        if (isVisit) {
            res.set('X-Inertia', 'true').json(page);
            return;
        }

        res.type('html').send((this.options.root ?? renderRoot)(page, req, res));
    }

    /**
     * The session is stored before the redirect leaves: express-session sends the headers first and the
     * browser follows them at once, so the next request could read a session that is not there yet.
     */
    async redirect(res: Response, url: string): Promise<void> {
        const { session } = res.req;
        // An untouched session is not stored, so anonymous visits leave no rows behind.
        if (session && Object.keys(session).some((key) => key !== 'cookie')) {
            await new Promise<void>((done, fail) => session.save((error) => (error ? fail(error) : done())));
        }
        // 303 makes the browser follow with GET after PUT, PATCH and DELETE.
        res.redirect(303, url);
    }

    redirectBack(req: Request, res: Response, flashed: Flashed = {}): Promise<void> {
        if (req.session) req.session.inertia = flashed;
        return this.redirect(res, localPath(req.get('Referer')));
    }
}

/** Keeps only the path of the Referer, so it can never send someone to another site. */
function localPath(referer: string | undefined): string {
    if (!referer || !URL.canParse(referer, 'http://localhost')) return '/';
    const url = new URL(referer, 'http://localhost');
    const path = url.pathname + url.search;
    return path.startsWith('//') ? '/' : path;
}
