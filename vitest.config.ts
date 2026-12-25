import { tmpdir } from 'node:os';
import { join } from 'node:path';
import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';
import { testDatabaseUrl } from './test/db.js';

// No key of the developer's shell may reach a test: nothing here talks to a real model.
const noAi = Object.fromEntries(
    ['ANTHROPIC', 'OPENAI', 'DEEPSEEK', 'GEMINI', 'GROQ', 'HUGGINGFACE', 'OPENROUTER', 'NVIDIA', 'MISTRAL'].map((name) => [`${name}_API_KEY`, '']),
);

export default defineConfig({
    plugins: [swc.vite({ tsconfigFile: "tsconfig.server.json", module: { type: 'es6' } })],
    test: { include: ['test/**/*.spec.ts', 'extension/**/*.test.js'], fileParallelism: false, globalSetup: 'test/db.ts', env: { DATABASE_URL: testDatabaseUrl(), STORAGE_DIR: join(tmpdir(), 'matchly-test-storage'), SUPABASE_URL: '', RESEND_API_KEY: '', BREVO_API_KEY: '', MAILPIT_URL: '', ...noAi, OLLAMA_BASE_URL: '', ANTHROPIC_BASE_URL: '', ANTHROPIC_AUTH_TOKEN: '' } },
});
