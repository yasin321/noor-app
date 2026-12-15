import { describe, it, expect, beforeEach } from 'vitest';
import {
  RAMADAN_30_JUZ_MICRO_AYAHS,
  resolveRamadanPhaseContext,
  resolveRamadanPreviewDate,
  getJuzMicroAyahForDate,
  markRamadanHabit,
  loadRamadanHabitStore,
  getLitRamadanLanternDays,
  computeRamadanIftarSuhoorStatus,
  loadFastingLog,
} from '@/lib/ramadanCompanionStore';
import { getRamadanDailyDua } from '@/data/shiaIranCalendarData';

describe('PR #13 4-Phase Ramadan Sanctuary, 30-Juz Micro-Ayahs & Iftar/Suhoor Engine', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('provides complete 30-Juz offline micro-ayah catalog (Juz 1..30) with valid Surah numbers', () => {
    expect(RAMADAN_30_JUZ_MICRO_AYAHS.length).toBe(30);
    for (let i = 0; i < 30; i++) {
      const item = RAMADAN_30_JUZ_MICRO_AYAHS[i];
      expect(item.juz).toBe(i + 1);
      expect(item.surahNumber).toBeGreaterThanOrEqual(1);
      expect(item.surahNumber).toBeLessThanOrEqual(114);
      expect(item.arabic.length).toBeGreaterThan(10);
      expect(item.translationFa.length).toBeGreaterThan(10);
      expect(item.reflectionFa.length).toBeGreaterThan(10);
    }
  });

  it('transitions accurately across threshold (2d left), Ramadan Day 1/2 (exact daily Dua & Juz) and Qadr Night 21', () => {
    const base = new Date(2026, 11, 15, 12, 0, 0);

    const dThreshold = resolveRamadanPreviewDate(base, 'threshold_2d', 0);
    const cThreshold = resolveRamadanPhaseContext(dThreshold, 0);
    expect(cThreshold.phase).toBe('threshold');
    expect(cThreshold.daysUntilRamadan).toBeLessThanOrEqual(3);

    const dDay1 = resolveRamadanPreviewDate(base, 'ramadan_day1', 0);
    const cDay1 = resolveRamadanPhaseContext(dDay1, 0);
    expect(cDay1.phase).toBe('ramadan');
    expect(cDay1.ramadanDay).toBe(1);
    expect(getJuzMicroAyahForDate(dDay1, 0).juz).toBe(1);
    expect(getRamadanDailyDua(cDay1.ramadanDay).arabic).toContain('صِيَامَ الصَّائِمِينَ');

    const dDay2 = resolveRamadanPreviewDate(base, 'ramadan_day2', 0);
    const cDay2 = resolveRamadanPhaseContext(dDay2, 0);
    expect(cDay2.ramadanDay).toBe(2);
    expect(getJuzMicroAyahForDate(dDay2, 0).juz).toBe(2);
    expect(getRamadanDailyDua(cDay2.ramadanDay).arabic).toContain('مَرْضَاتِكَ');

    const dQadr = resolveRamadanPreviewDate(base, 'qadr_night21', 0);
    const cQadr = resolveRamadanPhaseContext(dQadr, 0);
    expect(cQadr.phase).toBe('qadr');
    expect(cQadr.isQadrNight).toBe(true);
    expect(cQadr.ramadanDay).toBe(21);
  });

  it('lights Ramadan lanterns gently on any micro-habit and computes accurate Iftar / Suhoor countdown', () => {
    const dDay1 = resolveRamadanPreviewDate(new Date(2026, 11, 15, 12, 0, 0), 'ramadan_day1', 0);
    markRamadanHabit('readOneAyah', true, dDay1, 1);
    const lit = getLitRamadanLanternDays(loadFastingLog(), loadRamadanHabitStore(), 0);
    expect(lit.has(1)).toBe(true);

    const afternoon = new Date(2027, 1, 10, 15, 30, 0);
    const iftar = computeRamadanIftarSuhoorStatus(afternoon, { fajr: '05:10', maghrib: '18:00' });
    expect(iftar?.targetType).toBe('iftar');
    expect(iftar?.remainingHours).toBe(2);
    expect(iftar?.remainingMinutes).toBe(30);

    const night = new Date(2027, 1, 10, 22, 0, 0);
    const suhoor = computeRamadanIftarSuhoorStatus(night, { fajr: '05:10', maghrib: '18:00' });
    expect(suhoor?.targetType).toBe('suhoor');
    expect(suhoor?.remainingHours).toBe(7);
    expect(suhoor?.remainingMinutes).toBe(10);
  });
});