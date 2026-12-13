import { expect, Page, test } from '@playwright/test';
import { apiCreateCar, apiSearchCars, uniqueBrand } from '../support/api';

function rows(page: Page) {
  return page.locator('app-vehicle-table tbody tr');
}

function searchField(page: Page) {
  return page.getByLabel('Search by brand');
}

test('recovers from an unavailable API with Retry', async ({ page }) => {
  let fail = true;
  await page.route('**/Cars', async (route) => {
    if (fail) {
      fail = false;
      await route.abort('failed');
      return;
    }
    await route.continue();
  });

  await page.goto('/vehicles');

  await expect(page.getByRole('heading', { name: 'Could not load vehicles' })).toBeVisible();
  await expect(page.getByText(/Unable to reach the CarRental API/)).toBeVisible();

  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.locator('app-vehicle-table, app-empty-state').first()).toBeVisible();
});

test('Retry repeats exactly the failed search request', async ({ page, request }) => {
  const brand = uniqueBrand('RETRY');
  await apiCreateCar(request, {
    brand,
    model: 'Retry Me',
    dailyPrice: 77.7,
    isAvailable: true,
  });

  await page.goto('/vehicles');
  const seen: string[] = [];
  let failNext = true;

  await page.route('**/Cars/search**', async (route) => {
    const url = new URL(route.request().url());
    seen.push(url.searchParams.get('brand') ?? '');
    if (failNext) {
      failNext = false;
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ title: 'Injected failure' }),
      });
      return;
    }
    await route.continue();
  });

  await searchField(page).fill(brand);
  await searchField(page).press('Enter');

  await expect(page.getByRole('heading', { name: 'Could not load vehicles' })).toBeVisible();

  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).first()).toContainText(brand);
  expect(seen).toEqual([brand, brand]);
});

test('shows a loading indicator while the API is slow', async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));

  await page.route('**/Cars', async (route) => {
    await gate;
    await route.continue().catch(() => undefined);
  });

  await page.goto('/vehicles');
  await expect(page.locator('.state mat-spinner')).toBeVisible();

  release();
  await expect(rows(page).first()).toBeVisible();
});

test('a late details response cannot overwrite a newer dialog', async ({ page, request }) => {
  const brand = uniqueBrand('ORDER');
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
    const response = await route.fetch();
    await new Promise((resolve) => setTimeout(resolve, 1200));
    await route.fulfill({ response }).catch(() => undefined);
  });

  await page.goto('/vehicles');
  await searchField(page).fill(brand);
  await searchField(page).press('Enter');
  await expect(rows(page)).toHaveCount(2);

  await page.getByRole('button', { name: `View details #${first.id}` }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();

  await page.getByRole('button', { name: `View details #${second.id}` }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText(second.model);

  await page.waitForTimeout(1500);
  await expect(dialog).toContainText(second.model);
  await expect(dialog).not.toContainText(first.model);
  await expect(page.getByRole('dialog')).toHaveCount(1);
});

test('a missing vehicle shows a dedicated 404 state and can be retried', async ({
  page,
  request,
}) => {
  const brand = uniqueBrand('MISSING');
  const car = await apiCreateCar(request, {
    brand,
    model: 'Disappearing',
    dailyPrice: 45,
    isAvailable: true,
  });

  await page.route(`**/Cars/${car.id}`, async (route) => {
    await route.fulfill({
      status: 404,
      contentType: 'application/json',
      body: JSON.stringify(`Car with ID ${car.id} not found.`),
    });
  });

  await page.goto('/vehicles');
  await searchField(page).fill(brand);
  await searchField(page).press('Enter');
  await expect(rows(page)).toHaveCount(1);
  await page.getByRole('button', { name: `View details #${car.id}` }).click();

  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Vehicle not found' })).toBeVisible();
  await expect(
    dialog.getByText('This vehicle no longer exists. Close the dialog and refresh the list.'),
  ).toBeVisible();

  await page.unroute(`**/Cars/${car.id}`);
  await dialog.getByRole('button', { name: 'Retry' }).click();
  await expect(dialog).toContainText(car.model);
  await expect(dialog.getByRole('heading', { name: 'Vehicle not found' })).toBeHidden();
});

test('navigating away during a request leaves no errors behind', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));

  await page.route('**/Cars', async (route) => {
    await gate;
    await route.continue().catch(() => undefined);
  });

  await page.goto('/vehicles');
  await expect(page.locator('.state mat-spinner')).toBeVisible();

  await page.getByRole('link', { name: 'Dashboard' }).click();
  await expect(page.locator('app-page-header h1')).toHaveText('Fleet overview');

  release();
  await expect(page.locator('.stat-card').first()).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test('PUT and DELETE are blocked from colliding and cannot be closed mid-flight', async ({
  page,
  request,
}) => {
  const brand = uniqueBrand('LOCK');
  const car = await apiCreateCar(request, {
    brand,
    model: 'Locked',
    dailyPrice: 55,
    isAvailable: true,
  });

  await page.goto('/vehicles');
  await searchField(page).fill(brand);
  await searchField(page).press('Enter');
  await expect(rows(page)).toHaveCount(1);

  let releasePut!: () => void;
  let releaseDelete!: () => void;
  const putGate = new Promise<void>((resolve) => (releasePut = resolve));
  const deleteGate = new Promise<void>((resolve) => (releaseDelete = resolve));

  await page.route(`**/Cars/${car.id}`, async (route) => {
    const method = route.request().method();
    if (method === 'PUT') {
      await putGate;
    }
    if (method === 'DELETE') {
      await deleteGate;
    }
    await route.continue();
  });

  await rows(page).first().getByRole('button', { name: `Edit #${car.id}` }).click();
  const editDialog = page.getByRole('dialog');
  await editDialog.getByLabel('Model').fill('Locked update');
  await editDialog.getByRole('button', { name: 'Save changes' }).click();

  const submit = editDialog.locator('button[type="submit"]');
  await expect(submit).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(editDialog).toBeVisible();

  await expect(
    page.locator(`app-vehicle-table button[aria-label="Delete #${car.id}"]`),
  ).toBeDisabled();

  releasePut();
  await expect(editDialog).toBeHidden({ timeout: 12_000 });
  await expect(
    page.locator('.mdc-snackbar__label').filter({ hasText: 'was updated' }),
  ).toBeVisible();

  await rows(page)
    .first()
    .getByRole('button', { name: `Delete #${car.id}` })
    .click();
  const deleteDialog = page.getByRole('dialog');
  await deleteDialog.getByRole('button', { name: 'Delete car' }).click();

  await page.keyboard.press('Escape');
  await expect(deleteDialog).toBeVisible();

  releaseDelete();
  await expect(deleteDialog).toBeHidden({ timeout: 12_000 });
  await expect(
    page.locator('.mdc-snackbar__label').filter({ hasText: 'was deleted' }),
  ).toBeVisible();
  await expect.poll(async () => (await apiSearchCars(request, brand)).length).toBe(0);
});

test('dialogs keep focus, expose ARIA semantics and close with Escape', async ({
  page,
  request,
}) => {
  const brand = uniqueBrand('FOCUS');
  const car = await apiCreateCar(request, {
    brand,
    model: 'Focus trap',
    dailyPrice: 65,
    isAvailable: true,
  });

  await page.goto('/vehicles');
  await searchField(page).fill(brand);
  await searchField(page).press('Enter');
  await expect(rows(page)).toHaveCount(1);
  await page.getByRole('button', { name: `Delete #${car.id}` }).click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toHaveAttribute('aria-modal', 'true');
  await expect
    .poll(() => dialog.evaluate((element) => element.contains(document.activeElement)))
    .toBe(true);

  for (let index = 0; index < 4; index += 1) {
    await page.keyboard.press('Tab');
  }
  expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(
    true,
  );

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});
