import { expect, test } from '@playwright/test';
import { collectErrors } from './errors';

for (const width of [375, 768, 1280]) {
    test(`listado y paginación a ${width}px`, async ({ page }) => {
        const errors = collectErrors(page);
        await page.setViewportSize({ width, height: 800 });
        await page.goto('/jobs');
        await expect(page.getByText('Oferta de ejemplo 1', { exact: true })).toBeVisible();
        await page.screenshot({ path: `test-results-shots/jobs-${width}.png` });
        await page.goto('/jobs?page=2');
        await expect(page.getByText('Oferta de ejemplo 21', { exact: true })).toBeVisible();
        await page.goto('/jobs');
        await page.getByRole('button', { name: /Siguiente/ }).or(page.getByRole('link', { name: /Siguiente/ })).first().click();
        await expect(page).toHaveURL(/page=2/);
        await expect(page.getByText('Oferta de ejemplo 21', { exact: true })).toBeVisible();
        expect(errors).toEqual([]);
    });
}
