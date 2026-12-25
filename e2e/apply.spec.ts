import 'dotenv/config';
import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { collectErrors } from './errors';

/** A new one each run that meets the production rules. */
const strongOne = () => ['Aa1!', randomUUID()].join('');

test('preparar, aprobar y descargar una candidatura', async ({ page }) => {
const errors = collectErrors(page);
    await page.setViewportSize({ width: 375, height: 900 });
    // Its own account, verified directly: the demo one allows few sign-ins a minute.
    const email = `apply-${randomUUID()}@example.com`;
    const password = strongOne();
    await page.goto('/register');
    await page.locator('#name').fill('Persona de prueba');
    await page.locator('#email').fill(email);
    await page.locator('#password').fill(password);
    await page.locator('#password_confirmation').fill(password);
    await page.getByTestId('register-user-button').click();
    await page.waitForURL('**/jobs**');
    const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await db.connect();
    await db.query('UPDATE users SET email_verified_at = now() WHERE email = $1', [email]);
    await db.end();
    await page.goto('/jobs');

    await page.getByText('Oferta de ejemplo 1', { exact: true }).click();
    await page.waitForURL(/\/jobs\/\d+/);
    await page.getByRole('button', { name: 'Generar CV para esta oferta' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.locator('button[type="submit"]').click();
    await page.waitForURL('**/applications/packages/*');
    await page.getByRole('button', { name: /Aprobar/ }).click();
    await expect(page.getByRole('link', { name: /Descargar/ }).first()).toBeVisible();
    for (const width of [375, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        await page.screenshot({ path: `test-results-shots/package-${width}.png`, fullPage: true });
    }

    const file = await page.request.get(`${page.url()}/resume.pdf`);
    expect(file.headers()['content-type']).toBe('application/pdf');
    // The board offers the interview page once the application was sent.
    await page.getByRole('button', { name: 'Ya la he enviado' }).click();
    await expect(page.getByText('Marcada como enviada').first()).toBeVisible();
    await page.goto('/applications');
    await page.locator('a[href*="/interview-prep"]').first().click();
    await page.getByRole('button', { name: 'Generar el pack' }).click();
    await page.getByRole('link', { name: 'Hacer un simulacro' }).click({ timeout: 15_000 });
    await page.waitForURL('**/interview-prep/mock');
    await expect(page.getByRole('heading').first()).toBeVisible();
    await page.screenshot({ path: 'test-results-shots/mock.png', fullPage: true });

    for (const path of ['/alerts', '/radar', '/notifications', '/settings/notifications', '/insights', '/applications', '/spontaneous']) {
        await page.goto(path);
        await expect(page.locator('h1, h2').first()).toBeVisible();
    }
    await page.screenshot({ path: `test-results-shots/spontaneous.png`, fullPage: true });
    expect(errors).toEqual([]);
});
