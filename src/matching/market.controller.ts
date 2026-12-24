import { Controller, Get, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { SignedIn, Verified } from '../identity/guards.js';
import { InertiaService } from '../inertia/inertia.service.js';
import { PrismaService } from '../shared/prisma.service.js';
import { skillMarket } from './market.js';

@Controller()
@UseGuards(SignedIn, Verified)
export class MarketController {
    constructor(
        private readonly inertia: InertiaService,
        private readonly prisma: PrismaService,
    ) {}

    @Get('market')
    async index(@Req() req: Request, @Res() res: Response) {
        await this.inertia.render(req, res, 'market/Index', { ...(await skillMarket(this.prisma, req.user!.id)), minSalarySample: 5 });
    }
}
