import 'dotenv/config';
import { expect, test } from '@playwright/test';
import { strToU8, zipSync } from 'fflate';
import { collectErrors } from './errors';

for (const width of [375, 1280]) {
    test(`perfil, CV y cuestionario a ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        await page.goto('/login');
        await page.locator('#email').fill('demo@example.com');
        await page.locator('#password').fill(process.env.SEED_PASSWORD!);
        await page.getByTestId('login-button').click();
        await page.waitForURL('**/jobs**');
        const errors = collectErrors(page);

        await page.goto('/profile');
        await page.locator('#headline').fill(`Desarrolladora ${width}`);
        await page.getByRole('button', { name: 'Guardar perfil' }).click();
        await expect(page.getByText('Perfil guardado').first()).toBeVisible();
        await page.reload();
        await expect(page.locator('#headline')).toHaveValue(`Desarrolladora ${width}`);
        // Upload a CV and remove it again, so repeated runs do not reach the limit.
        const content = Buffer.from(zipSync({ 'word/document.xml': strToU8('<w:p><w:t>Ingeniera de datos</w:t></w:p>') }));
        await page.locator('#cv-file').setInputFiles({ name: `cv-${width}.docx`, mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: content });
        await page.locator('#cv-consent').click();
        await page.getByRole('button', { name: 'Subir CV' }).click();
        const row = page.getByRole('listitem').filter({ hasText: `cv-${width}.docx` });
        await expect(row).toContainText('Texto extraído');
        await page.screenshot({ path: `test-results-shots/profile-${width}.png`, fullPage: true });
        page.on('dialog', (dialog) => dialog.accept());
        await row.getByRole('button', { name: /Eliminar|Borrar/ }).click();
        await expect(row).toHaveCount(0);

        await page.goto('/profile/skills');
        await expect(page.getByRole('heading').first()).toBeVisible();
        await page.screenshot({ path: `test-results-shots/skills-${width}.png`, fullPage: true });

        await page.goto('/onboarding');
        await page.screenshot({ path: `test-results-shots/onboarding-${width}.png`, fullPage: true });
        expect(errors).toEqual([]);
    });
}
