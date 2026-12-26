export type TempUnit = 'C' | 'F';
export type WeatherConditionType = 'sunny' | 'partly_cloudy' | 'cloudy' | 'rainy' | 'snowy' | 'windy' | 'stormy' | 'clear_night';

export interface DailyWeatherForecast {
  dateIso: string;
  weatherCode: number;
  condition: WeatherConditionType;
  labelFa: string;
  tempMaxC: number;
  tempMinC: number;
}

export interface LiveWeatherData {
  tempC: number;
  tempMinC: number;
  tempMaxC: number;
  windSpeedKmh: number;
  weatherCode: number;
  isDay: boolean;
  condition: WeatherConditionType;
  labelFa: string;
  daily: DailyWeatherForecast[];
  updatedAt: number;
  source?: 'live' | 'cache' | 'fallback';
}

const UNIT_STORAGE_KEY = 'noor_weather_temp_unit_v1';
const WEATHER_CACHE_KEY = 'noor_live_weather_cache_v1';
export const WEATHER_UPDATED_EVENT = 'noor-weather-updated';
export const WEATHER_STALE_MS = 4 * 60 * 60 * 1000;
export const WEATHER_LIVE_FRESH_MS = 2 * 60 * 1000;
const WEATHER_FORCE_DEDUPE_MS = 20 * 1000;

const inFlightWeatherFetches = new Map<string, Promise<LiveWeatherData>>();
const lastLiveSuccessAt = new Map<string, number>();

export function resetWeatherServiceForTests(): void {
  inFlightWeatherFetches.clear();
  lastLiveSuccessAt.clear();
}

export function getTemperatureUnit(): TempUnit {
  try {
    const val = localStorage.getItem(UNIT_STORAGE_KEY);
    return val === 'F' ? 'F' : 'C';
  } catch {
    return 'C';
  }
}

export function setTemperatureUnit(unit: TempUnit): void {
  try {
    localStorage.setItem(UNIT_STORAGE_KEY, unit);
    window.dispatchEvent(new CustomEvent('noor-weather-unit-changed'));
  } catch {}
}

export function formatTempValue(tempC: number, unit: TempUnit = getTemperatureUnit()): number {
  if (unit === 'F') return Math.round((tempC * 9) / 5 + 32);
  return Math.round(tempC);
}

export function mapWmoCodeToCondition(code: number, isDay = true, windKmh = 0): { condition: WeatherConditionType; labelFa: string } {
  if (windKmh >= 32 && code <= 3) return { condition: 'windy', labelFa: 'بادی و خنک' };
  if (code === 0) return isDay ? { condition: 'sunny', labelFa: 'آفتابی و دلپذیر' } : { condition: 'clear_night', labelFa: 'آسمان صاف و آرام' };
  if (code === 1 || code === 2) return isDay ? { condition: 'partly_cloudy', labelFa: 'کمی ابری و لطیف' } : { condition: 'clear_night', labelFa: 'مهتابی و نیمه‌ابری' };
  if (code === 3 || code === 45 || code === 48) return { condition: 'cloudy', labelFa: 'ابری و سایه‌دار' };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return { condition: 'rainy', labelFa: 'بارانی و باطراوت' };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { condition: 'snowy', labelFa: 'برفی و سپیدپوش' };
  if (code >= 95) return { condition: 'stormy', labelFa: 'رعدوبرق و بارش' };
  return { condition: 'sunny', labelFa: 'آفتابی و دلپذیر' };
}

function buildFallbackWeather(lat: number): LiveWeatherData {
  const hour = new Date().getHours();
  const isDay = hour >= 6 && hour < 18;
  const baseTemp = lat > 34 ? 21 : 26;
  const today = new Date();
  const daily: DailyWeatherForecast[] = Array.from({ length: 7 }, (_, idx) => {
    const d = new Date(today);
    d.setDate(d.getDate() + idx);
    const iso = d.toLocaleDateString('en-CA');
    const codes = [0, 1, 0, 2, 61, 0, 1];
    const c = codes[idx % codes.length];
    const mapped = mapWmoCodeToCondition(c, true, 10);
    return {
      dateIso: iso,
      weatherCode: c,
      condition: mapped.condition,
      labelFa: mapped.labelFa,
      tempMaxC: baseTemp + 4 - (idx % 3),
      tempMinC: baseTemp - 6 + (idx % 2),
    };
  });
  const currentMapped = mapWmoCodeToCondition(0, isDay, 8);
  return {
    tempC: baseTemp,
    tempMinC: baseTemp - 6,
    tempMaxC: baseTemp + 4,
    windSpeedKmh: 9,
    weatherCode: 0,
    isDay,
    condition: currentMapped.condition,
    labelFa: currentMapped.labelFa,
    daily,
    updatedAt: Date.now(),
    source: 'fallback',
  };
}

function ensure7DayForecast(daily: DailyWeatherForecast[], lat: number): DailyWeatherForecast[] {
  if (daily.length >= 7) return daily.slice(0, 7);
  if (daily.length === 0) return buildFallbackWeather(lat).daily;
  const padded = [...daily];
  const last = padded[padded.length - 1];
  const baseDate = new Date(`${last.dateIso}T12:00:00`);
  const anchorDate = Number.isFinite(baseDate.getTime()) ? baseDate : new Date();
  let extraDay = 1;
  while (padded.length < 7) {
    const nextDate = new Date(anchorDate);
    nextDate.setDate(anchorDate.getDate() + extraDay);
    padded.push({
      ...last,
      dateIso: nextDate.toLocaleDateString('en-CA'),
    });
    extraDay += 1;
  }
  return padded;
}

export function readCachedLiveWeather(lat: number, lng: number): LiveWeatherData | null {
  const cacheKey = `${WEATHER_CACHE_KEY}_${lat.toFixed(2)}_${lng.toFixed(2)}`;
  try {
    const raw = localStorage.getItem(cacheKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LiveWeatherData;
    if (typeof parsed?.tempC !== 'number' || !Number.isFinite(parsed.tempC)) return null;
    if (parsed.source === 'fallback') return null;
    if (typeof parsed.updatedAt === 'number' && parsed.updatedAt > 1_000_000_000_000) {
      if (Date.now() - parsed.updatedAt > WEATHER_STALE_MS) return null;
    }
    return { ...parsed, source: 'cache' };
  } catch {
    return null;
  }
}

async function fetchOpenMeteoWeather(lat: number, lng: number): Promise<LiveWeatherData | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7500);
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,weather_code,wind_speed_10m,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=7`;
    const res = await fetch(url, { signal: controller.signal, cache: 'no-store' });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();

    const cur = data?.current || {};
    const dBlock = data?.daily || {};
    const times: string[] = Array.isArray(dBlock.time) ? dBlock.time : [];
    const maxArr: number[] = Array.isArray(dBlock.temperature_2m_max) ? dBlock.temperature_2m_max : [];
    const minArr: number[] = Array.isArray(dBlock.temperature_2m_min) ? dBlock.temperature_2m_min : [];
    const codeArr: number[] = Array.isArray(dBlock.weather_code) ? dBlock.weather_code : [];

    const daily: DailyWeatherForecast[] = times.map((t, i) => {
      const wCode = Number(codeArr[i] ?? 0);
      const mapped = mapWmoCodeToCondition(wCode, true, 10);
      return {
        dateIso: String(t),
        weatherCode: wCode,
        condition: mapped.condition,
        labelFa: mapped.labelFa,
        tempMaxC: Math.round(Number(maxArr[i] ?? 24)),
        tempMinC: Math.round(Number(minArr[i] ?? 14)),
      };
    });

    const isDay = Number(cur.is_day ?? 1) === 1;
    const windKmh = Math.round(Number(cur.wind_speed_10m ?? 8));
    const curCode = Number(cur.weather_code ?? 0);
    const curMapped = mapWmoCodeToCondition(curCode, isDay, windKmh);
    const rawTemp = cur.temperature_2m ?? daily[0]?.tempMaxC;
    const tempC = Math.round(Number(rawTemp));
    if (!Number.isFinite(tempC)) return null;

    return {
      tempC,
      tempMinC: daily[0]?.tempMinC ?? tempC - 5,
      tempMaxC: daily[0]?.tempMaxC ?? tempC + 3,
      windSpeedKmh: windKmh,
      weatherCode: curCode,
      isDay,
      condition: curMapped.condition,
      labelFa: curMapped.labelFa,
      daily: ensure7DayForecast(daily, lat),
      updatedAt: Date.now(),
      source: 'live',
    };
  } catch {
    return null;
  }
}

async function fetchWttrFallbackWeather(lat: number, lng: number): Promise<LiveWeatherData | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const url = `https://wttr.in/${lat.toFixed(3)},${lng.toFixed(3)}?format=j1`;
    const res = await fetch(url, { signal: controller.signal, cache: 'no-store' });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    const cur = Array.isArray(data?.current_condition) ? data.current_condition[0] : null;
    if (!cur || cur.temp_C === undefined) return null;
    const tempC = Math.round(Number(cur.temp_C));
    if (!Number.isFinite(tempC)) return null;
    const windKmh = Math.round(Number(cur.windspeedKmph ?? 8));
    const hour = new Date().getHours();
    const isDay = hour >= 6 && hour < 19;
    const wCodeRaw = Number(cur.weatherCode ?? 113);
    const wmoApprox =
      wCodeRaw >= 386 ? 95 : wCodeRaw >= 320 ? 71 : wCodeRaw >= 263 ? 61 : wCodeRaw >= 119 ? 3 : wCodeRaw === 116 ? 2 : 0;
    const mapped = mapWmoCodeToCondition(wmoApprox, isDay, windKmh);
    const daysRaw: Array<{ date?: string; maxtempC?: string; mintempC?: string }> = Array.isArray(data?.weather) ? data.weather : [];
    const rawDaily: DailyWeatherForecast[] = daysRaw.map((d) => ({
      dateIso: String(d.date || new Date().toLocaleDateString('en-CA')),
      weatherCode: wmoApprox,
      condition: mapped.condition,
      labelFa: mapped.labelFa,
      tempMaxC: Math.round(Number(d.maxtempC ?? tempC + 3)),
      tempMinC: Math.round(Number(d.mintempC ?? tempC - 4)),
    }));
    const daily = ensure7DayForecast(rawDaily, lat);
    return {
      tempC,
      tempMinC: daily[0]?.tempMinC ?? tempC - 4,
      tempMaxC: daily[0]?.tempMaxC ?? tempC + 3,
      windSpeedKmh: windKmh,
      weatherCode: wmoApprox,
      isDay,
      condition: mapped.condition,
      labelFa: mapped.labelFa,
      daily,
      updatedAt: Date.now(),
      source: 'live',
    };
  } catch {
    return null;
  }
}

function persistAndBroadcastLiveWeather(cacheKey: string, lat: number, lng: number, result: LiveWeatherData): void {
  try {
    localStorage.setItem(cacheKey, JSON.stringify(result));
    lastLiveSuccessAt.set(cacheKey, Date.now());
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(WEATHER_UPDATED_EVENT, { detail: { lat, lng, data: result } }));
    }
  } catch {}
}

export async function fetchLiveWeather(
  lat: number,
  lng: number,
  forceRefresh = false,
  options?: { retryDelayMs?: number }
): Promise<LiveWeatherData> {
  const cacheKey = `${WEATHER_CACHE_KEY}_${lat.toFixed(2)}_${lng.toFixed(2)}`;
  const cached = readCachedLiveWeather(lat, lng);

  if (!forceRefresh && cached && Date.now() - cached.updatedAt < WEATHER_LIVE_FRESH_MS && cached.daily.length > 0) {
    return cached;
  }

  const inFlight = inFlightWeatherFetches.get(cacheKey);
  if (inFlight) return inFlight;

  const lastOk = lastLiveSuccessAt.get(cacheKey) || 0;
  if (forceRefresh && cached && Date.now() - lastOk < WEATHER_FORCE_DEDUPE_MS && options?.retryDelayMs === undefined) {
    return cached;
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return cached || buildFallbackWeather(lat);
  }

  const runFetch = (async (): Promise<LiveWeatherData> => {
    const attemptOnce = async (): Promise<LiveWeatherData | null> => {
      const primary = await fetchOpenMeteoWeather(lat, lng);
      if (primary) return primary;
      return fetchWttrFallbackWeather(lat, lng);
    };

    let live = await attemptOnce();

    const defaultRetryMs = import.meta.env.MODE === 'test' ? 0 : 1800;
    const retryMs = options?.retryDelayMs !== undefined ? options.retryDelayMs : defaultRetryMs;
    if (!live && forceRefresh && retryMs > 0 && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
      await new Promise((r) => setTimeout(r, retryMs));
      if (typeof navigator === 'undefined' || navigator.onLine !== false) {
        live = await attemptOnce();
      }
    }

    if (live) {
      persistAndBroadcastLiveWeather(cacheKey, lat, lng, live);
      return live;
    }

    const recentCached = readCachedLiveWeather(lat, lng);
    if (recentCached) return recentCached;
    return buildFallbackWeather(lat);
  })();

  inFlightWeatherFetches.set(cacheKey, runFetch);
  try {
    return await runFetch;
  } finally {
    inFlightWeatherFetches.delete(cacheKey);
  }
}