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
}

declare module 'express-session' {
    interface SessionData {
        inertia?: Flashed;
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

    redirect(res: Response, url: string): void {
        // 303 makes the browser follow with GET after PUT, PATCH and DELETE.
        res.redirect(303, url);
    }

    redirectBack(req: Request, res: Response, flashed: Flashed = {}): void {
        if (req.session) req.session.inertia = flashed;
        this.redirect(res, localPath(req.get('Referer')));
    }
}

/** Keeps only the path of the Referer, so it can never send someone to another site. */
function localPath(referer: string | undefined): string {
    if (!referer) return '/';
    const url = new URL(referer, 'http://localhost');
    const path = url.pathname + url.search;
    return path.startsWith('//') ? '/' : path;
}
