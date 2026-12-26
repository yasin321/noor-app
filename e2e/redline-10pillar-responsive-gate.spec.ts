import { test, expect } from '@playwright/test';

test.describe('10-Pillar Constitutional E2E Gate (SSOT Pre-Post + Multi-Size Responsive 320px..1280px)', () => {
  test('dynamically hides Asr and Isha when disabled AND shows them when enabled in Pre/Post Adhan on Home', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      localStorage.setItem('noor_tutorial_seen_v1', '1');
      localStorage.setItem('noor_last_seen_app_version_v1', '3.0.300');
      localStorage.setItem(
        'noor_home_modules_visibility_v1',
        JSON.stringify({
          showDeenWidgets: true,
          showAsrPrayer: false,
          showIshaPrayer: false,
          showMidnightTime: true,
        })
      );
    });

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(500);

    const tawHeader = page.locator('button').filter({ hasText: /تعقیبات/ }).first();
    await tawHeader.scrollIntoViewIfNeeded();
    await expect(tawHeader).toBeVisible({ timeout: 8000 });

    const tabsContainer = page.locator('[data-tawashih-prayer-tabs="true"]');
    if (!(await tabsContainer.isVisible().catch(() => false))) {
      await tawHeader.click();
      await page.waitForTimeout(250);
    }

    await expect(tabsContainer).toBeVisible({ timeout: 8000 });
    await expect(page.locator('[data-tawashih-prayer-tab="fajr"]')).toBeVisible();
    await expect(page.locator('[data-tawashih-prayer-tab="dhuhr"]')).toBeVisible();
    await expect(page.locator('[data-tawashih-prayer-tab="maghrib"]')).toBeVisible();
    await expect(page.locator('[data-tawashih-prayer-tab="asr"]')).toHaveCount(0);
    await expect(page.locator('[data-tawashih-prayer-tab="isha"]')).toHaveCount(0);

    // Enable Asr & Isha live -> both MUST appear immediately
    await page.evaluate(() => {
      localStorage.setItem(
        'noor_home_modules_visibility_v1',
        JSON.stringify({
          showDeenWidgets: true,
          showAsrPrayer: true,
          showIshaPrayer: true,
          showMidnightTime: true,
        })
      );
      window.dispatchEvent(new Event('noor-home-modules-changed'));
    });
    await expect(page.locator('[data-tawashih-prayer-tab="asr"]')).toBeVisible();
    await expect(page.locator('[data-tawashih-prayer-tab="isha"]')).toBeVisible();

    expect(pageErrors).toEqual([]);
  });

  test('renders zero horizontal overflow across 320px, 360px and 412px screens and displays bold geometric About card', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      localStorage.setItem('noor_tutorial_seen_v1', '1');
      localStorage.setItem('noor_last_seen_app_version_v1', '3.0.300');
    });

    const viewports = [
      { width: 320, height: 568 },
      { width: 360, height: 800 },
      { width: 412, height: 915 },
    ];

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(400);

    for (const vp of viewports) {
      await page.setViewportSize(vp);
      await page.waitForTimeout(150);
      for (const tabRx of [/خانه|Home/i, /ذکرها|Dhikr/i, /یادآوری|Reminders/i, /تنظیمات|Settings/i]) {
        const btn = page.locator('nav button, footer button').filter({ hasText: tabRx }).first();
        if (await btn.isVisible().catch(() => false)) {
          await btn.click();
          await page.waitForTimeout(150);
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
          expect(overflow).toBeLessThanOrEqual(2);
        }
      }
    }

    const aboutCard = page.locator('[data-about-sahar-card="true"]');
    await aboutCard.scrollIntoViewIfNeeded();
    await expect(aboutCard).toBeVisible();
    await expect(page.locator('[data-sahar-geometry-layer="true"]')).toBeAttached();

    expect(pageErrors).toEqual([]);
  });
});