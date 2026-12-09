import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import {
  loadHeaderNotifConfig,
  saveHeaderNotifConfig,
  applySelectedAdhanPrayers,
  loadSavedAdhanBells,
  getPassiveCachedWeatherBadge,
} from '@/lib/persistentHeaderNotification';
import { loadAdhanStudio } from '@/lib/deenIntelligenceStore';

describe('Persistent Header Notification (Jalali Day Icon + Chronometer + Minimal Weather) & First-Run Prayer Picker', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('defaults persistent header notification to opt-in (false) with weather badge enabled and persists toggles', () => {
    expect(loadHeaderNotifConfig()).toEqual({ enabled: false, showWeather: true });
    saveHeaderNotifConfig({ enabled: true, showWeather: false });
    expect(loadHeaderNotifConfig()).toEqual({ enabled: true, showWeather: false });
  });

  it('syncs first-run prayer Adhan selections across both noor_adhan_bells_v1 and AdhanStudioState', () => {
    applySelectedAdhanPrayers({
      fajr: true,
      dhuhr: false,
      asr: true,
      maghrib: true,
      isha: false,
    });

    expect(loadSavedAdhanBells()).toEqual({
      fajr: true,
      dhuhr: false,
      asr: true,
      maghrib: true,
      isha: false,
    });

    const studio = loadAdhanStudio();
    const prof = studio.profiles[studio.activeProfile];
    expect(prof.prayers.fajr.mode).not.toBe('silent');
    expect(prof.prayers.dhuhr.mode).toBe('silent');
    expect(prof.prayers.asr.mode).not.toBe('silent');
    expect(prof.prayers.maghrib.mode).not.toBe('silent');
    expect(prof.prayers.isha.mode).toBe('silent');
    const vis = JSON.parse(localStorage.getItem('noor_home_modules_visibility_v1') || '{}');
    expect(vis.showFajrPrayer).toBe(true);
    expect(vis.showDhuhrPrayer).toBe(false);
    expect(vis.showAsrPrayer).toBe(true);
    expect(vis.showMaghribPrayer).toBe(true);
    expect(vis.showIshaPrayer).toBe(false);
  });

  it('reads minimal weather badge passively from existing weather cache without network calls', () => {
    const lat = 36.29;
    const lng = 59.6;
    const cacheKey = `noor_live_weather_cache_v1_${lat.toFixed(2)}_${lng.toFixed(2)}`;
    localStorage.setItem(
      cacheKey,
      JSON.stringify({
        tempC: 18,
        condition: 'sunny',
        updatedAt: Date.now(),
      })
    );

    expect(getPassiveCachedWeatherBadge(lat, lng, 'fa')).toBe('☀️ ۱۸°');
    expect(getPassiveCachedWeatherBadge(lat, lng, 'en')).toBe('☀️ 18°');
  });

  it('wires Android 7-16 safe silent header notification, Jalali day icon, BootReceiver & onboarding UI cleanly', () => {
    const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), 'utf8');
    const mgr = read('android/app/src/main/java/com/noor/app/NoorPersistentHeaderManager.java');
    const rcv = read('android/app/src/main/java/com/noor/app/NoorHeaderNotificationReceiver.java');
    const boot = read('android/app/src/main/java/com/noor/app/BootReceiver.java');
    const plugin = read('android/app/src/main/java/com/noor/app/NoorAlarmPlugin.java');
    const manifest = read('android/app/src/main/AndroidManifest.xml');
    const modal = read('src/components/AppTutorialModal.tsx');
    const settings = read('src/components/SettingsScreen.tsx');
    const cloud = read('src/lib/cloudSyncService.ts');

    expect(mgr).toContain('gregorianToJalali');
    expect(mgr).toContain('createDayBadgeBitmap');
    expect(mgr).toContain('setChronometerCountDown(chronoId, true)');
    expect(mgr).toContain('RTC_WAKEUP');
    expect(mgr).toContain('noor_header_notif_collapsed');
    expect(mgr).toContain('noor_header_notif_expanded');
    expect(fs.existsSync(path.join(process.cwd(), 'android/app/src/main/res/layout/noor_header_notif_collapsed.xml'))).toBe(true);
    expect(fs.existsSync(path.join(process.cwd(), 'android/app/src/main/res/layout/noor_header_notif_expanded.xml'))).toBe(true);
    expect(mgr).toContain('IMPORTANCE_LOW');
    expect(mgr).not.toContain('startForegroundService');

    expect(rcv).toContain('NoorPersistentHeaderManager.refreshHeaderNotification');
    expect(boot).toContain('NoorPersistentHeaderManager.refreshHeaderNotification');
    expect(boot).not.toContain('startForegroundService');

    expect(plugin).toContain('public void configurePersistentHeaderNotification(');
    expect(manifest).toContain('NoorHeaderNotificationReceiver');
    expect(manifest).toContain('ACTION_HEADER_NOTIF_REFRESH');

    expect(modal).toContain('data-onboarding-prayer-picker="true"');
    expect(modal).toContain('data-onboarding-header-notif="true"');
    expect(modal).not.toContain('color-mix(');

    expect(settings).toContain('data-header-notif-toggle="true"');
    expect(cloud).toContain('AUDIO_ROTATION_CHANGED_EVENT');
    expect(cloud).toContain('HEADER_NOTIF_CHANGED_EVENT');
  });
});