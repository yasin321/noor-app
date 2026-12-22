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

test.describe('PR #16 Persistent Background Playlist Mini-Player/Orb & Quiet Ramadan Daily Dua Notif E2E', () => {
  test('1. Playlist keeps playing across modal close & tab switches with Mini-Player bar + collapsible floating Orb, and Quiet Ramadan Dua Notif persists', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      if (!sessionStorage.getItem('pr16_t1')) {
        sessionStorage.setItem('pr16_t1', '1');
        localStorage.setItem('noor_tutorial_seen_v1', '1');
        localStorage.setItem('noor_last_seen_app_version_v1', '3.0.300');
        localStorage.setItem('noor_notif_onboarding_prompted_v1', 'true');
      }
    });
    await blockExternal(page);

    await page.goto('/');
    // 1. Open Ramadan Sanctuary -> Prep tab -> enable Quiet Ramadan Daily Dua after Dhuhr
    await page.locator('[data-ramadan-one-ayah-btn="true"]').click();
    const ramModal = page.locator('[data-fasl-noor-modal="true"]');
    await ramModal.locator('[data-ramadan-tab="prep"]').click();
    await ramModal.locator('[data-ramadan-dua-notif-slot="dhuhr"]').click();
    await expect(ramModal.locator('[data-ramadan-dua-notif-toggle="true"]')).toHaveAttribute('aria-pressed', 'true');
    await ramModal.locator('button[aria-label="بستن"]').click();
    await expect(ramModal).toBeHidden();

    // 2. Open Playlist via 1-tap Home shortcut -> select 100% offline preset -> start playback
    await page.locator('[data-ramadan-playlist-btn="true"]').click();
    const pl = page.locator('[data-quran-playlist-view="true"]');
    await expect(pl).toBeVisible();
    await pl.locator('[data-playlist-pill="preset_offline_pack"]').click();
    await pl.locator('[data-playlist-play-btn="true"]').click();

    // 3. Close Quran modal -> switch to Tasbih tab -> verify Global Mini-Player bar is alive!
    await pl.locator('xpath=ancestor::div[contains(@class,"fixed")][1]').locator('button[aria-label="بستن"], button:has(svg.lucide-x)').first().click();
    await expect(pl).toBeHidden();
    await page.locator('nav button').filter({ hasText: /تسبیح|ذکرشمار/ }).first().click();

    const mini = page.locator('[data-global-playlist-miniplayer="true"]');
    await expect(mini).toBeVisible();
    await expect(mini).toHaveAttribute('data-miniplayer-mode', 'bar');
    await assertNoOverflow(page);

    // 4. Collapse bar -> Floating Orb mode -> Expand -> Stop cleanly
    await mini.locator('[data-miniplayer-collapse="true"]').click();
    await expect(mini).toHaveAttribute('data-miniplayer-mode', 'orb');
    await assertNoOverflow(page);

    await mini.locator('[data-miniplayer-expand="true"]').click();
    await expect(mini).toHaveAttribute('data-miniplayer-mode', 'bar');

    await mini.locator('[data-miniplayer-stop="true"]').click();
    await expect(mini).toBeHidden();
    expect(pageErrors).toEqual([]);
  });
});