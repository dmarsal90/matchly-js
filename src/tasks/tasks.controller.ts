// What a scheduler outside calls, as free hosts sleep and have no cron of their own.
import { Controller, Logger, NotFoundException, Param, Post, Req, Res, UnauthorizedException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { sendDeadlines, sendDigests, sendFollowUps, sendRadar } from '../alerts/send.js';
import { later } from '../applications/background.js';
import { safeEqual, sha256 } from '../identity/crypto.js';
import { prune } from '../identity/privacy.js';
import { ingestAll } from '../ingest/all.js';
import { checkLinks, closeExpired } from '../ingest/run.js';
import { Mailer } from '../shared/mailer.js';
import { PrismaService } from '../shared/prisma.service.js';

const running = new Set<string>();

@Controller()
export class TasksController {
    constructor(
        private readonly prisma: PrismaService,
        private readonly mailer: Mailer,
    ) {}

    private async run(task: 'ingest' | 'daily') {
        const logger = new Logger('Tasks');
        const to = { prisma: this.prisma, mailer: this.mailer };
        const steps: [string, () => Promise<unknown>][] =
            task === 'ingest'
                ? [
                      ['close-expired', () => closeExpired(this.prisma)],
                      ['ingest', () => ingestAll(to, [], (line) => logger.log(line))],
                  ]
                : [
                      ['digest daily', () => sendDigests(to, 'daily')],
                      ['digest weekly', async () => (new Date().getUTCDay() === 1 ? sendDigests(to, 'weekly') : 0)],
                      ['radar', () => sendRadar(to)],
                      ['follow-ups', () => sendFollowUps(to)],
                      ['deadlines', () => sendDeadlines(to)],
                      ['prune', () => prune(this.prisma)],
                      ['check-links', () => checkLinks(this.prisma)],
                  ];
        for (const [name, step] of steps) {
            // One step failing does not leave the rest undone.
            try {
                logger.log(`${name}: ${JSON.stringify(await step())}`);
            } catch (error) {
                logger.error(`${name} failed: ${(error as Error).message}`);
            }
        }
    }

    @Post('tasks/:task')
    start(@Param('task') task: string, @Req() req: Request, @Res() res: Response) {
        const secret = process.env.CRON_SECRET ?? '';
        // Without a long secret there are no tasks at all.
        if (secret.length < 32 || (task !== 'ingest' && task !== 'daily')) throw new NotFoundException();
        if (!safeEqual(sha256(req.get('Authorization') ?? ''), sha256(`Bearer ${secret}`))) throw new UnauthorizedException();
        if (!running.has(task)) {
            running.add(task);
            later(`task ${task}`, this.run(task).finally(() => running.delete(task)) as Promise<void>);
        }
        res.status(202).json({ started: task });
    }
}
