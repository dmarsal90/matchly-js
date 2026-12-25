import { Body, Controller, Delete, Get, Patch, Put, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { InertiaService } from '../inertia/inertia.service.js';
import { resolveLocale, trans } from '../shared/i18n.js';
import { Mailer } from '../shared/mailer.js';
import { PrismaService } from '../shared/prisma.service.js';
import { sendVerification } from './emails.js';
import { type Body as Form, email, invalid, profileErrors, required, text, throttled, toast } from './forms.js';
import { Halt, PASSWORD_TIMEOUT_MS, PasswordConfirmed, SignedIn, Verified } from './guards.js';
import { checkPassword, passwordRulesAttribute } from './password.js';
import { deleteAccount, exportData, grantConsent, policyVersion, PURPOSES, revokeConsent } from './privacy.js';
import { destroy } from './session.js';

const ago = (date: Date, locale: string) => {
    const seconds = (date.getTime() - Date.now()) / 1000;
    const units = [['year', 31_536_000], ['month', 2_592_000], ['day', 86_400], ['hour', 3600], ['minute', 60]] as const;
    const [unit, size] = units.find(([, size]) => Math.abs(seconds) >= size) ?? (['second', 1] as const);
    return new Intl.RelativeTimeFormat(locale).format(Math.round(seconds / size), unit);
};

@Controller('settings')
@UseGuards(SignedIn)
export class SettingsController {
    constructor(
        private readonly inertia: InertiaService,
        private readonly prisma: PrismaService,
        private readonly mailer: Mailer,
    ) {}

    @Get()
    index(@Res() res: Response) {
        return this.inertia.redirect(res, '/settings/profile');
    }

    @Get('profile')
    profile(@Req() req: Request, @Res() res: Response) {
        return this.inertia.render(req, res, 'settings/Profile', { mustVerifyEmail: true, status: req.session.inertia?.status });
    }

    @Patch('profile')
    async updateProfile(@Body() body: Form, @Req() req: Request, @Res() res: Response) {
        const user = req.user!;
        const locale = resolveLocale(req);
        const name = text(body?.name);
        const address = email(body?.email);
        const errors = await profileErrors(this.prisma, locale, name, address, user.id);
        if (Object.keys(errors).length) return invalid(this.inertia, req, res, errors);

        const changed = address !== user.email;
        // A borrowed session must not be enough to take the account over.
        if (changed && user.emailVerifiedAt && user.password && Date.now() - (req.session.passwordConfirmedAt ?? 0) >= PASSWORD_TIMEOUT_MS) {
            req.session.intended = '/settings/profile';
            throw new Halt(423, '/user/confirm-password', 'Password confirmation required.');
        }
        if (changed && (await throttled(this.inertia, req, res, `verify|${user.id}`, 6, 'email'))) return;
        // A verified account keeps its address until the new one is proved; an unverified one (a typo) changes at once.
        const waits = changed && user.emailVerifiedAt !== null;
        // The user was read before the body arrived; a verification in between must not be written over.
        const { count } = await this.prisma.user.updateMany({
            where: { id: user.id, sessionVersion: user.sessionVersion, email: user.email, emailVerifiedAt: user.emailVerifiedAt, pendingEmail: user.pendingEmail },
            data: { name, email: waits ? user.email : address, pendingEmail: waits ? address : null },
        });
        if (count !== 1) return this.inertia.redirectBack(req, res, { flash: toast(req, 'http-statuses.409', 'error') });
        if (changed) {
            if (!waits) await this.prisma.passwordResetToken.deleteMany({ where: { email: user.email } });
            await sendVerification(this.mailer, locale, { id: user.id, email: address }).catch((error: unknown) => console.error(error));
        }
        req.session.inertia = { flash: toast(req, waits ? 'account.auth.verify.sent' : 'Profile updated.') };
        return this.inertia.redirect(res, '/settings/profile');
    }

    @Delete('profile')
    @UseGuards(Verified)
    async destroyProfile(@Body() body: Form, @Req() req: Request, @Res() res: Response) {
        const user = req.user!;
        const locale = resolveLocale(req);
        if (await throttled(this.inertia, req, res, `delete|${user.id}`, 6, 'password')) return;
        if (user.password) {
            if (!(await checkPassword(body?.password, user.password))) return invalid(this.inertia, req, res, { password: trans(locale, 'validation.current_password') });
        } else if (email(body?.email_confirmation) !== user.email) {
            return invalid(this.inertia, req, res, { email_confirmation: required(locale, 'email') });
        }
        await deleteAccount(this.prisma, user);
        await destroy(req);
        res.clearCookie('matchly_session');
        res.clearCookie('XSRF-TOKEN');
        return this.inertia.redirect(res, '/');
    }

    @Get('security')
    @UseGuards(Verified, PasswordConfirmed)
    async security(@Req() req: Request, @Res() res: Response) {
        const user = req.user!;
        const locale = resolveLocale(req);
        // A setup that was started and never confirmed is thrown away on the next fresh visit.
        if (user.twoFactorSecret && !user.twoFactorConfirmedAt && req.get('X-Inertia') !== 'true') {
            await this.prisma.user.update({ where: { id: user.id }, data: { twoFactorSecret: null, twoFactorRecoveryCodes: null } });
        }
        const passkeys = await this.prisma.passkey.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'desc' } });
        return this.inertia.render(req, res, 'settings/Security', {
            canManageTwoFactor: true,
            canManagePasskeys: true,
            twoFactorEnabled: user.twoFactorConfirmedAt !== null,
            requiresConfirmation: true,
            passkeys: passkeys.map((key) => ({
                id: key.id,
                name: key.name,
                authenticator: null,
                created_at_diff: ago(key.createdAt, locale),
                last_used_at_diff: key.lastUsedAt ? ago(key.lastUsedAt, locale) : null,
            })),
            passwordRules: passwordRulesAttribute(),
        });
    }

    @Get('appearance')
    @UseGuards(Verified)
    appearance(@Req() req: Request, @Res() res: Response) {
        return this.inertia.render(req, res, 'settings/Appearance', {});
    }

    @Get('privacy')
    @UseGuards(Verified)
    async privacy(@Req() req: Request, @Res() res: Response) {
        const active = await this.prisma.consent.findMany({ where: { userId: req.user!.id, revokedAt: null } });
        return this.inertia.render(req, res, 'settings/Privacy', {
            consents: PURPOSES.map((purpose) => {
                const consent = active.find((entry) => entry.purpose === purpose);
                return { purpose, granted: Boolean(consent), granted_at: consent?.grantedAt.toISOString() ?? null };
            }),
            policyVersion: policyVersion(),
        });
    }

    @Put('privacy/consent')
    @UseGuards(Verified)
    async consent(@Body() body: Form, @Req() req: Request, @Res() res: Response) {
        const purpose = PURPOSES.find((known) => known === body?.purpose);
        const granted = [true, 1, '1'].includes(body?.granted as never);
        if (!purpose || (!granted && ![false, 0, '0'].includes(body?.granted as never))) {
            return invalid(this.inertia, req, res, { purpose: trans(resolveLocale(req), 'validation.in', { attribute: 'purpose' }) });
        }
        await (granted ? grantConsent : revokeConsent)(this.prisma, req.user!.id, purpose);
        return this.inertia.redirectBack(req, res, { flash: toast(req, 'privacy.consent_saved') });
    }

    @Get('privacy/export')
    @UseGuards(Verified)
    async export(@Req() req: Request, @Res() res: Response) {
        if (await throttled(this.inertia, req, res, `export|${req.user!.id}`, 3, 'export', 60 * 60 * 1000)) return;
        const zip = await exportData(this.prisma, req.user!.id);
        res.set({ 'Content-Type': 'application/zip', 'Cache-Control': 'private, no-store' });
        res.attachment(`matchly-data-${new Date().toISOString().slice(0, 10)}.zip`).send(zip);
    }
}
