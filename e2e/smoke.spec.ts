import { expect, test, type Page } from '@playwright/test';

export function collectErrors(page: Page): string[] {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${new URL(r.url()).pathname}`));
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
    return errors;
}

for (const width of [375, 768, 1280]) {
    for (const path of ['/', '/privacy', '/terms']) {
        test(`${path} a ${width}px`, async ({ page }, info) => {
            const errors = collectErrors(page);
            await page.setViewportSize({ width, height: 800 });
            await page.goto(path);
            await expect(page.locator('h1').first()).toBeVisible();
            await page.screenshot({ path: info.outputPath('page.png'), fullPage: true });
            await page.screenshot({ path: `test-results-shots/${path.replace('/', '') || 'home'}-${width}.png` });
            expect(errors).toEqual([]);
        });
    }
}
