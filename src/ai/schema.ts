// The part of JSON Schema our prompts use.
export interface Schema {
    type?: string | string[];
    enum?: unknown[];
    properties?: Record<string, Schema>;
    required?: string[];
    additionalProperties?: boolean;
    items?: Schema;
    maxItems?: number;
    minLength?: number;
    maxLength?: number;
    pattern?: string;
    minimum?: number;
    maximum?: number;
    $schema?: string;
}

const typeOf = (value: unknown) => (value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value);

/** Where the value breaks the schema, or null when it fits. */
export function invalidAt(value: unknown, schema: Schema, path = '$'): string | null {
    const type = typeOf(value);
    if (schema.type) {
        const allowed = [schema.type].flat();
        if (!allowed.includes(type) && !(allowed.includes('integer') && Number.isInteger(value))) return path;
    }
    if (schema.enum && !schema.enum.includes(value)) return path;
    if (type === 'string') {
        const text = value as string;
        if ([...text].length < (schema.minLength ?? 0) || [...text].length > (schema.maxLength ?? Infinity)) return path;
        if (schema.pattern && !new RegExp(schema.pattern, 'u').test(text)) return path;
    }
    if (type === 'number' && ((value as number) < (schema.minimum ?? -Infinity) || (value as number) > (schema.maximum ?? Infinity))) return path;
    if (type === 'array') {
        const items = value as unknown[];
        if (items.length > (schema.maxItems ?? Infinity)) return path;
        for (const [i, item] of items.entries()) {
            const bad = schema.items ? invalidAt(item, schema.items, `${path}[${i}]`) : null;
            if (bad) return bad;
        }
    }
    if (type === 'object') {
        const object = value as Record<string, unknown>;
        for (const key of schema.required ?? []) if (!Object.hasOwn(object, key)) return `${path}.${key}`;
        for (const [key, item] of Object.entries(object)) {
            const known = schema.properties && Object.hasOwn(schema.properties, key) ? schema.properties[key] : null;
            if (!known) {
                if (schema.additionalProperties === false) return `${path}.${key}`;
                continue;
            }
            const bad = invalidAt(item, known, `${path}.${key}`);
            if (bad) return bad;
        }
    }
    return null;
}

const UNSUPPORTED = ['$schema', 'maxItems', 'minItems', 'minLength', 'maxLength', 'pattern', 'minimum', 'maximum'];

/** Without what Anthropic's structured outputs reject; those limits are still checked on the answer. */
export function forStructuredOutput(schema: unknown): unknown {
    if (Array.isArray(schema)) return schema.map(forStructuredOutput);
    if (!schema || typeof schema !== 'object') return schema;
    return Object.fromEntries(
        Object.entries(schema)
            .filter(([key]) => !UNSUPPORTED.includes(key))
            // Property names are data, not keywords.
            .map(([key, value]) => [key, key === 'properties' ? Object.fromEntries(Object.entries(value as object).map(([name, sub]) => [name, forStructuredOutput(sub)])) : forStructuredOutput(value)]),
    );
}
