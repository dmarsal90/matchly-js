import { Body, Controller, Delete, Get, Post, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import QRCode from 'qrcode';
import { InertiaService } from '../inertia/inertia.service.js';
import { resolveLocale, trans } from '../shared/i18n.js';
import { PrismaService } from '../shared/prisma.service.js';
import { encrypt } from './crypto.js';
import { type Body as Form, invalid, text, throttled } from './forms.js';
import { PasswordConfirmed, SignedIn, Verified } from './guards.js';
import { acceptCode, encryptCodes, newRecoveryCodes, newSecret, otpauthUrl, recoveryCodes, secretOf, TWO_FACTOR_OFF } from './two-factor.js';

@Controller('user')
@UseGuards(SignedIn, Verified, PasswordConfirmed)
export class TwoFactorController {
    constructor(
        private readonly inertia: InertiaService,
        private readonly prisma: PrismaService,
    ) {}

    @Post('two-factor-authentication')
    async enable(@Req() req: Request, @Res() res: Response) {
        // Never replaces a confirmed secret; that needs turning it off first.
        if (!req.user!.twoFactorConfirmedAt) {
            await this.prisma.user.update({
                where: { id: req.user!.id },
                data: { ...TWO_FACTOR_OFF, twoFactorSecret: encrypt(newSecret()), twoFactorRecoveryCodes: encryptCodes(newRecoveryCodes()) },
            });
        }
        return this.inertia.redirectBack(req, res);
    }

    @Post('confirmed-two-factor-authentication')
    async confirm(@Body() body: Form, @Req() req: Request, @Res() res: Response) {
        if (await throttled(this.inertia, req, res, `2fa|${req.user!.id}`, 5, 'code')) return;
        if (!(await acceptCode(this.prisma, req.user!, text(body?.code)))) {
            return invalid(this.inertia, req, res, { code: trans(resolveLocale(req), 'The provided two factor authentication code was invalid.') });
        }
        await this.prisma.user.update({ where: { id: req.user!.id }, data: { twoFactorConfirmedAt: new Date() } });
        return this.inertia.redirectBack(req, res);
    }

    @Delete('two-factor-authentication')
    async disable(@Req() req: Request, @Res() res: Response) {
        await this.prisma.user.update({ where: { id: req.user!.id }, data: TWO_FACTOR_OFF });
        return this.inertia.redirectBack(req, res);
    }

    @Get('two-factor-qr-code')
    async qr(@Req() req: Request, @Res() res: Response) {
        if (!req.user!.twoFactorSecret) return void res.status(404).json({ message: 'Not found.' });
        const url = otpauthUrl(req.user!.email, secretOf(req.user!));
        res.set('Cache-Control', 'no-store').json({ svg: await QRCode.toString(url, { type: 'svg', margin: 1, width: 192 }), url });
    }

    @Get('two-factor-secret-key')
    secretKey(@Req() req: Request, @Res() res: Response) {
        if (!req.user!.twoFactorSecret) return void res.status(404).json({ message: 'Not found.' });
        res.set('Cache-Control', 'no-store').json({ secretKey: secretOf(req.user!) });
    }

    @Get('two-factor-recovery-codes')
    codes(@Req() req: Request, @Res() res: Response) {
        res.set('Cache-Control', 'no-store').json(recoveryCodes(req.user!));
    }

    @Post('two-factor-recovery-codes')
    async regenerate(@Req() req: Request, @Res() res: Response) {
        if (req.user!.twoFactorSecret) await this.prisma.user.update({ where: { id: req.user!.id }, data: { twoFactorRecoveryCodes: encryptCodes(newRecoveryCodes()) } });
        return this.inertia.redirectBack(req, res);
    }
}
