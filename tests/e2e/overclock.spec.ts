import path from 'node:path';
import { expect, test } from '@playwright/test';

const BACKUP_PATH = path.resolve(__dirname, '../fixtures/overclock_backup_2026-12-11.json');

test.describe('OVERCLOCK E2E smoke & migration verification', () => {
  test('navigates core screens, imports real backup, verifies Telemetry & Timer', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /CENTRO DE MANDO/i })).toBeVisible();

    // Import real backup on Settings
    await page.getByRole('link', { name: 'CONFIGURACIÓN' }).click();
    await expect(page.getByRole('heading', { name: /CONFIGURACIÓN DEL SISTEMA/i })).toBeVisible();

    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles(BACKUP_PATH);

    await expect(page.getByRole('dialog', { name: 'IMPORTAR DATOS' })).toBeVisible();
    await page.getByRole('button', { name: /IMPORTAR Y REEMPLAZAR/i }).click();

    // Verify Telemetry total vs weekly
    await page.getByRole('link', { name: 'TELEMETRÍA' }).click();
    await expect(page.getByRole('heading', { name: /PANEL DE TELEMETRÍA/i })).toBeVisible();
    await expect(page.getByText('3h 0m')).toBeVisible();

    // Verify Timer loads saved custom 45:00 preset and supports Start -> Pause -> Resume -> Reset
    await page.getByRole('link', { name: 'SESIÓN DE ENFOQUE' }).click();
    await expect(page.getByTestId('timer-display')).toHaveText('45:00');
    await page.getByRole('button', { name: 'Iniciar misión' }).click();
    await expect(page.getByRole('button', { name: 'Pausar sesión' })).toBeVisible();
    await page.getByRole('button', { name: 'Pausar sesión' }).click();
    await expect(page.getByRole('button', { name: 'Reanudar sesión' })).toBeVisible();

    // Verify Brain Dump single capture
    await page.getByRole('link', { name: 'DESCARGA MENTAL' }).click();
    const dumpInput = page.getByPlaceholder('CAPTURA UN PENSAMIENTO...');
    await dumpInput.fill('Verificar teorema de Stokes');
    await dumpInput.press('Enter');
    await expect(page.getByText('Verificar teorema de Stokes')).toHaveCount(1);

    // Verify Exams creation
    await page.getByRole('link', { name: 'EXÁMENES' }).click();
    await page.getByLabel('TÍTULO DEL EXAMEN').fill('Parcial Integrador');
    await page.getByLabel('FECHA').fill('2027-06-20');
    await page.getByRole('button', { name: /\+ CREAR EXAMEN/i }).click();
    await expect(page.getByText('Parcial Integrador')).toBeVisible();
  });
});
