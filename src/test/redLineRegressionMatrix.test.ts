import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { adhans, getAllAdhans } from '@/lib/adhans';
import { calculateHaversineMeters } from '@/lib/neshanMosqueService';
import { getJalaliParts } from '@/lib/jalali';
import { calculatePrayerTimes } from '@/lib/prayerTimes';
import { filterActiveInboxMessages } from '@/lib/inboxService';
import { buildPrayerAdhan7DaySchedule } from '@/lib/reminderService';

const nativeMock = {
  scheduleNativeAlarm: vi.fn(async (_opts: Record<string, unknown>) => ({ scheduled: true })),
  cancelNativeAlarm: vi.fn(async (_opts: { id: number }) => {}),
  playNativePlaylistTrack: vi.fn(async (_opts: Record<string, unknown>) => ({ started: true })),
  pauseNativePlaylist: vi.fn(async () => {}),
  resumeNativePlaylist: vi.fn(async () => {}),
  setNativePlaylistRate: vi.fn(async (_opts: { playbackRate: number }) => {}),
  stopNativePlaylist: vi.fn(async () => {}),
};

let mockNativeFlag = false;

vi.mock('@capacitor/core', () => ({
  Capacitor: {
    isNativePlatform: () => mockNativeFlag,
    getPlatform: () => (mockNativeFlag ? 'android' : 'web'),
    convertFileSrc: (p: string) => `https://localhost/_capacitor_file_${p}`,
  },
  registerPlugin: () => ({
    scheduleNativeAlarm: (opts: Record<string, unknown>) => nativeMock.scheduleNativeAlarm(opts),
    cancelNativeAlarm: (opts: { id: number }) => nativeMock.cancelNativeAlarm(opts),
    playNativePlaylistTrack: (opts: Record<string, unknown>) => nativeMock.playNativePlaylistTrack(opts),
    pauseNativePlaylist: () => nativeMock.pauseNativePlaylist(),
    resumeNativePlaylist: () => nativeMock.resumeNativePlaylist(),
    setNativePlaylistRate: (opts: { playbackRate: number }) => nativeMock.setNativePlaylistRate(opts),
    stopNativePlaylist: () => nativeMock.stopNativePlaylist(),
    addListener: async () => ({ remove: async () => {} }),
  }),
}));

describe('10-Pillar Constitutional Scenario Matrix (Enterprise Release Gate)', () => {
  beforeEach(() => {
    localStorage.clear();
    mockNativeFlag = false;
    nativeMock.scheduleNativeAlarm.mockClear();
    nativeMock.cancelNativeAlarm.mockClear();
    nativeMock.playNativePlaylistTrack.mockClear();
    nativeMock.pauseNativePlaylist.mockClear();
    nativeMock.resumeNativePlaylist.mockClear();
    nativeMock.setNativePlaylistRate.mockClear();
    nativeMock.stopNativePlaylist.mockClear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('Scenario 1 - Global 3h Auto-Dismiss Adhan Receipt, notif_only, Muezzin Switching & Dynamic Asr/Isha (BOTH ON and OFF)', async () => {
    const fixedNow = new Date('2026-12-26T04:00:00Z');

    // 1A. Live Muezzin switching updates actual scheduled Adhan audio immediately
    const allMuezzins = getAllAdhans();
    expect(allMuezzins.length).toBeGreaterThanOrEqual(adhans.length);
    const firstMuezzin = allMuezzins[0];
    const secondMuezzin = allMuezzins.find((m) => m.id !== firstMuezzin.id && Boolean(m.audioUrl))!;

    localStorage.setItem('noor_guest_adhan_id', firstMuezzin.id);
    const sched1 = buildPrayerAdhan7DaySchedule(fixedNow, {
      bells: { fajr: true, dhuhr: true, asr: false, maghrib: true, isha: false },
      horizonDays: 2,
    });
    expect(sched1.toSchedule.length).toBe(6);
    expect(sched1.toSchedule.every((s) => s.adhanId === firstMuezzin.id)).toBe(true);

    localStorage.setItem('noor_guest_adhan_id', secondMuezzin.id);
    const sched2 = buildPrayerAdhan7DaySchedule(fixedNow, {
      bells: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true },
      horizonDays: 1,
    });
    expect(sched2.toSchedule.length).toBe(5);
    expect(sched2.toSchedule.map((s) => s.prayerKey)).toEqual(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']);
    expect(sched2.toSchedule.every((s) => s.adhanId === secondMuezzin.id)).toBe(true);

    // 1B. notif_only mode schedules notification even if audio bell is off
    localStorage.setItem(
      'noor_adhan_bells_v1',
      JSON.stringify({ fajr: false, dhuhr: true, asr: false, maghrib: true, isha: false })
    );
    localStorage.setItem(
      'noor_adhan_alert_modes_v1',
      JSON.stringify({ fajr: 'notif_only', dhuhr: 'adhan', maghrib: 'adhan' })
    );
    const schedNotifOnly = buildPrayerAdhan7DaySchedule(fixedNow, { horizonDays: 1 });
    const fajrSlot = schedNotifOnly.toSchedule.find((s) => s.prayerKey === 'fajr');
    expect(fajrSlot?.soundType).toBe('notif_only');
    expect(fajrSlot?.volumePercent).toBe(0);

    // 1C. Global Android standard: 3h setTimeoutAfter + single rolling receipt ID (88301)
    const rcvJava = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/noor/app/AdhanAlarmReceiver.java'),
      'utf8'
    );
    const fgsJava = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/noor/app/AdhanForegroundService.java'),
      'utf8'
    );
    expect(rcvJava).toContain('STICKY_ARRIVAL_RECEIPT_NOTIF_ID = 88301');
    expect(rcvJava).toContain('PRAYER_RECEIPT_TIMEOUT_MS = 3L * 60L * 60L * 1000L');
    expect(rcvJava).toContain('.setTimeoutAfter(PRAYER_RECEIPT_TIMEOUT_MS)');
    expect((rcvJava.match(/public static void postStickyPrayerArrivalReceipt\(/g) || []).length).toBe(1);
    expect(fgsJava).toContain('maybePostStickyArrivalReceipt();');

    const buildApkWf = fs.readFileSync(path.resolve('.github/workflows/build-apk.yml'), 'utf8');
    const ciGateWf = fs.readFileSync(path.resolve('.github/workflows/ci-quality-gate.yml'), 'utf8');
    expect(buildApkWf).toContain('./node_modules/.bin/playwright test');
    expect(ciGateWf).toContain('./node_modules/.bin/playwright test');

    // 1D. SSOT when Asr & Isha are DISABLED by user -> hidden & cancelled, Fajr/Dhuhr/Maghrib intact
    mockNativeFlag = true;
    localStorage.setItem(
      'noor_home_modules_visibility_v1',
      JSON.stringify({ showAsrPrayer: false, showIshaPrayer: false, showMidnightTime: true })
    );
    const taw = await import('@/lib/tawashihStore');
    expect(taw.getVisibleAdhanPrayerKeys()).toEqual(['fajr', 'dhuhr', 'maghrib']);

    const cfg = taw.loadTawashihConfig();
    cfg.fajr.before.enabled = true;
    cfg.dhuhr.after.enabled = true;
    cfg.maghrib.before.enabled = true;
    cfg.asr.before.enabled = true;
    cfg.isha.after.enabled = true;

    await taw.syncAllTawashihNativeAlarms(cfg, {
      fajr: '05:00',
      dhuhr: '12:15',
      asr: '15:30',
      maghrib: '17:45',
      isha: '19:00',
    });

    const offScheduled = nativeMock.scheduleNativeAlarm.mock.calls.map((c) => Number(c[0].id));
    const offCancelled = nativeMock.cancelNativeAlarm.mock.calls.map((c) => Number(c[0].id));
    expect(offScheduled.some((id) => id % 10 === 3 || id % 10 === 5)).toBe(false);
    expect(offCancelled).toContain(72103);
    expect(offCancelled).toContain(72205);

    // 1E. SSOT when Asr & Isha are ENABLED by user -> BOTH visible and BOTH scheduled normally!
    nativeMock.scheduleNativeAlarm.mockClear();
    nativeMock.cancelNativeAlarm.mockClear();
    localStorage.setItem(
      'noor_home_modules_visibility_v1',
      JSON.stringify({ showAsrPrayer: true, showIshaPrayer: true, showMidnightTime: true })
    );
    expect(taw.getVisibleAdhanPrayerKeys()).toEqual(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']);
    await taw.syncAllTawashihNativeAlarms(cfg, {
      fajr: '05:00',
      dhuhr: '12:15',
      asr: '15:30',
      maghrib: '17:45',
      isha: '19:00',
    });
    const onScheduled = nativeMock.scheduleNativeAlarm.mock.calls.map((c) => Number(c[0].id));
    expect(onScheduled.some((id) => id % 10 === 3 && id >= 72103 && id < 72200)).toBe(true);
    expect(onScheduled.some((id) => id % 10 === 5 && id >= 72205 && id < 72300)).toBe(true);
  });

  it('Scenario 2 - Quran Playlist Offline Playback, Live Speed (0.75x..2x) & Pause/Resume Cycle', async () => {
    mockNativeFlag = true;
    localStorage.setItem(
      'noor_offline_audio_paths_v1',
      JSON.stringify({ full_surah_056: '/data/user/0/ir.noorcompanion.app/files/adhans/full_surah_056.mp3' })
    );

    const eng = await import('@/lib/quranPlaylistEngine');
    const pl = {
      id: 'matrix_pl',
      name: 'تست خط قرمز',
      surahNumbers: [56],
      reciterId: 'afasy' as const,
      speed: 2 as const,
      repeatEachSurah: 1 as const,
      gapSeconds: 0 as const,
      endBehavior: 'stop' as const,
      sleepTimerMinutes: 0 as const,
      updatedAt: new Date().toISOString(),
    };

    eng.playPlaylistTrack(pl, 0, 1, 0);
    expect(nativeMock.playNativePlaylistTrack).toHaveBeenCalledTimes(1);
    expect(nativeMock.playNativePlaylistTrack.mock.calls[0][0].playbackRate).toBe(2);
    expect(String(nativeMock.playNativePlaylistTrack.mock.calls[0][0].audioUrl)).toMatch(/^file:\/\//);

    for (const rate of [0.75, 1, 1.5, 2]) {
      eng.setPlaylistEngineRate(rate);
      expect(eng.getPlaylistEngineSnapshot().speed).toBe(rate);
    }
    eng.togglePlaylistPlayPause(pl);
    expect(eng.getPlaylistEngineSnapshot().isPaused).toBe(true);
    eng.togglePlaylistPlayPause(pl);
    expect(eng.getPlaylistEngineSnapshot().isPaused).toBe(false);
    eng.stopPlaylistEngine();
  });

  it('Scenario 3 - Live Thermometer Weather: Deduplication, Reconnect DNS Recovery & Offline Cache Integrity', async () => {
    const ws = await import('@/lib/weatherService');
    ws.resetWeatherServiceForTests();

    let callCount = 0;
    const weatherEventSpy = vi.fn();
    window.addEventListener(ws.WEATHER_UPDATED_EVENT, weatherEventSpy);

    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      callCount += 1;
      if (callCount <= 2) throw new Error('Transient DNS not ready');
      return new Response(
        JSON.stringify({
          current: { temperature_2m: 13.4, weather_code: 0, wind_speed_10m: 7, is_day: 1 },
          daily: { time: ['2026-12-26'], temperature_2m_max: [16], temperature_2m_min: [5], weather_code: [0] },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    const [r1, r2, r3] = await Promise.all([
      ws.fetchLiveWeather(36.29, 59.6, true, { retryDelayMs: 5 }),
      ws.fetchLiveWeather(36.29, 59.6, true, { retryDelayMs: 5 }),
      ws.fetchLiveWeather(36.29, 59.6, true, { retryDelayMs: 5 }),
    ]);

    expect(r1.tempC).toBe(13);
    expect(r1.source).toBe('live');
    expect(r1.daily.length).toBe(7);
    expect(r2.tempC).toBe(13);
    expect(r3.tempC).toBe(13);
    expect(weatherEventSpy).toHaveBeenCalledTimes(1);

    // wttr.in fallback returns only 3 days; weatherService MUST normalize it to a full 7-day forecast
    ws.resetWeatherServiceForTests();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('open-meteo.com')) throw new Error('Open-Meteo timeout');
      return new Response(
        JSON.stringify({
          current_condition: [{ temp_C: '15', windspeedKmph: '10', weatherCode: '113' }],
          weather: [
            { date: '2026-12-26', maxtempC: '17', mintempC: '6' },
            { date: '2026-12-27', maxtempC: '16', mintempC: '5' },
            { date: '2026-12-28', maxtempC: '14', mintempC: '4' },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });
    const wttrRes = await ws.fetchLiveWeather(35.69, 51.39, true, { retryDelayMs: 0 });
    expect(wttrRes.tempC).toBe(15);
    expect(wttrRes.daily.length).toBe(7);

    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Offline'));
    ws.resetWeatherServiceForTests();
    const afterOffline = await ws.fetchLiveWeather(36.29, 59.6, true, { retryDelayMs: 0 });
    expect(afterOffline.tempC).toBe(13);
    expect(afterOffline.source).toBe('cache');

    window.removeEventListener(ws.WEATHER_UPDATED_EVENT, weatherEventSpy);
  });

  it('Scenario 4 - Calendar, Mosque Distance, Fresh-Install Inbox Expiry, Size Budget, Charter & Android 7-16', () => {
    const adhansDir = path.resolve('public/adhans');
    const totalBytes = fs.readdirSync(adhansDir).reduce((s, f) => s + fs.statSync(path.join(adhansDir, f)).size, 0);
    expect(totalBytes).toBeLessThanOrEqual(18 * 1024 * 1024);

    const j = getJalaliParts(new Date('2026-12-26T10:00:00Z'));
    expect([j.jy, j.jm, j.jd]).toEqual([1405, 10, 5]);
    const pt = calculatePrayerTimes(new Date('2026-12-26T10:00:00Z'), 36.29, 59.6, 3.5, 'tehran');
    expect(pt.fajr < pt.dhuhr && pt.dhuhr < pt.maghrib).toBe(true);

    const distM = calculateHaversineMeters(35.6892, 51.389, 36.2605, 59.6168);
    expect(distM).toBeGreaterThan(700_000);
    expect(distM).toBeLessThan(790_000);

    const now = Date.parse('2026-12-26T12:00:00Z');
    const active = filterActiveInboxMessages(
      [
        {
          id: 'expired_occ',
          title_fa: 'اعتکاف',
          body_fa: 'قدیمی',
          category: 'occasion',
          priority: 'high',
          show_popup: true,
          action_label_fa: '',
          action_target: '',
          created_at: '2026-12-22T08:00:00Z',
        },
        {
          id: 'fresh_occ',
          title_fa: 'تازه',
          body_fa: 'جدید',
          category: 'news',
          priority: 'normal',
          show_popup: false,
          action_label_fa: '',
          action_target: '',
          created_at: '2026-12-26T12:30:00Z',
        },
      ],
      now,
      now
    );
    expect(active.map((m) => m.id)).toEqual(['fresh_occ']);

    expect(fs.existsSync(path.resolve('docs/ENGINEERING_CHARTER.md'))).toBe(true);
    expect(fs.existsSync(path.resolve('docs/ADHAN_NOTIFICATION_SPEC.md'))).toBe(true);
    expect(fs.existsSync(path.resolve('docs/QA_SCENARIO_MATRIX.md'))).toBe(true);
    expect(fs.existsSync(path.resolve('docs/confluence-hub.html'))).toBe(true);

    const varsGradle = fs.readFileSync(path.resolve('android/variables.gradle'), 'utf8');
    expect(varsGradle).toContain('minSdkVersion = 24');
    expect(varsGradle).toContain('targetSdkVersion = 36');
    expect(fs.existsSync(path.resolve('android/app/src/main/res/drawable/noor_header_notif_bg.xml'))).toBe(true);
    expect(fs.existsSync(path.resolve('android/app/src/main/res/drawable-v31/noor_header_notif_bg.xml'))).toBe(true);
  });
});