import { Body, Controller, Get, Inject, Post, Req, Res } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import type { Request, Response } from 'express';
import { InertiaService } from '../inertia/inertia.service.js';
import { resolveLocale, trans } from '../shared/i18n.js';
import { PrismaService } from '../shared/prisma.service.js';
import { CSRF, type Csrf } from './csrf.js';
import { hit } from './login-throttle.js';
import { destroy, regenerate } from './session.js';

// Compared against when the account does not exist, so both cases take the same time.
const NO_ACCOUNT_HASH = bcrypt.hashSync('no-account', 12);
const REMEMBER_MS = 30 * 24 * 60 * 60 * 1000;

@Controller()
export class AuthController {
    constructor(
        private readonly inertia: InertiaService,
        private readonly prisma: PrismaService,
        @Inject(CSRF) private readonly csrf: Csrf,
    ) {}

    @Get('login')
    show(@Req() req: Request, @Res() res: Response) {
        if (req.user) return this.inertia.redirect(res, '/dashboard');
        return this.inertia.render(req, res, 'auth/Login', { canResetPassword: false });
    }

    @Post('login')
    async login(@Body() body: Record<string, unknown> | undefined, @Req() req: Request, @Res() res: Response) {
        const locale = resolveLocale(req);
        const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
        const password = typeof body?.password === 'string' ? body.password : '';
        const fail = (field: string, message: string) => this.inertia.redirectBack(req, res, { errors: { [field]: message } });

        if (!email || email.length > 255) return fail('email', trans(locale, 'validation.required', { attribute: 'email' }));
        if (!password || password.length > 200) return fail('password', trans(locale, 'validation.required', { attribute: 'password' }));

        // Per address first, so trying many e-mails from one place is limited too.
        const seconds = hit(`ip|${req.ip}`, 30) || hit(`${email}|${req.ip}`);
        if (seconds) return fail('email', trans(locale, 'auth.throttle', { seconds }));

        const user = await this.prisma.user.findUnique({ where: { email } });
        const matches = await bcrypt.compare(password, user?.password ?? NO_ACCOUNT_HASH);
        if (!user?.password || !matches) return fail('email', trans(locale, 'auth.failed'));

        // New session id on sign-in, so a planted one is useless.
        const chosen = req.session.locale;
        await regenerate(req);
        req.session.userId = user.id;
        req.session.locale = chosen;
        if (body?.remember) req.session.cookie.maxAge = REMEMBER_MS;
        this.csrf.issue(req, res);
        return this.inertia.redirect(res, '/dashboard');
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
