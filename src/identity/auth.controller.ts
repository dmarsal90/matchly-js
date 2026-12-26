import { Body, Controller, Get, Inject, Param, Post, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import type { User } from '../generated/prisma/client.js';
import { InertiaService } from '../inertia/inertia.service.js';
import { resolveLocale, trans } from '../shared/i18n.js';
import { Mailer } from '../shared/mailer.js';
import { PrismaService } from '../shared/prisma.service.js';
import { safeEqual, sha256, validSignature } from './crypto.js';
import { CSRF, type Csrf } from './csrf.js';
import { sendVerification } from './emails.js';
import { type Body as Form, email, invalid, profileErrors, required, text, throttled } from './forms.js';
import { Guest, SignedIn } from './guards.js';
import { checkPassword, hashPassword, newPasswordError, passwordRulesAttribute } from './password.js';
import { destroy, signIn, takeIntended } from './session.js';
import { acceptCode, acceptRecoveryCode } from './two-factor.js';

/** Signs in, or asks for the second factor first. Shared by the password and OAuth entries. */
export async function enter(req: Request, user: User, remember: boolean, csrf: Csrf, res: Response): Promise<string> {
    if (user.twoFactorConfirmedAt) {
        req.session.twoFactorLogin = { userId: user.id, version: user.sessionVersion, remember, expires: Date.now() + 10 * 60 * 1000 };
        return '/two-factor-challenge';
    }
    await signIn(req, user, remember);
    csrf.issue(req, res);
    return takeIntended(req, '/dashboard');
}

@Controller()
export class AuthController {
    constructor(
        private readonly inertia: InertiaService,
        private readonly prisma: PrismaService,
        private readonly mailer: Mailer,
        @Inject(CSRF) private readonly csrf: Csrf,
    ) {}

    @Get('login')
    @UseGuards(Guest)
    show(@Req() req: Request, @Res() res: Response) {
        return this.inertia.render(req, res, 'auth/Login', { canResetPassword: true, status: req.session.inertia?.status });
    }

    @Post('login')
    @UseGuards(Guest)
    async login(@Body() body: Form, @Req() req: Request, @Res() res: Response) {
        const locale = resolveLocale(req);
        const address = email(body?.email);
        const password = typeof body?.password === 'string' ? body.password : '';
        const fail = (field: string, message: string) => invalid(this.inertia, req, res, { [field]: message });

        if (!address || address.length > 255) return fail('email', required(locale, 'email'));
        if (!password || password.length > 200) return fail('password', required(locale, 'password'));
        // Per address first, so trying many e-mails from one place is limited too.
        if (await throttled(this.inertia, req, res, `ip|${req.ip}`, 30, 'email')) return;
        if (await throttled(this.inertia, req, res, `login|${address}|${req.ip}`, 5, 'email')) return;

        const user = await this.prisma.user.findUnique({ where: { email: address } });
        if (!(await checkPassword(password, user?.password))) return fail('email', trans(locale, 'auth.failed'));

        return this.inertia.redirect(res, await enter(req, user!, Boolean(body?.remember), this.csrf, res));
    }

    @Get('two-factor-challenge')
    @UseGuards(Guest)
    challenge(@Req() req: Request, @Res() res: Response) {
        if (!(req.session.twoFactorLogin && req.session.twoFactorLogin.expires > Date.now())) return this.inertia.redirect(res, '/login');
        return this.inertia.render(req, res, 'auth/TwoFactorChallenge', {});
    }

    @Post('two-factor-challenge')
    @UseGuards(Guest)
    async answer(@Body() body: Form, @Req() req: Request, @Res() res: Response) {
        const pending = req.session.twoFactorLogin;
        if (!pending || pending.expires <= Date.now()) return this.inertia.redirect(res, '/login');
        const recovery = text(body?.recovery_code);
        const field = recovery ? 'recovery_code' : 'code';
        if (await throttled(this.inertia, req, res, `2fa|${pending.userId}`, 5, field)) return;
        // And a daily limit: a stolen password must not buy thousands of guesses.
        if (await throttled(this.inertia, req, res, `2fa-day|${pending.userId}`, 30, field, 86_400_000)) return;

        const user = await this.prisma.user.findUnique({ where: { id: pending.userId } });
        const ok = user?.twoFactorConfirmedAt && user.sessionVersion === pending.version && (recovery ? await acceptRecoveryCode(this.prisma, user, recovery) : await acceptCode(this.prisma, user, text(body?.code)));
        if (!ok) {
            const key = recovery ? 'The provided two factor recovery code was invalid.' : 'The provided two factor authentication code was invalid.';
            return invalid(this.inertia, req, res, { [field]: trans(resolveLocale(req), key) });
        }

        await signIn(req, user, pending.remember);
        this.csrf.issue(req, res);
        return this.inertia.redirect(res, takeIntended(req, '/dashboard'));
    }

    @Get('register')
    @UseGuards(Guest)
    register(@Req() req: Request, @Res() res: Response) {
        return this.inertia.render(req, res, 'auth/Register', { passwordRules: passwordRulesAttribute() });
    }

    @Post('register')
    @UseGuards(Guest)
    async store(@Body() body: Form, @Req() req: Request, @Res() res: Response) {
        if (await throttled(this.inertia, req, res, `register|${req.ip}`, 10, 'email')) return;
        const locale = resolveLocale(req);
        const name = text(body?.name);
        const address = email(body?.email);
        const errors = await profileErrors(this.prisma, locale, name, address);
        const passwordError = await newPasswordError(locale, body?.password, body?.password_confirmation);
        if (passwordError) errors.password = passwordError;
        if (Object.keys(errors).length) return invalid(this.inertia, req, res, errors);

        const user = await this.prisma.user.create({ data: { name, email: address, password: await hashPassword(body!.password as string), locale: req.session.locale } }).catch((error: { code?: string }) => {
            // Sent twice at once: both passed the check above.
            if (error.code !== 'P2002') throw error;
            return null;
        });
        if (!user) return invalid(this.inertia, req, res, { email: trans(locale, 'validation.unique', { attribute: 'email' }) });
        await signIn(req, user, false);
        this.csrf.issue(req, res);
        // The account exists either way; the next screen can send the message again.
        await sendVerification(this.mailer, locale, user).catch((error: unknown) => console.error(error));
        return this.inertia.redirect(res, takeIntended(req, '/jobs'));
    }

    @Get('email/verify')
    @UseGuards(SignedIn)
    notice(@Req() req: Request, @Res() res: Response) {
        if (req.user!.emailVerifiedAt) return this.inertia.redirect(res, takeIntended(req, '/jobs'));
        return this.inertia.render(req, res, 'auth/VerifyEmail', { status: req.session.inertia?.status });
    }

    @Get('email/verify/:id/:hash')
    @UseGuards(SignedIn)
    async verify(@Param('id') id: string, @Param('hash') hash: string, @Req() req: Request, @Res() res: Response) {
        const user = req.user!;
        const refuse = () => void res.status(403).send('Invalid or expired link.');
        if (!validSignature(req.originalUrl) || Number(id) !== user.id) return refuse();
        if (user.pendingEmail && safeEqual(hash, sha256(user.pendingEmail))) {
            // Someone may have registered the address while the link was on its way.
            if (await this.prisma.user.findUnique({ where: { email: user.pendingEmail } })) return refuse();
            // Links sent to the old address must not open the account any more.
            await this.prisma.passwordResetToken.deleteMany({ where: { email: user.email } });
            await this.prisma.user.update({ where: { id: user.id }, data: { email: user.pendingEmail, pendingEmail: null, emailVerifiedAt: new Date() } });
        } else if (!safeEqual(hash, sha256(user.email))) {
            return refuse();
        } else if (!user.emailVerifiedAt) {
            // Only while the address is still the one the link was for.
            const { count } = await this.prisma.user.updateMany({ where: { id: user.id, email: user.email }, data: { emailVerifiedAt: new Date() } });
            if (count !== 1) return refuse();
        }
        return this.inertia.redirect(res, `${takeIntended(req, '/jobs')}?verified=1`);
    }

    @Post('email/verification-notification')
    @UseGuards(SignedIn)
    async resend(@Req() req: Request, @Res() res: Response) {
        const user = req.user!;
        if (user.emailVerifiedAt) return this.inertia.redirect(res, '/jobs');
        if (await throttled(this.inertia, req, res, `verify|${user.id}`, 6, 'email')) return;
        await sendVerification(this.mailer, resolveLocale(req), user);
        return this.inertia.redirectBack(req, res, { status: 'verification-link-sent' });
    }

    @Post('logout')
    async logout(@Req() req: Request, @Res() res: Response) {
        await destroy(req);
        res.clearCookie('matchly_session');
        res.clearCookie('XSRF-TOKEN');
        return this.inertia.redirect(res, '/');
    }

    @Get('dashboard')
    dashboard(@Req() req: Request, @Res() res: Response) {
        return this.inertia.redirect(res, req.user ? '/jobs' : '/login');
    }
}
