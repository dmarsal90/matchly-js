/** Searches a visitor keeps in their own browser; nothing here reaches the server until they save an alert. */
export const RECENT_KEY = 'guest:recent-searches';
const PENDING_KEY = 'guest:pending-search';
const MAX_RECENT = 5;
const PENDING_TTL = 24 * 60 * 60 * 1000;

export function addRecent(list: string[], query: string): string[] {
    const q = query.trim();
    if (!q) return list;
    const others = list.filter(
        (item) => item.toLowerCase() !== q.toLowerCase(),
    );

    return [q, ...others].slice(0, MAX_RECENT);
}

export function rememberPending(filters: Record<string, string>): void {
    try {
        localStorage.setItem(
            PENDING_KEY,
            JSON.stringify({ filters, at: Date.now() }),
        );
    } catch {
        // Storage blocked or full: sign-up still works, the search is just not restored.
    }
}

/** The search to restore after sign-up, or null when there is none, it expired or it is unreadable. */
export function readPending(): Record<string, string> | null {
    try {
        const { filters, at } = JSON.parse(
            localStorage.getItem(PENDING_KEY) ?? 'null',
        );
        const valid =
            Date.now() - at < PENDING_TTL &&
            Object.values(filters).every((value) => typeof value === 'string');

        return valid ? filters : null;
    } catch {
        return null;
    }
}

export function forgetPending(): void {
    try {
        localStorage.removeItem(PENDING_KEY);
    } catch {
        // Nothing to clean up when storage is blocked.
    }
}
