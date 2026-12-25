import 'dotenv/config';
import { execFileSync } from 'node:child_process';

// Tests delete rows freely, so they never run against the development database.
export function testDatabaseUrl(): string {
    const url = new URL(process.env.DATABASE_URL!);
    url.pathname = `${url.pathname.replace(/_test$/, '')}_test`;
    return url.toString();
}

export default function setup(): void {
    execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], { env: { ...process.env, DATABASE_URL: testDatabaseUrl() }, stdio: 'pipe' });
}
