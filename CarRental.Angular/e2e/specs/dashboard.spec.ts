import { expect, test } from '@playwright/test';
import {
  apiCreateCar,
  apiGetCars,
  apiGetStatistics,
  formatPln,
  uniqueBrand,
} from '../support/api';

test('dashboard shows API-backed statistics and the fleet preview', async ({ page, request }) => {
  await apiCreateCar(request, {
    brand: uniqueBrand('DASH'),
    model: 'Preview',
    dailyPrice: 111.11,
    isAvailable: true,
  });

  const cars = await apiGetCars(request);
  const total = await apiGetStatistics(request);
  const available = cars.filter((car) => car.isAvailable).length;
  const unavailable = cars.length - available;

  await page.goto('/dashboard');

  await expect(page.locator('app-page-header h1')).toHaveText('Fleet overview');
  await expect(page.locator('.stat-card[data-tone="total"] .stat-card__value')).toHaveText(
    String(total),
  );
  await expect(page.locator('.stat-card[data-tone="displayed"] .stat-card__value')).toHaveText(
    String(cars.length),
  );
  await expect(page.locator('.stat-card[data-tone="available"] .stat-card__value')).toHaveText(
    String(available),
  );
  await expect(page.locator('.stat-card[data-tone="unavailable"] .stat-card__value')).toHaveText(
    String(unavailable),
  );

  await expect(page.locator('table.fleet-table tbody tr')).toHaveCount(cars.length);
  if (cars.length > 0) {
    await expect(page.locator('table.fleet-table tbody tr').first()).toContainText(
      formatPln(cars[0].dailyPrice, 'en-US'),
    );
  }

  await page.getByRole('link', { name: 'Manage fleet' }).click();
  await expect(page).toHaveURL(/\/vehicles$/);
  await expect(page.locator('app-page-header h1')).toHaveText('Vehicles');
});
