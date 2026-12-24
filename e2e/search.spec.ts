import { expect, test } from '@playwright/test';
import { collectErrors } from './errors';

for (const width of [375, 1280]) {
    test(`buscar y abrir una oferta a ${width}px`, async ({ page }) => {
        const errors = collectErrors(page);
        await page.setViewportSize({ width, height: 800 });
        await page.goto('/jobs?q=ejemplo+7&sort=relevance');
        await expect(page.getByText('Oferta de ejemplo 7', { exact: true })).toBeVisible();
        await page.goto('/jobs?role=frontend&group=role');
        await expect(page.getByText('Oferta de ejemplo 2', { exact: true })).toBeVisible();
        await expect(page.getByText('Oferta de ejemplo 1', { exact: true })).toBeHidden();
        await page.screenshot({ path: `test-results-shots/search-${width}.png`, fullPage: true });
        await page.getByRole('link', { name: 'Oferta de ejemplo 2', exact: true }).click();
        await expect(page).toHaveURL(/\/jobs\/\d+\/oferta-de-ejemplo-2/);
        await expect(page.getByText('Oferta inventada para probar la aplicación.')).toBeVisible();
        await page.screenshot({ path: `test-results-shots/job-${width}.png`, fullPage: true });
        expect(errors).toEqual([]);
    });
}
