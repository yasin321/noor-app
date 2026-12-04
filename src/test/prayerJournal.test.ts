import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import {
  PRAYER_JOURNAL_KEYS,
  addBulkQadaDays,
  adjustQadaFasting,
  adjustQadaPrayer,
  calculateProtectedStreak,
  countCompletedPrayers,
  createDefaultJournalState,
  cyclePrayerMark,
  getLast7DaysSummary,
  getTotalRemainingQadaPrayers,
  loadPrayerJournal,
  setExcusedModeForToday,
} from '@/lib/prayerJournalStore';

describe('Prayer & Qada Journal with Excused Mode (Streak Protection)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('cycles prayer marks cleanly (none -> ontime -> late -> none) and persists locally', () => {
    let state = createDefaultJournalState();
    state = cyclePrayerMark(state, '2026-12-04', 'fajr');
    expect(state.days['2026-12-04'].prayers.fajr).toBe('ontime');
    expect(countCompletedPrayers(state.days['2026-12-04'])).toBe(1);

    state = cyclePrayerMark(state, '2026-12-04', 'fajr');
    expect(state.days['2026-12-04'].prayers.fajr).toBe('late');
    expect(countCompletedPrayers(state.days['2026-12-04'])).toBe(1);

    state = cyclePrayerMark(state, '2026-12-04', 'fajr');
    expect(state.days['2026-12-04'].prayers.fajr).toBe('none');
    expect(loadPrayerJournal().days['2026-12-04'].prayers.fajr).toBe('none');
  });

  it('preserves worship streak seamlessly across multiple excused days without resetting', () => {
    let state = createDefaultJournalState();
    // ۲ روز نماز کامل قبل از عذر شرعی (28 و 29 نوامبر)
    for (const dayKey of ['2026-11-28', '2026-11-29']) {
      for (const p of PRAYER_JOURNAL_KEYS) {
        state = cyclePrayerMark(state, dayKey, p);
      }
    }
    // ۴ روز عذر شرعی (30 نوامبر تا 3 دسامبر)
    for (const excusedKey of ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03']) {
      state = setExcusedModeForToday(state, true, excusedKey);
    }
    // بازگشت به نماز کامل در 4 دسامبر
    state = setExcusedModeForToday(state, false, '2026-12-04');
    for (const p of PRAYER_JOURNAL_KEYS) {
      state = cyclePrayerMark(state, '2026-12-04', p);
    }

    const res = calculateProtectedStreak(state, '2026-12-04');
    expect(res.streakDays).toBe(3);
    expect(res.bridgedExcusedDays).toBe(4);
    expect(res.todayComplete).toBe(true);
  });

  it('keeps yesterday streak alive while today is still in progress', () => {
    let state = createDefaultJournalState();
    for (const p of PRAYER_JOURNAL_KEYS) {
      state = cyclePrayerMark(state, '2026-12-03', p);
    }
    state = cyclePrayerMark(state, '2026-12-04', 'fajr');

    const res = calculateProtectedStreak(state, '2026-12-04');
    expect(res.streakDays).toBe(1);
    expect(res.todayComplete).toBe(false);
  });

  it('tracks Qada fasting, Qada prayers, bulk month/year additions & completed counts safely', () => {
    let state = createDefaultJournalState();
    state = adjustQadaFasting(state, 5);
    state = adjustQadaFasting(state, -2);
    expect(state.qada.fastingDays).toBe(3);
    expect(state.qada.completedFastingDays).toBe(2);

    // جلوگیری از منفی شدن
    state = adjustQadaFasting(state, -10);
    expect(state.qada.fastingDays).toBe(0);
    expect(state.qada.completedFastingDays).toBe(5);

    state = addBulkQadaDays(state, 30);
    expect(getTotalRemainingQadaPrayers(state)).toBe(150);
    state = adjustQadaPrayer(state, 'fajr', -1);
    expect(state.qada.prayers.fajr).toBe(29);
    expect(state.qada.completedPrayersTotal).toBe(1);

    const last7 = getLast7DaysSummary(state, '2026-12-04');
    expect(last7.length).toBe(7);
    expect(last7[6].isToday).toBe(true);
  });

  it('wires PrayerAndQadaJournalSection inside QuranAndMuhasabaModal Muhasaba tab', () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), 'src/components/QuranAndMuhasabaModal.tsx'),
      'utf8'
    );
    expect(src).toContain("from '@/components/PrayerAndQadaJournalSection'");
    expect(src).toContain('<PrayerAndQadaJournalSection />');
  });
});