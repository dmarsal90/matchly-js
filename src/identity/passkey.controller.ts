import { Body, Controller, Delete, Get, Inject, Param, Post, Req, Res, UseGuards } from '@nestjs/common';
import {
    type AuthenticationResponseJSON,
    generateAuthenticationOptions,
    generateRegistrationOptions,
    type RegistrationResponseJSON,
    verifyAuthenticationResponse,
    verifyRegistrationResponse,
} from '@simplewebauthn/server';
import type { Request, Response } from 'express';
import { InertiaService } from '../inertia/inertia.service.js';
import { resolveLocale, trans } from '../shared/i18n.js';
import { PrismaService } from '../shared/prisma.service.js';
import { CSRF, type Csrf } from './csrf.js';
import { type Body as Form, required, text, throttled } from './forms.js';
import { Guest, PasswordConfirmed, SignedIn, Verified } from './guards.js';
import { signIn, takeIntended } from './session.js';
import { idOf } from '../applications/request.js';

// The relying party is the site's own address, so APP_URL has to be the public one.
const site = () => new URL(process.env.APP_URL!);

@Controller()
export class PasskeyController {
    constructor(
        private readonly inertia: InertiaService,
        private readonly prisma: PrismaService,
        @Inject(CSRF) private readonly csrf: Csrf,
    ) {}

    @Get('.well-known/passkey-endpoints')
    endpoints(@Res() res: Response) {
        const url = `${site().origin}/settings/security`;
        res.json({ enroll: url, manage: url });
    }

    @Get('user/passkeys/options')
    @UseGuards(SignedIn, Verified, PasswordConfirmed)
    async registerOptions(@Req() req: Request, @Res() res: Response) {
        const user = req.user!;
        const passkeys = await this.prisma.passkey.findMany({ where: { userId: user.id } });
        const options = await generateRegistrationOptions({
            rpName: 'Matchly',
            rpID: site().hostname,
            userName: user.email,
            userDisplayName: user.name,
            userID: new TextEncoder().encode(`user-${user.id}`),
            attestationType: 'none',
            excludeCredentials: passkeys.map((key) => ({ id: key.credentialId })),
            authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
        });
        req.session.webauthn = options.challenge;
        res.json({ options });
    }

    @Post('user/passkeys')
    @UseGuards(SignedIn, Verified, PasswordConfirmed)
    async register(@Body() body: Form, @Req() req: Request, @Res() res: Response) {
        const name = text(body?.name);
        if (!name || name.length > 255) return this.refuse(req, res, required(resolveLocale(req), 'name'));
        const expectedChallenge = this.challenge(req);
        if (!expectedChallenge) return this.refuse(req, res);
        try {
            const result = await verifyRegistrationResponse({
                response: body?.credential as RegistrationResponseJSON,
                expectedChallenge,
                expectedOrigin: site().origin,
                expectedRPID: site().hostname,
                requireUserVerification: true,
            });
            if (!result.verified) return this.refuse(req, res);
            const { id, publicKey, counter, transports } = result.registrationInfo.credential;
            await this.prisma.passkey.create({ data: { userId: req.user!.id, name, credentialId: id, publicKey: Buffer.from(publicKey), counter, transports: transports ?? [] } });
        } catch {
            return this.refuse(req, res);
        }
        res.status(201).json({ name });
    }

    @Delete('user/passkeys/:passkey')
    @UseGuards(SignedIn, Verified, PasswordConfirmed)
    async destroy(@Param('passkey') id: string, @Req() req: Request, @Res() res: Response) {
        // Scoped to the owner: someone else's id deletes nothing.
        await this.prisma.passkey.deleteMany({ where: { id: idOf(id), userId: req.user!.id } });
        return this.inertia.redirectBack(req, res);
    }

    @Get('passkeys/login/options')
    @UseGuards(Guest)
    loginOptions(@Req() req: Request, @Res() res: Response) {
        return this.options(req, res);
    }

    @Post('passkeys/login')
    @UseGuards(Guest)
    async login(@Body() body: Form, @Req() req: Request, @Res() res: Response) {
        if (await throttled(this.inertia, req, res, `passkey|${req.ip}`, 10, 'email')) return;
        const passkey = await this.assert(req, body);
        if (!passkey) return this.refuse(req, res);
        await signIn(req, await this.prisma.user.findUniqueOrThrow({ where: { id: passkey.userId } }), Boolean(body?.remember));
        this.csrf.issue(req, res);
        res.json({ redirect: takeIntended(req, '/dashboard') });
    }

    @Get('passkeys/confirm/options')
    @UseGuards(SignedIn)
    confirmOptions(@Req() req: Request, @Res() res: Response) {
        return this.options(req, res, req.user!.id);
    }

    @Post('passkeys/confirm')
    @UseGuards(SignedIn)
    async confirm(@Body() body: Form, @Req() req: Request, @Res() res: Response) {
        if (await throttled(this.inertia, req, res, `passkey|${req.ip}`, 10, 'password')) return;
        if (!(await this.assert(req, body, req.user!.id))) return this.refuse(req, res);
        req.session.passwordConfirmedAt = Date.now();
        res.json({ redirect: takeIntended(req, '/jobs') });
    }

    private async options(req: Request, res: Response, userId?: number) {
        const passkeys = userId ? await this.prisma.passkey.findMany({ where: { userId } }) : [];
        const options = await generateAuthenticationOptions({ rpID: site().hostname, userVerification: 'required', allowCredentials: passkeys.map((key) => ({ id: key.credentialId })) });
        req.session.webauthn = options.challenge;
        res.json({ options });
    }

    /** The stored challenge, which only works once. */
    private challenge(req: Request): string | undefined {
        const challenge = req.session.webauthn;
        delete req.session.webauthn;
        return challenge;
    }

    private async assert(req: Request, body: Form, userId?: number) {
        const expectedChallenge = this.challenge(req);
        const response = body?.credential as AuthenticationResponseJSON | undefined;
        if (!expectedChallenge || typeof response?.id !== 'string') return null;
        const passkey = await this.prisma.passkey.findUnique({ where: { credentialId: response.id } });
        if (!passkey || (userId && passkey.userId !== userId)) return null;
        try {
            const result = await verifyAuthenticationResponse({
                response,
                expectedChallenge,
                expectedOrigin: site().origin,
                expectedRPID: site().hostname,
                requireUserVerification: true,
                credential: { id: passkey.credentialId, publicKey: new Uint8Array(passkey.publicKey), counter: Number(passkey.counter) },
            });
            if (!result.verified) return null;
            await this.prisma.passkey.update({ where: { id: passkey.id }, data: { counter: result.authenticationInfo.newCounter, lastUsedAt: new Date() } });
            return passkey;
        } catch {
            return null;
        }
    }

    private refuse(req: Request, res: Response, message = trans(resolveLocale(req), 'auth.failed')) {
        res.status(422).json({ message });
    }
}
