// What the routes that write documents share.
import type { Request, Response } from 'express';
import { invalid } from '../identity/forms.js';
import { hit } from '../identity/login-throttle.js';
import { grantConsent } from '../identity/privacy.js';
import type { InertiaService } from '../inertia/inertia.service.js';
import { resolveLocale, trans } from '../shared/i18n.js';
import type { PrismaService } from '../shared/prisma.service.js';

export const idOf = (raw: string) => (/^\d{1,9}$/.test(raw) ? Number(raw) : 0);
export const ticked = (value: unknown) => [true, 1, '1', 'on'].includes(value as boolean);
export const aiConsented = async (prisma: PrismaService, userId: number) => (await prisma.consent.count({ where: { userId, purpose: 'ai_processing', revokedAt: null } })) > 0;

/** True when the answer was already sent. The pages show no field for this, so it is a toast. */
export async function limited(inertia: InertiaService, req: Request, res: Response, key: string, max: number, windowMs: number): Promise<boolean> {
    const seconds = hit(key, max, windowMs);
    if (!seconds) return false;
    const message = trans(resolveLocale(req), 'auth.throttle', { seconds });
    // The error keeps the page from taking it for a success.
    await inertia.redirectBack(req, res, { flash: { toast: { type: 'error', message } }, errors: { limit: message } });
    return true;
}

/** One shared allowance for everything that writes documents. */
export const busy = (inertia: InertiaService, req: Request, res: Response) => limited(inertia, req, res, `quick-apply|${req.user!.id}`, 20, 3_600_000);

/** Whether the model was asked for, with the consent the box gives; null when the answer was already sent. */
export async function wantsAi(prisma: PrismaService, inertia: InertiaService, body: unknown, req: Request, res: Response): Promise<boolean | null> {
    const asked = (body ?? {}) as { use_ai?: unknown; ai_consent?: unknown };
    if (!ticked(asked.use_ai)) return false;
    const userId = req.user!.id;
    if (!(await aiConsented(prisma, userId))) {
        if (!ticked(asked.ai_consent)) {
            await invalid(inertia, req, res, { ai_consent: trans(resolveLocale(req), 'validation.accepted', { attribute: 'ai_consent' }) });
            return null;
        }
        await grantConsent(prisma, userId, 'ai_processing');
    }
    return true;
}
