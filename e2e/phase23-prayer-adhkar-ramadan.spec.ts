import { test, expect, type Page } from '@playwright/test';

async function blockExternal(page: Page) {
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (url.startsWith('http://127.0.0.1') || url.startsWith('http://localhost') || url.startsWith('data:') || url.startsWith('blob:')) {
      return route.continue();
    }
    return route.abort();
  });
}

async function assertNoOverflow(page: Page) {
  const diff = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(diff).toBeLessThanOrEqual(2);
}

test.describe('Phase 2 & 3 E2E: Ramadan Horizon Card, 5-Prayer Before/After Adhkar & 40-Day Chilleh (Desktop & Mobile 360px)', () => {
  test('1. Redesigned Ramadan Welcome Card shows Daily Ayah & persists Today Fasting toggle across reload', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      if (!sessionStorage.getItem('p23_t1')) {
        sessionStorage.setItem('p23_t1', '1');
        localStorage.setItem('noor_tutorial_seen_v1', '1'); localStorage.setItem('noor_last_seen_app_version_v1', '3.0.300');
        localStorage.setItem('noor_notif_onboarding_prompted_v1', 'true');
      }
    });
    await blockExternal(page);

    await page.goto('/');
    const card = page.locator('[data-ramadan-horizon-card="true"]');
    await expect(card).toBeVisible();
    await expect(card.locator('[data-daily-horizon-ayah="true"]')).toContainText('آیه نور امروز');

    const fastBtn = card.locator('[data-fasting-today-toggle="true"]');
    await fastBtn.click();
    await expect(fastBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(card.locator('[data-fasting-count-badge="true"]')).toContainText('۱ روز روزه');
    await assertNoOverflow(page);

    await page.reload();
    await expect(page.locator('[data-fasting-today-toggle="true"]')).toHaveAttribute('aria-pressed', 'true');
    expect(pageErrors).toEqual([]);
  });

  test('2. Library -> 5-Prayer Before/After Adhkar UX (Fajr/Dhuhr/Maghrib) & 40-Day Marriage Chilleh persist', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      if (!sessionStorage.getItem('p23_t2')) {
        sessionStorage.setItem('p23_t2', '1');
        localStorage.setItem('noor_tutorial_seen_v1', '1'); localStorage.setItem('noor_last_seen_app_version_v1', '3.0.300');
        localStorage.setItem('noor_notif_onboarding_prompted_v1', 'true');
      }
    });
    await blockExternal(page);

    await page.goto('/');
    await page.locator('nav button').filter({ hasText: /گنجینه|کتابخانه|اذکار|ذکرها/ }).first().click();

    // 1. Open Prayers Before/After Category
    await page.locator('[data-library-category="prayers"]').click();
    const panel = page.locator('[data-prayer-adhkar-panel="true"]');
    await expect(panel).toBeVisible();

    await panel.locator('[data-prayer-slot-tab="fajr"]').click();
    await expect(panel.locator('[data-prayer-phase="before"]')).toContainText('پیش از نماز صبح');
    await expect(panel.locator('[data-prayer-phase="after"]')).toContainText('دعای مخزون');

    await panel.locator('[data-prayer-slot-tab="maghrib"]').click();
    await expect(panel.locator('[data-prayer-phase="after"]')).toContainText('پس از نماز مغرب');
    await assertNoOverflow(page);

    // 2. Open 40-Day Chilleh Programs & log Day 1 of Marriage Chilleh
    await page.locator('[data-library-category="chilleh"]').click();
    const chPanel = page.locator('[data-chilleh-programs-panel="true"]');
    await expect(chPanel).toBeVisible();

    const toggleBtn = chPanel.locator('[data-chilleh-toggle="chilleh_marriage_and_opening"]');
    await toggleBtn.click();
    await expect(toggleBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(chPanel.locator('[data-chilleh-count="chilleh_marriage_and_opening"]')).toContainText('روز ۱ از ۴۰');
    await assertNoOverflow(page);

    // 3. Reload & verify persistence
    await page.reload();
    await page.locator('nav button').filter({ hasText: /گنجینه|کتابخانه|اذکار|ذکرها/ }).first().click();
    await page.locator('[data-library-category="chilleh"]').click();
    await expect(page.locator('[data-chilleh-toggle="chilleh_marriage_and_opening"]')).toHaveAttribute('aria-pressed', 'true');
    expect(pageErrors).toEqual([]);
  });
});