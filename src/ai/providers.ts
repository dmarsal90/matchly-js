// One request to one provider. Keys and answers never reach the logs.
import Anthropic from '@anthropic-ai/sdk';
import type { ProviderConfig } from './config.js';
import { forStructuredOutput, type Schema } from './schema.js';

export interface Completion {
    system: string;
    input: string;
    schema: Schema;
    model: string;
    maxTokens: number;
    key: string;
    timeoutMs: number;
}

export interface Answer {
    /** The model that answered, when it was not the one asked for. */
    model?: string;
    data: Record<string, unknown> | null;
    input: number;
    output: number;
    cacheRead: number;
    cacheWrite: number;
}

export class ProviderFailed extends Error {
    constructor(
        message: string,
        readonly retryable: boolean,
    ) {
        super(message);
    }
}

const retryable = (status: number | undefined) => status === undefined || status === 408 || status === 429 || status >= 500;

/** The JSON object in a text answer, with or without a code fence around it. */
export function decode(text: string): Record<string, unknown> | null {
    const body = text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1);
    try {
        // The database refuses a null character anywhere in the text.
        const value: unknown = JSON.parse(body, (_key, item: unknown) => (typeof item === 'string' ? item.replaceAll('\0', '') : item));
        return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
    } catch {
        return null;
    }
}

async function anthropic(config: ProviderConfig, c: Completion): Promise<Answer> {
    // The gateway decides about retries.
    const client = new Anthropic({ apiKey: c.key, authToken: null, baseURL: config.baseUrl, maxRetries: 0, timeout: c.timeoutMs });
    let message;
    try {
        message = await client.messages.create({
            model: c.model,
            // Thinking counts against the limit on current models.
            max_tokens: c.maxTokens + 2000,
            system: c.system,
            messages: [{ role: 'user', content: c.input }],
            output_config: { effort: 'low', format: { type: 'json_schema', schema: forStructuredOutput(c.schema) as Record<string, unknown> } },
        });
    } catch (error) {
        const status = error instanceof Anthropic.APIError ? (error.status as number | undefined) : undefined;
        throw new ProviderFailed(`anthropic answered ${status ?? 'nothing'}.`, retryable(status));
    }
    const text = message.content.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join('');
    return {
        // A refusal or a cut answer is not a result.
        data: message.stop_reason === 'end_turn' ? decode(text) : null,
        input: message.usage.input_tokens,
        output: message.usage.output_tokens,
        cacheRead: message.usage.cache_read_input_tokens ?? 0,
        cacheWrite: message.usage.cache_creation_input_tokens ?? 0,
    };
}

async function post(name: string, url: string, headers: Record<string, string>, body: unknown, timeoutMs: number): Promise<unknown> {
    let response: Response;
    try {
        // A redirect would carry the key somewhere else.
        response = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json', ...headers }, body: JSON.stringify(body), redirect: 'error', signal: AbortSignal.timeout(timeoutMs) });
    } catch {
        throw new ProviderFailed(`${name} is unreachable.`, true);
    }
    if (!response.ok) throw new ProviderFailed(`${name} answered ${response.status}.`, retryable(response.status));
    const json: unknown = await response.json().catch(() => null);
    if (!json || typeof json !== 'object') throw new ProviderFailed(`${name} returned a non-JSON response.`, false);
    return json;
}

const withSchema = (c: Completion) => `${c.system}\n\nAnswer with a single JSON object, no prose, that validates against this JSON Schema:\n${JSON.stringify(c.schema)}`;
const base = (config: ProviderConfig) => (config.baseUrl ?? '').replace(/\/+$/, '');

async function openai(name: string, config: ProviderConfig, c: Completion): Promise<Answer> {
    const json = (await post(
        name,
        `${base(config)}/chat/completions`,
        c.key ? { authorization: `Bearer ${c.key}` } : {},
        {
            model: c.model,
            messages: [
                { role: 'system', content: withSchema(c) },
                { role: 'user', content: c.input },
            ],
            max_tokens: c.maxTokens,
            temperature: 0.2,
            response_format: { type: 'json_object' },
        },
        c.timeoutMs,
    )) as { choices?: { message?: { content?: string } }[]; usage?: { prompt_tokens?: number; completion_tokens?: number; prompt_tokens_details?: { cached_tokens?: number } } };
    return {
        data: decode(String(json.choices?.[0]?.message?.content ?? '')),
        input: json.usage?.prompt_tokens ?? 0,
        output: json.usage?.completion_tokens ?? 0,
        cacheRead: json.usage?.prompt_tokens_details?.cached_tokens ?? 0,
        cacheWrite: 0,
    };
}

async function gemini(config: ProviderConfig, c: Completion): Promise<Answer> {
    let failure = new ProviderFailed('gemini has no model configured.', false);
    for (const model of new Set([c.model, ...(config.fallbackModels ?? [])])) {
        try {
            const json = (await post(
                'gemini',
                `${base(config)}/models/${encodeURIComponent(model)}:generateContent`,
                { 'x-goog-api-key': c.key },
                {
                    systemInstruction: { parts: [{ text: withSchema(c) }] },
                    contents: [{ role: 'user', parts: [{ text: c.input }] }],
                    generationConfig: { responseMimeType: 'application/json', maxOutputTokens: c.maxTokens + 2000, temperature: 0.2, ...(!model.startsWith('gemini-2') && { thinkingConfig: { thinkingLevel: 'low' } }) },
                },
                c.timeoutMs,
            )) as { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[]; usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number; cachedContentTokenCount?: number } };
            return {
                model,
                data: decode((json.candidates?.[0]?.content?.parts ?? []).map((part) => (part.thought ? '' : (part.text ?? ''))).join('')),
                input: json.usageMetadata?.promptTokenCount ?? 0,
                // Thinking is billed as output and reported apart.
                output: (json.usageMetadata?.candidatesTokenCount ?? 0) + (json.usageMetadata?.thoughtsTokenCount ?? 0),
                cacheRead: json.usageMetadata?.cachedContentTokenCount ?? 0,
                cacheWrite: 0,
            };
        } catch (error) {
            if (!(error instanceof ProviderFailed) || !error.retryable) throw error;
            failure = error;
        }
    }
    throw failure;
}

export const complete = (name: string, config: ProviderConfig, completion: Completion): Promise<Answer> =>
    config.driver === 'anthropic' ? anthropic(config, completion) : config.driver === 'gemini' ? gemini(config, completion) : openai(name, config, completion);
