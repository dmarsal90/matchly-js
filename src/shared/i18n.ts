import type { Request } from 'express';
import { existsSync, readFileSync } from 'node:fs';

export const locales = ['es', 'en', 'fr', 'de', 'it', 'pt'] as const;
export type Locale = (typeof locales)[number];

const isLocale = (value: unknown): value is Locale => locales.includes(value as Locale);

// The sentence-keyed files only exist for the languages other than English.
const read = (path: string): Record<string, string> => (existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as Record<string, string>) : {});

const messages = Object.fromEntries(
    locales.map((locale) => [locale, ({ ...read(`lang/${locale}.json`), ...read(`lang/php_${locale}.json`) })]),
) as Record<Locale, Record<string, string>>;

export function trans(locale: Locale, key: string, params: Record<string, string | number> = {}): string {
    let text = messages[locale][key] ?? messages.en[key] ?? key;
    for (const [name, value] of Object.entries(params)) text = text.replaceAll(`:${name}`, () => String(value));
    return text;
}

/** "one|many" messages; every language here splits them the same way. */
export function transChoice(locale: Locale, key: string, count: number, params: Record<string, string> = {}): string {
    // Parameters go in after splitting: a company or alert name may carry a "|".
    const forms = trans(locale, key).split('|');
    // Some carry a "{1}" or "[2,*]" marker.
    let text = (count === 1 ? forms[0] : forms[forms.length - 1]).replace(/^(\{\d+\}|\[[^\]]*\])\s*/, '');
    for (const [name, value] of Object.entries({ count: String(count), ...params })) text = text.replaceAll(`:${name}`, () => value);
    return text;
}

export function resolveLocale(req: Request): Locale {
    const preferred = req.acceptsLanguages(...locales);
    const candidates = [req.user?.locale, req.session?.locale, preferred];
    return candidates.find(isLocale) ?? (isLocale(process.env.APP_LOCALE) ? process.env.APP_LOCALE : 'es');
}

export { isLocale };
