import { createHash, randomBytes } from 'node:crypto';

export interface Identity {
    id: string;
    email: string | null;
    /** Whether the provider confirms that the address belongs to this person. */
    verified: boolean;
    name: string;
    nickname: string | null;
    token: string;
    refreshToken: string | null;
    expiresAt: Date | null;
}

const providers = {
    google: { authorize: 'https://accounts.google.com/o/oauth2/v2/auth', token: 'https://oauth2.googleapis.com/token', scope: 'openid email profile' },
    github: { authorize: 'https://github.com/login/oauth/authorize', token: 'https://github.com/login/oauth/access_token', scope: 'read:user user:email' },
};

export type Provider = keyof typeof providers;

const credentials = (provider: Provider) => ({
    id: process.env[`${provider.toUpperCase()}_CLIENT_ID`],
    secret: process.env[`${provider.toUpperCase()}_CLIENT_SECRET`],
});

export const isProvider = (value: string): value is Provider => Object.hasOwn(providers, value);
export const configured = (provider: Provider) => Boolean(credentials(provider).id && credentials(provider).secret);
export const enabledProviders = () => (Object.keys(providers) as Provider[]).filter(configured);
const redirectUri = (provider: Provider) => `${process.env.APP_URL}/auth/${provider}/callback`;

/** The address to send the person to, with the secrets that must come back with them. */
export function authorization(provider: Provider) {
    const state = randomBytes(24).toString('base64url');
    const verifier = randomBytes(32).toString('base64url');
    const url = new URL(providers[provider].authorize);
    url.search = new URLSearchParams({
        client_id: credentials(provider).id!,
        redirect_uri: redirectUri(provider),
        response_type: 'code',
        scope: providers[provider].scope,
        state,
        code_challenge: createHash('sha256').update(verifier).digest('base64url'),
        code_challenge_method: 'S256',
    }).toString();
    return { url: url.toString(), state, verifier };
}

async function getJson<T>(url: string, init: RequestInit): Promise<T> {
    const res = await fetch(url, { ...init, signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(`OAuth ${res.status}`);
    return (await res.json()) as T;
}

/** Trades the code for a token and asks the provider who the person is. */
export async function fetchIdentity(provider: Provider, code: string, verifier: string): Promise<Identity> {
    const grant = await getJson<{ access_token?: string; refresh_token?: string; expires_in?: number }>(providers[provider].token, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: new URLSearchParams({
            grant_type: 'authorization_code',
            client_id: credentials(provider).id!,
            client_secret: credentials(provider).secret!,
            redirect_uri: redirectUri(provider),
            code,
            code_verifier: verifier,
        }),
    });
    if (!grant.access_token) throw new Error('OAuth sin token');
    const tokens = { token: grant.access_token, refreshToken: grant.refresh_token ?? null, expiresAt: grant.expires_in ? new Date(Date.now() + grant.expires_in * 1000) : null };
    const headers = { Authorization: `Bearer ${grant.access_token}`, Accept: 'application/json', 'User-Agent': 'Matchly' };

    if (provider === 'google') {
        const user = await getJson<{ sub: string; email?: string; email_verified?: boolean; name?: string }>('https://openidconnect.googleapis.com/v1/userinfo', { headers });
        return { id: user.sub, email: user.email?.toLowerCase() ?? null, verified: user.email_verified === true, name: user.name ?? '', nickname: null, ...tokens };
    }

    const user = await getJson<{ id: number; login: string; name: string | null }>('https://api.github.com/user', { headers });
    const emails = await getJson<{ email: string; primary: boolean; verified: boolean }[]>('https://api.github.com/user/emails', { headers });
    const primary = emails.find((entry) => entry.primary && entry.verified);
    return { id: String(user.id), email: primary?.email.toLowerCase() ?? null, verified: Boolean(primary), name: user.name ?? user.login, nickname: user.login, ...tokens };
}
