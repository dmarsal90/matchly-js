export function parsePage(raw: unknown): number {
    return typeof raw === 'string' && /^[1-9]\d{0,6}$/.test(raw) ? Number(raw) : 1;
}

/** The shape the Vue views read. */
export function paginate<T>(rows: T[], total: number, page: number, perPage: number) {
    const from = rows.length ? (page - 1) * perPage + 1 : null;
    return {
        data: rows,
        meta: {
            current_page: page,
            last_page: Math.max(1, Math.ceil(total / perPage)),
            per_page: perPage,
            total,
            from,
            to: from === null ? null : from + rows.length - 1,
        },
    };
}
