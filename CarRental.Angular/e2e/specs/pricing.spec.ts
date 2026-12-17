import { expect, type Page, test } from '@playwright/test';
import { apiGetCars, formatPln } from '../support/api';

const moneyFields = [
  'price',
  'deposit',
  'initialPayment',
  'discountAmount',
  'priceAfterDiscount',
  'lateFee',
  'finalPrice',
] as const;

async function expectQuote(
  page: Page,
  quote: Record<(typeof moneyFields)[number] | 'discountPercentage', number>,
  locale = 'en-US',
) {
  for (const field of moneyFields) {
    await expect(page.locator(`#${field}`)).toHaveText(formatPln(quote[field], locale));
  }
  await expect(page.locator('#discountPercentage')).toHaveText(`${quote.discountPercentage}%`);
}

async function expectEmptyQuote(page: Page) {
  await expect(page.locator('.summary output')).toHaveText(Array(8).fill('—'));
}

test('fleet selection uses the API rate and keeps the manual rate independent', async ({
  page,
  request,
}) => {
  const cars = await apiGetCars(request);
  const car = cars.find((vehicle) => vehicle.isAvailable)!;
  await page.goto('/rentals');
  const calculate = page.getByRole('button', { name: 'Calculate' });
  await expect(calculate).toBeDisabled();
  await expect(page.getByText(/first 10 cars/)).toBeVisible();
  const selector = page.getByRole('combobox', { name: 'Car' });
  await selector.click();
  const options = page.getByRole('option');
  await expect(options).toHaveCount(cars.length);
  expect(cars.length).toBeLessThanOrEqual(10);
  expect(cars.some((vehicle) => !vehicle.isAvailable)).toBe(true);
  for (const [index, vehicle] of cars.entries()) {
    const option = options.nth(index);
    await expect(option).toContainText(`${vehicle.brand} ${vehicle.model}`);
    await expect(option).toContainText(formatPln(vehicle.dailyPrice, 'en-US'));
    await expect(option).toContainText(vehicle.isAvailable ? 'Available' : 'Unavailable');
    await expect(option).toBeEnabled({ enabled: vehicle.isAvailable });
  }
  await options.nth(cars.indexOf(car)).click();
  const rate = page.getByLabel('Daily price');
  await expect(rate).toHaveValue(String(car.dailyPrice));
  await expect(rate).not.toBeEditable();
  await page.getByLabel('Number of days').fill('8');
  await page.getByLabel('Days late').fill('2');
  const pending = page.waitForResponse('**/Pricing');
  await calculate.click();
  const response = await pending;
  expect(response.request().postDataJSON()).toEqual({
    dailyPrice: car.dailyPrice,
    days: 8,
    lateDays: 2,
  });
  const quote = await response.json();
  await expect(page.locator('.terms')).toContainText(`${car.brand} ${car.model}`);
  expect(quote.discountPercentage).toBe(10);
  await expectQuote(page, quote);
  await expect(page.locator('.terms')).toContainText('Number of days 8');
  await expect(page.locator('.terms')).toContainText('Days late 2');
  await page.getByRole('button', { name: 'PL' }).click();
  await expectQuote(page, quote, 'pl-PL');
  await page.getByRole('radio', { name: 'Tryb ręczny' }).check();
  await expectEmptyQuote(page);
  const price = page.getByLabel('Cena za dobę');
  await expect(price).toBeEditable();
  await price.fill('77,15');
  await page.getByRole('radio', { name: 'Z floty' }).check();
  await expect(price).toHaveValue(String(car.dailyPrice).replace('.', ','));
  await page.getByRole('radio', { name: 'Tryb ręczny' }).check();
  await expect(price).toHaveValue('77,15');
});

test('fleet loading, connection failure and retry on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  await page.route(
    '**/Cars',
    async (route) => {
      await gate;
      await route.abort();
    },
    { times: 1 },
  );
  await page.goto('/rentals');
  await expect(page.getByRole('progressbar')).toBeVisible();
  release();
  await expect(page.getByRole('alert')).toBeVisible();
  await page.getByRole('radio', { name: 'Manual rate' }).check();
  await expect(page.getByLabel('Daily price')).toBeEditable();
  await page.getByRole('radio', { name: 'From fleet' }).check();
  await page.getByRole('button', { name: 'Retry' }).click();
  await page.getByRole('combobox').click();
  await expect(page.getByRole('option').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('alert')).toHaveCount(0);
  const overflow = await page
    .locator('.shell__content')
    .evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});

test('discount thresholds match the API and the rental summary', async ({ page }) => {
  await page.goto('/rentals');
  await page.getByRole('radio', { name: 'Manual rate' }).check();
  await page.getByLabel('Daily price').fill('200');
  for (const [days, price, discountPercentage, discountAmount, priceAfterDiscount] of [
    [1, 200, 0, 0, 200],
    [3, 600, 0, 0, 600],
    [4, 800, 5, 40, 760],
    [7, 1400, 5, 70, 1330],
    [8, 1600, 10, 160, 1440],
    [14, 2800, 10, 280, 2520],
    [15, 3000, 15, 450, 2550],
    [30, 6000, 15, 900, 5100],
  ]) {
    await test.step(`${days} days`, async () => {
      await page.getByLabel('Number of days').fill(String(days));
      await expectEmptyQuote(page);
      const pending = page.waitForResponse('**/Pricing');
      await page.getByRole('button', { name: 'Calculate' }).click();
      const response = await pending;
      expect(response.status()).toBe(200);
      const quote = await response.json();
      expect(quote).toMatchObject({
        price,
        discountPercentage,
        discountAmount,
        priceAfterDiscount,
        lateFee: 0,
        finalPrice: priceAfterDiscount,
      });
      await expectQuote(page, quote);
    });
  }
});

test('Rentals shows the discount and late fee in both languages and themes', async ({ page }) => {
  await page.goto('/dashboard');
  await page.getByRole('link', { name: 'Rentals' }).click();
  await page.getByRole('radio', { name: 'Manual rate' }).check();
  await page.getByLabel('Daily price').fill('200');
  await page.getByLabel('Number of days').fill('10');
  const lateDays = page.getByLabel('Days late');
  await expect(lateDays).toHaveValue('0');
  await lateDays.fill('1');

  const pendingResponse = page.waitForResponse('**/Pricing');
  await page.getByRole('button', { name: 'Calculate' }).click();
  const response = await pendingResponse;
  expect(response.request().postDataJSON()).toEqual({ dailyPrice: 200, days: 10, lateDays: 1 });
  const quote = await response.json();
  expect(quote).toEqual({
    price: 2000,
    deposit: 400,
    initialPayment: 2400,
    discountPercentage: 10,
    discountAmount: 200,
    priceAfterDiscount: 1800,
    lateFee: 400,
    finalPrice: 2200,
  });
  await expectQuote(page, quote);
  await expect(page.getByLabel('Discount rate')).toHaveText('10%');
  await expect(page.getByLabel('You save')).toHaveText('200.00 PLN');
  await expect(page.getByLabel('Price after discount')).toHaveText('1,800.00 PLN');

  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await page.getByRole('button', { name: 'PL' }).click();
  await page.setViewportSize({ width: 360, height: 800 });
  await expectQuote(page, quote, 'pl-PL');
  await expect(page.getByLabel('Cena przed rabatem')).toHaveText('2000,00 PLN');
  await expect(page.getByLabel('Rabat', { exact: true })).toHaveText('10%');
  await expect(page.getByLabel('Oszczędzasz')).toHaveText('200,00 PLN');
  await expect(page.getByLabel('Cena po rabacie')).toHaveText('1800,00 PLN');
  await expect(page.getByLabel('Kara za spóźniony zwrot')).toHaveText('400,00 PLN');
  await expect(page.getByLabel('Ostateczny koszt wynajmu')).toHaveText('2200,00 PLN');
  const overflow = await page
    .locator('.shell__content')
    .evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);

  await page.getByLabel('Dni spóźnienia').fill('0');
  await expectEmptyQuote(page);
  await page.getByLabel('Cena za dobę').fill('120,50');
  await page.getByLabel('Liczba dni').fill('3');
  await page.getByRole('button', { name: 'Oblicz' }).click();
  await expect(page.locator('#discountPercentage')).toHaveText('0%');
  await expect(page.locator('#discountAmount')).toHaveText('0,00 PLN');
  await expect(page.locator('#finalPrice')).toHaveText('361,50 PLN');
});

test('the calculator validates input and displays only a result returned by the server', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/rentals');
  await page.getByRole('radio', { name: 'Manual rate' }).check();
  const price = page.getByLabel('Daily price');
  const days = page.getByLabel('Number of days');
  const lateDays = page.getByLabel('Days late');
  const calculate = page.getByRole('button', { name: 'Calculate' });
  await price.fill('-1');
  await days.fill('1.5');
  await lateDays.fill('-1');
  await calculate.click();
  await expect(page.locator('mat-error')).toHaveCount(3);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);

  await price.fill('99.95');
  await days.fill('2');
  await lateDays.fill('0.5');
  await calculate.click();
  await expect(page.locator('mat-error')).toHaveText('Enter 0 or a positive whole number.');
  await lateDays.fill('0');
  await page.route('**/Pricing', (route) => route.fulfill({ status: 503 }), { times: 1 });
  await calculate.click();
  await expect(page.getByRole('alert')).toContainText('Could not calculate');
  await expectEmptyQuote(page);

  // Deliberately different from the current pricing rules to detect client-side calculations.
  const customQuote = {
    price: 175.25,
    deposit: 40,
    initialPayment: 220,
    lateFee: 25,
    discountPercentage: 12,
    discountAmount: 21.03,
    priceAfterDiscount: 154.22,
    finalPrice: 179.22,
  };
  await page.route('**/Pricing', (route) => route.fulfill({ json: customQuote }));
  await calculate.click();
  await expectQuote(page, customQuote);
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('the pricing API rejects invalid inputs even when the form is bypassed', async ({
  request,
}) => {
  for (const data of [
    { dailyPrice: 0, days: 1 },
    { dailyPrice: 100, days: -1 },
    { dailyPrice: 100, days: 1.5 },
    { dailyPrice: 100, days: 1, lateDays: -1 },
    { dailyPrice: 100, days: 1, lateDays: 1.5 },
    { dailyPrice: 100, days: 1, lateDays: 2147483648 },
    { dailyPrice: 1e28, days: 10 },
    { dailyPrice: 1e28, days: 1, lateDays: 4 },
  ]) {
    const response = await request.post('/Pricing', { data });
    expect(response.status()).toBe(400);
  }
});
