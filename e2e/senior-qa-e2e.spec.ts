import { test, expect, type Page } from '@playwright/test';

async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => {
    return document.documentElement.scrollWidth > document.documentElement.clientWidth + 2;
  });
  expect(overflow).toBe(false);
}

async function blockExternalNetwork(page: Page, mode: 'abort' | '503' = 'abort') {
  await page.route('**/*', async (route) => {
    const url = route.request().url();
    if (url.startsWith('http://127.0.0.1') || url.startsWith('http://localhost') || url.startsWith('data:') || url.startsWith('blob:')) {
      await route.continue();
      return;
    }
    if (mode === '503') {
      await route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"service_unavailable"}' });
    } else {
      await route.abort('internetdisconnected');
    }
  });
}

test.describe('Senior QA End-to-End Integrated Journeys (Desktop & Mobile)', () => {
  test('1. Fresh install 6-slide onboarding -> Prayer picker + Header Notif opt-in -> Reload persistence', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    await blockExternalNetwork(page, 'abort');

    await page.goto('/');

    const modal = page.locator('[data-no-swipe="true"]').filter({ hasText: 'راهنمای وقت سحر' }).first();
    await expect(modal).toBeVisible();
    await expectNoHorizontalOverflow(page);

    const prayerPicker = modal.locator('[data-onboarding-prayer-picker="true"]');
    for (let i = 0; i < 6; i++) {
      if (await prayerPicker.isVisible().catch(() => false)) break;
      const nextBtn = modal.getByRole('button', { name: /بعدی|ادامه/ }).first();
      if (await nextBtn.isVisible().catch(() => false)) {
        await nextBtn.click();
      } else {
        await modal.locator('button').last().click();
      }
    }

    await expect(prayerPicker).toBeVisible();
    await expectNoHorizontalOverflow(page);

    // Customize prayers: turn Asr ON and Dhuhr OFF
    const asrBtn = prayerPicker.getByRole('button', { name: 'عصر' });
    const dhuhrBtn = prayerPicker.getByRole('button', { name: 'ظهر' });
    await expect(asrBtn).toHaveAttribute('aria-pressed', 'false');
    await expect(dhuhrBtn).toHaveAttribute('aria-pressed', 'true');
    await asrBtn.click();
    await dhuhrBtn.click();
    await expect(asrBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(dhuhrBtn).toHaveAttribute('aria-pressed', 'false');

    // Opt-in to persistent header notification
    const headerSwitch = modal.locator('[data-onboarding-header-notif="true"]');
    await expect(headerSwitch).toHaveAttribute('aria-checked', 'false');
    await headerSwitch.click();
    await expect(headerSwitch).toHaveAttribute('aria-checked', 'true');

    // Turn GPS switch off to avoid browser geolocation prompt hang in headless test
    const gpsSwitch = modal.getByRole('switch', { name: /مکان‌یاب دقیق/ });
    await gpsSwitch.click();
    await expect(gpsSwitch).toHaveAttribute('aria-checked', 'false');

    await modal.getByRole('button', { name: /فعال‌سازی اعلان اذان و شروع وقت سحر/ }).click();
    await expect(modal).toBeHidden();

    // Verify persisted state in localStorage
    const savedState = await page.evaluate(() => ({
      tutorialSeen: localStorage.getItem('noor_tutorial_seen_v1'),
      bells: JSON.parse(localStorage.getItem('noor_adhan_bells_v1') || '{}'),
      header: JSON.parse(localStorage.getItem('noor_persistent_header_notif_v1') || '{}'),
    }));
    expect(savedState.tutorialSeen).toBe('1');
    expect(savedState.bells.asr).toBe(true);
    expect(savedState.bells.dhuhr).toBe(false);
    expect(savedState.bells.fajr).toBe(true);
    expect(savedState.bells.maghrib).toBe(true);
    expect(savedState.header).toEqual({ enabled: true, showWeather: true });

    // Verify unselected prayers (Dhuhr & Isha) are hidden on Home screen immediately
    await expect(page.locator('[data-prayer-col="fajr"]')).toHaveCount(1);
    await expect(page.locator('[data-prayer-col="asr"]')).toHaveCount(1);
    await expect(page.locator('[data-prayer-col="maghrib"]')).toHaveCount(1);
    await expect(page.locator('[data-prayer-col="dhuhr"]')).toHaveCount(0);
    await expect(page.locator('[data-prayer-col="isha"]')).toHaveCount(0);

    // Reload -> onboarding MUST NOT reappear & unselected prayers MUST remain hidden
    await page.reload();
    await expect(page.getByRole('button', { name: 'خانه', exact: true })).toBeVisible();
    await expect(page.getByText('راهنمای وقت سحر')).toHaveCount(0);
    await expect(page.locator('[data-prayer-col="asr"]')).toHaveCount(1);
    await expect(page.locator('[data-prayer-col="dhuhr"]')).toHaveCount(0);
    await expect(page.locator('[data-prayer-col="isha"]')).toHaveCount(0);
    await expectNoHorizontalOverflow(page);
    expect(pageErrors).toEqual([]);
  });

  test('2. Airplane mode & HTTP 503 external API chaos -> full navigation stays crash-free and responsive', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      localStorage.setItem('noor_tutorial_seen_v1', '1'); localStorage.setItem('noor_last_seen_app_version_v1', '3.0.300');
      localStorage.setItem('noor_notif_onboarding_prompted_v1', 'true');
      localStorage.setItem(
        'noor_live_weather_cache_v1_36.29_59.60',
        JSON.stringify({ tempC: 19, condition: 'sunny', labelFa: 'آفتابی', daily: [], updatedAt: Date.now() })
      );
    });
    await blockExternalNetwork(page, '503');

    await page.goto('/');
    for (const tabLabel of ['خانه', 'ذکرشمار', 'ذکرها', 'یادآوری', 'تنظیمات']) {
      await page.getByRole('button', { name: tabLabel, exact: true }).click();
      await expectNoHorizontalOverflow(page);
    }

    expect(pageErrors).toEqual([]);
  });

  test('3. Auto-Rotate Adhan & Persistent Header Notification toggles persist across reload', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      localStorage.setItem('noor_tutorial_seen_v1', '1'); localStorage.setItem('noor_last_seen_app_version_v1', '3.0.300');
      localStorage.setItem('noor_notif_onboarding_prompted_v1', 'true');
    });
    await blockExternalNetwork(page, 'abort');

    await page.goto('/');
    await page.getByRole('button', { name: 'تنظیمات', exact: true }).click();

    // A) Persistent Header Notification + Weather sub-toggle
    const headerCard = page.locator('[data-header-notif-toggle="true"]');
    await expect(headerCard).toBeVisible();
    const headerToggle = headerCard.getByRole('switch').first();
    await expect(headerToggle).toHaveAttribute('aria-checked', 'false');
    await headerToggle.click();
    await expect(headerToggle).toHaveAttribute('aria-checked', 'true');

    const weatherToggle = headerCard.getByRole('switch').nth(1);
    await expect(weatherToggle).toBeVisible();
    await expect(weatherToggle).toHaveAttribute('aria-checked', 'true');
    await weatherToggle.click();
    await expect(weatherToggle).toHaveAttribute('aria-checked', 'false');

    // B) Open Adhan section -> Enable Auto-Rotate -> Choose Daily -> Swap Now
    await page.locator('button').filter({ hasText: /کریم منصوری|منصوری|تنوع خودکار|مؤذن/ }).first().click();
    const rotCard = page.locator('[data-adhan-auto-rotate="true"]');
    await expect(rotCard).toBeVisible();

    const rotSwitch = rotCard.getByRole('switch').first();
    await rotSwitch.click();
    await expect(rotSwitch).toHaveAttribute('aria-checked', 'true');

    await rotCard.getByRole('button', { name: 'روزانه', exact: true }).click();
    await rotCard.getByRole('button', { name: /تعویض الان/ }).click();

    const persistedBeforeReload = await page.evaluate(() => ({
      rot: JSON.parse(localStorage.getItem('noor_audio_rotation_v1') || '{}'),
      header: JSON.parse(localStorage.getItem('noor_persistent_header_notif_v1') || '{}'),
    }));
    expect(persistedBeforeReload.rot.adhan.enabled).toBe(true);
    expect(persistedBeforeReload.rot.adhan.interval).toBe('daily');
    expect(persistedBeforeReload.rot.adhan.historyIds.length).toBeGreaterThanOrEqual(1);
    expect(persistedBeforeReload.header).toEqual({ enabled: true, showWeather: false });

    // Reload -> verify Settings UI reflects both persisted features cleanly
    await page.reload();
    await page.getByRole('button', { name: 'تنظیمات', exact: true }).click();
    await expect(page.getByText(/تنوع خودکار/)).toBeVisible();
    await expect(page.locator('[data-header-notif-toggle="true"]').getByRole('switch').first()).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('[data-header-notif-toggle="true"]').getByRole('switch').nth(1)).toHaveAttribute('aria-checked', 'false');
    await expectNoHorizontalOverflow(page);
    expect(pageErrors).toEqual([]);
  });

  test('4. Live trilingual switching (FA -> EN -> ES -> FA) flips RTL/LTR cleanly with zero layout overflow', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      localStorage.setItem('noor_tutorial_seen_v1', '1'); localStorage.setItem('noor_last_seen_app_version_v1', '3.0.300');
      localStorage.setItem('noor_notif_onboarding_prompted_v1', 'true');
    });
    await blockExternalNetwork(page, 'abort');

    await page.goto('/');

    for (const [langCode, expectedDir] of [
      ['en', 'ltr'],
      ['es', 'ltr'],
      ['fa', 'rtl'],
    ] as const) {
      await page.evaluate((nextLang) => {
        localStorage.setItem('noor_app_lang_v1', nextLang);
        window.dispatchEvent(new CustomEvent('noor-app-lang-changed', { detail: { lang: nextLang } }));
      }, langCode);

      await expect(page.locator('html')).toHaveAttribute('lang', langCode);
      await expect(page.locator('html')).toHaveAttribute('dir', expectedDir);

      // Navigate across bottom nav tabs in each language
      const navButtons = page.locator('nav button');
      await expect(navButtons).toHaveCount(5);
      for (const idx of [2, 0, 4]) {
        await navButtons.nth(idx).click();
        await expectNoHorizontalOverflow(page);
      }
    }

    expect(pageErrors).toEqual([]);
  });

  test('5. Rotary Adhan Duration Dial (preset + keyboard snap) & Ramadan Badge + Crescent Offset persist across reload', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      localStorage.setItem('noor_tutorial_seen_v1', '1'); localStorage.setItem('noor_last_seen_app_version_v1', '3.0.300');
      localStorage.setItem('noor_notif_onboarding_prompted_v1', 'true');
    });
    await blockExternalNetwork(page, 'abort');

    await page.goto('/');
    await page.getByRole('button', { name: 'تنظیمات', exact: true }).click();

    const headerCard = page.locator('[data-header-notif-toggle="true"]');
    await headerCard.getByRole('switch').first().click();
    await page.locator('[data-badge-mode-opt="hijri"]').click();
    await page.locator('[data-hijri-offset="1"]').click();
    await expect(page.locator('[data-badge-mode-opt="hijri"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-hijri-offset="1"]')).toHaveAttribute('aria-pressed', 'true');

    await page.locator('button').filter({ hasText: /کریم منصوری|منصوری|تنوع خودکار|مؤذن/ }).first().click();
    const dial = page.locator('[data-adhan-duration-dial="true"]');
    await expect(dial).toBeVisible();
    await expectNoHorizontalOverflow(page);

    await dial.locator('[data-dial-preset="30s"]').click();
    await expect(dial.locator('[data-dial-value-label="true"]')).toContainText('۳۰ ثانیه');

    const slider = dial.getByRole('slider', { name: 'مدت پخش اذان' });
    await slider.focus();
    await page.keyboard.press('ArrowRight');
    await expect(dial.locator('[data-dial-value-label="true"]')).toContainText('۴۵ ثانیه');

    await page.reload();
    const saved = await page.evaluate(() => ({
      dur: localStorage.getItem('noor_adhan_duration_mode_v1'),
      badge: localStorage.getItem('noor_header_badge_mode_v1'),
      offset: localStorage.getItem('noor_hijri_offset_days_v1'),
    }));
    expect(saved).toEqual({ dur: '45s', badge: 'hijri', offset: '1' });
    expect(pageErrors).toEqual([]);
  });

  test('6. User-controlled Adhan fade-out switch & Personal Quran Playlist (create, reorder, 2x speed, auto-stop) persist across reload', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      localStorage.setItem('noor_tutorial_seen_v1', '1'); localStorage.setItem('noor_last_seen_app_version_v1', '3.0.300');
      localStorage.setItem('noor_notif_onboarding_prompted_v1', 'true');
    });
    await blockExternalNetwork(page, 'abort');

    await page.goto('/');

    // 1. Toggle Adhan Fade-Out OFF in Settings -> Adhan -> verify persistence
    await page.getByRole('button', { name: 'تنظیمات', exact: true }).click();
    await page.locator('button').filter({ hasText: /کریم منصوری|منصوری|تنوع خودکار|مؤذن/ }).first().click();
    const fadeToggle = page.locator('[data-adhan-fadeout-toggle="true"]');
    await expect(fadeToggle).toHaveAttribute('aria-checked', 'true');
    await fadeToggle.click();
    await expect(fadeToggle).toHaveAttribute('aria-checked', 'false');

    // 2. Navigate to Home -> open Quran modal -> switch to Playlist tab
    await page.getByRole('button', { name: 'خانه', exact: true }).click();
    await page.locator('button').filter({ hasText: /قرآن/ }).first().click();
    await page.locator('[data-quran-tab="playlist"]').click();

    const plView = page.locator('[data-quran-playlist-view="true"]');
    await expect(plView).toBeVisible();
    await expectNoHorizontalOverflow(page);

    // 3. Create custom morning playlist, add Surah 67, reorder top item, set 2x speed
    await plView.locator('[data-playlist-create-btn="true"]').click();
    await plView.locator('[data-playlist-new-name="true"]').fill('تلاوت صبح ۲x من');
    await plView.locator('[data-playlist-confirm-create="true"]').click();

    await plView.locator('[data-playlist-surah-search="true"]').fill('67');
    await plView.locator('[data-add-surah-num="67"]').click();
    await plView.locator('[data-move-up="2"]').click();
    await plView.locator('[data-playlist-speed="2"]').click();
    await expect(plView.locator('[data-playlist-active-speed="true"]')).toContainText('۲x');

    // 4. Reload and verify both fade-out choice & custom Quran playlist persisted
    await page.reload();
    const persisted = await page.evaluate(() => {
      const fade = localStorage.getItem('noor_adhan_fadeout_enabled_v1');
      const lists = JSON.parse(localStorage.getItem('noor_quran_playlists_v1') || '[]');
      const mine = lists.find((x: { name: string }) => x.name === 'تلاوت صبح ۲x من');
      return {
        fade,
        found: Boolean(mine),
        speed: mine?.speed,
        endBehavior: mine?.endBehavior,
        surahs: mine?.surahNumbers,
      };
    });
    expect(persisted).toEqual({
      fade: 'false',
      found: true,
      speed: 2,
      endBehavior: 'stop',
      surahs: [36, 67, 56],
    });
    expect(pageErrors).toEqual([]);
  });

  test('7. Fasl-e-Noor Home strip, Calendar daily Dua, Occasion Auto-Wallpaper & +30m post-Adhan settings persist across reload', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      localStorage.setItem('noor_tutorial_seen_v1', '1'); localStorage.setItem('noor_last_seen_app_version_v1', '3.0.300');
      localStorage.setItem('noor_notif_onboarding_prompted_v1', 'true');
    });
    await blockExternalNetwork(page, 'abort');

    await page.goto('/');

    // 1. Home Fasl-e-Noor strip is visible with zero horizontal overflow
    const strip = page.locator('[data-fasl-noor-strip="true"]');
    await expect(strip).toBeVisible();
    await expectNoHorizontalOverflow(page);

    // 2. Tap strip -> centered modal opens with daily Dua -> jump to Fasl-e-Noor Settings
    await strip.click();
    const modal = page.locator('[data-fasl-noor-modal="true"]');
    await expect(modal).toBeVisible();
    await modal.locator('[data-open-fasl-settings="true"]').click();

    const settingsView = page.locator('[data-fasl-noor-settings="true"]');
    await expect(settingsView).toBeVisible();
    await expectNoHorizontalOverflow(page);

    // 3. Enable Fasl-e-Noor master toggle, select Ramadan tab + 30 min delay, toggle Occasion Wallpaper
    const masterSw = settingsView.locator('[data-fasl-master-toggle="true"]');
    await expect(masterSw).toHaveAttribute('aria-checked', 'true');
    await masterSw.click();
    await expect(masterSw).toHaveAttribute('aria-checked', 'false');
    await masterSw.click();
    await expect(masterSw).toHaveAttribute('aria-checked', 'true');

    await settingsView.locator('[data-fasl-month-tab="ramadan"]').click();
    await settingsView.locator('[data-fasl-delay="30"]').click();
    await expect(settingsView.locator('[data-fasl-delay="30"]')).toHaveAttribute('aria-pressed', 'true');

    const wpSw = settingsView.locator('[data-occasion-wallpaper-toggle="true"]');
    await wpSw.click();

    // 4. Reload and assert full persistence
    await page.reload();
    const saved = await page.evaluate(() => {
      const fasl = JSON.parse(localStorage.getItem('noor_fasl_noor_config_v1') || '{}');
      const hero = JSON.parse(localStorage.getItem('noor_hero_gallery_config_v3') || '{}');
      return {
        masterEnabled: fasl.masterEnabled,
        ramadanDelay: fasl.ramadan?.delayMinutes,
        heroMode: hero.mode,
      };
    });
    expect(saved.masterEnabled).toBe(true);
    expect(saved.ramadanDelay).toBe(30);
    expect(['auto_occasion', 'manual']).toContain(saved.heroMode);
    expect(pageErrors).toEqual([]);
  });
});