import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import {
  CITIES,
  findNearestCity,
  getCityById,
  normalizeCitySearchText,
  saveCustomGpsCoords,
  setGuestCityId,
} from '@/lib/cities';
import { calculatePrayerTimes } from '@/lib/prayerTimes';
import {
  buildPrayerAdhan7DaySchedule,
  PRAYER_ADHAN_BASE_IDS,
  PRAYER_ADHAN_HORIZON_DAYS,
} from '@/lib/reminderService';
import { resolveEffectivePrayerTimes } from '@/lib/tawashihStore';
import {
  buildFaslNoorScheduledOccurrences,
  getDefaultFaslNoorConfig,
  loadFaslNoorConfig,
  saveFaslNoorConfig,
} from '@/lib/faslNoorStore';
import { APP_WHATS_NEW_VERSION, shouldShowWhatsNewAfterUpdate, markWhatsNewVersionSeen } from '@/components/WhatsNewModal';

describe('PR #26 Triple-Checked Release Gate: 7-Day Exact Adhan, Pre/Post City Fix, Lahroud/Iran Cities, GPS & Rajab +30m', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('Layer 1: schedules exact astronomical 7-day horizon for Fajr, Dhuhr & Maghrib with 0-minute drift and Day-7 repeatDaily safety net', () => {
    setGuestCityId('lahroud');
    const now = new Date(2026, 11, 22, 9, 0, 0);
    const plan = buildPrayerAdhan7DaySchedule(now, {
      globalNotifEnabled: true,
      bells: { fajr: true, dhuhr: true, asr: false, maghrib: true, isha: false },
      lang: 'fa',
    });

    expect(plan.toCancelIds).toHaveLength(5 * PRAYER_ADHAN_HORIZON_DAYS);
    expect(new Set(plan.toCancelIds).size).toBe(35);
    expect(plan.toSchedule).toHaveLength(21);

    const lahroud = getCityById('lahroud');
    const fajrSlots = plan.toSchedule.filter((s) => s.prayerKey === 'fajr');
    const dhuhrSlots = plan.toSchedule.filter((s) => s.prayerKey === 'dhuhr');
    const maghribSlots = plan.toSchedule.filter((s) => s.prayerKey === 'maghrib');
    expect(fajrSlots).toHaveLength(7);
    expect(dhuhrSlots).toHaveLength(7);
    expect(maghribSlots).toHaveLength(7);

    for (const slot of plan.toSchedule) {
      expect(slot.triggerAtMillis).toBeGreaterThan(now.getTime());
      const dt = new Date(slot.triggerAtMillis);
      const exactDayTimes = calculatePrayerTimes(dt, lahroud.lat, lahroud.lng, lahroud.timezone, 'tehran');
      const [expH, expM] = exactDayTimes[slot.prayerKey].split(':').map(Number);
      expect(dt.getHours()).toBe(expH);
      expect(dt.getMinutes()).toBe(expM);
      expect(dt.getSeconds()).toBe(0);
      expect(slot.title).toContain('لاهرود');
      expect(slot.alarmId).toBeGreaterThanOrEqual(PRAYER_ADHAN_BASE_IDS.fajr);
      expect(slot.alarmId).toBeLessThan(72000);
    }

    expect(new Date(fajrSlots[0].triggerAtMillis).getDate()).toBe(23);
    expect(new Date(dhuhrSlots[0].triggerAtMillis).getDate()).toBe(22);
    expect(fajrSlots[6].repeatDaily).toBe(true);
    expect(fajrSlots[0].repeatDaily).toBe(false);
    expect(dhuhrSlots[6].repeatDaily).toBe(true);

    const muted = buildPrayerAdhan7DaySchedule(now, { globalNotifEnabled: false });
    expect(muted.toSchedule).toHaveLength(0);
    expect(muted.toCancelIds).toHaveLength(35);
  });

  it('Layer 2: Pre/Post Adhan resolves real active city & exact GPS, plus Lahroud/Meshginshahr & 130+ Iran cities coverage', () => {
    setGuestCityId('lahroud');
    const lahroud = getCityById('lahroud');
    const refDate = new Date(2026, 11, 22, 10, 0, 0);
    const direct = calculatePrayerTimes(refDate, lahroud.lat, lahroud.lng, lahroud.timezone, 'tehran');
    const resolved = resolveEffectivePrayerTimes(undefined, refDate);
    expect(resolved.fajr).toBe(direct.fajr);
    expect(resolved.dhuhr).toBe(direct.dhuhr);
    expect(resolved.maghrib).toBe(direct.maghrib);

    saveCustomGpsCoords(38.5108, 47.8322, 'لاهرود');
    expect(resolveEffectivePrayerTimes(undefined, refDate).dhuhr).toBe(direct.dhuhr);

    const iranCities = CITIES.filter((c) => c.region === 'iran');
    expect(iranCities.length).toBeGreaterThanOrEqual(130);
    expect(CITIES.find((c) => c.id === 'lahroud')?.nameFa).toBe('لاهرود');
    expect(CITIES.find((c) => c.id === 'meshginshahr')?.nameFa).toBe('مشگین‌شهر');
    expect(normalizeCitySearchText('مشگین‌شهر')).toContain(normalizeCitySearchText('مشکین شهر'));

    const nearLahroud = findNearestCity(38.52, 47.84);
    expect(nearLahroud.city.id).toBe('lahroud');
    expect(nearLahroud.distanceKm).toBeLessThanOrEqual(5);
  });

  it('Layer 3: verifies Fresh Install vs Upgrade (3.0.294 -> 3.0.300), Rajab +30m default + user override & Android Java hardening', () => {
    // Fresh install: no WhatsNew modal, Rajab +30m enabled by default
    expect(shouldShowWhatsNewAfterUpdate()).toBe(false);
    const def = getDefaultFaslNoorConfig();
    expect(def.masterEnabled).toBe(true);
    expect(def.rajab.enabled).toBe(true);
    expect(def.rajab.prayers).toEqual(['maghrib']);
    expect(def.rajab.delayMinutes).toBe(30);

    // Upgrade from 3.0.294 (had tutorial seen + 3.0.0 stamp): shows WhatsNew once then never again
    localStorage.setItem('noor_tutorial_seen_v1', '1');
    localStorage.setItem('noor_last_seen_app_version_v1', '3.0.0');
    expect(shouldShowWhatsNewAfterUpdate()).toBe(true);
    markWhatsNewVersionSeen();
    expect(shouldShowWhatsNewAfterUpdate()).toBe(false);

    // Rajab occurrence fires exactly +30m after Maghrib
    const times = () => ({ fajr: '05:10', dhuhr: '12:05', asr: '14:40', maghrib: '17:15', isha: '18:35' });
    const rajabOccs = buildFaslNoorScheduledOccurrences(new Date(2026, 11, 22, 8, 0, 0), times, def, 0, 1);
    expect(rajabOccs).toHaveLength(1);
    expect(rajabOccs[0].adhanId).toBe('dua_rajab_mousavi');
    expect(new Date(rajabOccs[0].triggerAtMillis).getHours()).toBe(17);
    expect(new Date(rajabOccs[0].triggerAtMillis).getMinutes()).toBe(45);

    // User override is preserved permanently
    saveFaslNoorConfig({ rajab: { ...def.rajab, enabled: false } });
    expect(loadFaslNoorConfig().rajab.enabled).toBe(false);

    // Verify native Java hardening & guide transparency
    const afsJava = fs.readFileSync(path.resolve('android/app/src/main/java/com/noor/app/AdhanForegroundService.java'), 'utf8');
    const napJava = fs.readFileSync(path.resolve('android/app/src/main/java/com/noor/app/NoorAlarmPlugin.java'), 'utf8');
    const tutTsx = fs.readFileSync(path.resolve('src/components/AppTutorialModal.tsx'), 'utf8');
    const wnTsx = fs.readFileSync(path.resolve('src/components/WhatsNewModal.tsx'), 'utf8');

    expect(afsJava).toContain('NoorAlarmPlugin.getReadablePrefs');
    expect(afsJava).toContain('adhanId.startsWith("dua_")');
    expect(afsJava).not.toContain(': "ahlolbait_30"');
    expect(napJava).toContain('record.put("repeatDaily", true)');
    expect(napJava).toContain('ACTION_LOCATION_SOURCE_SETTINGS');
    expect(napJava).toContain('isSystemLocationEnabled');
    expect(tutTsx).toContain('دعای ماه رجب ۳۰ دقیقه بعد از مغرب');
    expect(wnTsx).toContain('دعای ماه رجب (۳۰ دقیقه پس از اذان مغرب)');
    expect(APP_WHATS_NEW_VERSION).toBe('3.0.300');
  });
});