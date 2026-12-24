import { expect, test } from '@playwright/test';

test('un token caducado avisa también a quien no ha entrado', async ({ page, context }) => {
    await page.goto('/login');
    await page.locator('#email').fill('demo@example.com');
    await page.locator('#password').fill('da-igual');
    await context.clearCookies({ name: 'XSRF-TOKEN' });
    await page.getByTestId('login-button').click();
    await expect(page.locator('[data-sonner-toast]')).toBeVisible();
});
