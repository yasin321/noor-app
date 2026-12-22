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

test.describe('PR #17 Offline Pre/Post Audio Vault & Real Spiritual Analytics E2E (Desktop & Mobile 360px)', () => {
  test('1. Spiritual Analytics modal shows real 7-day chart (with چ), bulk Qaza + Undo, Khushu timer & syncs Home prayer count; Settings opens Offline Vault cleanly', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      if (!sessionStorage.getItem('pr17_t1')) {
        sessionStorage.setItem('pr17_t1', '1');
        localStorage.setItem('noor_tutorial_seen_v1', '1');
        localStorage.setItem('noor_last_seen_app_version_v1', '3.0.300');
        localStorage.setItem('noor_notif_onboarding_prompted_v1', 'true');
        localStorage.setItem(
          'noor_home_modules_visibility_v1',
          JSON.stringify({
            showRamadanHorizon: true,
            showQuickDock: true,
            showActiveKhatm: true,
            showMoodStrip: true,
            showDailySummary: true,
          })
        );
      }
    });
    await blockExternal(page);

    await page.goto('/');
    const activityBtn = page.locator('[data-open-spiritual-analytics="true"]');
    await expect(activityBtn).toBeVisible();
    await expect(activityBtn).toContainText('۰/۵');

    // Open redesigned Spiritual Analytics Modal
    await activityBtn.click();
    const modal = page.locator('[data-spiritual-analytics-modal="true"]');
    await expect(modal).toBeVisible();
    await expect(modal.locator('[data-weekday-bar="چ"]')).toBeVisible();
    await assertNoOverflow(page);

    // Tab 2: Toggle 2 prayers + Bulk Add 1 Month Qaza + Mark 1 Done + Undo
    await modal.locator('[data-analytics-tab="qaza_prayer"]').click();
    await modal.locator('[data-prayer-toggle="fajr"]').click();
    await modal.locator('[data-prayer-toggle="dhuhr"]').click();
    await modal.locator('[data-qaza-bulk-days="30"]').click();
    await expect(modal.locator('[data-qaza-row="fajr"]')).toContainText('۳۰');
    await modal.locator('[data-qaza-done="fajr"]').click();
    await expect(modal.locator('[data-qaza-row="fajr"]')).toContainText('۲۹');
    await modal.locator('[data-qaza-undo-btn="true"]').click();
    await expect(modal.locator('[data-qaza-row="fajr"]')).toContainText('۳۰');

    // Tab 3: Khushu Focus duration switch
    await modal.locator('[data-analytics-tab="khushu_focus"]').click();
    await modal.locator('[data-khushu-duration="5"]').click();
    await expect(modal.locator('[data-khushu-clock="true"]')).toContainText('۰۵:۰۰');

    // Tab 4: Badges & Khatm
    await modal.locator('[data-analytics-tab="badges_khatm"]').click();
    await expect(modal.locator('[data-badge-id="starter"]')).toHaveAttribute('data-badge-unlocked', 'true');
    await assertNoOverflow(page);

    // Close modal -> verify Home activity card synced to ۲/۵
    await modal.locator('button[aria-label="بستن"]').click();
    await expect(modal).toBeHidden();
    await expect(activityBtn).toContainText('۲/۵');

    // Navigate to Settings -> Open Offline Pre/Post Audio Vault
    await page.locator('nav button').filter({ hasText: /تنظیمات/ }).first().click();
    await page.getByRole('button', { name: /مرکز صوت‌های آفلاین/ }).click();
    const vault = page.locator('[data-offline-audio-vault-view="true"]');
    await expect(vault).toBeVisible();
    await expect(vault.locator('[data-offline-shuffle-summary="true"]')).toBeVisible();
    await vault.locator('[data-vault-tab="pre"]').click();
    await assertNoOverflow(page);
    expect(pageErrors).toEqual([]);
  });
});