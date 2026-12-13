import { expect, test } from '@playwright/test';

test('the filters collapse when the permanent sidebar leaves a narrow panel', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1025, height: 900 });
  await page.goto('/vehicles');
  await expect(page.locator('.filters')).toBeVisible();

  const columns = await page
    .locator('.filters')
    .evaluate((element) => getComputedStyle(element).gridTemplateColumns);
  expect(columns.trim().split(/\s+/)).toHaveLength(1);

  const searchBox = await page.locator('.search-field').boundingBox();
  expect(searchBox).not.toBeNull();
  expect(searchBox!.width).toBeGreaterThan(400);

  // At this width the six-column table still overflows, so the hint must show.
  await expect(page.locator('.scroll-hint')).toBeVisible();
});

test('the scroll hint is hidden when the table fits', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto('/vehicles');
  await expect(page.locator('app-vehicle-table tbody tr').first()).toBeVisible();
  await expect(page.locator('.scroll-hint')).toBeHidden();
});
