import 'dotenv/config';
import { expect, test } from '@playwright/test';
import { collectErrors } from './errors';

for (const width of [375, 1280]) {
    test(`preparar, aprobar y descargar una candidatura a ${width}px`, async ({ page }) => {
        const errors = collectErrors(page);
        await page.setViewportSize({ width, height: 900 });
        await page.goto('/login');
        await page.locator('#email').fill('demo@example.com');
        await page.locator('#password').fill(process.env.SEED_PASSWORD!);
        await page.getByTestId('login-button').click();
        await page.waitForURL('**/jobs**');

        await page.getByText('Oferta de ejemplo 1', { exact: true }).click();
        await page.waitForURL(/\/jobs\/\d+/);
        await page.getByRole('button', { name: 'Generar CV para esta oferta' }).click();
        const dialog = page.getByRole('dialog');
        await dialog.locator('button[type="submit"]').click();
        await page.waitForURL('**/applications/packages/*');
        await page.getByRole('button', { name: /Aprobar/ }).click();
        await expect(page.getByRole('link', { name: /Descargar/ }).first()).toBeVisible();
        await page.screenshot({ path: `test-results-shots/package-${width}.png`, fullPage: true });

        const file = await page.request.get(`${page.url()}/resume.pdf`);
        expect(file.headers()['content-type']).toBe('application/pdf');
        for (const path of ['/applications', '/spontaneous']) {
            await page.goto(path);
            await expect(page.locator('h1, h2').first()).toBeVisible();
        }
        await page.screenshot({ path: `test-results-shots/spontaneous-${width}.png`, fullPage: true });
        expect(errors).toEqual([]);
    });
}
