import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { refineRequirements, summarizeGithub } from '../src/ai/features.js';
import { AiUnavailable, runAi } from '../src/ai/gateway.js';
import { forStructuredOutput, invalidAt } from '../src/ai/schema.js';
import { encrypt } from '../src/identity/crypto.js';
import { hashPassword } from '../src/identity/password.js';
import { importsIdle } from '../src/profile/imports.js';
import { PrismaService } from '../src/shared/prisma.service.js';
import { browser, testApp } from './helpers.js';

const password = randomUUID();
// Not a key: just the shape the form asks for.
const fakeKey = `sk-ant-${'x'.repeat(30)}`;
let app: NestExpressApplication;
let prisma: PrismaService;
const clean = async () => {
    await prisma.user.deleteMany({ where: { email: { endsWith: '@modelo.invalid' } } });
    await prisma.source.deleteMany({ where: { key: 'modelo' } });
    await prisma.aiUsage.deleteMany();
};

beforeAll(async () => {
    app = await testApp();
    prisma = app.get(PrismaService);
    await clean();
});
afterEach(async () => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    await prisma.aiUsage.deleteMany();
});
afterAll(async () => {
    await clean();
    await app.close();
});

async function signedIn() {
    const email = `leo-${randomUUID()}@modelo.invalid`;
    const user = await prisma.user.create({ data: { name: 'Leo', email, password: await hashPassword(password), emailVerifiedAt: new Date() } });
    const web = await browser(app);
    await web.get('/login');
    await web.send('post', '/login', { email, password });
    return { user, web };
}

/** Answers like Anthropic's API, and keeps what was sent. */
function anthropic(data: unknown) {
    const sent: { url: string; key: string | null; body: Record<string, unknown> }[] = [];
    vi.stubGlobal('fetch', async (url: string | URL, init: RequestInit) => {
        sent.push({ url: String(url), key: new Headers(init.headers).get('authorization'), body: JSON.parse(String(init.body)) });
        return new Response(
            JSON.stringify({ id: 'm', type: 'message', role: 'assistant', model: 'claude-haiku-5-5', stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(data) }], usage: { input_tokens: 1000, output_tokens: 200 } }),
            { headers: { 'content-type': 'application/json' } },
        );
    });
    return sent;
}

const cvAnswer = {
    headline: 'Backend developer',
    positions: [
        { title: 'PHP developer', company: 'Acme', description: null, started_on: '2018', finished_on: '2022' },
        { title: 'Chief astronaut', company: 'NASA', description: null, started_on: null, finished_on: null },
    ],
    education: [],
    certifications: [{ name: 'Invented certificate', authority: null }],
    projects: [],
    skills: ['Laravel', 'Cobol'],
};

describe('IA', () => {
    it('comprueba la respuesta contra el esquema y quita lo que la API no admite', () => {
        const schema = { type: 'object', additionalProperties: false, required: ['a'], properties: { a: { type: ['string', 'null'], maxLength: 2 }, pattern: { type: 'array', maxItems: 1, items: { type: 'integer' } } } };
        expect([invalidAt({ a: 'ok', pattern: [1] }, schema), invalidAt({ a: 'largo' }, schema), invalidAt({}, schema), invalidAt({ a: null, otro: 1 }, schema), invalidAt({ a: null, pattern: [1.5] }, schema)]).toEqual([
            null, '$.a', '$.a', '$.otro', '$.pattern[0]',
        ]);
        expect(forStructuredOutput(schema)).toEqual({ type: 'object', additionalProperties: false, required: ['a'], properties: { a: { type: ['string', 'null'] }, pattern: { type: 'array', items: { type: 'integer' } } } });
    });

    it('lee el CV con la clave de la persona y descarta lo inventado', async () => {
        const { user, web } = await signedIn();
        expect((await web.send('put', '/settings/ai/key', { anthropic_api_key: 'nope' }, '/settings/ai')).status).toBe(303);
        await web.send('put', '/settings/ai/key', { anthropic_api_key: fakeKey }, '/settings/ai');
        const page = (await web.get('/settings/ai')).body;
        expect(page.props).toMatchObject({ hasOwnKey: true, keyHint: '…xxxx', available: true, consented: false });
        expect(JSON.stringify(page)).not.toContain(fakeKey);
        expect((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).anthropicApiKey).not.toContain('sk-ant');

        await prisma.consent.create({ data: { userId: user.id, purpose: 'cv_processing', policyVersion: 'x', grantedAt: new Date() } });
        const text = 'Backend developer. PHP developer at Acme 2018 - 2022, with Laravel.';
        await prisma.cvDocument.create({ data: { userId: user.id, path: `cv/${user.id}/x`, originalName: encrypt('cv.pdf'), mimeType: 'application/pdf', size: 1, isPrimary: true, status: 'extracted', extractedText: encrypt(text) } });
        const sent = anthropic(cvAnswer);

        // Ticking the box without the consent sends nothing.
        await web.send('post', '/profile/imports/cv', { use_ai: true }, '/profile/skills');
        expect(sent).toHaveLength(0);

        await web.send('post', '/profile/imports/cv', { use_ai: true, ai_consent: true }, '/profile/skills');
        await importsIdle();
        expect(sent[0]).toMatchObject({ url: 'https://api.anthropic.com/v1/messages', key: `Bearer ${fakeKey}`, body: { model: 'claude-haiku-5-5', output_config: { format: { type: 'json_schema' } } } });
        expect(sent[0].body).not.toHaveProperty('tool_choice');

        const row = await prisma.profileImport.findFirstOrThrow({ where: { userId: user.id, source: 'cv' } });
        const data = (await web.get(`/profile/imports/${row.id}`)).body.props.review.data;
        expect(data.positions.map((p: { title: string }) => p.title)).toEqual(['PHP developer']);
        expect(data.certifications).toEqual([]);
        expect(data.skills.map((s: { skill: string }) => s.skill).sort()).toEqual(['laravel', 'php']);
        // Nothing from a CV is labelled as listed on LinkedIn.
        expect(data.skills.every((s: { evidence: object }) => !('listed' in s.evidence))).toBe(true);
        expect(data.ai).toEqual({ provider: 'anthropic', model: 'claude-haiku-5-5' });
        expect((await prisma.aiUsage.findFirstOrThrow({ where: { userId: user.id } })).costUsd.toNumber()).toBeCloseTo(0.0002, 6);
        expect((await web.get('/settings/ai')).body.props.usage).toMatchObject({ calls: 1, own_key_cost_usd: 0.0002, budget_used_usd: 0, by_task: { structure_cv: 1 } });
    });

    it('respeta el presupuesto y pasa a otro proveedor si la respuesta no sirve', async () => {
        const answer = { summary: 'Writes PHP', technologies: ['PHP'], project_types: [], highlights: [] };
        vi.stubEnv('OPENAI_API_KEY', 'test-only');
        vi.stubEnv('GROQ_API_KEY', 'test-only');
        vi.stubEnv('AI_RETRY_DELAY_MS', '1');
        const asked: string[] = [];
        vi.stubGlobal('fetch', async (url: string) => {
            asked.push(new URL(url).host);
            const content = url.includes('api.openai.com') ? '{"mal":1}' : JSON.stringify(answer);
            return new Response(JSON.stringify({ choices: [{ message: { content } }], usage: { prompt_tokens: 10, completion_tokens: 5 } }));
        });
        expect((await runAi(prisma, 'summarize_github', 'PHP')).provider).toBe('groq');
        expect(asked).toEqual(['api.openai.com', 'api.openai.com', 'api.groq.com']);
        expect(await prisma.aiUsage.count({ where: { success: false } })).toBe(2);

        vi.stubEnv('AI_SYSTEM_MONTHLY_BUDGET_USD', '0.0000001');
        await expect(runAi(prisma, 'summarize_github', 'PHP')).rejects.toEqual(new AiUnavailable('budget_exceeded'));
        expect(asked).toHaveLength(3);
    });

    it('cobra el modelo que de verdad contesta, y el visitante no gasta el presupuesto entero', async () => {
        vi.stubEnv('GEMINI_API_KEY', 'test-only');
        vi.stubEnv('AI_RETRIES', '0');
        const answer = JSON.stringify({ summary: 'PHP', technologies: [], project_types: [], highlights: [] });
        vi.stubGlobal('fetch', async (url: string) =>
            url.includes('flash-lite')
                ? new Response('{}', { status: 429 })
                : new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: answer }] } }], usageMetadata: { promptTokenCount: 1000, candidatesTokenCount: 100, thoughtsTokenCount: 100 } })),
        );
        const done = await runAi(prisma, 'summarize_github', 'PHP');
        expect([done.model, done.cost]).toEqual(['gemini-3.5-flash', 0.0008]);

        // More than half of the total is spent: visitors' tasks stop, a person's still run.
        vi.stubEnv('AI_SYSTEM_MONTHLY_BUDGET_USD', '0.0015');
        await expect(runAi(prisma, 'extract_job_requirements', 'PHP')).rejects.toEqual(new AiUnavailable('budget_exceeded'));
        await expect(runAi(prisma, 'summarize_github', 'PHP')).resolves.toMatchObject({ provider: 'gemini' });
        // A model without a price still counts against the budget.
        vi.stubEnv('AI_SYSTEM_MONTHLY_BUDGET_USD', '0.0000001');
        vi.stubEnv('GEMINI_MODEL_FAST', 'modelo-sin-precio');
        await expect(runAi(prisma, 'summarize_github', 'PHP')).rejects.toEqual(new AiUnavailable('budget_exceeded'));
    });

    it('acepta un resumen parafraseado y descarta el que inventa tecnologías o cifras', async () => {
        vi.stubEnv('ANTHROPIC_API_KEY', 'test-only');
        const repos = [{ name: 'shop-api', languages: ['PHP'], topics: ['laravel'] }];
        const summaryFor = async (summary: string) => {
            anthropic({ summary, technologies: [], project_types: [], highlights: [] });
            return (await summarizeGithub(prisma, 0, repos))?.summary;
        };
        expect(await summaryFor('Builds backend services for online stores with PHP and Laravel.')).toContain('PHP');
        expect(await summaryFor('Builds services with PHP and Kubernetes.')).toBeNull();
        expect(await summaryFor('Serves 5000 customers with PHP.')).toBeNull();
    });

    it('sin claves no hay IA', async () => {
        await expect(runAi(prisma, 'summarize_github', 'PHP')).rejects.toEqual(new AiUnavailable('no_provider'));
    });

    it('afina los requisitos de una oferta y deja la lectura guardada', async () => {
        vi.stubEnv('ANTHROPIC_API_KEY', 'test-only');
        const source = await prisma.source.create({ data: { key: 'modelo', name: 'Modelo', homepageUrl: 'https://example.com' } });
        const job = await prisma.jobListing.create({ data: { sourceId: source.id, externalId: '1', title: 'Dev', company: 'Acme', description: '<p>PHP</p>', applyUrl: 'https://example.com/1', sortAt: new Date() } });
        anthropic({
            required_skills: [{ name: 'PHP', min_years: 3 }], nice_to_have_skills: [], min_years_experience: 3, seniority: null, languages: [],
            education: { degree_required: false, field: null }, certifications: [],
            location: { exclusive: false, countries: [], regions: [], utc_offset_min: null, utc_offset_max: null },
            asks_for: { cover_letter: false, github: false, portfolio: false, salary_expectations: false, additional_questions: false }, language: 'en',
        });
        expect(await refineRequirements(prisma, job.id)).toBe(true);
        expect((await prisma.jobListing.findUniqueOrThrow({ where: { id: job.id } })).requirements).toMatchObject({ source: 'ai', prompt_version: 'v1', required_skills: [{ skill: 'php', name: 'PHP', min_years: 3 }] });
        expect(await refineRequirements(prisma, job.id)).toBe(false);
    });
});
