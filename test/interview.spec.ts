import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { writingIdle } from '../src/applications/background.js';
import { checks } from '../src/applications/feedback.js';
import { encrypt } from '../src/identity/crypto.js';
import { hashPassword } from '../src/identity/password.js';
import { PrismaService } from '../src/shared/prisma.service.js';
import { browser, testApp } from './helpers.js';

const password = randomUUID();
let app: NestExpressApplication;
let prisma: PrismaService;
let jobId: number;
const clean = async () => {
    await prisma.user.deleteMany({ where: { email: { endsWith: '@entrevista.invalid' } } });
    await prisma.source.deleteMany({ where: { key: 'entrevista' } });
};

beforeAll(async () => {
    app = await testApp();
    prisma = app.get(PrismaService);
    await clean();
    const source = await prisma.source.create({ data: { key: 'entrevista', name: 'Entrevista', homepageUrl: 'https://example.com' } });
    jobId = (await prisma.jobListing.create({ data: { sourceId: source.id, externalId: '1', title: 'Backend developer', company: 'Acme', description: '<p>We need PHP and Kubernetes.</p>', applyUrl: 'https://example.com/1', tags: ['php'] } })).id;
});
afterAll(async () => {
    await clean();
    await app.close();
});

async function signedIn() {
    const email = `ana-${randomUUID()}@entrevista.invalid`;
    const user = await prisma.user.create({ data: { name: 'Ana', email, locale: 'es', password: await hashPassword(password), emailVerifiedAt: new Date() } });
    await prisma.userSkill.create({ data: { userId: user.id, skill: 'php', name: 'PHP', source: 'declared' } });
    const positions = [{ title: 'PHP developer', company: 'Tienda', description: 'Built the API with PHP.', started_on: '2020', finished_on: null }];
    await prisma.profileImport.create({ data: { userId: user.id, source: 'linkedin', status: 'confirmed', payload: encrypt(JSON.stringify({ positions })) } });
    const application = await prisma.application.create({ data: { userId: user.id, jobListingId: jobId, status: 'interview', statusChangedAt: new Date() } });
    const web = await browser(app);
    await web.get('/login');
    await web.send('post', '/login', { email, password });
    return { user, web, url: `/applications/${application.id}/interview-prep` };
}

describe('entrevistas', () => {
    it('prepara preguntas, guarda y valora respuestas, y cierra un simulacro', async () => {
        const { web, url, user } = await signedIn();
        expect((await web.get(`${url}/mock`)).status).toBe(303);
        await web.send('post', url, {}, url);
        await writingIdle();
        const { props } = (await web.get(url)).body;
        expect(props.prep).toMatchObject({ status: 'ready', source: 'rules' });
        expect((await prisma.interviewPrep.findFirstOrThrow({ where: { application: { userId: user.id } } })).content).not.toContain('Acme');
        const [technical] = props.prep.content.questions;
        expect(technical).toMatchObject({ category: 'technical', skill: 'PHP', star: { action: 'Built the API with PHP.' } });
        expect(props.prep.content.gaps.map((g: { skill: string }) => g.skill)).toEqual(['Kubernetes']);

        await web.send('put', `${url}/answer`, { key: technical.key, answer: 'Con PHP reduje el tiempo un 40 %.' }, url);
        await web.send('post', `${url}/feedback`, { key: technical.key }, url);
        const answer = (await web.get(url)).body.props.answers[technical.key];
        expect(answer).toMatchObject({ feedback_source: 'rules', feedback: { score: 60 } });
        expect((await prisma.interviewAnswer.findFirstOrThrow({ where: { questionKey: technical.key, application: { userId: user.id } } })).answer).not.toContain('PHP');

        const mock = (await web.get(`${url}/mock`)).body.props;
        expect(mock.questions).toHaveLength(7);
        await web.send('post', `${url}/mock/review`, {}, `${url}/mock`);
        expect((await web.get(`${url}/mock`)).body.props.sessions[0]).toMatchObject({ score: 60, answered: 1, total: 7 });

        const feedback = (body: object) => web.send('post', `${url}/feedback`, body, url);
        expect((await feedback({ key: { toString: 1 } })).status).toBe(404);
        expect((await feedback({ key: 'a'.repeat(40), use_ai: true, ai_consent: true })).status).toBe(404);
        expect(await prisma.consent.count({ where: { userId: user.id } })).toBe(0);

        const other = await signedIn();
        expect((await other.web.get(url)).status).toBe(404);
        expect((await other.web.send('put', `${url}/answer`, { key: technical.key, answer: 'x' }, url)).status).toBe(404);
        expect((await web.send('put', `${url}/answer`, { key: 'a'.repeat(40), answer: 'x' }, url)).status).toBe(404);
    });

    it('con IA descarta lo que el CV no respalda', async () => {
        const { web, url, user } = await signedIn();
        const answers = [
            { questions: [{ category: 'technical', question: '¿Cómo usaste PHP?', skill: 'PHP', situation: 'En Tienda', task: '', action: 'Desplegué con Kubernetes', result: '' }], gaps: [{ skill: 'Kubernetes', answer: 'No he usado Kubernetes, pero domino Docker.' }], ask: ['¿Cómo es el equipo?'] },
            { answers: [{ index: 0, score: 90, strengths: ['Claro'], improvements: [], model_answer: 'Mejoré el rendimiento un 90 % con PHP.' }] },
        ];
        vi.stubEnv('GEMINI_API_KEY', 'test-only');
        vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(answers.shift()) }] } }], usageMetadata: {} })));
        try {
            await web.send('post', url, { use_ai: true }, url);
            expect((await web.get(url)).body.props.errors.ai_consent).toBeTruthy();
            await web.send('post', url, { use_ai: true, ai_consent: true }, url);
            await writingIdle();
            const { prep } = (await web.get(url)).body.props;
            expect(prep.source).toBe('ai');
            expect(prep.content.questions[0].star.action).toBeNull();
            expect(prep.content.gaps[0].answer).not.toContain('Docker');
            expect(prep.warnings).toContainEqual({ key: 'star_removed', params: { count: '1' } });
            const { key } = prep.content.questions[0];
            await web.send('put', `${url}/answer`, { key, answer: 'Usé PHP.' }, url);
            await web.send('post', `${url}/feedback`, { key, use_ai: true }, url);
            const { feedback, feedback_source } = (await web.get(url)).body.props.answers[key];
            expect(feedback_source).toBe('ai');
            expect(feedback.score).toBe(90);
            expect(feedback.model_answer).not.toContain('90');
        } finally {
            vi.unstubAllGlobals();
            vi.unstubAllEnvs();
        }
        await prisma.user.delete({ where: { id: user.id } });
    });

    it('cuenta las palabras también donde no se escriben espacios', () => {
        const question = { category: 'behavioral', question: '?', skill: null, star: null };
        expect(checks(question, '我们改进了系统的性能并且减少了错误'.repeat(8), 'es').strengths).toContainEqual({ key: 'good_length' });
    });
});
