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

test.describe('Rajab Update E2E (Desktop & Mobile 360px)', () => {
  test('1. Offline Surahs Nuh/Hashr/Shams/Layl, Hadith Kisa 2x speed, Dua-to-Playlist & Nightly Rotation persist', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      if (!sessionStorage.getItem('rajab_e2e_init')) {
        sessionStorage.setItem('rajab_e2e_init', '1');
        localStorage.setItem('noor_tutorial_seen_v1', '1'); localStorage.setItem('noor_last_seen_app_version_v1', '3.0.300');
        localStorage.setItem('noor_notif_onboarding_prompted_v1', 'true');
      }
    });
    await blockExternal(page);

    await page.goto('/');
    await page.locator('button').filter({ hasText: /قرآن/ }).first().click();

    // 1. All 4 newly bundled Surahs open 100% offline with full text
    for (const label of ['نوح', 'حشر', 'شمس', 'لیل']) {
      await page.getByRole('button', { name: label, exact: true }).first().click();
      await expect(page.getByText(new RegExp(`سوره مبارکه ${label}`)).first()).toBeVisible();
    }
    await assertNoOverflow(page);

    // 2. Duas tab -> Hadith al-Kisa -> 2x speed -> 1-tap Add to Playlist
    await page.locator('button').filter({ hasText: /دعاها/ }).first().click();
    await page.getByRole('button', { name: /حدیث کساء/ }).first().click();
    await expect(page.getByText(/فرهمند آزاد/).first()).toBeVisible();
    await page.locator('[data-dua-speed="2"]').click();
    await expect(page.locator('[data-dua-active-speed="true"]')).toContainText('۲x');
    await page.locator('[data-dua-add-playlist="true"]').click();

    // 3. Playlist tab -> verify Hadith Kisa (1009) added + Shams/Layl preset + Nightly Rotation switch
    await page.locator('[data-quran-tab="playlist"]').click();
    const pl = page.locator('[data-quran-playlist-view="true"]');
    await expect(pl.locator('[data-playlist-item-surah="1009"]').first()).toBeVisible();

    await pl.locator('[data-playlist-pill="preset_shams_layl_waqiah"]').click();
    await pl.locator('[data-playlist-advanced-toggle="true"]').click();
    await pl.locator('[data-playlist-alarm-mode="nightly_rotate"]').click();
    await pl.locator('[data-playlist-daily-alarm-switch="true"]').click();
    await expect(pl.locator('[data-playlist-daily-alarm-switch="true"]')).toHaveAttribute('aria-checked', 'true');
    await assertNoOverflow(page);

    // 4. Reload & verify persistence
    await page.reload();
    const state = await page.evaluate(() => {
      const speed = localStorage.getItem('noor_dua_playback_speed_v1');
      const lists = JSON.parse(localStorage.getItem('noor_quran_playlists_v1') || '[]');
      const shams = lists.find((x: { id: string }) => x.id === 'preset_shams_layl_waqiah');
      return {
        duaSpeed: speed,
        kisaAdded: Array.isArray(lists[0]?.surahNumbers) && lists[0].surahNumbers.includes(1009),
        shamsAlarmOn: Boolean(shams?.dailyAlarmEnabled),
        shamsMode: shams?.dailyAlarmMode,
      };
    });
    expect(state.duaSpeed).toBe('2');
    expect(state.kisaAdded).toBe(true);
    expect(state.shamsAlarmOn).toBe(true);
    expect(state.shamsMode).toBe('nightly_rotate');
    expect(pageErrors).toEqual([]);
  });
});