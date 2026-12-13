import { expect, test } from '@playwright/test';
import { apiCreateCar, formatPln, uniqueBrand } from '../support/api';

test('language switch translates the application and survives reload', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page.locator('app-page-header h1')).toHaveText('Fleet overview');

  await page.getByRole('button', { name: 'PL' }).click();
  await expect(page.locator('app-page-header h1')).toHaveText('Przegląd floty');
  await expect(page.getByRole('link', { name: 'Pojazdy' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('carrental.language'))).toBe('pl');

  await page.getByRole('link', { name: 'Pojazdy' }).click();
  await expect(page.locator('app-page-header h1')).toHaveText('Pojazdy');

  await page.reload();
  await expect(page.locator('app-page-header h1')).toHaveText('Pojazdy');
  await expect(page.getByRole('button', { name: 'PL' })).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('button', { name: 'EN' }).click();
  await expect(page.locator('app-page-header h1')).toHaveText('Vehicles');
  expect(await page.evaluate(() => localStorage.getItem('carrental.language'))).toBe('en');
});

test('prices are always PLN and follow the active locale', async ({ page, request }) => {
  const brand = uniqueBrand('PRICE');
  await apiCreateCar(request, {
    brand,
    model: 'Locale',
    dailyPrice: 12345.5,
    isAvailable: true,
  });

  await page.goto('/vehicles');
  const search = page.getByLabel('Search by brand');
  await search.fill(brand);
  await search.press('Enter');

  const row = page.locator('app-vehicle-table tbody tr').first();
  await expect(row).toContainText(formatPln(12345.5, 'en-US'));

  await page.getByRole('button', { name: 'PL' }).click();
  await expect(page.locator('app-vehicle-table tbody tr').first()).toContainText(
    formatPln(12345.5, 'pl-PL'),
  );
});

test('theme switch changes the palette and is remembered', async ({ page }) => {
  await page.goto('/dashboard');
  const html = page.locator('html');

  await expect(html).not.toHaveClass(/dark-theme/);
  const lightBackground = await page
    .locator('body')
    .evaluate((body) => getComputedStyle(body).backgroundColor);

  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await expect(html).toHaveClass(/dark-theme/);
  expect(await page.evaluate(() => localStorage.getItem('carrental.theme'))).toBe('dark');
  await page.waitForTimeout(350);

  const darkBackground = await page
    .locator('body')
    .evaluate((body) => getComputedStyle(body).backgroundColor);
  expect(darkBackground).not.toBe(lightBackground);

  await page.reload();
  await expect(html).toHaveClass(/dark-theme/);
  await expect(page.getByRole('button', { name: 'Switch to light theme' })).toBeVisible();

  await page.getByRole('button', { name: 'Switch to light theme' }).click();
  await expect(html).not.toHaveClass(/dark-theme/);
  expect(await page.evaluate(() => localStorage.getItem('carrental.theme'))).toBe('light');
});

test('secondary text and the primary button keep WCAG AA contrast', async ({ page }) => {
  await page.goto('/vehicles');
  await expect(page.locator('.list-meta__note')).toBeVisible();

  const meta = await page.locator('.list-meta__note').evaluate((element) => ({
    color: getComputedStyle(element).color,
    background: getComputedStyle(document.body).backgroundColor,
  }));
  expect(contrastRatio(meta.color, meta.background)).toBeGreaterThanOrEqual(4.5);

  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await expect(page.locator('html')).toHaveClass(/dark-theme/);
  await page.waitForTimeout(350);

  const button = await page.getByRole('button', { name: 'Add car' }).evaluate((element) => ({
    color: getComputedStyle(element).color,
    background: getComputedStyle(element).backgroundColor,
  }));
  expect(contrastRatio(button.color, button.background)).toBeGreaterThanOrEqual(4.5);
});

function contrastRatio(foreground: string, background: string): number {
  const lighter = Math.max(luminance(foreground), luminance(background));
  const darker = Math.min(luminance(foreground), luminance(background));
  return (lighter + 0.05) / (darker + 0.05);
}

function luminance(color: string): number {
  const [red, green, blue] = channels(color).map((value) => {
    const channel = value / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function channels(color: string): [number, number, number] {
  const match = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(color);
  if (match === null) {
    throw new Error(`Unsupported color format: ${color}`);
  }
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}
