import type { Errors } from '../identity/forms.js';
import { type Locale, trans } from '../shared/i18n.js';

/**
 * Reads a JSON form. Every read records its own error under the field name the views use,
 * so a controller reads all it needs and then looks at `errors` once.
 */
export function reader(body: unknown, locale: Locale) {
    const errors: Errors = {};
    const get = (path: string): unknown =>
        path.split('.').reduce<unknown>((value, key) => (value !== null && typeof value === 'object' && Object.hasOwn(value, key) ? (value as Record<string, unknown>)[key] : undefined), body);
    const fail = (field: string, rule: string, extra: Record<string, string | number> = {}) => {
        errors[field] ??= trans(locale, `validation.${rule}`, { attribute: field.replaceAll('_', ' '), ...extra });
    };
    const blank = (value: unknown) => value === undefined || value === null || (typeof value === 'string' && value.trim() === '');

    return {
        errors,
        fail,
        /** Lists that replace what is stored: leaving one out is an error, not an empty list. */
        present(...fields: string[]) {
            for (const field of fields) if (!Array.isArray(get(field))) fail(field, 'present');
        },
        /** Text, or null when left empty. */
        string(field: string, max: number, { required = false, pattern }: { required?: boolean; pattern?: RegExp } = {}): string | null {
            const value = get(field);
            if (blank(value)) {
                if (required) fail(field, 'required');
                return null;
            }
            if (typeof value !== 'string') fail(field, 'string');
            else if (value.trim().length > max) fail(field, 'max.string', { max });
            else if (pattern && !pattern.test(value.trim())) fail(field, 'regex');
            else return value.trim().replaceAll('\0', '');
            return null;
        },
        choice(field: string, allowed: readonly string[], required = false): string | null {
            const value = get(field);
            if (blank(value)) {
                if (required) fail(field, 'required');
                return null;
            }
            if (typeof value === 'string' && allowed.includes(value)) return value;
            fail(field, 'in');
            return null;
        },
        number(field: string, min: number, max: number, { required = false, integer = true } = {}): number | null {
            const value = get(field);
            if (blank(value)) {
                if (required) fail(field, 'required');
                return null;
            }
            const number = typeof value === 'number' || typeof value === 'string' ? Number(value) : NaN;
            if (!Number.isFinite(number) || (integer && !Number.isInteger(number))) fail(field, integer ? 'integer' : 'numeric');
            else if (number < min || number > max) fail(field, 'between.numeric', { min, max });
            else return number;
            return null;
        },
        rows(field: string, max: number): number {
            const value = get(field) ?? [];
            if (!Array.isArray(value)) fail(field, 'array');
            else if (value.length > max) fail(field, 'max.array', { max });
            else return value.length;
            return 0;
        },
        /** A list of distinct values from a fixed set. */
        choices(field: string, allowed: readonly string[], { min = 0, max = allowed.length } = {}): string[] {
            const value = get(field) ?? [];
            if (!Array.isArray(value)) fail(field, 'array');
            else if (value.length < min) fail(field, 'required');
            else if (value.length > max) fail(field, 'max.array', { max });
            else if (!value.every((item) => typeof item === 'string' && allowed.includes(item))) fail(field, 'in');
            else return [...new Set(value as string[])];
            return [];
        },
        /** `[{code, level}]`, each language once. */
        languages(field = 'languages'): { code: string; level: string }[] {
            const result: { code: string; level: string }[] = [];
            const count = this.rows(field, 15);
            for (let i = 0; i < count; i++) {
                const code = this.string(`${field}.${i}.code`, 3, { required: true, pattern: /^[a-z]{2,3}$/ });
                const level = this.choice(`${field}.${i}.level`, ['A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'native'], true);
                if (code && result.some((row) => row.code === code)) fail(`${field}.${i}.code`, 'distinct');
                if (code && level) result.push({ code, level });
            }
            return result;
        },
    };
}
