import { expect, Page, test } from '@playwright/test';
import {
  apiCreateCar,
  apiDeleteCar,
  apiGetCars,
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

test('search by exact brand, availability filter and clear', async ({ page, request }) => {
  const brand = uniqueBrand('SEARCH');
  await apiCreateCar(request, {
    brand,
    model: 'Available One',
    dailyPrice: 120.5,
    isAvailable: true,
  });
  await apiCreateCar(request, {
    brand,
    model: 'Unavailable One',
    dailyPrice: 90.25,
    isAvailable: false,
  });

  await page.goto('/vehicles');
  await expect(page.locator('app-page-header h1')).toHaveText('Vehicles');

  await searchField(page).fill(`  ${brand}  `);
  await searchField(page).press('Enter');

  await expect(rows(page)).toHaveCount(2);
  await expect(page.getByText(`Search results for “${brand}” · vehicles: 2`)).toBeVisible();

  await page.getByLabel('Availability').click();
  await page.getByRole('option', { name: 'Available', exact: true }).click();
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).first()).toContainText('Available');
  await expect(rows(page).first()).toContainText(formatPln(120.5, 'en-US'));

  await page.getByRole('button', { name: 'Clear' }).click();
  await expect(searchField(page)).toHaveValue('');

  const baseCars = await apiGetCars(request);
  await expect(rows(page)).toHaveCount(baseCars.length);

  await searchField(page).fill('   ');
  await searchField(page).press('Enter');
  await expect(page.getByText('Enter a brand to search.')).toBeVisible();

  await searchField(page).fill(uniqueBrand('MISSING'));
  await searchField(page).press('Enter');
  await expect(page.getByText('No vehicles found')).toBeVisible();
});

test('add, inspect, edit and delete a car through the UI', async ({ page, request }) => {
  const brand = uniqueBrand('CRUD');

  await page.goto('/vehicles');
  await page.getByRole('button', { name: 'Add car' }).click();

  const addDialog = page.getByRole('dialog');
  await expect(addDialog.getByRole('heading', { name: 'Add a new car' })).toBeVisible();
  await addDialog.getByLabel('Brand').fill(`  ${brand}  `);
  await addDialog.getByLabel('Model').fill('  Test Model  ');
  await addDialog.getByLabel(/Daily price/).fill('123.45');
  await addDialog.getByRole('switch').click();
  await addDialog.getByRole('button', { name: 'Create car' }).click();

  await expect(
    page.locator('.mdc-snackbar__label').filter({ hasText: 'was created' }),
  ).toBeVisible();
  await expect(addDialog).toBeHidden();

  await expect
    .poll(async () => (await apiSearchCars(request, brand)).length)
    .toBe(1);
  const created = (await apiSearchCars(request, brand))[0];
  expect(created.model).toBe('Test Model');
  expect(created.dailyPrice).toBe(123.45);
  expect(created.isAvailable).toBe(false);

  await searchField(page).fill(brand);
  await searchField(page).press('Enter');
  await expect(rows(page)).toHaveCount(1);

  const row = rows(page).first();
  await expect(row).toContainText(formatPln(123.45, 'en-US'));

  await row.getByRole('button', { name: `View details #${created.id}` }).click();
  const detailsDialog = page.getByRole('dialog');
  await expect(detailsDialog).toContainText('Test Model');
  await expect(detailsDialog).toContainText(formatPln(123.45, 'en-US'));
  await detailsDialog.getByRole('button', { name: 'Close' }).click();
  await expect(detailsDialog).toBeHidden();

  await row.getByRole('button', { name: `Edit #${created.id}` }).click();
  const editDialog = page.getByRole('dialog');
  await expect(
    editDialog.getByRole('heading', { name: `Edit car #${created.id}` }),
  ).toBeVisible();
  await editDialog.getByLabel('Model').fill('Updated Model');
  await editDialog.getByLabel(/Daily price/).fill('99,99');
  await editDialog.getByRole('button', { name: 'Save changes' }).click();

  await expect(
    page.locator('.mdc-snackbar__label').filter({ hasText: 'was updated' }),
  ).toBeVisible();
  await expect(editDialog).toBeHidden();
  await expect
    .poll(async () => (await apiSearchCars(request, brand))[0]?.model)
    .toBe('Updated Model');
  await expect(rows(page).first()).toContainText('Updated Model');
  await expect(rows(page).first()).toContainText(formatPln(99.99, 'en-US'));

  await rows(page)
    .first()
    .getByRole('button', { name: `Delete #${created.id}` })
    .click();
  const deleteDialog = page.getByRole('dialog');
  await expect(deleteDialog).toContainText('This action cannot be undone.');
  await deleteDialog.getByRole('button', { name: 'Delete car' }).click();

  await expect(
    page.locator('.mdc-snackbar__label').filter({ hasText: 'was deleted' }),
  ).toBeVisible();
  await expect(deleteDialog).toBeHidden();
  await expect.poll(async () => (await apiSearchCars(request, brand)).length).toBe(0);
  await expect(page.getByText('No vehicles found')).toBeVisible();
});

test('form validation blocks empty, zero and malformed prices', async ({
  page,
  request,
}) => {
  const brand = uniqueBrand('VALID');

  await page.goto('/vehicles');
  await page.getByRole('button', { name: 'Add car' }).click();
  const dialog = page.getByRole('dialog');
  const submit = dialog.getByRole('button', { name: 'Create car' });
  const price = dialog.getByLabel(/Daily price/);
  const brandInput = dialog.getByLabel('Brand');
  const modelInput = dialog.getByLabel('Model');

  await submit.click();
  await expect(dialog.getByText('Brand is required.')).toBeVisible();
  await expect(dialog.getByText('Model is required.')).toBeVisible();
  await expect(dialog.getByText('Daily price is required.')).toBeVisible();

  expect(await brandInput.evaluate((element) => (element as HTMLInputElement).required)).toBe(
    true,
  );
  expect(await modelInput.evaluate((element) => (element as HTMLInputElement).required)).toBe(
    true,
  );

  await brandInput.fill(brand);
  await modelInput.fill('Validation');

  await price.fill('   ');
  await submit.click();
  await expect(dialog.getByText('Daily price is required.')).toBeVisible();

  await price.fill('0');
  await submit.click();
  await expect(dialog.getByText('Daily price must be greater than zero.')).toBeVisible();

  await price.fill('abc');
  await submit.click();
  await expect(
    dialog.getByText('Enter a valid price, for example 120.50 or 120,50.'),
  ).toBeVisible();

  await price.fill('1 2,3 4');
  await submit.click();
  await expect(
    dialog.getByText('Enter a valid price, for example 120.50 or 120,50.'),
  ).toBeVisible();

  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();

  await expect.poll(async () => (await apiSearchCars(request, brand)).length).toBe(0);
});

test('a double submit sends exactly one POST', async ({ page, request }) => {
  const brand = uniqueBrand('ONCE');

  await page.goto('/vehicles');
  await page.getByRole('button', { name: 'Add car' }).click();

  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Brand').fill(brand);
  await dialog.getByLabel('Model').fill('Single Request');
  await dialog.getByLabel(/Daily price/).fill('150');

  let posts = 0;
  await page.route('**/Cars', async (route) => {
    if (route.request().method() === 'POST') {
      posts += 1;
      await new Promise((resolve) => setTimeout(resolve, 1100));
    }
    await route.continue();
  });

  const submit = dialog.locator('button[type="submit"]');
  await submit.click();
  await expect(submit).toBeDisabled();

  await dialog.locator('form').evaluate((form) => {
    const htmlForm = form as HTMLFormElement;
    htmlForm.requestSubmit();
    htmlForm.requestSubmit();
  });

  await expect(dialog).toBeHidden({ timeout: 12_000 });
  expect(posts).toBe(1);

  await expect
    .poll(async () => (await apiSearchCars(request, brand)).length)
    .toBe(1);
  const created = (await apiSearchCars(request, brand))[0];
  await apiDeleteCar(request, created.id);
});
