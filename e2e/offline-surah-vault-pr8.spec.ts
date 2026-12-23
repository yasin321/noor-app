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

test.describe('PR #8 Permanent Surah Vault UI & On-Device Badge E2E (Desktop & Mobile 360px)', () => {
  test('1. Shows Save-to-Phone control in Single Surah & Permanent Vault bar in Playlist with zero overflow', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      if (!sessionStorage.getItem('pr8_vault_init')) {
        sessionStorage.setItem('pr8_vault_init', '1');
        localStorage.setItem('noor_tutorial_seen_v1', '1');
        localStorage.setItem('noor_last_seen_app_version_v1', '3.0.300');
        localStorage.setItem('noor_notif_onboarding_prompted_v1', 'true');
        localStorage.setItem(
          'noor_offline_audio_paths_v1',
          JSON.stringify({ full_surah_056: '/adhans/post_waqiah.mp3' })
        );
      }
    });
    await blockExternal(page);

    await page.goto('/');
    await page.locator('button').filter({ hasText: /قرآن/ }).first().click();

    const quranModal = page
      .locator('[role="dialog"], .fixed.inset-0')
      .filter({ has: page.locator('[data-quran-tab="playlist"]') })
      .last();

    await quranModal.getByRole('button', { name: /واقعه/ }).first().click();
    await expect(quranModal.getByText(/ذخیره دائمی روی گوشی \(پخش آفلاین آماده\)/)).toBeVisible();

    await quranModal.getByText(/نمایش همه ۱۱ سوره/).click();
    await quranModal.getByRole('button', { name: /نوح/ }).first().click();
    await expect(quranModal.locator('[data-save-single-surah="true"]')).toBeVisible();
    await assertNoOverflow(page);

    await quranModal.locator('[data-quran-tab="playlist"]').click();
    const vaultBar = quranModal.locator('[data-surah-vault-bar="true"]');
    await expect(vaultBar).toBeVisible();
    await expect(vaultBar).toContainText('۱ از ۱۱');
    await expect(quranModal.locator('[data-surah-vault-save-all="true"]')).toBeVisible();
    await expect(quranModal.locator('[data-playlist-item-surah="56"]').first()).toContainText('پخش آنی آفلاین');

    // Verify ready-made Waqiah -> Muzzammil -> Inshirah -> Duha playlist & permanent offline download bar
    await quranModal.locator('[data-playlist-pill="preset_rizq_peace_pack"]').click();
    await expect(quranModal.locator('[data-active-playlist-download-bar="true"]')).toBeVisible();
    await expect(quranModal.locator('[data-active-playlist-download-btn="true"]')).toBeVisible();
    const order = await quranModal
      .locator('[data-playlist-item-surah]')
      .evaluateAll((els) => els.map((e) => e.getAttribute('data-playlist-item-surah')));
    expect(order).toEqual(['56', '73', '94', '93']);
    await expect(quranModal.locator('[data-save-track-surah="73"]')).toBeVisible();
    await assertNoOverflow(page);
    expect(pageErrors).toEqual([]);
  });
});