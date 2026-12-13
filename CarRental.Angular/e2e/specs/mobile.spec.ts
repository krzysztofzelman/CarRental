import { expect, test } from '@playwright/test';

test.use({ reducedMotion: 'reduce' });

test('mobile navigation, table scrolling and dialog sizing', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page.locator('app-page-header h1')).toHaveText('Fleet overview');

  await page.getByRole('button', { name: 'Open navigation' }).click();
  const vehiclesLink = page.getByRole('link', { name: 'Vehicles' });
  await expect(vehiclesLink).toBeVisible();
  await vehiclesLink.click();

  await expect(page.locator('app-page-header h1')).toHaveText('Vehicles');
  await expect(page.getByRole('link', { name: 'Vehicles' })).toBeHidden();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);

  const scrollContainer = page.locator('app-vehicle-table .table-scroll');
  await expect(scrollContainer).toBeVisible();
  const sizes = await scrollContainer.evaluate((element) => ({
    scrollWidth: element.scrollWidth,
    clientWidth: element.clientWidth,
  }));
  expect(sizes.scrollWidth).toBeGreaterThan(sizes.clientWidth);

  await page.getByRole('button', { name: 'Add car' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const box = await dialog.boundingBox();
  const viewport = page.viewportSize();
  expect(box).not.toBeNull();
  expect(viewport).not.toBeNull();
  expect(box!.width).toBeLessThanOrEqual(viewport!.width);
  await page.screenshot({ path: 'e2e/screenshots/mobile-add-car.png' });

  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  await page.screenshot({ path: 'e2e/screenshots/mobile-vehicles.png', fullPage: true });

  await page.getByRole('button', { name: 'Open navigation' }).click();
  await expect(page.getByRole('link', { name: 'Dashboard' })).toBeVisible();
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'e2e/screenshots/mobile-menu.png' });
});

test('a 60-character search term does not widen the shell', async ({ page }) => {
  const term = 'X'.repeat(60);

  await page.goto('/vehicles');
  await page.getByLabel('Search by brand').fill(term);
  await page.getByLabel('Search by brand').press('Enter');
  await expect(page.getByText('No vehicles found')).toBeVisible();
  await expect(
    page.getByText(`Search results for “${term}” · vehicles: 0`),
  ).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);

  const shell = await page.locator('.shell__content').evaluate((element) => ({
    scrollWidth: element.scrollWidth,
    clientWidth: element.clientWidth,
  }));
  expect(shell.scrollWidth).toBeLessThanOrEqual(shell.clientWidth + 1);
});
