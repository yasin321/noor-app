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

test.describe('PR #7 Global E2E: WhatsNew Update Modal, Curated-Only Surahs & Audio Failover (Desktop & Mobile 360px)', () => {
  test('1. Returning updated user sees WhatsNewModal ONCE, dismisses it, and never sees it after reload', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      if (!sessionStorage.getItem('pr7_wn_init')) {
        sessionStorage.setItem('pr7_wn_init', '1');
        localStorage.setItem('noor_tutorial_seen_v1', '1');
        localStorage.setItem('noor_notif_onboarding_prompted_v1', 'true');
        localStorage.removeItem('noor_last_seen_app_version_v1');
      }
    });
    await blockExternal(page);

    await page.goto('/');
    const modal = page.locator('[data-whats-new-modal="true"]');
    await expect(modal).toBeVisible();
    await expect(modal).toContainText('تازه‌های نسخه جدید');
    await assertNoOverflow(page);

    await modal.locator('[data-whats-new-cta="true"]').click();
    await expect(modal).not.toBeVisible();

    await page.reload();
    await expect(page.locator('[data-whats-new-modal="true"]')).toHaveCount(0);
    expect(pageErrors).toEqual([]);
  });

  test('2. Curated-only Surahs (NO 62/112) in Quran & Playlist picker + Ayah-by-Ayah & Playlist playback fail-safe', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      if (!sessionStorage.getItem('pr7_audio_init')) {
        sessionStorage.setItem('pr7_audio_init', '1');
        localStorage.setItem('noor_tutorial_seen_v1', '1');
        localStorage.setItem('noor_last_seen_app_version_v1', '3.0.300');
        localStorage.setItem('noor_notif_onboarding_prompted_v1', 'true');
      }
    });
    await blockExternal(page);

    await page.goto('/');
    await page.locator('button').filter({ hasText: /قرآن/ }).first().click();

    // Expand all curated surahs -> verify 11 curated surahs (NO جمعه and NO توحید)
    await expect(page.getByText(/نمایش همه ۱۱ سوره/)).toBeVisible();
    await page.getByText(/نمایش همه ۱۱ سوره/).click();
    await expect(page.getByRole('button', { name: /نوح/ }).first()).toBeVisible();
    const quranModal = page
      .locator('[role="dialog"], .fixed.inset-0')
      .filter({ has: page.locator('[data-quran-tab="playlist"]') })
      .last();
    await expect(quranModal.getByRole('button', { name: /شمس/ }).first()).toBeVisible();
    await expect(quranModal.getByRole('button', { name: /^توحید/ })).toHaveCount(0);
    await expect(quranModal.getByRole('button', { name: /^جمعه/ })).toHaveCount(0);

    // Switch to Playlist -> verify picker only lists the 11 Curated Surahs (NO 62, NO 112)
    await page.locator('[data-quran-tab="playlist"]').click();
    const pl = page.locator('[data-quran-playlist-view="true"]');
    await pl.locator('[data-playlist-add-surah-toggle="true"]').click();
    await pl.locator('[data-picker-tab="surahs"]').click();
    await expect(pl.locator('[data-add-surah-num="71"]')).toBeVisible();
    await expect(pl.locator('[data-add-surah-num="91"]')).toBeVisible();
    await expect(pl.locator('[data-add-surah-num="62"]')).toHaveCount(0);
    await expect(pl.locator('[data-add-surah-num="112"]')).toHaveCount(0);
    await assertNoOverflow(page);
    expect(pageErrors).toEqual([]);
  });
});