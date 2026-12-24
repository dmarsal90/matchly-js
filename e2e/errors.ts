import type { Page } from '@playwright/test';

export function collectErrors(page: Page): string[] {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${new URL(r.url()).pathname}`));
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
    return errors;
}
