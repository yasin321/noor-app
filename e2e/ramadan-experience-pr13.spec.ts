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

test.describe('PR #13 & #15 4-Phase Ramadan Sanctuary & Modular Home E2E (Desktop & Mobile 360px)', () => {
  test('1. Previews Threshold (2d), Ramadan Day 1/2 Duas & Qadr Night 21, switches 3 Sanctuary tabs & opens Playlist with zero overflow', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      if (!sessionStorage.getItem('pr13_t1')) {
        sessionStorage.setItem('pr13_t1', '1');
        localStorage.setItem('noor_tutorial_seen_v1', '1');
        localStorage.setItem('noor_last_seen_app_version_v1', '3.0.300');
        localStorage.setItem('noor_notif_onboarding_prompted_v1', 'true');
        localStorage.setItem('noor_ramadan_preview_unlocked_v1', '1');
      }
    });
    await blockExternal(page);

    await page.goto('/');
    const card = page.locator('[data-ramadan-horizon-card="true"]');
    await expect(card).toBeVisible();
    await expect(card.locator('[data-ramadan-one-ayah-btn="true"]')).toBeVisible();
    await expect(card.locator('[data-ramadan-playlist-btn="true"]')).toBeVisible();
    await expect(card.locator('[data-ramadan-alarm-btn="true"]')).toBeVisible();
    await assertNoOverflow(page);

    // Open Ramadan sanctuary modal & mark 1-Ayah habit done
    await card.locator('[data-ramadan-one-ayah-btn="true"]').click();
    const modal = page.locator('[data-fasl-noor-modal="true"]');
    await expect(modal).toBeVisible();
    await modal.locator('[data-mark-one-ayah-read="true"]').click();
    await expect(modal.locator('[data-mark-one-ayah-read="true"]')).toHaveAttribute('aria-pressed', 'true');

    // Switch across all 3 glass tabs cleanly
    await modal.locator('[data-ramadan-tab="lanterns"]').click();
    await expect(modal.locator('[data-ramadan-30-lanterns="true"]')).toBeVisible();
    await modal.locator('[data-ramadan-tab="prep"]').click();
    await expect(modal.locator('[data-ramadan-gift-invite-btn="true"]')).toBeVisible();
    await modal.locator('[data-ramadan-tab="today"]').click();

    // Expand Preview Bar -> switch through Threshold (2d), Day 1, Day 2 & Qadr Night 21
    await modal.locator('[data-ramadan-preview-toggle="true"]').click();
    await modal.locator('[data-ramadan-preview-btn="threshold_2d"]').click();
    await expect(modal.locator('[data-ramadan-threshold-checklist="true"]')).toBeVisible();

    await modal.locator('[data-ramadan-preview-btn="ramadan_day1"]').click();
    await expect(modal.locator('[data-ramadan-daily-dua-card="true"]')).toContainText('دعای روز ۱');
    await expect(modal.locator('[data-ramadan-micro-ayah-card="true"]')).toContainText('جزء ۱');

    await modal.locator('[data-ramadan-preview-btn="ramadan_day2"]').click();
    await expect(modal.locator('[data-ramadan-daily-dua-card="true"]')).toContainText('دعای روز ۲');
    await expect(modal.locator('[data-ramadan-micro-ayah-card="true"]')).toContainText('جزء ۲');

    await modal.locator('[data-ramadan-preview-btn="qadr_night21"]').click();
    await expect(modal.locator('[data-ramadan-tasbih-cta="true"]')).toContainText('استغفار شب قدر');
    await assertNoOverflow(page);

    // Reset to live date & close modal -> test 1-tap Playlist shortcut from Home card
    await modal.locator('[data-ramadan-preview-btn="live"]').click();
    await modal.locator('button').first().click();
    await expect(modal).toBeHidden();

    await card.locator('[data-ramadan-playlist-btn="true"]').click();
    await expect(page.getByText(/پلی‌لیست|لیست پخش/).first()).toBeVisible({ timeout: 7000 });
    expect(pageErrors).toEqual([]);
  });

  test('2. Modular Home sections toggle cleanly in Settings (hide/restore Ramadan card & apply presets)', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      if (!sessionStorage.getItem('pr15_t2')) {
        sessionStorage.setItem('pr15_t2', '1');
        localStorage.setItem('noor_tutorial_seen_v1', '1');
        localStorage.setItem('noor_last_seen_app_version_v1', '3.0.300');
        localStorage.setItem('noor_notif_onboarding_prompted_v1', 'true');
      }
    });
    await blockExternal(page);

    await page.goto('/');
    await expect(page.locator('[data-ramadan-horizon-card="true"]')).toBeVisible();

    // Go to Settings -> Customize Home -> toggle Ramadan card OFF
    await page.locator('nav button').filter({ hasText: /تنظیمات/ }).first().click();
    await page.getByRole('button', { name: /شخصی‌سازی بخش‌های صفحه اول/ }).click();
    const ramToggle = page.locator('[data-home-module-toggle="showRamadanHorizon"]');
    await expect(ramToggle).toHaveAttribute('aria-pressed', 'true');
    await ramToggle.click();
    await expect(ramToggle).toHaveAttribute('aria-pressed', 'false');

    // Return Home -> verify Ramadan card is hidden
    await page.locator('nav button').filter({ hasText: /خانه/ }).first().click();
    await expect(page.locator('[data-ramadan-horizon-card="true"]')).toHaveCount(0);
    await assertNoOverflow(page);

    // Return to Settings -> Customize -> click Full preset -> verify Ramadan card is back
    await page.locator('nav button').filter({ hasText: /تنظیمات/ }).first().click();
    await page.getByRole('button', { name: /شخصی‌سازی بخش‌های صفحه اول/ }).click();
    await page.locator('[data-home-preset-btn="full"]').click();
    await page.locator('nav button').filter({ hasText: /خانه/ }).first().click();
    await expect(page.locator('[data-ramadan-horizon-card="true"]')).toBeVisible();
    await assertNoOverflow(page);
    expect(pageErrors).toEqual([]);
  });
});