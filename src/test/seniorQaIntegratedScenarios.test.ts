import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as globalSyncService from '@/lib/globalSyncService';
import type { OtaMediaItem } from '@/lib/globalSyncService';
import { getAllAdhans } from '@/lib/adhans';
import {
  AUTO_ROTATE_ID,
  AUDIO_ROTATION_STORAGE_KEY,
  loadAudioRotationSettings,
  updateChannelRotation,
  pickFromDynamicPool,
  advanceChannelRotationNow,
  getOfflineReadyAdhanPool,
  resolveEffectiveAdhanForOccurrence,
  getLocalDayEpoch,
} from '@/lib/audioRotationEngine';
import {
  normalizeTrackId,
  loadTawashihConfig,
  resolveTawashihTrackForOccurrence,
  getEffectivePreAdhanTracks,
  getEffectivePostAdhanTracks,
  PRE_ADHAN_TRACKS,
  POST_ADHAN_TRACKS,
} from '@/lib/tawashihStore';
import {
  HEADER_NOTIF_CONFIG_KEY,
  ADHAN_BELLS_STORAGE_KEY,
  loadHeaderNotifConfig,
  saveHeaderNotifConfig,
  applySelectedAdhanPrayers,
  loadSavedAdhanBells,
  getPassiveCachedWeatherBadge,
} from '@/lib/persistentHeaderNotification';
import { fetchLiveWeather, setTemperatureUnit, getTemperatureUnit, resetWeatherServiceForTests } from '@/lib/weatherService';
import { loadAdhanStudio } from '@/lib/deenIntelligenceStore';
import { getDirectionForLang, formatDigitsForLang, getPrayerLabelForLang } from '@/i18n';

describe('Senior QA: Integrated Real-World Chaos, Offline, OTA, Reboot & Trilingual Matrix', () => {
  beforeEach(() => {
    localStorage.clear();
    resetWeatherServiceForTests();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('Scenario 1: Survives total offline network outage, HTTP 503 storms & corrupted localStorage without crashing', async () => {
    // 1. Corrupt every critical localStorage key with malformed JSON
    localStorage.setItem(AUDIO_ROTATION_STORAGE_KEY, '{corrupt_json');
    localStorage.setItem(HEADER_NOTIF_CONFIG_KEY, '<<<broken>>>');
    localStorage.setItem(ADHAN_BELLS_STORAGE_KEY, '[not-an-object');
    localStorage.setItem('noor_tawashih_redesign_config_v2', 'undefined');

    // All loaders must self-heal cleanly to safe defaults
    expect(loadAudioRotationSettings().adhan.enabled).toBe(false);
    expect(loadHeaderNotifConfig()).toEqual({ enabled: false, showWeather: true });
    expect(loadSavedAdhanBells().fajr).toBe(true);
    expect(loadTawashihConfig().fajr.before.enabled).toBe(false);

    // 2. Simulate complete network disconnection & 503 server failure across BOTH Open-Meteo and wttr.in (zero live network leak)
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(new Error('ERR_INTERNET_DISCONNECTED'))
      .mockRejectedValueOnce(new Error('ERR_INTERNET_DISCONNECTED'))
      .mockResolvedValueOnce({ ok: false, status: 503 } as Response)
      .mockResolvedValueOnce({ ok: false, status: 503 } as Response)
      .mockRejectedValue(new Error('UNMOCKED_TEST_FETCH_BLOCKED'));

    const offlineFallback1 = await fetchLiveWeather(36.29, 59.6);
    expect(typeof offlineFallback1.tempC).toBe('number');
    expect(offlineFallback1.daily.length).toBe(7);

    const offlineFallback2 = await fetchLiveWeather(35.69, 51.39);
    expect(typeof offlineFallback2.tempC).toBe('number');
    expect(offlineFallback2.daily.length).toBe(7);
    expect(fetchSpy).toHaveBeenCalledTimes(4);

    // 3. Passive weather badge for header notification MUST make ZERO network calls & respect C <-> F
    fetchSpy.mockClear();
    const cacheKey = 'noor_live_weather_cache_v1_36.29_59.60';
    localStorage.setItem(cacheKey, JSON.stringify({ tempC: 20, condition: 'rainy', updatedAt: Date.now() }));

    setTemperatureUnit('C');
    expect(getTemperatureUnit()).toBe('C');
    expect(getPassiveCachedWeatherBadge(36.29, 59.6, 'fa')).toBe('🌧️ ۲۰°');
    expect(getPassiveCachedWeatherBadge(36.29, 59.6, 'en')).toBe('🌧️ 20°');

    setTemperatureUnit('F');
    expect(getPassiveCachedWeatherBadge(36.29, 59.6, 'fa')).toBe('🌧️ ۶۸°');
    expect(getPassiveCachedWeatherBadge(36.29, 59.6, 'es')).toBe('🌧️ 68°');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('Scenario 2: Enforces 21-day Auto-Rotate stability across device reboots, never repeats adjacent periods & persists history', () => {
    const start = new Date(2026, 11, 8, 9, 0, 0);
    const anchor = getLocalDayEpoch(start);

    updateChannelRotation('adhan', {
      enabled: true,
      interval: 'every_3_days',
      anchorDayEpoch: anchor,
      cycleSalt: 1,
    });

    // Simulate app reload / reboot by reading fresh from storage
    const reloadedCfg = loadAudioRotationSettings().adhan;
    const pool = getOfflineReadyAdhanPool();
    expect(pool.length).toBeGreaterThanOrEqual(5);

    const day0 = resolveEffectiveAdhanForOccurrence('dhuhr', new Date(2026, 11, 8));
    const day1 = resolveEffectiveAdhanForOccurrence('maghrib', new Date(2026, 11, 9));
    const day2 = resolveEffectiveAdhanForOccurrence('fajr', new Date(2026, 11, 10));
    const day3 = resolveEffectiveAdhanForOccurrence('dhuhr', new Date(2026, 11, 11));

    // Must remember yesterday's choice across days 0..2 and rotate on day 3
    expect(day0.id).toBe(day1.id);
    expect(day1.id).toBe(day2.id);
    expect(day3.id).not.toBe(day0.id);

    // Verify 7 consecutive 3-day windows (21 days) have ZERO back-to-back repeats
    let prev: string | null = null;
    for (let w = 0; w < 7; w++) {
      const picked = pickFromDynamicPool('adhan', pool, reloadedCfg, new Date(2026, 11, 8 + w * 3), 'dhuhr');
      expect(picked).not.toBeNull();
      if (prev) expect(picked!.id).not.toBe(prev);
      prev = picked!.id;
    }

    // Manual "Swap Now" must immediately move to a distinct track and record previous in history
    expect(day0.id).toBeTruthy();
    const swapped = advanceChannelRotationNow('adhan', pool, 'dhuhr');
    expect(swapped.activeItem).not.toBeNull();
    const swappedNext = advanceChannelRotationNow('adhan', pool, 'dhuhr');
    expect(swappedNext.activeItem).not.toBeNull();
    expect(swappedNext.activeItem!.id).not.toBe(swapped.activeItem!.id);
    expect(loadAudioRotationSettings().adhan.historyIds.length).toBeGreaterThanOrEqual(1);
  });

  it('Scenario 3: Dynamically absorbs future OTA-synced Adhans & Pre/Post tracks while staying 100% offline-safe', () => {
    const futureOtaCatalog: OtaMediaItem[] = [
      {
        id: 'ota_future_adhan_99',
        category: 'adhan',
        title_fa: 'اذان آینده کلود',
        subtitle_fa: 'تست سینک پویا',
        reciter_fa: 'مؤذن جدید',
        audio_url: 'https://cdn.example.com/ota_future_adhan_99.mp3',
        duration_fa: '۰۳:۱۰',
        file_size_kb: 420,
        is_featured: true,
        sort_order: 1,
        catalog_version: 99,
      },
      {
        id: 'ota_future_pre_99',
        category: 'pre_adhan',
        title_fa: 'مناجات آینده کلود',
        subtitle_fa: 'تست سینک قبل اذان',
        reciter_fa: 'قاری جدید',
        audio_url: 'https://cdn.example.com/ota_future_pre_99.mp3',
        duration_fa: '۰۱:۲۰',
        file_size_kb: 210,
        is_featured: false,
        sort_order: 2,
        catalog_version: 99,
      },
      {
        id: 'ota_future_post_99',
        category: 'post_adhan',
        title_fa: 'تلاوت آینده کلود',
        subtitle_fa: 'تست سینک بعد اذان',
        reciter_fa: 'قاری جدید',
        audio_url: 'https://cdn.example.com/ota_future_post_99.mp3',
        duration_fa: '۰۲:۰۰',
        file_size_kb: 310,
        is_featured: false,
        sort_order: 3,
        catalog_version: 99,
      },
    ];

    vi.spyOn(globalSyncService, 'getCachedOtaMediaCatalog').mockReturnValue(futureOtaCatalog);

    // Future OTA Adhan appears in full catalog, but MUST NOT enter offline rotation pool until downloaded
    expect(getAllAdhans().some((a) => a.id === 'ota_future_adhan_99')).toBe(true);
    expect(getOfflineReadyAdhanPool().some((a) => a.id === 'ota_future_adhan_99')).toBe(false);

    // Once downloaded to device vault, it automatically enters the offline Auto-Rotate pool
    localStorage.setItem('noor_downloaded_adhan_ids_v1', JSON.stringify(['ota_future_adhan_99']));
    expect(getOfflineReadyAdhanPool().some((a) => a.id === 'ota_future_adhan_99')).toBe(true);

    // Pre/Post dynamic lists include future OTA tracks & all 8 curated offline tracks cleanly
    expect(getEffectivePreAdhanTracks().some((t) => t.id === 'ota_future_pre_99')).toBe(true);
    expect(getEffectivePostAdhanTracks().some((t) => t.id === 'ota_future_post_99')).toBe(true);
    expect(PRE_ADHAN_TRACKS.length).toBeGreaterThanOrEqual(13);
    expect(POST_ADHAN_TRACKS.length).toBeGreaterThanOrEqual(14);

    // Exact track normalization never collapses new or OTA IDs
    expect(normalizeTrackId('ota_future_pre_99', false)).toBe('ota_future_pre_99');
    expect(normalizeTrackId('ota_future_post_99', true)).toBe('ota_future_post_99');
    expect(normalizeTrackId(AUTO_ROTATE_ID, false)).toBe(AUTO_ROTATE_ID);
    expect(normalizeTrackId('post_quran_rahman_26', false)).toBe('post_quran_rahman_26');
    expect(normalizeTrackId('surah_jumuah', true)).toBe('surah_jumuah');
    expect(normalizeTrackId('chant_rabbana_salli', false)).toBe('chant_rabbana_salli');

    // Auto-rotate on pre/post slots resolves a valid track for future dates
    updateChannelRotation('pre_adhan', { enabled: true, interval: 'every_prayer' });
    const fajrPre = resolveTawashihTrackForOccurrence(AUTO_ROTATE_ID, false, 'fajr', new Date(2026, 11, 9));
    const maghribPre = resolveTawashihTrackForOccurrence(AUTO_ROTATE_ID, false, 'maghrib', new Date(2026, 11, 9));
    expect(fajrPre.id).not.toBe(maghribPre.id);
  });

  it('Scenario 4: Unifies first-run prayer selection, persistent header toggle, trilingual rules & Android 7-16 safety guardrails', () => {
    applySelectedAdhanPrayers({
      fajr: true,
      dhuhr: false,
      asr: true,
      maghrib: true,
      isha: true,
    });
    saveHeaderNotifConfig({ enabled: true, showWeather: false });

    const bells = loadSavedAdhanBells();
    const studio = loadAdhanStudio();
    const activeProfile = studio.profiles[studio.activeProfile];

    expect(bells).toEqual({ fajr: true, dhuhr: false, asr: true, maghrib: true, isha: true });
    expect(activeProfile.prayers.dhuhr.mode).toBe('silent');
    expect(activeProfile.prayers.asr.mode).not.toBe('silent');
    expect(activeProfile.prayers.isha.mode).not.toBe('silent');
    expect(loadHeaderNotifConfig()).toEqual({ enabled: true, showWeather: false });

    // Trilingual direction, digits & labels parity
    expect(getDirectionForLang('fa')).toBe('rtl');
    expect(getDirectionForLang('en')).toBe('ltr');
    expect(getDirectionForLang('es')).toBe('ltr');
    expect(formatDigitsForLang('18:45', 'fa')).toBe('۱۸:۴۵');
    expect(formatDigitsForLang('18:45', 'en')).toBe('18:45');
    expect(getPrayerLabelForLang('fajr', 'es')).toBeTruthy();

    // Native Android safety invariants (no foreground service in BootReceiver or silent header manager)
    const bootJava = fs.readFileSync(path.join(process.cwd(), 'android/app/src/main/java/com/noor/app/BootReceiver.java'), 'utf8');
    const headerJava = fs.readFileSync(path.join(process.cwd(), 'android/app/src/main/java/com/noor/app/NoorPersistentHeaderManager.java'), 'utf8');
    expect(bootJava).not.toContain('startForegroundService');
    expect(headerJava).not.toContain('startForegroundService');
    expect(headerJava).toContain('IMPORTANCE_LOW');
    expect(headerJava).toContain('setChronometerCountDown(chronoId, true)');
    expect(headerJava).toContain('RTC_WAKEUP');
  });
});