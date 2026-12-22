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

test.describe('PR #6 Global Quality Gate (Desktop & Mobile 360px)', () => {
  test('1. Zero nested interactive buttons in Ramadan Horizon card & Prayer-specific dhikr opens EXACT text in Tasbih', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      localStorage.setItem('noor_tutorial_seen_v1', '1'); localStorage.setItem('noor_last_seen_app_version_v1', '3.0.300');
      localStorage.setItem('noor_notif_onboarding_prompted_v1', 'true');
    });
    await blockExternal(page);

    await page.goto('/');

    // 1. WCAG check: no <button> nested inside another <button> or [role="button"] in Ramadan Horizon card
    const nestedCount = await page.evaluate(() => {
      const card = document.querySelector('[data-ramadan-horizon-card="true"]');
      if (!card) return -1;
      const buttons = Array.from(card.querySelectorAll('button, [role="button"]'));
      return buttons.filter((el) => el.parentElement?.closest('button, [role="button"]')).length;
    });
    expect(nestedCount).toBe(0);

    // 2. Navigate to Library -> Prayers -> Fajr -> tap Tasbih on "دعای ورود به نماز" (pre_ya_muhsin)
    await page.locator('nav button').filter({ hasText: /گنجینه|کتابخانه|اذکار|ذکرها/ }).first().click();
    await page.locator('[data-library-category="prayers"]').click();
    await page.locator('[data-prayer-slot-tab="fajr"]').click();

    const yaMuhsinCard = page.locator('[data-prayer-phase="before"] > div').filter({ hasText: 'دعای ورود به نماز' }).first();
    await yaMuhsinCard.getByRole('button', { name: /تسبیح/ }).click();

    // 3. Verify TasbihCounter shows the EXACT Arabic text (not fallback dhikrItems[0])
    await expect(page.getByText(/يَا مُحْسِنُ قَدْ أَتَاكَ الْمُسِيءُ/).first()).toBeVisible();
    expect(pageErrors).toEqual([]);
  });
});