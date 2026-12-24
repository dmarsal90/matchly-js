import { tmpdir } from 'node:os';
import { join } from 'node:path';
import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';
import { testDatabaseUrl } from './test/db.js';

export default defineConfig({
    plugins: [swc.vite({ tsconfigFile: "tsconfig.server.json", module: { type: 'es6' } })],
    test: { include: ['test/**/*.spec.ts'], fileParallelism: false, globalSetup: 'test/db.ts', env: { DATABASE_URL: testDatabaseUrl(), STORAGE_DIR: join(tmpdir(), 'matchly-test-storage'), SUPABASE_URL: '' } },
});
