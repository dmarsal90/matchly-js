import { defineConfig } from '@playwright/test';

export default defineConfig({
    testDir: 'e2e',
    workers: 1,
    use: { baseURL: 'http://localhost:3100', locale: 'es-ES', testIdAttribute: 'data-test' },
    webServer: {
        command: 'PORT=3100 APP_URL=http://localhost:3100 pnpm start', url: 'http://localhost:3100/terms',
        reuseExistingServer: false,
        // Nothing here talks to a real model, whatever keys the shell has.
        env: Object.fromEntries(['ANTHROPIC', 'OPENAI', 'DEEPSEEK', 'GEMINI', 'GROQ', 'HUGGINGFACE', 'OPENROUTER', 'NVIDIA', 'MISTRAL'].map((name) => [`${name}_API_KEY`, ''])),
    },
});
