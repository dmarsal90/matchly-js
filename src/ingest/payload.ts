/** Safe reads over untrusted JSON; paths use dots, as in `a.0.b`. */
export function payload(data: unknown) {
    const get = (path: string): unknown =>
        path.split('.').reduce<unknown>((value, key) => (value !== null && typeof value === 'object' && Object.hasOwn(value, key) ? (value as Record<string, unknown>)[key] : null), data);
    const string = (path: string): string | null => {
        const value = get(path);
        return typeof value === 'string' || typeof value === 'number' ? String(value).trim() || null : null;
    };
    const array = (path: string): unknown[] => {
        const value = get(path);
        return Array.isArray(value) ? value : value !== null && typeof value === 'object' ? Object.values(value) : [];
    };
    return {
        get,
        string,
        array,
        number(path: string): number | null {
            const value = get(path);
            const number = typeof value === 'number' || (typeof value === 'string' && value.trim() !== '') ? Number(value) : NaN;
            return Number.isFinite(number) ? number : null;
        },
        bool(path: string): boolean | null {
            const value = get(path);
            if (value === true || value === 1 || value === '1' || value === 'true') return true;
            return value === false || value === 0 || value === '0' || value === 'false' ? false : null;
        },
        strings(path: string): string[] {
            const raw = get(path);
            const values = typeof raw === 'string' ? raw.split(/[,;]/) : array(path);
            return [...new Set(values.filter((v) => typeof v === 'string' || typeof v === 'number').map((v) => String(v).trim()).filter(Boolean))];
        },
        date(path: string): Date | null {
            const value = get(path);
            let date: Date;
            if (typeof value === 'number' || (typeof value === 'string' && /^\d+$/.test(value))) {
                const epoch = Number(value);
                date = new Date(epoch > 100_000_000_000 ? epoch : epoch * 1000);
            } else if (typeof value === 'string' && value.trim()) {
                // Without a zone the sources mean UTC.
                const text = value.trim();
                date = new Date(/^\d{4}-\d\d-\d\d[T ]\d\d:\d\d(:\d\d(\.\d+)?)?$/.test(text) ? `${text.replace(' ', 'T')}Z` : text);
            } else return null;
            return Number.isNaN(date.getTime()) || date.getUTCFullYear() < 2000 || date.getUTCFullYear() > 2100 ? null : date;
        },
    };
}
