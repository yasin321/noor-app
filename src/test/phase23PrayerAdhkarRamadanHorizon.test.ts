import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  PRAYER_ADHKAR_GROUPS,
  CHILLEH_40_PROGRAMS,
  toggleChillehTodayDone,
  loadChillehProgressMap,
} from '@/data/prayerAdhkarAndChilleh';
import {
  DAILY_RAMADAN_HORIZON_AYAHS,
  getDailyHorizonAyah,
  toggleTodayFastingStatus,
  loadFastingLog,
  getFastingSummary,
} from '@/lib/ramadanCompanionStore';

describe('Phase 2 & 3: 5-Prayer Before/After Adhkar, 40-Day Chilleh Programs, Ramadan Horizon & EMUI Corner Fix', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('provides complete Before & After adhkar for all 5 daily prayers with verified sources and credibility tiers', () => {
    expect(PRAYER_ADHKAR_GROUPS.map((g) => g.key)).toEqual(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']);
    for (const grp of PRAYER_ADHKAR_GROUPS) {
      const before = grp.items.filter((i) => i.phase === 'before');
      const after = grp.items.filter((i) => i.phase === 'after');
      expect(before.length).toBeGreaterThanOrEqual(2);
      expect(after.length).toBeGreaterThanOrEqual(3);
      for (const item of grp.items) {
        expect(item.arabic.length).toBeGreaterThan(8);
        expect(item.sourceFa.length).toBeGreaterThan(5);
      }
    }
    const fajrAfterIds = PRAYER_ADHKAR_GROUPS[0].items.map((x) => x.id);
    expect(fajrAfterIds).toContain('fajr_post_makhzun_3');
    expect(fajrAfterIds).toContain('fajr_post_hawqalah_7');
  });

  it('persists 40-day Chilleh progress & includes Marriage, Nightly Shield/Rizq, and Hashr/Nuh programs', () => {
    expect(CHILLEH_40_PROGRAMS.length).toBe(3);
    const marriage = CHILLEH_40_PROGRAMS.find((p) => p.id === 'chilleh_marriage_and_opening');
    expect(marriage?.steps.length).toBe(4);
    expect(marriage?.steps.some((s) => s.credibility === 'quran')).toBe(true);
    expect(marriage?.steps.some((s) => s.credibility === 'mujarrab')).toBe(true);

    const d = new Date(2026, 11, 13, 12, 0, 0);
    toggleChillehTodayDone('chilleh_marriage_and_opening', d);
    expect(loadChillehProgressMap().chilleh_marriage_and_opening.completedDates.length).toBe(1);
    // Toggle again removes today cleanly
    toggleChillehTodayDone('chilleh_marriage_and_opening', d);
    expect(loadChillehProgressMap().chilleh_marriage_and_opening.completedDates.length).toBe(0);
  });

  it('delivers rotating Daily Horizon Ayah and persistent gentle Fasting Tracker', () => {
    expect(DAILY_RAMADAN_HORIZON_AYAHS.length).toBeGreaterThanOrEqual(10);
    const a1 = getDailyHorizonAyah(new Date(2026, 11, 13));
    const a2 = getDailyHorizonAyah(new Date(2026, 11, 14));
    expect(a1.arabic).not.toBe(a2.arabic);

    const d = new Date(2026, 11, 13);
    toggleTodayFastingStatus('fasted', d);
    expect(getFastingSummary(loadFastingLog()).fastedCount).toBe(1);
    toggleTodayFastingStatus('fasted', d);
    expect(getFastingSummary(loadFastingLog()).fastedCount).toBe(0);
  });

  it('eliminates EMUI notification stroke & matches dark card color in native Android files', () => {
    const bgXml = fs.readFileSync(path.resolve('android/app/src/main/res/drawable/noor_header_notif_bg.xml'), 'utf8');
    const hmJava = fs.readFileSync(path.resolve('android/app/src/main/java/com/noor/app/NoorPersistentHeaderManager.java'), 'utf8');
    expect(bgXml).not.toContain('<stroke');
    expect(bgXml).not.toContain('<corners');
    expect(hmJava).toContain('Color.parseColor("#06211B")');
  });
});