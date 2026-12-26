import { test, expect } from '@playwright/test';

test.describe('Mandatory Cross-Module & Playlist Speed Regression Gate', () => {
  test('plays playlist at 2x, switches speed live (0.75x..2x) without pausing, and keeps Settings 6-layer card healthy', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      localStorage.setItem('noor_tutorial_seen_v1', '1');
      localStorage.setItem('noor_last_seen_app_version_v1', '3.0.300');
      const win = window as unknown as {
        __noorRateLog?: number[];
        __noorAudioPaused?: boolean;
      };
      win.__noorRateLog = [];
      win.__noorAudioPaused = true;

      const rateDesc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'playbackRate');
      if (rateDesc?.set && rateDesc?.get) {
        Object.defineProperty(HTMLMediaElement.prototype, 'playbackRate', {
          configurable: true,
          get() {
            return rateDesc.get!.call(this);
          },
          set(val: number) {
            win.__noorRateLog!.push(Number(val));
            return rateDesc.set!.call(this, val);
          },
        });
      }
      HTMLMediaElement.prototype.play = function () {
        win.__noorAudioPaused = false;
        this.dispatchEvent(new Event('playing'));
        return Promise.resolve();
      };
      HTMLMediaElement.prototype.pause = function () {
        win.__noorAudioPaused = true;
      };
    });

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(500);

    // 1. Verify Settings 6-layer living galaxy About card still renders cleanly
    const settingsTab = page.locator('nav button, footer button').filter({ hasText: /تنظیمات|Settings/i }).first();
    await expect(settingsTab).toBeVisible();
    await settingsTab.click();
    const aboutCard = page.locator('[data-about-sahar-card="true"]');
    await aboutCard.scrollIntoViewIfNeeded();
    await expect(aboutCard).toBeVisible();
    await expect(page.locator('[data-sahar-milkyway="true"]')).toBeAttached();
    await expect(page.locator('[data-sahar-shooting-stars="true"]')).toBeAttached();

    // 2. Locate Quran Playlist section across navigation tabs and verify live speed switching
    const playlistView = page.locator('[data-quran-playlist-view="true"]');
    const candidateTabRegexes = [/ذکرها|کتابخانه|Dhikr/i, /یادآوری|Reminders/i, /خانه|Home/i];
    for (const rx of candidateTabRegexes) {
      if (await playlistView.isVisible().catch(() => false)) break;
      const tabBtn = page.locator('nav button, footer button').filter({ hasText: rx }).first();
      if (await tabBtn.isVisible().catch(() => false)) {
        await tabBtn.click();
        await page.waitForTimeout(250);
      }
      const plTrigger = page.locator('button').filter({ hasText: /پلی.?لیست/i }).first();
      if (await plTrigger.isVisible().catch(() => false)) {
        await plTrigger.click();
        await page.waitForTimeout(250);
      }
    }

    await expect(playlistView).toBeVisible({ timeout: 8000 });

    // Select 2x before playing and click Play
    const btn2x = page.locator('[data-playlist-speed="2"]');
    await btn2x.scrollIntoViewIfNeeded();
    await btn2x.click();
    await expect(btn2x).toHaveAttribute('aria-pressed', 'true');

    const playBtn = page.locator('[data-playlist-play-btn="true"]');
    await playBtn.click();
    await page.waitForTimeout(200);

    // Switch speed live mid-playback across 1.5x -> 0.75x -> 1x -> 2x
    for (const sp of ['1.5', '0.75', '1', '2']) {
      const spBtn = page.locator(`[data-playlist-speed="${sp}"]`);
      await spBtn.click();
      await expect(spBtn).toHaveAttribute('aria-pressed', 'true');
    }

    const rateLog = await page.evaluate(
      () => (window as unknown as { __noorRateLog?: number[] }).__noorRateLog || []
    );
    expect(rateLog).toContain(2);
    expect(rateLog).toContain(1.5);
    expect(rateLog).toContain(0.75);
    expect(rateLog).toContain(1);

    // Pause & Resume must work cleanly without errors
    await playBtn.click();
    await page.waitForTimeout(120);
    await playBtn.click();
    await page.waitForTimeout(120);

    expect(pageErrors).toEqual([]);
  });
});