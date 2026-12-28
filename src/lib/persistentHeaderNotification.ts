import { Capacitor } from '@capacitor/core';
import { NoorAlarm } from '@/lib/reminderService';
import { loadAdhanStudio, saveAdhanStudio } from '@/lib/deenIntelligenceStore';
import { getCityById, getGuestCityId, getCustomGpsCoords } from '@/lib/cities';
import { calculatePrayerTimes } from '@/lib/prayerTimes';
import { formatTempValue, getTemperatureUnit, type LiveWeatherData, type WeatherConditionType } from '@/lib/weatherService';
import { toFaDigits } from '@/lib/jalali';
import { getHijriOffsetDays, getHijriParts } from '@/lib/hijriCalendar';
import { getAdhanFadeOutEnabled } from '@/lib/adhans';

export const HEADER_NOTIF_CONFIG_KEY = 'noor_persistent_header_notif_v1';
export const HEADER_NOTIF_CHANGED_EVENT = 'noor-header-notif-changed';
export const HEADER_BADGE_MODE_KEY = 'noor_header_badge_mode_v1';
export const ADHAN_BELLS_STORAGE_KEY = 'noor_adhan_bells_v1';
export const ADHAN_BELLS_CHANGED_EVENT = 'noor-adhan-bells-changed';
export const PRAYER_ALERT_MODES_STORAGE_KEY = 'noor_adhan_alert_modes_v1';

export type PrayerBellKey = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
export type PrayerAlertMode = 'adhan' | 'notif_only' | 'off';
export type AdhanBellsMap = Record<PrayerBellKey, boolean>;
export type PrayerAlertModesMap = Record<PrayerBellKey, PrayerAlertMode>;
export type HeaderStatusBadgeMode = 'jalali' | 'ramadan_smart' | 'hijri';

export const DEFAULT_ADHAN_BELLS: AdhanBellsMap = {
  fajr: true,
  dhuhr: true,
  asr: false,
  maghrib: true,
  isha: false,
};

export interface PersistentHeaderNotifConfig {
  enabled: boolean;
  showWeather: boolean;
}

const DEFAULT_HEADER_CONFIG: PersistentHeaderNotifConfig = {
  enabled: false,
  showWeather: true,
};

export function loadHeaderNotifConfig(): PersistentHeaderNotifConfig {
  try {
    const raw = localStorage.getItem(HEADER_NOTIF_CONFIG_KEY);
    if (!raw) return DEFAULT_HEADER_CONFIG;
    const parsed = JSON.parse(raw) as Partial<PersistentHeaderNotifConfig>;
    return {
      enabled: Boolean(parsed.enabled),
      showWeather: parsed.showWeather !== false,
    };
  } catch {
    return DEFAULT_HEADER_CONFIG;
  }
}

export function saveHeaderNotifConfig(
  patch: Partial<PersistentHeaderNotifConfig>
): PersistentHeaderNotifConfig {
  const next: PersistentHeaderNotifConfig = {
    ...loadHeaderNotifConfig(),
    ...patch,
  };
  try {
    localStorage.setItem(HEADER_NOTIF_CONFIG_KEY, JSON.stringify(next));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(HEADER_NOTIF_CHANGED_EVENT, { detail: next }));
    }
  } catch {}
  return next;
}

export function getHeaderBadgeMode(): HeaderStatusBadgeMode {
  try {
    const raw = localStorage.getItem(HEADER_BADGE_MODE_KEY);
    if (raw === 'jalali' || raw === 'ramadan_smart' || raw === 'hijri') return raw;
    return 'ramadan_smart';
  } catch {
    return 'ramadan_smart';
  }
}

export function setHeaderBadgeMode(mode: HeaderStatusBadgeMode): HeaderStatusBadgeMode {
  const clean: HeaderStatusBadgeMode =
    mode === 'jalali' || mode === 'hijri' || mode === 'ramadan_smart' ? mode : 'ramadan_smart';
  try {
    localStorage.setItem(HEADER_BADGE_MODE_KEY, clean);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(HEADER_NOTIF_CHANGED_EVENT, { detail: loadHeaderNotifConfig() }));
    }
  } catch {}
  return clean;
}

export function loadSavedAdhanBells(): AdhanBellsMap {
  try {
    const raw = localStorage.getItem(ADHAN_BELLS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AdhanBellsMap>;
      return {
        fajr: parsed.fajr !== undefined ? Boolean(parsed.fajr) : DEFAULT_ADHAN_BELLS.fajr,
        dhuhr: parsed.dhuhr !== undefined ? Boolean(parsed.dhuhr) : DEFAULT_ADHAN_BELLS.dhuhr,
        asr: parsed.asr !== undefined ? Boolean(parsed.asr) : DEFAULT_ADHAN_BELLS.asr,
        maghrib: parsed.maghrib !== undefined ? Boolean(parsed.maghrib) : DEFAULT_ADHAN_BELLS.maghrib,
        isha: parsed.isha !== undefined ? Boolean(parsed.isha) : DEFAULT_ADHAN_BELLS.isha,
      };
    }
  } catch {}
  return { ...DEFAULT_ADHAN_BELLS };
}

export function loadPrayerAlertModes(): PrayerAlertModesMap {
  const bells = loadSavedAdhanBells();
  const base: PrayerAlertModesMap = {
    fajr: bells.fajr ? 'adhan' : 'off',
    dhuhr: bells.dhuhr ? 'adhan' : 'off',
    asr: bells.asr ? 'adhan' : 'off',
    maghrib: bells.maghrib ? 'adhan' : 'off',
    isha: bells.isha ? 'adhan' : 'off',
  };
  try {
    const raw = localStorage.getItem(PRAYER_ALERT_MODES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PrayerAlertModesMap>;
      const valid = (v: unknown, fb: PrayerAlertMode): PrayerAlertMode =>
        v === 'adhan' || v === 'notif_only' || v === 'off' ? v : fb;
      return {
        fajr: bells.fajr ? (valid(parsed.fajr, base.fajr) === 'off' ? 'adhan' : valid(parsed.fajr, base.fajr)) : 'off',
        dhuhr: bells.dhuhr ? (valid(parsed.dhuhr, base.dhuhr) === 'off' ? 'adhan' : valid(parsed.dhuhr, base.dhuhr)) : 'off',
        asr: bells.asr ? (valid(parsed.asr, base.asr) === 'off' ? 'adhan' : valid(parsed.asr, base.asr)) : 'off',
        maghrib: bells.maghrib ? (valid(parsed.maghrib, base.maghrib) === 'off' ? 'adhan' : valid(parsed.maghrib, base.maghrib)) : 'off',
        isha: bells.isha ? (valid(parsed.isha, base.isha) === 'off' ? 'adhan' : valid(parsed.isha, base.isha)) : 'off',
      };
    }
  } catch {}
  return base;
}

export function setPrayerAlertMode(
  key: PrayerBellKey,
  mode: PrayerAlertMode
): { modes: PrayerAlertModesMap; bells: AdhanBellsMap } {
  const modes = { ...loadPrayerAlertModes(), [key]: mode };
  const bells: AdhanBellsMap = {
    fajr: modes.fajr !== 'off',
    dhuhr: modes.dhuhr !== 'off',
    asr: modes.asr !== 'off',
    maghrib: modes.maghrib !== 'off',
    isha: modes.isha !== 'off',
  };
  try {
    localStorage.setItem(PRAYER_ALERT_MODES_STORAGE_KEY, JSON.stringify(modes));
    localStorage.setItem(ADHAN_BELLS_STORAGE_KEY, JSON.stringify(bells));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(ADHAN_BELLS_CHANGED_EVENT, { detail: bells }));
    }
  } catch {}
  return { modes, bells };
}

export function applySelectedAdhanPrayers(bells: AdhanBellsMap): AdhanBellsMap {
  const clean: AdhanBellsMap = {
    fajr: Boolean(bells.fajr),
    dhuhr: Boolean(bells.dhuhr),
    asr: Boolean(bells.asr),
    maghrib: Boolean(bells.maghrib),
    isha: Boolean(bells.isha),
  };
  try {
    localStorage.setItem(ADHAN_BELLS_STORAGE_KEY, JSON.stringify(clean));
    const prevModes = loadPrayerAlertModes();
    const nextModes: PrayerAlertModesMap = {
      fajr: clean.fajr ? (prevModes.fajr === 'notif_only' ? 'notif_only' : 'adhan') : 'off',
      dhuhr: clean.dhuhr ? (prevModes.dhuhr === 'notif_only' ? 'notif_only' : 'adhan') : 'off',
      asr: clean.asr ? (prevModes.asr === 'notif_only' ? 'notif_only' : 'adhan') : 'off',
      maghrib: clean.maghrib ? (prevModes.maghrib === 'notif_only' ? 'notif_only' : 'adhan') : 'off',
      isha: clean.isha ? (prevModes.isha === 'notif_only' ? 'notif_only' : 'adhan') : 'off',
    };
    localStorage.setItem(PRAYER_ALERT_MODES_STORAGE_KEY, JSON.stringify(nextModes));
    const studio = loadAdhanStudio();
    const prof = studio.profiles[studio.activeProfile];
    if (prof) {
      for (const k of ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as PrayerBellKey[]) {
        if (clean[k]) {
          if (prof.prayers[k].mode === 'silent') {
            prof.prayers[k].mode = 'full_adhan';
            if (prof.prayers[k].volumePercent <= 0) prof.prayers[k].volumePercent = 85;
          }
        } else {
          prof.prayers[k].mode = 'silent';
        }
      }
      saveAdhanStudio(studio);
    }
    const rawVis = localStorage.getItem('noor_home_modules_visibility_v1');
    const prevVis = rawVis ? (JSON.parse(rawVis) as Record<string, unknown>) : {};
    const nextVis = {
      showDeenWidgets: false,
      showContextualTip: false,
      showDailySummary: false,
      showMidnightTime: true,
      ...prevVis,
      showFajrPrayer: clean.fajr,
      showDhuhrPrayer: clean.dhuhr,
      showAsrPrayer: clean.asr,
      showMaghribPrayer: clean.maghrib,
      showIshaPrayer: clean.isha,
    };
    localStorage.setItem('noor_home_modules_visibility_v1', JSON.stringify(nextVis));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(ADHAN_BELLS_CHANGED_EVENT, { detail: clean }));
      window.dispatchEvent(new Event('noor-home-modules-changed'));
      window.dispatchEvent(new Event('noor-adhan-config-changed'));
    }
  } catch {}
  return clean;
}

const WEATHER_EMOJI_MAP: Record<WeatherConditionType, string> = {
  sunny: '☀️',
  partly_cloudy: '⛅',
  cloudy: '☁️',
  rainy: '🌧️',
  snowy: '❄️',
  windy: '💨',
  stormy: '⛈️',
  clear_night: '🌙',
};

// Passive cache-only reader: ZERO extra network requests or battery drain
export function getPassiveCachedWeatherBadge(
  lat: number,
  lng: number,
  lang: 'fa' | 'en' | 'es' = 'fa'
): string {
  try {
    const cacheKey = `noor_live_weather_cache_v1_${lat.toFixed(2)}_${lng.toFixed(2)}`;
    const raw = localStorage.getItem(cacheKey);
    if (!raw) return '';
    const parsed = JSON.parse(raw) as Partial<LiveWeatherData>;
    if (typeof parsed.tempC !== 'number' || !Number.isFinite(parsed.tempC)) return '';
    // Expire stale real timestamps (> 6h) so yesterday's temperature is never shown in header notification
    if (typeof parsed.updatedAt === 'number' && Number.isFinite(parsed.updatedAt) && parsed.updatedAt > 1_000_000_000_000) {
      if (Date.now() - parsed.updatedAt > 6 * 60 * 60 * 1000) return '';
    }
    const unit = getTemperatureUnit();
    const val = formatTempValue(parsed.tempC, unit);
    const numStr = lang === 'fa' ? toFaDigits(String(val)) : String(val);
    const emoji = (parsed.condition && WEATHER_EMOJI_MAP[parsed.condition]) || '☀️';
    return `${emoji} ${numStr}°`;
  } catch {
    return '';
  }
}

export async function syncPersistentHeaderNotificationFromStorage(overrides?: {
  enabled?: boolean;
  showWeather?: boolean;
  badgeMode?: HeaderStatusBadgeMode;
  hijriOffsetDays?: number;
  cityName?: string;
  lang?: 'fa' | 'en' | 'es';
  lat?: number;
  lng?: number;
  times?: {
    fajr?: string;
    sunrise?: string;
    dhuhr?: string;
    asr?: string;
    maghrib?: string;
    isha?: string;
    midnight?: string;
  };
}): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const cfg = loadHeaderNotifConfig();
    const enabled = overrides?.enabled !== undefined ? overrides.enabled : cfg.enabled;
    const showWeather = overrides?.showWeather !== undefined ? overrides.showWeather : cfg.showWeather;
    const badgeMode = overrides?.badgeMode ?? getHeaderBadgeMode();
    const hijriOffsetDays = overrides?.hijriOffsetDays ?? getHijriOffsetDays();

    const lang: 'fa' | 'en' | 'es' =
      overrides?.lang ||
      (typeof document !== 'undefined' && (document.documentElement.lang === 'en' || document.documentElement.lang === 'es')
        ? (document.documentElement.lang as 'en' | 'es')
        : 'fa');

    const city = getCityById(getGuestCityId());
    const exactGps = getCustomGpsCoords();
    const lat = overrides?.lat ?? exactGps?.lat ?? city.lat;
    const lng = overrides?.lng ?? exactGps?.lng ?? city.lng;
    const cityName =
      (overrides?.cityName || exactGps?.labelFa || (lang === 'fa' ? city.nameFa : city.name)).replace('📍', '').trim();

    let times = overrides?.times;
    if (!times || !times.fajr || !times.maghrib) {
      const method = localStorage.getItem('noor_guest_calc_method') || 'tehran';
      times = calculatePrayerTimes(new Date(), lat, lng, city.timezone, method);
    }

    const weatherBadge = showWeather ? getPassiveCachedWeatherBadge(lat, lng, lang) : '';
    let weatherUpdatedAt = 0;
    try {
      const rawW = localStorage.getItem(`noor_live_weather_cache_v1_${lat.toFixed(2)}_${lng.toFixed(2)}`);
      if (rawW) {
        const pw = JSON.parse(rawW) as Partial<LiveWeatherData>;
        if (typeof pw.updatedAt === 'number' && Number.isFinite(pw.updatedAt)) weatherUpdatedAt = pw.updatedAt;
      }
    } catch {}
    const hijri = getHijriParts(new Date(), hijriOffsetDays);
    const hijriText = lang === 'fa' ? hijri.formattedFa : lang === 'es' ? hijri.formattedEs : hijri.formattedEn;

    let showAsrPrayer = true;
    let showIshaPrayer = true;
    try {
      const rawVis = localStorage.getItem('noor_home_modules_visibility_v1');
      if (rawVis) {
        const parsedVis = JSON.parse(rawVis) as Record<string, unknown>;
        if (parsedVis.showAsrPrayer === false) showAsrPrayer = false;
        if (parsedVis.showIshaPrayer === false) showIshaPrayer = false;
      }
    } catch {}

    await (NoorAlarm.configurePersistentHeaderNotification as ((opts: Record<string, unknown>) => Promise<void>) | undefined)?.({
      enabled,
      showWeather,
      badgeMode,
      fadeOutEnabled: getAdhanFadeOutEnabled(),
      hijriOffsetDays,
      cityName,
      weatherBadge,
      weatherUpdatedAt,
      lat,
      lng,
      tempUnit: getTemperatureUnit(),
      hijriText,
      lang,
      fajr: times.fajr || '',
      sunrise: times.sunrise || '',
      dhuhr: times.dhuhr || '',
      asr: times.asr || '',
      maghrib: times.maghrib || '',
      isha: times.isha || '',
      midnight: times.midnight || '',
      showAsrPrayer,
      showIshaPrayer,
    });
  } catch {}
}