import { test, expect, type Page } from '@playwright/test';

async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => {
    return document.documentElement.scrollWidth > document.documentElement.clientWidth + 2;
  });
  expect(overflow).toBe(false);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('noor_tutorial_seen_v1', '1'); localStorage.setItem('noor_last_seen_app_version_v1', '3.0.300');
    localStorage.setItem('noor_notif_onboarding_prompted_v1', 'true');
  });
});

test('main tabs remain usable without horizontal overflow on phone and tablet widths', async ({ page }) => {
  await page.goto('/');
  for (const label of ['خانه', 'ذکرشمار', 'ذکرها', 'یادآوری', 'تنظیمات']) {
    await page.getByRole('button', { name: label, exact: true }).click();
    await expectNoHorizontalOverflow(page);
  }
});

test('tasbih starts, increments, and persists its count across navigation', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'ذکرشمار', exact: true }).click();
  const tapBtn = page.getByRole('button', { name: 'افزودن یک شمارش ذکر' });
  await expect(tapBtn).toBeVisible();
  await tapBtn.click();
  await page.getByRole('button', { name: 'خانه', exact: true }).click();
  await page.getByRole('button', { name: 'ذکرشمار', exact: true }).click();
  await expect(tapBtn).toContainText('۱');
});

test('custom dhikr modal opens in library screen without crashing', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'ذکرها', exact: true }).click();
  await page.getByRole('button', { name: /یادداشت سخنرانی/ }).click();
  await expect(page.getByText('ثبت ذکر یا یادداشت شخصی')).toBeVisible();
});

test('switching between screens does not throw uncaught page errors', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.goto('/');
  for (const label of ['خانه', 'تنظیمات', 'یادآوری', 'ذکرها', 'ذکرشمار']) {
    await page.getByRole('button', { name: label, exact: true }).click();
    await expectNoHorizontalOverflow(page);
  }
  expect(pageErrors).toEqual([]);
});
test('Quran and Calendar modals fit inside viewport without clipping top header on desktop and mobile', async ({ page }) => {
  await page.goto('/');
  const vp = page.viewportSize()!;

  for (const dockPattern of [/قرآن/, /تقویم/]) {
    await page.getByRole('button', { name: dockPattern }).first().click();
    const dialog = page.getByRole('dialog').last();
    await expect(dialog).toBeVisible();
    const box = await dialog.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.y).toBeGreaterThanOrEqual(-1);
    expect(box!.height).toBeLessThanOrEqual(vp.height + 2);
    await expectNoHorizontalOverflow(page);
    await page.keyboard.press('Escape');
    if (await dialog.isVisible().catch(() => false)) {
      await dialog.locator('button').first().click();
    }
    await expect(dialog).toBeHidden({ timeout: 5000 });
  }
});
