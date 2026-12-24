import { Controller, Get, Inject, NotFoundException, Param, Query, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import type { User } from '../generated/prisma/client.js';
import { InertiaService } from '../inertia/inertia.service.js';
import { resolveLocale, trans } from '../shared/i18n.js';
import { PrismaService } from '../shared/prisma.service.js';
import { enter } from './auth.controller.js';
import { encrypt, safeEqual } from './crypto.js';
import { CSRF, type Csrf } from './csrf.js';
import { throttled, toast } from './forms.js';
import { authorization, configured, fetchIdentity, type Identity, isProvider, type Provider } from './oauth.js';
import { signOutEverywhere } from './session.js';
import { TWO_FACTOR_OFF } from './two-factor.js';

const RETURN_PATHS: Record<string, string> = { skills: '/skills' };

function provider(name: string): Provider {
    if (!isProvider(name) || !configured(name)) throw new NotFoundException();
    return name;
}

@Controller('auth/:provider')
export class OAuthController {
    constructor(
        private readonly inertia: InertiaService,
        private readonly prisma: PrismaService,
        @Inject(CSRF) private readonly csrf: Csrf,
    ) {}

    @Get('redirect')
    async redirect(@Param('provider') name: string, @Query('return') back: unknown, @Req() req: Request, @Res() res: Response) {
        const chosen = provider(name);
        if (await throttled(this.inertia, req, res, `oauth|${req.ip}`, 10, 'email')) return;
        const { url, state, verifier } = authorization(chosen);
        const path = typeof back === 'string' && Object.hasOwn(RETURN_PATHS, back) ? RETURN_PATHS[back] : undefined;
        req.session.oauth = { provider: chosen, state, verifier, return: req.user ? path : undefined };
        await new Promise<void>((done, fail) => req.session.save((error) => (error ? fail(error) : done())));
        res.redirect(url);
    }

    @Get('callback')
    async callback(@Param('provider') name: string, @Query() query: Record<string, unknown>, @Req() req: Request, @Res() res: Response) {
        const chosen = provider(name);
        const locale = resolveLocale(req);
        const pending = req.session.oauth;
        delete req.session.oauth;
        const fail = (key: string) => {
            req.session.inertia = { errors: { email: trans(locale, key) } };
            return this.inertia.redirect(res, '/login');
        };

        const { code, state } = query;
        if (!pending || pending.provider !== chosen || typeof state !== 'string' || !safeEqual(state, pending.state) || typeof code !== 'string') return fail('oauth.failed');
        let identity: Identity;
        try {
            identity = await fetchIdentity(chosen, code, pending.verifier);
        } catch {
            return fail('oauth.failed');
        }

        const account = await this.prisma.socialAccount.findUnique({
            where: { provider_providerUserId: { provider: chosen, providerUserId: identity.id } },
            include: { user: true },
        });
        const current = req.user;
        // An identity already linked to someone else is never moved to the signed-in account.
        if (account && current && account.userId !== current.id) return fail('oauth.failed');

        let user: User;
        if (account) {
            await this.store(chosen, account.userId, identity);
            user = account.user;
        } else if (current) {
            await this.store(chosen, current.id, identity);
            user = current;
        } else {
            if (!identity.email) return fail('oauth.email_required');
            // Without a confirmed address, anyone could claim someone else's account.
            if (!identity.verified) return fail('oauth.email_unverified');
            user = await this.adopt(identity.email, identity.name || identity.nickname || identity.email);
            await this.store(chosen, user.id, identity);
        }

        if (current) {
            req.session.inertia = { flash: toast(req, 'oauth.linked') };
            return this.inertia.redirect(res, pending.return ?? '/settings/security');
        }
        return this.inertia.redirect(res, await enter(req, user, true, this.csrf, res));
    }

    /** The account for a provider-confirmed address, creating it if needed. */
    private async adopt(email: string, name: string): Promise<User> {
        const user = await this.prisma.user.findUnique({ where: { email } });
        if (!user) return this.prisma.user.create({ data: { name, email, emailVerifiedAt: new Date() } });
        if (user.emailVerifiedAt) return user;
        // Whoever registered this address never proved it was theirs: none of their ways in survive.
        await signOutEverywhere(this.prisma, user.id);
        await this.prisma.passkey.deleteMany({ where: { userId: user.id } });
        await this.prisma.socialAccount.deleteMany({ where: { userId: user.id } });
        return this.prisma.user.update({ where: { id: user.id }, data: { ...TWO_FACTOR_OFF, password: null, emailVerifiedAt: new Date() } });
    }

    private async store(provider: Provider, userId: number, identity: Identity) {
        const data = {
            providerUserId: identity.id,
            nickname: identity.nickname,
            token: encrypt(identity.token),
            refreshToken: identity.refreshToken ? encrypt(identity.refreshToken) : null,
            tokenExpiresAt: identity.expiresAt,
        };
        await this.prisma.socialAccount.upsert({ where: { userId_provider: { userId, provider } }, create: { userId, provider, ...data }, update: data });
    }
}
