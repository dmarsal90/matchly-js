import bcrypt from 'bcryptjs';
import { createHash } from 'node:crypto';
import { type Locale, trans } from '../shared/i18n.js';

const strict = () => process.env.NODE_ENV === 'production';

/** The browser's `passwordrules` attribute, as the views expect it. */
export const passwordRulesAttribute = () =>
    strict() ? 'minlength: 12; required: lower; required: upper; required: digit; required: [-().&@?\'#,/"+];' : 'minlength: 8;';

export const hashPassword = (password: string) => bcrypt.hash(password, 12);

// Compared against when there is no account or password, so every case takes the same time.
const NO_PASSWORD_HASH = bcrypt.hashSync('no-account', 12);

export async function checkPassword(password: unknown, hash: string | null | undefined): Promise<boolean> {
    const given = typeof password === 'string' && password.length <= 200 ? password : '';
    const matches = await bcrypt.compare(given, hash ?? NO_PASSWORD_HASH);
    return Boolean(hash) && matches;
}

/** Looks the password up in known leaks by hash prefix; when the service is down it lets it pass. */
async function leaked(password: string): Promise<boolean> {
    const hash = createHash('sha1').update(password).digest('hex').toUpperCase();
    try {
        const res = await fetch(`https://api.pwnedpasswords.com/range/${hash.slice(0, 5)}`, { headers: { 'Add-Padding': 'true' }, signal: AbortSignal.timeout(3000) });
        if (!res.ok) return false;
        return (await res.text()).split('\n').some((line) => {
            const [suffix, count] = line.trim().split(':');
            return suffix === hash.slice(5) && Number(count) > 0;
        });
    } catch {
        return false;
    }
}

/** The message for the first rule a new password breaks, or nothing when it is fine. */
export async function newPasswordError(locale: Locale, password: unknown, confirmation: unknown): Promise<string | undefined> {
    const error = (key: string, params: Record<string, string | number> = {}) => trans(locale, key, { attribute: 'password', ...params });
    if (typeof password !== 'string' || !password) return error('validation.required');
    const min = strict() ? 12 : 8;
    if (password.length < min) return error('validation.min.string', { min });
    // bcrypt ignores what comes after 72 bytes.
    if (Buffer.byteLength(password) > 72) return error('validation.max.string', { max: 72 });
    if (password !== confirmation) return error('validation.confirmed');
    if (!strict()) return undefined;
    if (!/\p{Ll}/u.test(password) || !/\p{Lu}/u.test(password)) return error('validation.password.mixed');
    if (!/\p{L}/u.test(password)) return error('validation.password.letters');
    if (!/\p{N}/u.test(password)) return error('validation.password.numbers');
    if (!/[\p{Z}\p{S}\p{P}]/u.test(password)) return error('validation.password.symbols');
    if (await leaked(password)) return error('validation.password.uncompromised');
    return undefined;
}
