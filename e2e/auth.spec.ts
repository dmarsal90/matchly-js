import 'dotenv/config';
import { expect, test } from '@playwright/test';
import { collectErrors } from './errors';

test('entrar y salir desde el formulario', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('/login');

    await page.locator('#email').fill('demo@example.com');
    await page.locator('#password').fill('clave-equivocada');
    await page.getByTestId('login-button').click();
    await expect(page.getByText('Estas credenciales no coinciden')).toBeVisible();
    await page.screenshot({ path: 'test-results-shots/login-error.png' });

    await page.locator('#password').fill(process.env.SEED_PASSWORD!);
    await page.getByTestId('login-button').click();
    await page.waitForURL('**/jobs**');
    await expect(page.getByText('Oferta de ejemplo 1', { exact: true })).toBeVisible();
    await page.screenshot({ path: 'test-results-shots/jobs-signed-in.png' });

    await page.getByTestId('sidebar-menu-button').click();
    await page.getByTestId('logout-button').click();
    await expect(page.getByRole('link', { name: 'Iniciar sesión' })).toBeVisible();
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login$/);
    expect(errors).toEqual([]);
});
