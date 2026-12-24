import type { Request, Response } from 'express';
import type { InertiaService } from '../inertia/inertia.service.js';
import { type Locale, resolveLocale, trans } from '../shared/i18n.js';
import type { PrismaService } from '../shared/prisma.service.js';
import { wantsJson } from './guards.js';
import { hit } from './login-throttle.js';

export type Body = Record<string, unknown> | undefined;
export type Errors = Record<string, string>;

export const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');
export const email = (value: unknown): string => text(value).toLowerCase();

export const required = (locale: Locale, field: string) => trans(locale, 'validation.required', { attribute: field });

/** Validation errors: back to the form, or as JSON for the callers that are not an Inertia form. */
export function invalid(inertia: InertiaService, req: Request, res: Response, errors: Errors) {
    if (wantsJson(req)) return res.status(422).json({ message: Object.values(errors)[0], errors });
    return inertia.redirectBack(req, res, { errors });
}

export const toast = (req: Request, key: string, type = 'success') => ({ toast: { type, message: trans(resolveLocale(req), key) } });

/** Counts an attempt and, when there are too many, answers and returns true. */
export async function throttled(inertia: InertiaService, req: Request, res: Response, key: string, max: number, field: string, windowMs = 60_000) {
    const seconds = hit(key, max, windowMs);
    if (!seconds) return false;
    const message = trans(resolveLocale(req), 'auth.throttle', { seconds });
    if (wantsJson(req)) res.status(429).json({ message });
    else await inertia.redirectBack(req, res, { errors: { [field]: message } });
    return true;
}

export async function profileErrors(prisma: PrismaService, locale: Locale, name: string, address: string, userId?: number): Promise<Errors> {
    const errors: Errors = {};
    if (!name) errors.name = required(locale, 'name');
    else if (name.length > 255) errors.name = trans(locale, 'validation.max.string', { attribute: 'name', max: 255 });
    if (!address) errors.email = required(locale, 'email');
    else if (address.length > 255 || !/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(address)) errors.email = trans(locale, 'validation.email', { attribute: 'email' });
    else if (await prisma.user.findFirst({ where: { email: address, NOT: { id: userId ?? 0 } } })) errors.email = trans(locale, 'validation.unique', { attribute: 'email' });
    return errors;
}
