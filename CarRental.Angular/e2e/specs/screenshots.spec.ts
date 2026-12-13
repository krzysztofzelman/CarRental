import { expect, test } from '@playwright/test';
import { apiCreateCar, uniqueBrand } from '../support/api';

test.use({ reducedMotion: 'reduce' });

test('capture desktop screenshots for the report', async ({ page, request }) => {
  await apiCreateCar(request, {
    brand: uniqueBrand('SHOT'),
    model: 'Executive',
    dailyPrice: 249.5,
    isAvailable: true,
  });

  await page.goto('/dashboard');
  await expect(page.locator('.stat-card').first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.screenshot({ path: 'e2e/screenshots/dashboard-light.png', fullPage: true });

  await page.getByRole('link', { name: 'Vehicles' }).click();
  await expect(page.locator('app-page-header h1')).toHaveText('Vehicles');
  const rows = page.locator('app-vehicle-table tbody tr');
  await expect(rows.first()).toBeVisible();
  await page.screenshot({ path: 'e2e/screenshots/vehicles-light.png', fullPage: true });

  await page.getByRole('button', { name: 'Add car' }).click();
  await page.screenshot({ path: 'e2e/screenshots/vehicle-form-add.png' });
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();

  const firstRow = rows.first();
  await firstRow.getByRole('button', { name: /View details #/ }).click();
  await expect(page.getByRole('dialog')).toContainText('Vehicle details');
  await page.screenshot({ path: 'e2e/screenshots/vehicle-details.png' });
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();

  await rows.first().getByRole('button', { name: /Edit #/ }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: /Edit car #/ })).toBeVisible();
  await page.screenshot({ path: 'e2e/screenshots/vehicle-form-edit.png' });
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();

  await rows.first().getByRole('button', { name: /Delete #/ }).click();
  await expect(page.getByRole('dialog')).toContainText('This action cannot be undone.');
  await page.screenshot({ path: 'e2e/screenshots/vehicle-delete.png' });
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();

  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await page.getByRole('link', { name: 'Dashboard' }).click();
  await expect(page.locator('.stat-card').first()).toBeVisible();
  await page.screenshot({ path: 'e2e/screenshots/dashboard-dark.png', fullPage: true });

  await page.getByRole('button', { name: 'Switch to light theme' }).click();
  await page.getByRole('button', { name: 'PL' }).click();
  await page.getByRole('link', { name: 'Pojazdy' }).click();
  await expect(page.locator('app-page-header h1')).toHaveText('Pojazdy');
  await page.screenshot({ path: 'e2e/screenshots/vehicles-pl.png', fullPage: true });
});
