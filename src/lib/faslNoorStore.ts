import { getHijriOffsetDays, getHijriParts } from '@/lib/hijriCalendar';
import { addMinutesToTimeStr } from '@/lib/deenIntelligenceStore';
import {
  RAJAB_POST_PRAYER_DUA,
  SHABAN_SALAWAT_DUA,
  getRamadanDailyDua,
} from '@/data/shiaIranCalendarData';
import { toFaDigits } from '@/lib/jalali';

export const FASL_NOOR_CONFIG_KEY = 'noor_fasl_noor_config_v1';
export const FASL_NOOR_CHANGED_EVENT = 'noor-fasl-noor-changed';

export type FaslMonthKey = 'rajab' | 'shaban' | 'ramadan';
export type FaslPrayerKey = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
export type FaslDelayMinutes = 10 | 15 | 20 | 30 | 45;
export type FaslDeliveryMode = 'audio_and_text' | 'silent_notif';

export interface FaslMonthConfig {
  enabled: boolean;
  prayers: FaslPrayerKey[];
  delayMinutes: FaslDelayMinutes;
  deliveryMode: FaslDeliveryMode;
  preIftarRabbana?: boolean;
}

export interface FaslNoorConfig {
  masterEnabled: boolean;
  showHomeStrip: boolean;
  replaceRegularPostAdhan: boolean;
  rajab: FaslMonthConfig;
  shaban: FaslMonthConfig;
  ramadan: FaslMonthConfig;
}

export const FASL_DELAY_OPTIONS: FaslDelayMinutes[] = [10, 15, 20, 30, 45];
export const FASL_PRAYER_OPTIONS: { key: FaslPrayerKey; labelFa: string }[] = [
  { key: 'fajr', labelFa: 'صبح' },
  { key: 'dhuhr', labelFa: 'ظهر' },
  { key: 'asr', labelFa: 'عصر' },
  { key: 'maghrib', labelFa: 'مغرب' },
  { key: 'isha', labelFa: 'عشاء' },
];

export function getDefaultFaslNoorConfig(): FaslNoorConfig {
  return {
    masterEnabled: false,
    showHomeStrip: true,
    replaceRegularPostAdhan: true,
    rajab: {
      enabled: true,
      prayers: ['fajr', 'dhuhr', 'maghrib'],
      delayMinutes: 30,
      deliveryMode: 'audio_and_text',
    },
    shaban: {
      enabled: true,
      prayers: ['dhuhr'],
      delayMinutes: 30,
      deliveryMode: 'audio_and_text',
    },
    ramadan: {
      enabled: true,
      prayers: ['dhuhr', 'fajr'],
      delayMinutes: 30,
      deliveryMode: 'audio_and_text',
      preIftarRabbana: true,
    },
  };
}

const VALID_PRAYERS = new Set<string>(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']);
const VALID_DELAYS = new Set<number>(FASL_DELAY_OPTIONS);

function sanitizeMonthConfig(raw: Partial<FaslMonthConfig> | undefined, def: FaslMonthConfig): FaslMonthConfig {
  if (!raw || typeof raw !== 'object') return { ...def, prayers: [...def.prayers] };
  const prayers = Array.isArray(raw.prayers)
    ? (raw.prayers.filter((p) => typeof p === 'string' && VALID_PRAYERS.has(p)) as FaslPrayerKey[])
    : [...def.prayers];
  const delayNum = Number(raw.delayMinutes);
  const delayMinutes = (VALID_DELAYS.has(delayNum) ? delayNum : def.delayMinutes) as FaslDelayMinutes;
  const deliveryMode: FaslDeliveryMode = raw.deliveryMode === 'silent_notif' ? 'silent_notif' : 'audio_and_text';

  return {
    enabled: raw.enabled !== undefined ? Boolean(raw.enabled) : def.enabled,
    prayers: prayers.length > 0 ? prayers : [...def.prayers],
    delayMinutes,
    deliveryMode,
    preIftarRabbana:
      raw.preIftarRabbana !== undefined ? Boolean(raw.preIftarRabbana) : def.preIftarRabbana,
  };
}

export function loadFaslNoorConfig(): FaslNoorConfig {
  const def = getDefaultFaslNoorConfig();
  try {
    const raw = localStorage.getItem(FASL_NOOR_CONFIG_KEY);
    if (!raw) return def;
    const parsed = JSON.parse(raw) as Partial<FaslNoorConfig>;
    return {
      masterEnabled: Boolean(parsed.masterEnabled),
      showHomeStrip: parsed.showHomeStrip !== false,
      replaceRegularPostAdhan: parsed.replaceRegularPostAdhan !== false,
      rajab: sanitizeMonthConfig(parsed.rajab, def.rajab),
      shaban: sanitizeMonthConfig(parsed.shaban, def.shaban),
      ramadan: sanitizeMonthConfig(parsed.ramadan, def.ramadan),
    };
  } catch {
    return def;
  }
}

export function saveFaslNoorConfig(patch: Partial<FaslNoorConfig>): FaslNoorConfig {
  const current = loadFaslNoorConfig();
  const merged: FaslNoorConfig = {
    masterEnabled: patch.masterEnabled !== undefined ? Boolean(patch.masterEnabled) : current.masterEnabled,
    showHomeStrip: patch.showHomeStrip !== undefined ? Boolean(patch.showHomeStrip) : current.showHomeStrip,
    replaceRegularPostAdhan:
      patch.replaceRegularPostAdhan !== undefined
        ? Boolean(patch.replaceRegularPostAdhan)
        : current.replaceRegularPostAdhan,
    rajab: sanitizeMonthConfig(patch.rajab ? { ...current.rajab, ...patch.rajab } : current.rajab, current.rajab),
    shaban: sanitizeMonthConfig(patch.shaban ? { ...current.shaban, ...patch.shaban } : current.shaban, current.shaban),
    ramadan: sanitizeMonthConfig(
      patch.ramadan ? { ...current.ramadan, ...patch.ramadan } : current.ramadan,
      current.ramadan
    ),
  };
  try {
    localStorage.setItem(FASL_NOOR_CONFIG_KEY, JSON.stringify(merged));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(FASL_NOOR_CHANGED_EVENT, { detail: merged }));
    }
  } catch {}
  return merged;
}

export function updateFaslMonthConfig(month: FaslMonthKey, patch: Partial<FaslMonthConfig>): FaslNoorConfig {
  const current = loadFaslNoorConfig();
  return saveFaslNoorConfig({
    [month]: { ...current[month], ...patch },
  });
}

export interface FaslScheduledOccurrence {
  alarmId: number;
  triggerAtMillis: number;
  month: FaslMonthKey;
  hijriDay: number;
  prayerKey: FaslPrayerKey | 'pre_iftar';
  title: string;
  body: string;
  soundType: 'surah_chant' | 'silent';
  adhanId: string;
  durationSeconds: number;
  volumePercent: number;
}

export const FASL_ALARM_ID_START = 88100;
export const FASL_ALARM_ID_MAX = 88140;

export function buildFaslNoorScheduledOccurrences(
  now: Date,
  getTimesForDate: (d: Date) => Record<FaslPrayerKey, string>,
  config: FaslNoorConfig = loadFaslNoorConfig(),
  hijriOffset: number = getHijriOffsetDays(),
  daysAhead = 7
): FaslScheduledOccurrence[] {
  if (!config.masterEnabled) return [];
  const results: FaslScheduledOccurrence[] = [];
  let nextId = FASL_ALARM_ID_START;

  for (let dayOff = 0; dayOff < daysAhead; dayOff++) {
    const dayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOff, 12, 0, 0);
    const hp = getHijriParts(dayDate, hijriOffset);
    const monthKey: FaslMonthKey | null = hp.isRajab
      ? 'rajab'
      : hp.isShaban
      ? 'shaban'
      : hp.isRamadan
      ? 'ramadan'
      : null;

    if (!monthKey) continue;
    const mCfg = config[monthKey];
    if (!mCfg.enabled) continue;

    const times = getTimesForDate(dayDate);
    const dua =
      monthKey === 'rajab'
        ? RAJAB_POST_PRAYER_DUA
        : monthKey === 'shaban'
        ? SHABAN_SALAWAT_DUA
        : getRamadanDailyDua(hp.hd);

    for (const pk of mCfg.prayers) {
      const baseTime = times[pk];
      if (!baseTime) continue;
      const targetTimeStr = addMinutesToTimeStr(baseTime, mCfg.delayMinutes);
      const [hh, mm] = targetTimeStr.split(':').map(Number);
      if (!Number.isFinite(hh) || !Number.isFinite(mm)) continue;

      const triggerDate = new Date(dayDate.getFullYear(), dayDate.getMonth(), dayDate.getDate(), hh, mm, 0, 0);
      if (triggerDate.getTime() <= now.getTime() + 15_000) continue;
      if (nextId > FASL_ALARM_ID_MAX) break;

      const prayerLabel = FASL_PRAYER_OPTIONS.find((x) => x.key === pk)?.labelFa || pk;
      const fullNotificationBody =
        monthKey === 'ramadan'
          ? `${toFaDigits(mCfg.delayMinutes)} دقیقه پس از اذان ${prayerLabel}\n\n${dua.arabic}\n\n${dua.persian}`
          : `${toFaDigits(mCfg.delayMinutes)} دقیقه پس از اذان ${prayerLabel} — ${dua.persian.slice(0, 120)}`;
      results.push({
        alarmId: nextId++,
        triggerAtMillis: triggerDate.getTime(),
        month: monthKey,
        hijriDay: hp.hd,
        prayerKey: pk,
        title: `🌙 ${dua.titleFa}`,
        body: fullNotificationBody,
        soundType: mCfg.deliveryMode === 'silent_notif' || !dua.audioTrackId ? 'silent' : 'surah_chant',
        adhanId: dua.audioTrackId || 'silent',
        durationSeconds: 0,
        volumePercent: mCfg.deliveryMode === 'silent_notif' || !dua.audioTrackId ? 0 : 95,
      });
    }

    if (monthKey === 'ramadan' && mCfg.preIftarRabbana && times.maghrib && nextId <= FASL_ALARM_ID_MAX) {
      const preIftarStr = addMinutesToTimeStr(times.maghrib, -5);
      const [hh, mm] = preIftarStr.split(':').map(Number);
      if (Number.isFinite(hh) && Number.isFinite(mm)) {
        const triggerDate = new Date(dayDate.getFullYear(), dayDate.getMonth(), dayDate.getDate(), hh, mm, 0, 0);
        if (triggerDate.getTime() > now.getTime() + 15_000) {
          results.push({
            alarmId: nextId++,
            triggerAtMillis: triggerDate.getTime(),
            month: 'ramadan',
            hijriDay: hp.hd,
            prayerKey: 'pre_iftar',
            title: `🌙 ۵ دقیقه تا افطار · روز ${toFaDigits(hp.hd)} رمضان`,
            body: 'نوای ربنا و لحظه استجابت دعا پیش از افطار',
            soundType: mCfg.deliveryMode === 'silent_notif' ? 'silent' : 'surah_chant',
            adhanId: 'rabbana',
            durationSeconds: 0,
            volumePercent: mCfg.deliveryMode === 'silent_notif' ? 0 : 95,
          });
        }
      }
    }
  }

  return results;
}

export function setQuietRamadanDailyDuaNotif(
  enabled: boolean,
  prayerKey: 'dhuhr' | 'fajr' = 'dhuhr',
  delayMinutes: FaslDelayMinutes = 15
): FaslNoorConfig {
  const current = loadFaslNoorConfig();
  return saveFaslNoorConfig({
    masterEnabled: enabled ? true : current.masterEnabled,
    ramadan: {
      ...current.ramadan,
      enabled,
      prayers: [prayerKey],
      delayMinutes,
      deliveryMode: 'silent_notif',
    },
  });
}
