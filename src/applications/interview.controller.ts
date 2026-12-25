import { Body, Controller, Get, NotFoundException, Param, Post, Put, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { aiAvailable } from '../ai/gateway.js';
import { decrypt } from '../identity/crypto.js';
import { invalid } from '../identity/forms.js';
import { SignedIn, Verified } from '../identity/guards.js';
import { InertiaService } from '../inertia/inertia.service.js';
import { slug } from '../jobs/resource.js';
import { reader } from '../profile/validate.js';
import { resolveLocale, trans } from '../shared/i18n.js';
import { PrismaService } from '../shared/prisma.service.js';
import { answersProp, giveFeedback, MAX_ANSWER, questionFor, reviewMock, saveAnswer } from './feedback.js';
import { contentOf, keyOf, mockQuestions, prepLater } from './interview.js';
import { aiConsented, busy, idOf, wantsAi } from './request.js';

const STALE_MS = 30 * 60_000;
const SECONDS_PER_ANSWER = 180;
const KEY = /^[0-9a-f]{40}$/;

@Controller('applications/:application/interview-prep')
@UseGuards(SignedIn, Verified)
export class InterviewController {
    constructor(
        private readonly inertia: InertiaService,
        private readonly prisma: PrismaService,
    ) {}

    private async own(raw: string, userId: number) {
        const application = await this.prisma.application.findFirst({ where: { id: idOf(raw), userId }, include: { job: true, interviewPrep: true } });
        if (!application) throw new NotFoundException();
        return application;
    }

    private options = async (userId: number) => ({ ai_available: await aiAvailable(this.prisma, userId), ai_consented: await aiConsented(this.prisma, userId) });

    private aiFailed(req: Request, reason: string | null) {
        const locale = resolveLocale(req);
        return reason ? { flash: { toast: { type: 'info', message: trans(locale, 'interview_prep.practice.ai_unavailable', { reason: trans(locale, `ai.errors.${reason}`) }) } } } : {};
    }

    @Get()
    async show(@Param('application') raw: string, @Req() req: Request, @Res() res: Response) {
        const userId = req.user!.id;
        const id = idOf(raw);
        await this.prisma.interviewPrep.updateMany({
            where: { applicationId: id, application: { userId }, status: 'generating', updatedAt: { lt: new Date(Date.now() - STALE_MS) } },
            data: { status: 'failed' },
        });
        const { job, interviewPrep: prep, status } = await this.own(raw, userId);
        const content = contentOf(prep?.content ?? null);
        await this.inertia.render(req, res, 'applications/InterviewPrep', {
            application: { id, status },
            job: { id: job.id, slug: slug(job.title, job.company), title: job.title, company: job.company },
            prep: prep && {
                status: prep.status,
                source: prep.source,
                content: content && { ...content, questions: content.questions.map((q) => ({ ...q, key: keyOf(q.question) })) },
                warnings: prep.warnings,
                updated_at: prep.updatedAt.toISOString(),
            },
            answers: answersProp(await this.prisma.interviewAnswer.findMany({ where: { applicationId: id } })),
            options: await this.options(userId),
        });
    }

    @Post()
    async store(@Param('application') raw: string, @Body() body: unknown, @Req() req: Request, @Res() res: Response) {
        const application = await this.own(raw, req.user!.id);
        if (await busy(this.inertia, req, res)) return;
        const useAi = await wantsAi(this.prisma, this.inertia, body, req, res);
        if (useAi === null) return;
        const data = { status: 'generating', language: resolveLocale(req), source: null, content: null, warnings: [] };
        const prep = await this.prisma.interviewPrep.upsert({ where: { applicationId: application.id }, create: { applicationId: application.id, ...data }, update: data });
        prepLater(this.prisma, prep.id, useAi);
        return this.inertia.redirectBack(req, res);
    }

    @Put('answer')
    async answer(@Param('application') raw: string, @Body() body: unknown, @Req() req: Request, @Res() res: Response) {
        const application = await this.own(raw, req.user!.id);
        const locale = resolveLocale(req);
        const form = reader(body, locale);
        const key = form.string('key', 40, { required: true });
        const answer = form.string('answer', MAX_ANSWER);
        if (Object.keys(form.errors).length || !key) return invalid(this.inertia, req, res, form.errors);
        if (!KEY.test(key) || !questionFor(application.interviewPrep, key)) throw new NotFoundException();
        await saveAnswer(this.prisma, application.id, key, answer ?? '');
        return this.inertia.redirectBack(req, res);
    }

    @Post('feedback')
    async feedback(@Param('application') raw: string, @Body() body: unknown, @Req() req: Request, @Res() res: Response) {
        const userId = req.user!.id;
        const application = await this.own(raw, userId);
        if (await busy(this.inertia, req, res)) return;
        const key = (body as { key?: unknown } | undefined)?.key;
        if (typeof key !== 'string' || !KEY.test(key)) throw new NotFoundException();
        // Consent is only asked for, and recorded, when there is something to grade.
        if (!(await this.prisma.interviewAnswer.count({ where: { applicationId: application.id, questionKey: key } }))) throw new NotFoundException();
        const useAi = await wantsAi(this.prisma, this.inertia, body, req, res);
        if (useAi === null) return;
        const result = await giveFeedback(this.prisma, userId, application.interviewPrep, [key], useAi);
        if (!result.graded) throw new NotFoundException();
        return this.inertia.redirectBack(req, res, this.aiFailed(req, result.aiError));
    }

    @Get('mock')
    async mock(@Param('application') raw: string, @Req() req: Request, @Res() res: Response) {
        const userId = req.user!.id;
        const { id, job, interviewPrep: prep } = await this.own(raw, userId);
        const content = prep?.status === 'ready' ? contentOf(prep.content) : null;
        if (!content) return this.inertia.redirect(res, `/applications/${id}/interview-prep`);
        const [answers, sessions] = await Promise.all([
            this.prisma.interviewAnswer.findMany({ where: { applicationId: id } }),
            this.prisma.interviewSession.findMany({ where: { applicationId: id }, orderBy: { id: 'desc' }, take: 10 }),
        ]);
        await this.inertia.render(req, res, 'applications/MockInterview', {
            application: { id },
            job: { title: job.title, company: job.company },
            questions: mockQuestions(content.questions).map((q) => ({ key: keyOf(q.question), category: q.category, question: q.question })),
            answers: answersProp(answers),
            secondsPerAnswer: SECONDS_PER_ANSWER,
            ai: await this.options(userId),
            sessions: sessions.map((s) => ({ id: s.id, score: s.score, answered: s.answered, total: s.total, items: JSON.parse(decrypt(s.content)) as unknown, created_at: s.createdAt.toISOString() })),
        });
    }

    @Post('mock/review')
    async review(@Param('application') raw: string, @Body() body: unknown, @Req() req: Request, @Res() res: Response) {
        const userId = req.user!.id;
        const application = await this.own(raw, userId);
        if (await busy(this.inertia, req, res)) return;
        const answered = await this.prisma.interviewAnswer.count({ where: { applicationId: application.id } });
        const useAi = answered ? await wantsAi(this.prisma, this.inertia, body, req, res) : false;
        if (useAi === null) return;
        const aiError = await reviewMock(this.prisma, userId, application.interviewPrep, useAi);
        return this.inertia.redirectBack(req, res, this.aiFailed(req, aiError));
    }
}
