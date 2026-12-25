// Providers, models and prices. Everything can be changed from the environment.
export type Tier = 'fast' | 'quality';

export interface ProviderConfig {
    driver: 'anthropic' | 'openai' | 'gemini';
    apiKey?: string;
    baseUrl?: string;
    models: Record<Tier, string>;
    userKeys?: boolean;
    keyless?: boolean;
    fallbackModels?: string[];
}

const list = (value: string) => value.split(',').map((item) => item.trim()).filter(Boolean);
const number = (name: string, fallback: number) => {
    const value = process.env[name];
    return value && Number.isFinite(Number(value)) ? Number(value) : fallback;
};

// [driver, default base URL, fast model, quality model]
const PROVIDERS: Record<string, [ProviderConfig['driver'], string, string, string]> = {
    anthropic: ['anthropic', 'https://api.anthropic.com', 'claude-haiku-5-5', 'claude-sonnet-5-6'],
    openai: ['openai', 'https://api.openai.com/v1', 'gpt-4o-mini', 'gpt-4o'],
    deepseek: ['openai', 'https://api.deepseek.com/v1', 'deepseek-chat', 'deepseek-chat'],
    gemini: ['gemini', 'https://generativelanguage.googleapis.com/v1beta', 'gemini-flash-lite-latest', 'gemini-3.6-flash'],
    groq: ['openai', 'https://api.groq.com/openai/v1', 'llama-3.1-8b-instant', 'llama-3.3-70b-versatile'],
    huggingface: ['openai', 'https://router.huggingface.co/v1', 'meta-llama/Llama-3.3-70B-Instruct', 'Qwen/Qwen2.5-72B-Instruct'],
    openrouter: ['openai', 'https://openrouter.ai/api/v1', 'meta-llama/llama-3.3-70b-instruct:free', 'meta-llama/llama-3.3-70b-instruct:free'],
    nvidia: ['openai', 'https://integrate.api.nvidia.com/v1', 'meta/llama-3.1-8b-instruct', 'meta/llama-3.3-70b-instruct'],
    mistral: ['openai', 'https://api.mistral.ai/v1', 'mistral-small-latest', 'mistral-large-latest'],
    ollama: ['openai', '', 'llama3.1:8b', 'llama3.1:8b'],
};

/** Dollars per million tokens. */
export const PRICING: Record<string, { input: number; output: number; cache_read?: number; cache_write?: number }> = {
    'claude-haiku-5-5': { input: 0.1, output: 0.5, cache_read: 0.01, cache_write: 0.125 },
    'claude-sonnet-5-6': { input: 2, output: 10, cache_read: 0.1, cache_write: 2.5 },
    'gpt-4o-mini': { input: 0.15, output: 0.6 },
    'gpt-4o': { input: 2.5, output: 10 },
    'deepseek-chat': { input: 0.27, output: 1.1 },
    'gemini-3.6-flash': { input: 0.3, output: 2.5 },
    'gemini-3.5-flash': { input: 0.3, output: 2.5 },
    'gemini-flash-lite-latest': { input: 0.1, output: 0.4 },
    'llama-3.1-8b-instant': { input: 0.05, output: 0.08 },
    'llama-3.3-70b-versatile': { input: 0.59, output: 0.79 },
    'mistral-small-latest': { input: 0.1, output: 0.3 },
    'mistral-large-latest': { input: 2, output: 6 },
};

/**
 * What a call is priced at, or null when it costs nothing (a local model or a ":free" one).
 * A model missing above is priced high, so changing it never switches the budget off.
 */
export function priceOf(provider: string, model: string) {
    if (provider === 'ollama' || model.endsWith(':free')) return null;
    return Object.hasOwn(PRICING, model) ? PRICING[model] : { input: 3, output: 15 };
}

/** Read on each use, so tests and restarts see the environment as it is. */
export function aiConfig() {
    const providers: Record<string, ProviderConfig> = {};
    for (const [name, [driver, url, fast, quality]] of Object.entries(PROVIDERS)) {
        const env = name.toUpperCase();
        providers[name] = {
            driver,
            apiKey: process.env[`${env}_API_KEY`] || undefined,
            baseUrl: process.env[`${env}_BASE_URL`] || url || undefined,
            models: { fast: process.env[`${env}_MODEL_FAST`] || fast, quality: process.env[`${env}_MODEL_QUALITY`] || quality },
            userKeys: name === 'anthropic',
            keyless: name === 'ollama',
            ...(name === 'gemini' && { fallbackModels: list(process.env.GEMINI_FALLBACK_MODELS ?? 'gemini-3.5-flash,gemini-flash-lite-latest') }),
        };
    }
    return {
        enabled: !['false', '0'].includes(process.env.AI_ENABLED ?? ''),
        order: list(process.env.AI_FALLBACK_ORDER ?? 'anthropic,openai,deepseek,gemini,groq,huggingface,openrouter,nvidia,mistral,ollama'),
        providers,
        timeoutMs: number('AI_TIMEOUT', 60) * 1000,
        retries: number('AI_RETRIES', 2),
        retryDelayMs: number('AI_RETRY_DELAY_MS', 1000),
        userPerHour: number('AI_USER_RATE_LIMIT', 30),
        userMonthlyUsd: number('AI_MONTHLY_BUDGET_USD_PER_USER', 2),
        totalMonthlyUsd: number('AI_SYSTEM_MONTHLY_BUDGET_USD', 20),
        jobRequirements: process.env.AI_JOB_REQUIREMENTS || 'lazy',
        promptsVersion: process.env.AI_PROMPTS_VERSION || 'v1',
    };
}
