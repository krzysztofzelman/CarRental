import { expect, Page, test } from '@playwright/test';
import {
  apiCreateCar,
  apiDeleteCar,
  apiSearchCars,
  formatPln,
  uniqueBrand,
} from '../support/api';

function rows(page: Page) {
  return page.locator('app-vehicle-table tbody tr');
}

function searchField(page: Page) {
  return page.getByLabel('Search by brand');
}

async function search(page: Page, brand: string): Promise<void> {
  await searchField(page).fill(brand);
  await searchField(page).press('Enter');
  await expect(rows(page)).toHaveCount(1);
}

test('a pending PUT keeps its lock after leaving and returning to Vehicles', async ({
  page,
  request,
}) => {
  const brand = uniqueBrand('PENDING');
  const car = await apiCreateCar(request, {
    brand,
    model: 'Original',
    dailyPrice: 80,
    isAvailable: true,
  });

  await page.goto('/dashboard');
  await page.getByRole('link', { name: 'Manage fleet' }).click();
  await expect(page.locator('app-page-header h1')).toHaveText('Vehicles');
  await search(page, brand);
  await page.getByRole('button', { name: `Edit #${car.id}` }).click();

  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Model').fill('PENDING-MODEL');

  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  let putCount = 0;

  await page.route(`**/Cars/${car.id}`, async (route) => {
    if (route.request().method() !== 'PUT') {
      await route.continue();
      return;
    }
    putCount += 1;
    const response = await route.fetch();
    await gate;
    await route.fulfill({ response }).catch(() => undefined);
  });

  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(dialog.locator('button[type="submit"]')).toBeDisabled();

  // Leave through browser history while the response is still held.
  await page.goBack();
  await expect(page.locator('app-page-header h1')).toHaveText('Fleet overview');
  await page.getByRole('link', { name: 'Manage fleet' }).click();
  await expect(page.locator('app-page-header h1')).toHaveText('Vehicles');

  await expect(page.locator('app-vehicle-table, app-empty-state').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add car' })).toBeDisabled();

  release();
  await expect(page.getByRole('button', { name: 'Add car' })).toBeEnabled({
    timeout: 15_000,
  });

  await search(page, brand);
  await expect(rows(page).first()).toContainText('PENDING-MODEL');
  expect(putCount).toBe(1);

  const stored = (await apiSearchCars(request, brand))[0];
  expect(stored.model).toBe('PENDING-MODEL');
});

test('an unconfirmed POST blocks resubmission and offers a brand check', async ({
  page,
  request,
}) => {
  const brand = uniqueBrand('UNCONFIRMED');

  await page.goto('/vehicles');
  await page.getByRole('button', { name: 'Add car' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Brand').fill(brand);
  await dialog.getByLabel('Model').fill('Ambiguous');
  await dialog.getByLabel(/Daily price/).fill('77.70');

  let posts = 0;
  await page.route('**/Cars', async (route) => {
    if (route.request().method() !== 'POST') {
      await route.continue();
      return;
    }
    posts += 1;
    // Send the request so the API really creates the row, then replace the
    // confirmation with an unreadable body.
    await route.fetch();
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: '{"id":',
    });
  });

  await dialog.getByRole('button', { name: 'Create car' }).click();

  await expect(dialog.getByText('Save result not confirmed')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Create car' })).toBeDisabled();
  expect(posts).toBe(1);

  await dialog.getByRole('button', { name: 'Check current data' }).click();
  await expect(dialog.getByText(/A matching car already exists/)).toBeVisible();
  expect(posts).toBe(1);

  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect.poll(async () => (await apiSearchCars(request, brand)).length).toBe(1);
});

test('a POST timeout is reported as unconfirmed and is not retried automatically', async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  const brand = uniqueBrand('TIMEOUT');

  await page.goto('/vehicles');
  await page.getByRole('button', { name: 'Add car' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Brand').fill(brand);
  await dialog.getByLabel('Model').fill('Slow');
  await dialog.getByLabel(/Daily price/).fill('42');

  let posts = 0;
  await page.route('**/Cars', async (route) => {
    if (route.request().method() !== 'POST') {
      await route.continue();
      return;
    }
    posts += 1;
    await new Promise((resolve) => setTimeout(resolve, 25_000));
    await route.continue().catch(() => undefined);
  });

  await dialog.getByRole('button', { name: 'Create car' }).click();

  await expect(dialog.getByText('Save result not confirmed')).toBeVisible({
    timeout: 30_000,
  });
  await expect(dialog.getByRole('button', { name: 'Create car' })).toBeDisabled();

  await page.waitForTimeout(2_000);
  expect(posts).toBe(1);
  await expect(dialog.getByRole('button', { name: 'Create car' })).toBeDisabled();
  await expect.poll(async () => (await apiSearchCars(request, brand)).length).toBe(0);
});

test('the results counter never describes a previous search', async ({ page }) => {
  await page.goto('/vehicles');
  await expect(page.getByText(/Fleet list · vehicles: \d+/)).toBeVisible();

  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));

  await page.route('**/Cars/search**', async (route) => {
    await gate;
    await route.continue().catch(() => undefined);
  });

  await searchField(page).fill('NoSuchBrandX');
  await searchField(page).press('Enter');

  await expect(page.locator('.state mat-spinner')).toBeVisible();
  await expect(page.getByText(/Fleet list · vehicles:/)).toHaveCount(0);
  await expect(page.getByText(/Search results for/)).toHaveCount(0);

  release();
  await expect(page.getByText('No vehicles found')).toBeVisible();
  await expect(
    page.getByText('Search results for “NoSuchBrandX” · vehicles: 0'),
  ).toBeVisible();
});

test('editing only the model preserves an exact stored price', async ({ page, request }) => {
  const brand = uniqueBrand('PRECISE');
  const car = await apiCreateCar(request, {
    brand,
    model: 'Exact',
    dailyPrice: 123.123456789,
    isAvailable: true,
  });

  await page.goto('/vehicles');
  await search(page, brand);
  await page.getByRole('button', { name: `Edit #${car.id}` }).click();

  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel(/Daily price/)).toHaveValue('123.123456789');

  await dialog.getByLabel('Model').fill('Exact Updated');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(dialog).toBeHidden();

  const stored = (await apiSearchCars(request, brand))[0];
  expect(stored.model).toBe('Exact Updated');
  expect(stored.dailyPrice).toBe(123.123456789);
  await expect(rows(page).first()).toContainText(formatPln(123.123456789, 'en-US'));
});

test('editing only the brand keeps a tiny price unchanged', async ({ page, request }) => {
  const brand = uniqueBrand('TINY');
  const car = await apiCreateCar(request, {
    brand,
    model: 'Tiny',
    dailyPrice: 0.001,
    isAvailable: true,
  });

  await page.goto('/vehicles');
  await search(page, brand);
  await page.getByRole('button', { name: `Edit #${car.id}` }).click();

  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel(/Daily price/)).toHaveValue('0.001');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(dialog).toBeHidden();

  const stored = (await apiSearchCars(request, brand))[0];
  expect(stored.dailyPrice).toBe(0.001);
});

test('a details response for another id is treated as a contract error', async ({
  page,
  request,
}) => {
  const brand = uniqueBrand('CONTRACT');
  const first = await apiCreateCar(request, {
    brand,
    model: 'First',
    dailyPrice: 10,
    isAvailable: true,
  });
  const second = await apiCreateCar(request, {
    brand,
    model: 'Second',
    dailyPrice: 20,
    isAvailable: false,
  });

  await page.route(`**/Cars/${first.id}`, async (route) => {
    if (route.request().method() !== 'GET') {
      await route.continue();
      return;
    }
    const response = await route.fetch();
    const body = (await response.json()) as Record<string, unknown>;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ...body, id: second.id }),
    });
  });

  await page.goto('/vehicles');
  await searchField(page).fill(brand);
  await searchField(page).press('Enter');
  await expect(rows(page)).toHaveCount(2);
  await page.getByRole('button', { name: `View details #${first.id}` }).click();

  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('The API returned an unexpected response.')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Edit' })).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: 'Delete' })).toHaveCount(0);
});

test('an update of a vehicle deleted elsewhere refreshes the list and keeps the form', async ({
  page,
  request,
}) => {
  const brand = uniqueBrand('GONE');
  const car = await apiCreateCar(request, {
    brand,
    model: 'Doomed',
    dailyPrice: 33,
    isAvailable: true,
  });

  await page.goto('/vehicles');
  await search(page, brand);
  await page.getByRole('button', { name: `Edit #${car.id}` }).click();

  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Model').fill('Changed after delete');
  await apiDeleteCar(request, car.id);

  await dialog.getByRole('button', { name: 'Save changes' }).click();

  await expect(dialog.getByText('Vehicle no longer exists')).toBeVisible();
  await expect(dialog.getByLabel('Model')).toHaveValue('Changed after delete');
  await expect(dialog.getByRole('button', { name: 'Save changes' })).toBeDisabled();

  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('No vehicles found')).toBeVisible();
  await expect.poll(async () => (await apiSearchCars(request, brand)).length).toBe(0);
});
