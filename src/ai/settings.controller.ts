import { Body, Controller, Delete, Get, Put, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { encrypt, decrypt } from '../identity/crypto.js';
import { invalid, throttled, toast } from '../identity/forms.js';
import { SignedIn, Verified } from '../identity/guards.js';
import { InertiaService } from '../inertia/inertia.service.js';
import { reader } from '../profile/validate.js';
import { resolveLocale, trans } from '../shared/i18n.js';
import { PrismaService } from '../shared/prisma.service.js';
import { aiConfig } from './config.js';
import { aiAvailable, spent } from './gateway.js';

async function usage(prisma: PrismaService, userId: number) {
    const month = new Date();
    month.setUTCDate(1);
    month.setUTCHours(0, 0, 0, 0);
    const rows = await prisma.aiUsage.findMany({ where: { userId, success: true, createdAt: { gte: month } }, select: { task: true, keyOwner: true, costUsd: true } });
    const total = (list: typeof rows) => Math.round(list.reduce((sum, row) => sum + row.costUsd.toNumber(), 0) * 10_000) / 10_000;
    const byTask: Record<string, number> = {};
    for (const row of rows) byTask[row.task] = (byTask[row.task] ?? 0) + 1;
    return {
        calls: rows.length,
        cost_usd: total(rows),
        own_key_cost_usd: total(rows.filter((row) => row.keyOwner === 'user')),
        budget_usd: aiConfig().userMonthlyUsd,
        budget_used_usd: Math.round((await spent(prisma, userId)) * 10_000) / 10_000,
        by_task: byTask,
    };
}

@Controller('settings/ai')
@UseGuards(SignedIn, Verified)
export class AiSettingsController {
    constructor(
        private readonly inertia: InertiaService,
        private readonly prisma: PrismaService,
    ) {}

    @Get()
    async edit(@Req() req: Request, @Res() res: Response) {
        const { id: userId, anthropicApiKey } = req.user!;
        await this.inertia.render(req, res, 'settings/Ai', {
            hasOwnKey: Boolean(anthropicApiKey),
            keyHint: anthropicApiKey ? `…${decrypt(anthropicApiKey).slice(-4)}` : null,
            available: await aiAvailable(this.prisma, userId),
            consented: (await this.prisma.consent.count({ where: { userId, purpose: 'ai_processing', revokedAt: null } })) > 0,
            usage: await usage(this.prisma, userId),
        });
    }

    @Put('key')
    async update(@Body() body: unknown, @Req() req: Request, @Res() res: Response) {
        const userId = req.user!.id;
        if (await throttled(this.inertia, req, res, `ai-key|${userId}`, 10, 'anthropic_api_key')) return;
        const locale = resolveLocale(req);
        const form = reader(body, locale);
        const key = form.string('anthropic_api_key', 300, { required: true });
        if (key && !/^sk-ant-[A-Za-z0-9_-]{13,}$/.test(key)) form.errors.anthropic_api_key = trans(locale, 'validation.regex', { attribute: 'anthropic_api_key' });
        if (Object.keys(form.errors).length || !key) return invalid(this.inertia, req, res, form.errors);
        await this.prisma.user.update({ where: { id: userId }, data: { anthropicApiKey: encrypt(key) } });
        return this.inertia.redirectBack(req, res, { flash: toast(req, 'ai.key_saved') });
    }

    @Delete('key')
    async destroy(@Req() req: Request, @Res() res: Response) {
        await this.prisma.user.update({ where: { id: req.user!.id }, data: { anthropicApiKey: null } });
        return this.inertia.redirectBack(req, res, { flash: toast(req, 'ai.key_removed') });
    }
}
