import { describe, expect, it } from 'vitest';
import { loadEnv } from '../src/config/env.js';

const valid = { DATABASE_URL: 'postgresql://localhost/x', APP_KEY: 'k'.repeat(32) };

describe('loadEnv', () => {
    it('rechaza arrancar sin secretos', () => {
        expect(() => loadEnv({})).toThrow(/DATABASE_URL/);
        expect(() => loadEnv({ ...valid, APP_KEY: 'corta' })).toThrow(/APP_KEY/);
        expect(loadEnv(valid).port).toBe(3000);
    });
});
