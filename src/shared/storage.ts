import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

/**
 * Private files (already encrypted by the caller): a Supabase Storage bucket when SUPABASE_URL
 * is set, a local folder otherwise. Keys are made by the server, never taken from a request.
 */
const bucket = () => {
    const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: key, SUPABASE_BUCKET: name } = process.env;
    return url && key ? { base: `${url.replace(/\/+$/, '')}/storage/v1/object/${name || 'cvs'}`, key } : null;
};

const local = (path: string) => resolve(process.env.STORAGE_DIR || 'storage', path);

async function call(method: string, url: string, key: string, body?: Uint8Array<ArrayBuffer>) {
    const res = await fetch(url, {
        method,
        body,
        headers: { apikey: key, ...(body && { 'Content-Type': 'application/octet-stream' }) },
        signal: AbortSignal.timeout(30_000),
    });
    // Removing what is already gone is not a failure.
    if (!res.ok && !(method === 'DELETE' && res.status === 404)) throw new Error(`Storage ${method} failed with ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return res;
}

export const files = {
    async put(path: string, content: Buffer): Promise<void> {
        const remote = bucket();
        if (remote) return void (await call('POST', `${remote.base}/${path}`, remote.key, new Uint8Array(content)));
        await mkdir(dirname(local(path)), { recursive: true });
        await writeFile(local(path), content, { mode: 0o600 });
    },
    async get(path: string): Promise<Buffer> {
        const remote = bucket();
        if (!remote) return readFile(local(path));
        return Buffer.from(await (await call('GET', `${remote.base}/${path}`, remote.key)).arrayBuffer());
    },
    async remove(paths: string[]): Promise<void> {
        const remote = bucket();
        for (const path of paths) {
            if (remote) await call('DELETE', `${remote.base}/${path}`, remote.key);
            else await rm(local(path), { force: true });
        }
    },
};
