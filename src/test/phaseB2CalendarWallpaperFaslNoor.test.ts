import { describe, it, expect, beforeEach } from 'vitest';
import {
  RAMADAN_30_DAILY_DUAS,
  getDayOccasions,
  getDailyRecommendedDua,
  getFaslNoorJourneyStatus,
  getRamadanDailyDua,
  isMourningOccasionDay,
} from '@/data/shiaIranCalendarData';
import {
  loadFaslNoorConfig,
  saveFaslNoorConfig,
  updateFaslMonthConfig,
  buildFaslNoorScheduledOccurrences,
} from '@/lib/faslNoorStore';
import {
  resolveOccasionHeroDesign,
  resolveActiveHeroDesign,
  saveHeroConfig,
} from '@/components/HeroHorizon30Gallery';
import { filterPoolForReligiousOccasion } from '@/lib/audioRotationEngine';

describe('Patch 2 (Phase B): Shia/Iran Calendar, Occasion Wallpapers, Mourning Audio Guard & Fasl-e-Noor', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('ships complete 30 Ramadan daily Duas offline and resolves Rajab/Shaban/Ramadan & Ashura occasions accurately', () => {
    expect(RAMADAN_30_DAILY_DUAS.length).toBe(30);
    for (let d = 1; d <= 30; d++) {
      const dua = getRamadanDailyDua(d);
      expect(dua.arabic.length).toBeGreaterThan(30);
      expect(dua.persian.length).toBeGreaterThan(20);
    }

    // 11 Dec 2026 = 1 Rajab 1448
    const rajab1Date = new Date(2026, 11, 11, 12, 0, 0);
    const rajabOccs = getDayOccasions(rajab1Date, 0);
    expect(rajabOccs.some((o) => o.title.includes('رجب'))).toBe(true);
    expect(getDailyRecommendedDua(rajab1Date, 0).id).toBe('rajab_post_prayer');

    const rajabJourney = getFaslNoorJourneyStatus(rajab1Date, 0);
    expect(rajabJourney.mode).toBe('rajab_shaban');
    expect(rajabJourney.daysUntilRamadan).toBeGreaterThan(40);

    // 8 Feb 2027 = 1 Ramadan 1448
    const ramadan1Date = new Date(2027, 1, 8, 12, 0, 0);
    expect(getDailyRecommendedDua(ramadan1Date, 0).id).toBe('ramadan_day_01');
    const ramJourney = getFaslNoorJourneyStatus(ramadan1Date, 0);
    expect(ramJourney.mode).toBe('ramadan');
  });

  it('links wallpapers automatically to Shia/Iran occasions AND strictly honors manual user lock', () => {
    // Martyrdom day (Fatimiyyah II: 3 Jumada II) -> mourning wallpaper
    expect(resolveOccasionHeroDesign(new Date(2026, 10, 14, 12, 0, 0), 'dhuhr', { month: 6, day: 3 }).id).toBe(
      'muharram_ashura_candles'
    );
    // Birth of Imam Ali (13 Rajab) -> Najaf shrine
    expect(resolveOccasionHeroDesign(new Date(2026, 11, 23, 12, 0, 0), 'dhuhr', { month: 7, day: 13 }).id).toBe(
      'shrine_najaf_ali'
    );
    // Ashura -> Ashura candles
    expect(resolveOccasionHeroDesign(new Date(2026, 5, 25, 12, 0, 0), 'dhuhr', { month: 1, day: 10 }).id).toBe(
      'muharram_ashura_candles'
    );

    // Manual user lock MUST NEVER be overridden by occasions
    saveHeroConfig({ mode: 'manual', selectedId: 'nature_damavand_peak' });
    expect(resolveActiveHeroDesign('مشهد', 'dhuhr').id).toBe('nature_damavand_peak');
  });

  it('filters joyous chant_rabbana_salli on mourning days while keeping it available on normal days', () => {
    const pool = [{ id: 'chant_rabbana_salli' }, { id: 'chant_istighfar' }, { id: 'rabbana' }];
    // 25 June 2026 = 10 Muharram 1448 (Ashura) -> mourning day
    const ashuraDate = new Date(2026, 5, 25, 12, 0, 0);
    expect(isMourningOccasionDay(ashuraDate, 0)).toBe(true);
    const filteredAshura = filterPoolForReligiousOccasion(pool, ashuraDate);
    expect(filteredAshura.some((x) => x.id === 'chant_rabbana_salli')).toBe(false);
    expect(filteredAshura.length).toBe(2);

    // 11 Dec 2026 = 1 Rajab 1448 -> joyous month start
    const rajabDate = new Date(2026, 11, 11, 12, 0, 0);
    expect(isMourningOccasionDay(rajabDate, 0)).toBe(false);
    expect(filterPoolForReligiousOccasion(pool, rajabDate).length).toBe(3);
  });

  it('defaults Fasl-e-Noor Rajab to Maghrib +15m (Rajab only), honors OFF toggle & schedules custom occurrences', () => {
    const def = loadFaslNoorConfig();
    expect(def.masterEnabled).toBe(true);
    expect(def.rajab.prayers).toEqual(['maghrib']);
    expect(def.rajab.delayMinutes).toBe(15);
    const sampleTimes = () => ({ fajr: '05:00', dhuhr: '12:00', asr: '15:00', maghrib: '17:30', isha: '18:45' });

    // Default in Rajab -> Maghrib +15m (17:45)
    const defaultRajab = buildFaslNoorScheduledOccurrences(new Date(2026, 11, 11, 4, 0, 0), sampleTimes, def, 0, 1);
    expect(defaultRajab.length).toBe(1);
    expect(defaultRajab[0].prayerKey).toBe('maghrib');
    expect(new Date(defaultRajab[0].triggerAtMillis).getHours()).toBe(17);
    expect(new Date(defaultRajab[0].triggerAtMillis).getMinutes()).toBe(45);

    // Outside Rajab/Shaban/Ramadan (e.g. Muharram) -> zero scheduled alarms
    const nonFaslMonth = buildFaslNoorScheduledOccurrences(new Date(2026, 5, 25, 4, 0, 0), sampleTimes, def, 0, 3);
    expect(nonFaslMonth.length).toBe(0);

    // OFF -> zero scheduled alarms even inside Rajab
    const offCfg = saveFaslNoorConfig({ masterEnabled: false });
    const whenOff = buildFaslNoorScheduledOccurrences(new Date(2026, 11, 11, 4, 0, 0), sampleTimes, offCfg, 0, 3);
    expect(whenOff.length).toBe(0);

    // ON in Rajab with +30 min after Fajr & Dhuhr
    saveFaslNoorConfig({ masterEnabled: true });
    const updated = updateFaslMonthConfig('rajab', { enabled: true, prayers: ['fajr', 'dhuhr'], delayMinutes: 30 });
    expect(loadFaslNoorConfig().masterEnabled).toBe(true);
    expect(loadFaslNoorConfig().rajab.delayMinutes).toBe(30);

    const rajabItems = buildFaslNoorScheduledOccurrences(
      new Date(2026, 11, 11, 4, 0, 0),
      sampleTimes,
      updated,
      0,
      2
    );
    expect(rajabItems.length).toBe(4); // 2 prayers x 2 days
    const firstTrigger = new Date(rajabItems[0].triggerAtMillis);
    expect(firstTrigger.getHours()).toBe(5);
    expect(firstTrigger.getMinutes()).toBe(30);

    // ON in Ramadan -> includes exact Ramadan daily Dua + optional pre-Iftar Rabbana
    const ramItems = buildFaslNoorScheduledOccurrences(
      new Date(2027, 1, 8, 4, 0, 0),
      sampleTimes,
      updated,
      0,
      2
    );
    expect(ramItems.some((x) => x.title.includes('روز ۱'))).toBe(true);
    expect(ramItems.some((x) => x.title.includes('روز ۲'))).toBe(true);
    expect(ramItems.some((x) => x.prayerKey === 'pre_iftar')).toBe(true);
  });
});