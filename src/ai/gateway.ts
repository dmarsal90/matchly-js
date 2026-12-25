// Every AI call: who pays, how often, which provider, and what it cost.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Logger } from '@nestjs/common';
import { decrypt } from '../identity/crypto.js';
import { hit } from '../identity/login-throttle.js';
import type { PrismaService } from '../shared/prisma.service.js';
import { aiConfig, priceOf, type ProviderConfig, type Tier } from './config.js';
import { type Answer, complete, ProviderFailed } from './providers.js';
import { invalidAt, type Schema } from './schema.js';

export const TASKS = {
    extract_job_requirements: { tier: 'fast', maxOutput: 1500, maxInput: 12_000, system: true },
    structure_cv: { tier: 'fast', maxOutput: 4000, maxInput: 20_000, system: false },
    summarize_github: { tier: 'fast', maxOutput: 1200, maxInput: 15_000, system: false },
    tailor_cv: { tier: 'quality', maxOutput: 3000, maxInput: 20_000, system: false },
    cover_letter: { tier: 'quality', maxOutput: 1500, maxInput: 20_000, system: false },
    interview_prep: { tier: 'quality', maxOutput: 3500, maxInput: 20_000, system: false },
    form_answer: { tier: 'quality', maxOutput: 700, maxInput: 20_000, system: false },
    interview_feedback: { tier: 'fast', maxOutput: 6000, maxInput: 48_000, system: false },
} satisfies Record<string, { tier: Tier; maxOutput: number; maxInput: number; system: boolean }>;
export type Task = keyof typeof TASKS;

export class AiUnavailable extends Error {
    constructor(readonly reason: 'disabled' | 'no_provider' | 'budget_exceeded' | 'rate_limited' | 'failed') {
        super(reason);
    }
}

async function userKeyOf(prisma: PrismaService, userId: number | null): Promise<string | null> {
    if (!userId) return null;
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { anthropicApiKey: true } });
    return user?.anthropicApiKey ? decrypt(user.anthropicApiKey) : null;
}

/** The person's own key first, then whatever the server has. */
function candidates(userKey: string | null) {
    const { order, providers } = aiConfig();
    const own: { name: string; provider: ProviderConfig; userKey: string | null }[] = [];
    const server: typeof own = [];
    for (const name of order) {
        const provider = providers[name];
        if (!provider) continue;
        if (provider.userKeys && userKey) own.push({ name, provider, userKey });
        if (provider.baseUrl && (provider.keyless || provider.apiKey)) server.push({ name, provider, userKey: null });
    }
    return [...own, ...server];
}

export async function aiAvailable(prisma: PrismaService, userId: number | null = null): Promise<boolean> {
    return aiConfig().enabled && candidates(await userKeyOf(prisma, userId)).length > 0;
}

/** Spent this month with the server's keys, by one person or by everyone. */
export async function spent(prisma: PrismaService, userId?: number): Promise<number> {
    const month = new Date();
    month.setUTCDate(1);
    month.setUTCHours(0, 0, 0, 0);
    const sum = await prisma.aiUsage.aggregate({ where: { keyOwner: 'server', createdAt: { gte: month }, ...(userId && { userId }) }, _sum: { costUsd: true } });
    return sum._sum.costUsd?.toNumber() ?? 0;
}

// Several comma-separated keys take turns.
let turn = 0;
const serverKey = (keys: string | undefined) => {
    const list = (keys ?? '').split(',').map((key) => key.trim()).filter(Boolean);
    return list.length ? list[turn++ % list.length] : '';
};

const costOf = (provider: string, model: string, answer: Answer) => {
    const price = priceOf(provider, model);
    if (!price) return 0;
    const cost = answer.input * price.input + answer.output * price.output + answer.cacheRead * (price.cache_read ?? price.input) + answer.cacheWrite * (price.cache_write ?? price.input);
    return Math.round(cost) / 1_000_000;
};

export function prompt(task: Task): { system: string; schema: Schema } {
    const file = resolve('resources/prompts', aiConfig().promptsVersion, task);
    return { system: readFileSync(`${file}.md`, 'utf8').trim(), schema: JSON.parse(readFileSync(`${file}.schema.json`, 'utf8')) as Schema };
}

export async function runAi(prisma: PrismaService, task: Task, input: string, userId: number | null = null) {
    const config = aiConfig();
    const rules = TASKS[task];
    if (!config.enabled) throw new AiUnavailable('disabled');
    const payer = rules.system ? null : userId;
    if (payer && hit(`ai|${payer}`, config.userPerHour, 3_600_000)) throw new AiUnavailable('rate_limited');
    const found = candidates(await userKeyOf(prisma, payer));
    if (!found.length) throw new AiUnavailable('no_provider');
    const { system, schema } = prompt(task);
    const text = input.length > rules.maxInput ? `${input.slice(0, rules.maxInput)}…` : input;
    // shortcut: checked before the call, so calls running side by side can pass the limit together.
    // Visitors can set off the system tasks, so those stop at half: people's own requests keep the rest.
    const total = rules.system ? config.totalMonthlyUsd / 2 : config.totalMonthlyUsd;
    const overBudget = (await spent(prisma)) >= total || (payer !== null && (await spent(prisma, payer)) >= config.userMonthlyUsd);

    let reason: 'budget_exceeded' | 'failed' | null = null;
    for (const { name, provider, userKey } of found) {
        const model = provider.models[rules.tier];
        if (!userKey && overBudget && priceOf(name, model)) {
            reason ??= 'budget_exceeded';
            continue;
        }
        const completion = { system, input: text, schema, model, maxTokens: rules.maxOutput, key: userKey ?? serverKey(provider.apiKey), timeoutMs: config.timeoutMs };
        for (let attempt = 0; attempt <= config.retries; attempt++) {
            const started = Date.now();
            const log = async (answer: Answer, error: string | null) => {
                const data = {
                    task, provider: name, model: answer.model ?? model, keyOwner: userKey ? 'user' : 'server', inputTokens: answer.input, outputTokens: answer.output,
                    cacheReadTokens: answer.cacheRead, cacheWriteTokens: answer.cacheWrite, costUsd: costOf(name, answer.model ?? model, answer), success: !error,
                    error: error?.slice(0, 250), durationMs: Date.now() - started,
                };
                // The account may be gone by now; what was spent is still recorded.
                await prisma.aiUsage.create({ data: { ...data, userId: payer } }).catch(() => prisma.aiUsage.create({ data }));
                return data.costUsd;
            };
            let answer: Answer;
            try {
                answer = await complete(name, provider, completion);
            } catch (error) {
                if (!(error instanceof ProviderFailed)) throw error;
                await log({ data: null, input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, error.message);
                reason = 'failed';
                if (!error.retryable) break;
                if (attempt < config.retries) await new Promise((done) => setTimeout(done, config.retryDelayMs * 2 ** attempt));
                continue;
            }
            const bad = answer.data ? invalidAt(answer.data, schema) : '$';
            const cost = await log(answer, bad && `Answer does not fit the schema at ${bad}.`);
            if (!bad) return { data: answer.data!, provider: name, model: answer.model ?? model, cost };
            reason = 'failed';
            if (attempt >= 1) break;
        }
    }
    new Logger('AI').warn(`${task} failed on every provider: ${reason}`);
    throw new AiUnavailable(reason ?? 'failed');
}
