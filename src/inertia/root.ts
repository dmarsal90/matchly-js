import type { Request, Response } from 'express';
import { existsSync, readFileSync } from 'node:fs';
import { resolveLocale, trans } from '../shared/i18n.js';

const MANIFEST = 'public/build/.vite/manifest.json';

/** JSON that is safe inside a <script> element. */
export function scriptJson(value: unknown): string {
    return JSON.stringify(value).replace(/</g, '\\u003c');
}

const attr = (value: string) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export function readManifest(): string {
    return existsSync(MANIFEST) ? readFileSync(MANIFEST, 'utf8') : '{}';
}

function assetTags(): string {
    const manifest = JSON.parse(readManifest()) as Record<string, { file: string; css?: string[] }>;
    const app = manifest['resources/js/app.ts'];
    const styles = [...(app?.css ?? []), manifest['resources/css/app.css']?.file].filter(Boolean);
    return (
        styles.map((file) => `<link rel="stylesheet" href="/build/${file}">`).join('') +
        (app ? `<script type="module" src="/build/${app.file}"></script>` : '')
    );
}

export function renderRoot(page: unknown, req?: Request, res?: Response): string {
    if (!req || !res) return `<!DOCTYPE html><html><head></head><body>${body(page)}</body></html>`;

    const locale = resolveLocale(req);
    const appearance = ['light', 'dark'].includes(req.cookies?.appearance) ? (req.cookies.appearance as string) : 'system';
    const appUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    const url = attr(appUrl + req.path);
    const description = attr(trans(locale, 'meta.description', { app: 'Matchly' }));

    return `<!DOCTYPE html>
<html lang="${locale}"${appearance === 'dark' ? ' class="dark"' : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="application-name" content="Matchly">
<meta name="description" content="${description}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:url" content="${url}">
<meta property="og:description" content="${description}">
<meta name="twitter:card" content="summary_large_image">
<meta property="og:image" content="${attr(appUrl)}/og-image.png">
<meta property="og:site_name" content="Matchly">
<script nonce="${res.locals.nonce ?? ''}">if (${scriptJson(appearance)} === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches) document.documentElement.classList.add('dark');</script>
<style>html{background-color:#f7f8f5}html.dark{background-color:#111a17}</style>
<link rel="icon" href="/favicon.ico?v=4" sizes="any">
<link rel="icon" href="/favicon.svg?v=4" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png?v=4">
<link rel="manifest" href="/manifest.webmanifest">
<meta name="theme-color" content="#FAF8F6" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#292D32" media="(prefers-color-scheme: dark)">
${assetTags()}
<title>Matchly</title>
</head>
<body class="font-sans antialiased">${body(page)}</body>
</html>`;
}

const body = (page: unknown) => `<script data-page="app" type="application/json">${scriptJson(page)}</script><div id="app"></div>`;
