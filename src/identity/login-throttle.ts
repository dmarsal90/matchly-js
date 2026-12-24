const WINDOW_MS = 60_000;
const MAX_ATTEMPTS = 5;

// shortcut: counts live in memory, one instance only; move them to Postgres if the app ever runs on several.
const attempts = new Map<string, { count: number; resetAt: number }>();

/** Registers an attempt; returns the seconds to wait when over the limit, otherwise 0. */
export function hit(key: string, max = MAX_ATTEMPTS, now = Date.now()): number {
    for (const [other, entry] of attempts) if (entry.resetAt <= now) attempts.delete(other);
    const entry = attempts.get(key) ?? { count: 0, resetAt: now + WINDOW_MS };
    attempts.set(key, entry);
    entry.count++;
    return entry.count > max ? Math.ceil((entry.resetAt - now) / 1000) : 0;
}
