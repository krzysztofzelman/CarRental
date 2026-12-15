import { expect, test } from '@playwright/test';

test('Rentals displays all five API amounts in both languages and themes', async ({ page }) => {
  await page.goto('/dashboard');
  await page.getByRole('link', { name: 'Rentals' }).click();
  await page.getByLabel('Daily price').fill('150');
  await page.getByLabel('Number of days').fill('4');
  const lateDays = page.getByLabel('Days late');
  await expect(lateDays).toHaveValue('0');
  await lateDays.fill('1');

  const pendingResponse = page.waitForResponse('**/Pricing');
  await page.getByRole('button', { name: 'Calculate' }).click();
  const response = await pendingResponse;
  expect(response.request().postDataJSON()).toEqual({ dailyPrice: 150, days: 4, lateDays: 1 });
  expect(await response.json()).toEqual({
    price: 600,
    deposit: 120,
    initialPayment: 720,
    lateFee: 300,
    finalPrice: 900,
  });
  const amounts = page.locator('output');
  await expect(amounts).toHaveText([
    '600.00 PLN',
    '120.00 PLN',
    '720.00 PLN',
    '300.00 PLN',
    '900.00 PLN',
  ]);

  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await page.getByRole('button', { name: 'PL' }).click();
  await expect(page.getByLabel('Koszt wynajmu', { exact: true })).toHaveText('600,00 PLN');
  await expect(page.getByLabel('Kaucja')).toHaveText('120,00 PLN');
  await expect(page.getByLabel('Początkowa wpłata')).toHaveText('720,00 PLN');
  await expect(page.getByLabel('Kara za spóźniony zwrot')).toHaveText('300,00 PLN');
  await expect(page.getByLabel('Ostateczny koszt wynajmu')).toHaveText('900,00 PLN');

  await page.getByLabel('Dni spóźnienia').fill('0');
  await expect(amounts).toHaveText(['—', '—', '—', '—', '—']);
  await page.getByLabel('Cena za dobę').fill('120,50');
  await page.getByLabel('Liczba dni').fill('3');
  await page.getByRole('button', { name: 'Oblicz' }).click();
  await expect(amounts).toHaveText([
    '361,50 PLN',
    '72,30 PLN',
    '433,80 PLN',
    '0,00 PLN',
    '361,50 PLN',
  ]);
});

test('the calculator validates input and displays only a result returned by the server', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/rentals');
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
  await expect(page.locator('output')).toHaveText(['—', '—', '—', '—', '—']);

  await page.route('**/Pricing', (route) =>
    route.fulfill({
      json: { price: 175.25, deposit: 40, initialPayment: 220, lateFee: 25, finalPrice: 205 },
    }),
  );
  await calculate.click();
  await expect(page.locator('output')).toHaveText([
    '175.25 PLN',
    '40.00 PLN',
    '220.00 PLN',
    '25.00 PLN',
    '205.00 PLN',
  ]);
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
