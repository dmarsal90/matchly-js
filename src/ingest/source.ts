import type { Draft } from './draft.js';
import type { Http } from './http.js';

export interface Raw {
    id: string;
    data: unknown;
}

export interface Company {
    id: number;
    identifier: string;
    name: string;
}

export interface Context {
    http: Http;
    env: NodeJS.ProcessEnv;
    maxAgeDays: number;
    /** Collects parts of a source that failed while the rest went on. */
    failures: string[];
    companies: (platform: string) => Promise<Company[]>;
    companyDone: (id: number, jobs: number, error: string | null) => Promise<void>;
}

export interface Source {
    key: string;
    name: string;
    homepage: string;
    terms?: string;
    /** Employer boards do not ask to be credited. */
    attribution?: boolean;
    /** Minutes between runs. */
    interval: number;
    /** Requests per minute. */
    rate: number;
    /** Variables the source cannot work without. */
    needs?: string[];
    monthlyLimit?: number;
    /** A search returns a sample, so what it omits is not gone. */
    sample?: boolean;
    fetch(context: Context): AsyncIterable<Raw>;
    normalize(data: unknown, id: string): Draft | null;
}
