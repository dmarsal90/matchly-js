/** JSON that is safe inside a <script> element. */
export function scriptJson(value: unknown): string {
    return JSON.stringify(value).replace(/</g, '\\u003c');
}

export function renderRoot(page: unknown): string {
    return `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body><script data-page="app" type="application/json">${scriptJson(page)}</script><div id="app"></div></body></html>`;
}
