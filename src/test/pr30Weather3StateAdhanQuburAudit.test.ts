import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import {
  getPassiveCachedWeatherBadge,
  loadPrayerAlertModes,
  setPrayerAlertMode,
} from '@/lib/persistentHeaderNotification';
import { buildPrayerAdhan7DaySchedule } from '@/lib/reminderService';
import { dhikrLibrary, dhikrCategories } from '@/lib/dhikrLibrary';
import { PRE_ADHAN_TRACKS, POST_ADHAN_TRACKS } from '@/lib/tawashihStore';
import {
  RIZQ_PEACE_PLAYLIST_ID,
  loadQuranPlaylists,
  deleteQuranPlaylist,
} from '@/lib/quranPlaylistStore';
import { getSurahVaultAssetId, isSurahSavedOnDevice } from '@/lib/surahOfflineVault';
import { OFFLINE_AUDIO_PATHS_KEY } from '@/lib/offlineMediaVault';

describe('PR #30: Live Weather Expiry, 3-State Prayer Alerts, City Portal, Ahl-e-Qubur & Scalability Hardening', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('expires stale yesterday weather in header notification badge while keeping fresh readings', () => {
    const lat = 36.29;
    const lng = 59.6;
    const key = `noor_live_weather_cache_v1_${lat.toFixed(2)}_${lng.toFixed(2)}`;

    // Yesterday weather (> 6 hours old) must be expired and NOT shown
    localStorage.setItem(
      key,
      JSON.stringify({
        tempC: 1,
        condition: 'cloudy',
        updatedAt: Date.now() - 24 * 60 * 60 * 1000,
      })
    );
    expect(getPassiveCachedWeatherBadge(lat, lng, 'fa')).toBe('');

    // Fresh weather (5 minutes old) is shown immediately
    localStorage.setItem(
      key,
      JSON.stringify({
        tempC: 12,
        condition: 'sunny',
        updatedAt: Date.now() - 5 * 60 * 1000,
      })
    );
    expect(getPassiveCachedWeatherBadge(lat, lng, 'fa')).toBe('☀️ ۱۲°');

    const hdrJava = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/noor/app/NoorPersistentHeaderManager.java'),
      'utf8'
    );
    expect(hdrJava).toContain('maybeRefreshNativeWeatherAsync');
    expect(hdrJava).toContain('weather_updated_at');
  });

  it('supports 3-state prayer modes (adhan / notif_only / off) and schedules notif_only cleanly', () => {
    const { modes, bells } = setPrayerAlertMode('dhuhr', 'notif_only');
    expect(modes.dhuhr).toBe('notif_only');
    expect(bells.dhuhr).toBe(true);
    expect(loadPrayerAlertModes().dhuhr).toBe('notif_only');

    const plan = buildPrayerAdhan7DaySchedule(new Date(2026, 11, 25, 8, 0, 0), {
      globalNotifEnabled: true,
      bells,
      lang: 'fa',
      horizonDays: 1,
    });
    const dhuhrSlot = plan.toSchedule.find((s) => s.prayerKey === 'dhuhr');
    expect(dhuhrSlot?.soundType).toBe('notif_only');
    expect(dhuhrSlot?.volumePercent).toBe(0);
    expect(dhuhrSlot?.title).toContain('اذان ظهر شد');

    const offRes = setPrayerAlertMode('dhuhr', 'off');
    expect(offRes.modes.dhuhr).toBe('off');
    expect(offRes.bells.dhuhr).toBe(false);

    const recJava = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/noor/app/AdhanAlarmReceiver.java'),
      'utf8'
    );
    expect(recJava).toContain('postPrayerAlertOnlyNotification');
  });

  it('ships dedicated Ahl-e-Qubur & Parents category with authentic Amir al-Muminin Ziyarat, 7 Qadr & 11 Tawhid', () => {
    expect(dhikrCategories.qubur).toContain('اهل قبور');
    const quburItems = dhikrLibrary.filter((d) => d.category === 'qubur');
    expect(quburItems.length).toBeGreaterThanOrEqual(7);
    expect(quburItems.some((d) => d.arabic.includes('السَّلَامُ عَلَى أَهْلِ لَا إِلَٰهَ إِلَّا اللَّهُ'))).toBe(true);
    expect(quburItems.some((d) => d.arabic.includes('أَنْتُمْ لَنَا فَرَطٌ'))).toBe(true);
    expect(quburItems.some((d) => d.id === 'qubur_qadr_7_times' && d.count === 7)).toBe(true);
    expect(quburItems.some((d) => d.id === 'qubur_tawhid_11_times' && d.count === 11)).toBe(true);
    expect(quburItems.some((d) => d.id === 'qubur_parents_quran_dua')).toBe(true);

    const homeSrc = fs.readFileSync(path.resolve('src/components/HomeScreen.tsx'), 'utf8');
    expect(homeSrc).toContain('data-city-picker-modal="true"');
    expect(homeSrc).toContain('createPortal(');
  });

  it('keeps Majlesi clips in Pre-Adhan, adds full Muzzammil/Inshirah/Duha to Post-Adhan, respects deleted presets & reciter vault keys', () => {
    expect(PRE_ADHAN_TRACKS.some((t) => t.id === 'pre_ayat_kursi_majlesi')).toBe(true);
    expect(POST_ADHAN_TRACKS.some((t) => t.id === 'surah_muzzammil')).toBe(true);
    expect(POST_ADHAN_TRACKS.some((t) => t.id === 'surah_inshirah')).toBe(true);
    expect(POST_ADHAN_TRACKS.some((t) => t.id === 'surah_duha')).toBe(true);

    // Deleting a preset playlist must NOT re-inject it on next load
    expect(loadQuranPlaylists().some((p) => p.id === RIZQ_PEACE_PLAYLIST_ID)).toBe(true);
    deleteQuranPlaylist(RIZQ_PEACE_PLAYLIST_ID);
    expect(loadQuranPlaylists().some((p) => p.id === RIZQ_PEACE_PLAYLIST_ID)).toBe(false);

    // Reciter-aware vault keys keep afasy backward-compatible and separate other reciters
    expect(getSurahVaultAssetId(56, 'afasy')).toBe('full_surah_056');
    expect(getSurahVaultAssetId(56, 'minshawi')).toBe('full_surah_056_minshawi');
    localStorage.setItem(
      OFFLINE_AUDIO_PATHS_KEY,
      JSON.stringify({ full_surah_056: '/files/adhans/full_surah_056.mp3' })
    );
    expect(isSurahSavedOnDevice(56, 'afasy')).toBe(true);
    expect(isSurahSavedOnDevice(56, 'minshawi')).toBe(false);

    // Supabase Realtime socket removed from inboxService + HTML download guard in NoorAlarmPlugin
    const inboxSrc = fs.readFileSync(path.resolve('src/lib/inboxService.ts'), 'utf8');
    expect(inboxSrc).not.toContain(".channel('noor-inbox-live')");
    const napSrc = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/noor/app/NoorAlarmPlugin.java'),
      'utf8'
    );
    expect(napSrc).toContain('text/html');
  });
});