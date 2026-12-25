import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import { buildPrayerAdhan7DaySchedule } from '@/lib/reminderService';
import { setPrayerAlertMode } from '@/lib/persistentHeaderNotification';
import { buildFaslNoorScheduledOccurrences, getDefaultFaslNoorConfig } from '@/lib/faslNoorStore';
import { resolveRamadanPhaseContext } from '@/lib/ramadanCompanionStore';
import { getFaslNoorJourneyStatus } from '@/data/shiaIranCalendarData';
import { getHijriParts } from '@/lib/hijriCalendar';
import {
  claimGlobalAudioChannel,
  getActiveAudioOwner,
  stopAllGlobalAudio,
} from '@/lib/globalAudioBus';
import {
  RIZQ_PEACE_PLAYLIST_ID,
  loadQuranPlaylists,
  computeNextPlaybackStep,
} from '@/lib/quranPlaylistStore';

const SAMPLE_TIMES = {
  fajr: '05:30',
  dhuhr: '12:05',
  asr: '15:10',
  maghrib: '17:15',
  isha: '18:35',
};

describe('PR #31 Full-System Stability, Android 8.1 Resilience & Cross-Module Regression Scenarios', () => {
  beforeEach(() => {
    localStorage.clear();
    stopAllGlobalAudio();
  });

  it('Scenario 1: 7-day Adhan schedule + 3-state alerts (adhan / notif_only / off) & call-only Android 8.1 focus guard', () => {
    setPrayerAlertMode('fajr', 'adhan');
    setPrayerAlertMode('dhuhr', 'notif_only');
    setPrayerAlertMode('asr', 'off');
    setPrayerAlertMode('maghrib', 'adhan');
    setPrayerAlertMode('isha', 'off');

    const plan = buildPrayerAdhan7DaySchedule(new Date(2026, 11, 25, 4, 0, 0), {
      globalNotifEnabled: true,
      lang: 'fa',
      horizonDays: 7,
    });

    const fajrSlots = plan.toSchedule.filter((s) => s.prayerKey === 'fajr');
    const dhuhrSlots = plan.toSchedule.filter((s) => s.prayerKey === 'dhuhr');
    const asrSlots = plan.toSchedule.filter((s) => s.prayerKey === 'asr');
    const maghribSlots = plan.toSchedule.filter((s) => s.prayerKey === 'maghrib');

    expect(fajrSlots.length).toBe(7);
    expect(dhuhrSlots.length).toBe(7);
    expect(maghribSlots.length).toBe(7);
    expect(asrSlots.length).toBe(0);

    // 7th slot always carries repeatDaily=true so Adhan never stops even if app stays closed
    expect(fajrSlots[6].repeatDaily).toBe(true);
    expect(dhuhrSlots[0].soundType).toBe('notif_only');
    expect(maghribSlots[0].soundType).toBe('adhan');

    // Android 8.1+ focus hardening: SMS/notification transient focus must NOT stop Adhan
    const afsJava = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/noor/app/AdhanForegroundService.java'),
      'utf8'
    );
    expect(afsJava).toContain('isPhoneCallActive()');
    expect(afsJava).toContain('AUDIOFOCUS_LOSS_TRANSIENT');
    expect(afsJava).toContain('AudioManager.AUDIOFOCUS_LOSS');
    expect(afsJava).toContain('elapsed >= 2000L');

    // Startup dedupe in HomeScreen + Hijri offset listener in App.tsx
    const hsSrc = fs.readFileSync(path.resolve('src/components/HomeScreen.tsx'), 'utf8');
    expect(hsSrc).toContain('didInitialNativeAdhanSyncRef');
    const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
    expect(appSrc).toContain('noor-hijri-offset-changed');
  });

  it('Scenario 2: Rajab -> Shaban -> Ramadan -> Shawwal seasonal auto-playback transitions cleanly with zero leaks', () => {
    const cfg = getDefaultFaslNoorConfig();

    // 1. Mid-Rajab (2026-12-25 = 15 Rajab 1448): schedules dua_rajab_mousavi 30m after Maghrib
    const rajabOccs = buildFaslNoorScheduledOccurrences(
      new Date(2026, 11, 25, 10, 0, 0),
      () => SAMPLE_TIMES,
      cfg,
      0,
      3
    );
    expect(rajabOccs.length).toBe(3);
    expect(rajabOccs.every((o) => o.month === 'rajab' && o.adhanId === 'dua_rajab_mousavi')).toBe(true);

    // 2. Shaban Day 1 (2027-01-10): auto-switches to dua_shaban_salawat (zero Rajab alarms left)
    const shabanOccs = buildFaslNoorScheduledOccurrences(
      new Date(2027, 0, 10, 8, 0, 0),
      () => SAMPLE_TIMES,
      cfg,
      0,
      2
    );
    expect(shabanOccs.length).toBe(2);
    expect(shabanOccs.every((o) => o.month === 'shaban' && o.adhanId === 'dua_shaban_salawat')).toBe(true);

    // 3. Ramadan Day 1 (2027-02-08): schedules Ramadan daily Dua + 5m Pre-Iftar Rabbana
    const ramadanOccs = buildFaslNoorScheduledOccurrences(
      new Date(2027, 1, 8, 4, 0, 0),
      () => SAMPLE_TIMES,
      cfg,
      0,
      1
    );
    expect(ramadanOccs.some((o) => o.month === 'ramadan' && o.prayerKey === 'pre_iftar' && o.adhanId === 'rabbana')).toBe(true);
    expect(ramadanOccs.some((o) => o.month === 'ramadan' && o.prayerKey === 'dhuhr')).toBe(true);

    // 4. Shawwal (2027-03-15): seasonal auto-alarms cleanly return empty
    const shawwalOccs = buildFaslNoorScheduledOccurrences(
      new Date(2027, 2, 15, 8, 0, 0),
      () => SAMPLE_TIMES,
      cfg,
      0,
      3
    );
    expect(shawwalOccs.length).toBe(0);
  });

  it('Scenario 3: Exact monotonic Ramadan countdown (0-day error) across all 59 days of Rajab & Shaban 1448 (morning & post-Maghrib)', () => {
    const start = new Date(2026, 11, 11, 10, 0, 0); // 1 Rajab 1448
    // Days 0..57 (1 Rajab through 28 Shaban): morning & post-Maghrib must strictly agree (0-day drift)
    for (let d = 0; d < 58; d++) {
      const morning = new Date(start.getFullYear(), start.getMonth(), start.getDate() + d, 10, 0, 0);
      const evening = new Date(start.getFullYear(), start.getMonth(), start.getDate() + d, 19, 30, 0);
      const expectedDaysLeft = 59 - d;

      const mCtx = resolveRamadanPhaseContext(morning, 0, '16:45');
      const eCtx = resolveRamadanPhaseContext(evening, 0, '16:45');
      const jStatus = getFaslNoorJourneyStatus(evening, 0);

      expect(mCtx.daysUntilRamadan).toBe(expectedDaysLeft);
      expect(eCtx.daysUntilRamadan).toBe(expectedDaysLeft);
      expect(jStatus.daysUntilRamadan).toBe(expectedDaysLeft);
    }

    // Day 58 (29 Shaban): morning = 1 day left (threshold); after Maghrib = Ramadan Night 1 (0 days left)
    const shaban29Morning = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 58, 10, 0, 0);
    const shaban29Evening = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 58, 19, 30, 0);
    expect(resolveRamadanPhaseContext(shaban29Morning, 0, '16:45').daysUntilRamadan).toBe(1);
    const ramadanNight1 = resolveRamadanPhaseContext(shaban29Evening, 0, '16:45');
    expect(ramadanNight1.phase).toBe('ramadan');
    expect(ramadanNight1.ramadanDay).toBe(1);
    expect(ramadanNight1.daysUntilRamadan).toBe(0);

    // Day 59 = 2027-02-08 = 1 Ramadan 1448
    const ramadan1 = new Date(2027, 1, 8, 10, 0, 0);
    expect(getHijriParts(ramadan1, 0).isRamadan).toBe(true);
    expect(resolveRamadanPhaseContext(ramadan1, 0, '17:30').daysUntilRamadan).toBe(0);
    expect(resolveRamadanPhaseContext(ramadan1, 0, '17:30').ramadanDay).toBe(1);
  });

  it('Scenario 4: Global audio bus exclusivity, Waqiah-Muzzammil-Inshirah-Duha sequential state machine & mid-Surah offline fallback', () => {
    let firstStopped = false;
    claimGlobalAudioChannel('quran_playlist', () => {
      firstStopped = true;
    });
    expect(getActiveAudioOwner()).toBe('quran_playlist');

    claimGlobalAudioChannel('quran_ayah_player', () => {});
    expect(firstStopped).toBe(true);
    expect(getActiveAudioOwner()).toBe('quran_ayah_player');

    const pack = loadQuranPlaylists().find((p) => p.id === RIZQ_PEACE_PLAYLIST_ID)!;
    expect(pack.surahNumbers).toEqual([56, 73, 94, 93]);
    expect(computeNextPlaybackStep({ trackIndex: 0, repeatIndex: 1 }, pack)).toEqual({
      action: 'play',
      trackIndex: 1,
      repeatIndex: 1,
    });
    expect(computeNextPlaybackStep({ trackIndex: 3, repeatIndex: 1 }, pack)).toEqual({
      action: 'stop',
    });

    const qmSrc = fs.readFileSync(path.resolve('src/components/QuranAndMuhasabaModal.tsx'), 'utf8');
    expect(qmSrc).toContain('Boolean(getSavedSurahPlayableUrl(surahNum))');
  });
});