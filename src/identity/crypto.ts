import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

// One key per purpose, all derived from APP_KEY.
const key = (purpose: string) => createHmac('sha256', process.env.APP_KEY!).update(purpose).digest();

export function encryptBytes(plain: Buffer): Buffer {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key('encrypt'), iv);
    const data = Buffer.concat([cipher.update(plain), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), data]);
}

export function decryptBytes(raw: Uint8Array): Buffer {
    const decipher = createDecipheriv('aes-256-gcm', key('encrypt'), raw.subarray(0, 12), { authTagLength: 16 });
    decipher.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]);
}

export const encrypt = (plain: string): string => encryptBytes(Buffer.from(plain, 'utf8')).toString('base64');
export const decrypt = (payload: string): string => decryptBytes(Buffer.from(payload, 'base64')).toString('utf8');

export const safeEqual = (a: string, b: string): boolean => {
    const [left, right] = [Buffer.from(a), Buffer.from(b)];
    return left.length === right.length && timingSafeEqual(left, right);
};

export const sha256 = (value: string): string => createHash('sha256').update(value).digest('hex');

const mac = (value: string) => createHmac('sha256', key('url')).update(value).digest('base64url');

/** Appends an expiry and a signature to a path, so the link cannot be altered. */
export function signPath(path: string, minutes: number): string {
    const unsigned = `${path}?expires=${Math.floor(Date.now() / 1000) + minutes * 60}`;
    return `${unsigned}&signature=${mac(unsigned)}`;
}

export function validSignature(originalUrl: string): boolean {
    const [unsigned, signature] = originalUrl.split('&signature=');
    if (!signature || !safeEqual(signature, mac(unsigned))) return false;
    const expires = Number(new URL(unsigned, 'http://localhost').searchParams.get('expires'));
    return expires > Date.now() / 1000;
}
