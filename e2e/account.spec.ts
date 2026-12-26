import 'dotenv/config';
import { expect, type Page, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { generate } from 'otplib';
import { collectErrors } from './errors';

/** A new one each run that meets the production rules. */
const strongOne = () => ['Aa1!', randomUUID()].join('');

async function signIn(page: Page) {
    await page.goto('/login');
    await page.locator('#email').fill('demo@example.com');
    await page.locator('#password').fill(process.env.SEED_PASSWORD!);
    await page.getByTestId('login-button').click();
    await page.waitForURL('**/jobs**');
}

async function confirmPassword(page: Page) {
    await page.waitForURL('**/user/confirm-password');
    await page.locator('#password').fill(process.env.SEED_PASSWORD!);
    await page.getByTestId('confirm-password-button').click();
}

test('crear una cuenta lleva a verificar el correo y los ajustes esperan', async ({ page }) => {
    const errors = collectErrors(page);
    const password = strongOne();
    await page.goto('/register');
    await page.locator('#name').fill('Persona de prueba');
    await page.locator('#email').fill(`e2e-${Date.now()}@example.com`);
    await page.locator('#password').fill(password);
    await page.locator('#password_confirmation').fill(password);
    await page.getByTestId('register-user-button').click();
    await page.waitForURL('**/jobs**');
    await page.goto('/settings/privacy');
    await expect(page).toHaveURL(/\/email\/verify$/);
    await expect(page.getByRole('button', { name: /Reenviar/ })).toBeVisible();
    await page.screenshot({ path: 'test-results-shots/verify-email.png' });
    await page.goto('/forgot-password');
    await expect(page).toHaveURL(/\/jobs$/);
    expect(errors).toEqual([]);
});

test('ajustes, doble factor y llave de acceso', async ({ page, context }) => {
    const errors = collectErrors(page);
    // A software authenticator, so the passkey ceremonies run for real.
    const cdp = await context.newCDPSession(page);
    await cdp.send('WebAuthn.enable');
    await cdp.send('WebAuthn.addVirtualAuthenticator', {
        options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
    });
    await signIn(page);

    for (const path of ['profile', 'appearance', 'privacy', 'ai']) {
        await page.goto(`/settings/${path}`);
        await expect(page.locator('h1, h2').first()).toBeVisible();
        await page.screenshot({ path: `test-results-shots/settings-${path}.png`, fullPage: true });
    }

    // The bell keeps a websocket open, and a new notice would arrive through it.
    const opening = page.waitForEvent('websocket', (socket) => socket.url().endsWith('/live'));
    await page.goto('/applications');
    await expect(page.locator('h1, h2').first()).toBeVisible();
    const socket = await opening;
    await page.waitForTimeout(500);
    expect(socket.isClosed()).toBe(false);

    // The admin panel fits a desktop and a phone screen.
    const size = page.viewportSize()!;
    execFileSync('pnpm', ['users:admin', 'grant', 'demo@example.com']);
    try {
        for (const width of [1280, 390]) {
            await page.setViewportSize({ width, height: 800 });
            for (const section of ['', '/jobs', '/sources', '/companies', '/users', '/runs', '/vitals']) {
                await page.goto(`/admin${section}`);
                await expect(page.locator('h1')).toBeVisible();
                expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
                if (section === '' || section === '/companies') await page.screenshot({ path: `test-results-shots/admin${section.replace('/', '-')}-${width}.png` });
            }
        }
        // Sorting by a header and loading a row into the form.
        await page.setViewportSize({ width: 1280, height: 800 });
        await page.goto('/admin/companies');
        await page.getByRole('button', { name: /^Name/ }).click();
        await expect(page).toHaveURL(/sort=-name/);
        await page.getByRole('button', { name: 'Edit' }).first().click();
        await expect(page.getByLabel('Identifier', { exact: true })).not.toHaveValue('');
        await page.getByRole('button', { name: 'Save changes' }).click();
        await expect(page.getByRole('button', { name: 'Add company' })).toBeVisible();
        await page.screenshot({ path: 'test-results-shots/admin-companies-sorted.png' });
    } finally {
        execFileSync('pnpm', ['users:admin', 'revoke', 'demo@example.com']);
    }
    await page.setViewportSize(size);

    await page.goto('/market');
    await expect(page.locator('h1, h2').first()).toBeVisible();

    await page.goto('/settings/security');
    await confirmPassword(page);
    await page.waitForURL('**/settings/security');

    await page.getByRole('button', { name: 'Activar 2FA' }).click();
    const dialog = page.getByRole('dialog');
    const secret = await dialog.locator('input[readonly]').inputValue();
    await page.screenshot({ path: 'test-results-shots/two-factor-setup.png' });
    await dialog.getByRole('button', { name: 'Continuar', exact: true }).click();
    await page.locator('#otp').pressSequentially(await generate({ secret }));
    await dialog.getByRole('button', { name: 'Confirmar', exact: true }).click();
    await page.getByRole('button', { name: 'Desactivar 2FA' }).click();
    await expect(page.getByRole('button', { name: 'Activar 2FA' })).toBeVisible();

    await page.getByRole('button', { name: 'Añadir llave de acceso' }).click();
    await page.getByLabel('Nombre de la llave').fill('Llave de prueba');
    await page.getByRole('button', { name: 'Registrar llave' }).click();
    await expect(page.getByText('Llave de prueba')).toBeVisible();
    await page.screenshot({ path: 'test-results-shots/settings-security.png', fullPage: true });

    await context.clearCookies();
    await page.goto('/login');
    await page.getByRole('button', { name: 'Entrar con una llave de acceso' }).click();
    await page.waitForURL('**/jobs**');

    await page.goto('/settings/security');
    await confirmPassword(page);
    await page.getByRole('button', { name: 'Quitar' }).first().click();
    await page.getByRole('dialog').getByRole('button', { name: 'Quitar llave de acceso' }).click();
    await expect(page.getByText('Aún no tienes llaves de acceso')).toBeVisible();

    // A translation asked for while the page's module loads leaves the whole app showing raw keys, in English only:
    // it matches the translator's default, so the file is never fetched. Same session: no extra sign-in to be limited.
    const english = await context.browser()!.newContext({ locale: 'en-US', storageState: await context.storageState() });
    const direct = await english.newPage();
    await direct.goto(new URL('/settings/security', page.url()).href);
    await expect(direct.locator('main')).toContainText('Current password');
    await english.close();
    expect(errors).toEqual([]);
});
