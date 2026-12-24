import { Body, Controller, Get, Param, Post, Put, Query, Req, Res, UseGuards } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import type { Request, Response } from 'express';
import { InertiaService } from '../inertia/inertia.service.js';
import { resolveLocale, trans } from '../shared/i18n.js';
import { Mailer } from '../shared/mailer.js';
import { PrismaService } from '../shared/prisma.service.js';
import { safeEqual, sha256 } from './crypto.js';
import { RESET_MINUTES, sendPasswordReset } from './emails.js';
import { type Body as Form, email, invalid, required, throttled, toast } from './forms.js';
import { Guest, SignedIn, Verified, wantsJson } from './guards.js';
import { checkPassword, hashPassword, newPasswordError, passwordRulesAttribute } from './password.js';
import { signOutEverywhere, takeIntended } from './session.js';
import { claim } from './two-factor.js';

@Controller()
export class PasswordController {
    constructor(
        private readonly inertia: InertiaService,
        private readonly prisma: PrismaService,
        private readonly mailer: Mailer,
    ) {}

    @Get('forgot-password')
    @UseGuards(Guest)
    forgot(@Req() req: Request, @Res() res: Response) {
        return this.inertia.render(req, res, 'auth/ForgotPassword', { status: req.session.inertia?.status });
    }

    @Post('forgot-password')
    @UseGuards(Guest)
    async link(@Body() body: Form, @Req() req: Request, @Res() res: Response) {
        const locale = resolveLocale(req);
        const address = email(body?.email);
        if (!address || address.length > 255) return invalid(this.inertia, req, res, { email: required(locale, 'email') });
        if (await throttled(this.inertia, req, res, `forgot|${req.ip}`, 6, 'email')) return;

        const user = await this.prisma.user.findUnique({ where: { email: address } });
        const last = await this.prisma.passwordResetToken.findUnique({ where: { email: address } });
        // The answer never says whether the account exists, so it is the same in every case.
        if (user && (!last || Date.now() - last.createdAt.getTime() > 60_000)) {
            const token = randomBytes(32).toString('base64url');
            const data = { token: sha256(token), createdAt: new Date() };
            await this.prisma.passwordResetToken.upsert({ where: { email: address }, create: { email: address, ...data }, update: data });
            // Not awaited: the time to reply must not depend on there being an account.
            void sendPasswordReset(this.mailer, locale, address, token).catch((error: unknown) => console.error(error));
        }
        return this.inertia.redirectBack(req, res, { status: trans(locale, 'passwords.sent') });
    }

    @Get('reset-password/:token')
    @UseGuards(Guest)
    reset(@Param('token') token: string, @Query('email') address: unknown, @Req() req: Request, @Res() res: Response) {
        return this.inertia.render(req, res, 'auth/ResetPassword', { token, email: email(address), passwordRules: passwordRulesAttribute() });
    }

    @Post('reset-password')
    @UseGuards(Guest)
    async change(@Body() body: Form, @Req() req: Request, @Res() res: Response) {
        if (await throttled(this.inertia, req, res, `reset|${req.ip}`, 6, 'email')) return;
        const locale = resolveLocale(req);
        const address = email(body?.email);
        const passwordError = await newPasswordError(locale, body?.password, body?.password_confirmation);
        if (passwordError) return invalid(this.inertia, req, res, { password: passwordError });

        const token = typeof body?.token === 'string' ? body.token : '';
        const stored = await this.prisma.passwordResetToken.findUnique({ where: { email: address } });
        const user = await this.prisma.user.findUnique({ where: { email: address } });
        if (!stored || !user || Date.now() - stored.createdAt.getTime() > RESET_MINUTES * 60_000 || !safeEqual(stored.token, sha256(token))) {
            return invalid(this.inertia, req, res, { email: trans(locale, 'passwords.token') });
        }

        // The token is used up first, so two requests cannot both succeed with it.
        const { count } = await this.prisma.passwordResetToken.deleteMany({ where: { email: address, token: stored.token } });
        if (count !== 1) return invalid(this.inertia, req, res, { email: trans(locale, 'passwords.token') });
        const password = await hashPassword(body!.password as string);
        if (user.emailVerifiedAt) {
            await this.prisma.user.update({ where: { id: user.id }, data: { password } });
            await signOutEverywhere(this.prisma, user.id);
        } else {
            await claim(this.prisma, user.id, password);
        }
        req.session.inertia = { status: trans(locale, 'passwords.reset') };
        return this.inertia.redirect(res, '/login');
    }

    @Get('user/confirm-password')
    @UseGuards(SignedIn)
    confirmForm(@Req() req: Request, @Res() res: Response) {
        return this.inertia.render(req, res, 'auth/ConfirmPassword', {});
    }

    @Get('user/confirmed-password-status')
    @UseGuards(SignedIn)
    status(@Req() req: Request, @Res() res: Response) {
        res.json({ confirmed: Date.now() - (req.session.passwordConfirmedAt ?? 0) < 3 * 60 * 60 * 1000 });
    }

    @Post('user/confirm-password')
    @UseGuards(SignedIn)
    async confirm(@Body() body: Form, @Req() req: Request, @Res() res: Response) {
        const user = req.user!;
        if (await throttled(this.inertia, req, res, `confirm|${user.id}`, 6, 'password')) return;
        if (!(await checkPassword(body?.password, user.password))) return invalid(this.inertia, req, res, { password: trans(resolveLocale(req), 'auth.password') });
        req.session.passwordConfirmedAt = Date.now();
        if (wantsJson(req)) {
            res.status(201).end();
            return;
        }
        return this.inertia.redirect(res, takeIntended(req, '/jobs'));
    }

    @Put('settings/password')
    @UseGuards(SignedIn, Verified)
    async update(@Body() body: Form, @Req() req: Request, @Res() res: Response) {
        const user = req.user!;
        if (await throttled(this.inertia, req, res, `password|${user.id}`, 6, 'current_password')) return;
        const locale = resolveLocale(req);
        const errors: Record<string, string> = {};
        // Accounts created through OAuth are setting their first password.
        if (user.password && !(await checkPassword(body?.current_password, user.password))) errors.current_password = trans(locale, 'validation.current_password');
        const passwordError = await newPasswordError(locale, body?.password, body?.password_confirmation);
        if (passwordError) errors.password = passwordError;
        if (Object.keys(errors).length) return invalid(this.inertia, req, res, errors);

        // Nothing is written if the sessions were revoked while the new password was being checked.
        const { count } = await this.prisma.user.updateMany({ where: { id: user.id, sessionVersion: user.sessionVersion }, data: { password: await hashPassword(body!.password as string) } });
        if (count !== 1) return this.inertia.redirect(res, '/login');
        await signOutEverywhere(this.prisma, user.id, req);
        return this.inertia.redirectBack(req, res, { flash: toast(req, 'Password updated.') });
    }
}
