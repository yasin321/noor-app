export type JournalPrayerKey = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
export type PrayerMarkState = 'none' | 'ontime' | 'late';

export interface DailyPrayerLog {
  prayers: Record<JournalPrayerKey, PrayerMarkState>;
  excused?: boolean;
  updatedAtIso: string;
}

export interface QadaLedger {
  fastingDays: number;
  prayers: Record<JournalPrayerKey, number>;
  completedFastingDays: number;
  completedPrayersTotal: number;
}

export interface PrayerJournalState {
  version: 1;
  excusedModeActive: boolean;
  days: Record<string, DailyPrayerLog>;
  qada: QadaLedger;
}

export const PRAYER_JOURNAL_KEYS: readonly JournalPrayerKey[] = [
  'fajr',
  'dhuhr',
  'asr',
  'maghrib',
  'isha',
] as const;

const STORAGE_KEY = 'noor_prayer_qada_journal_v1';
const MAX_STORED_DAYS = 180;

export function createEmptyDayPrayers(): Record<JournalPrayerKey, PrayerMarkState> {
  return {
    fajr: 'none',
    dhuhr: 'none',
    asr: 'none',
    maghrib: 'none',
    isha: 'none',
  };
}

export function createDefaultJournalState(): PrayerJournalState {
  return {
    version: 1,
    excusedModeActive: false,
    days: {},
    qada: {
      fastingDays: 0,
      prayers: { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 },
      completedFastingDays: 0,
      completedPrayersTotal: 0,
    },
  };
}

export function getJournalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  return getJournalDateKey(dt);
}

function clampNonNegativeInt(val: unknown): number {
  const n = Math.floor(Number(val));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function loadPrayerJournal(): PrayerJournalState {
  const fallback = createDefaultJournalState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PrayerJournalState>;
    const days: Record<string, DailyPrayerLog> = {};
    if (parsed.days && typeof parsed.days === 'object') {
      for (const [k, v] of Object.entries(parsed.days)) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !v || typeof v !== 'object') continue;
        const p = (v as Partial<DailyPrayerLog>).prayers;
        days[k] = {
          prayers: {
            fajr: p?.fajr === 'ontime' || p?.fajr === 'late' ? p.fajr : 'none',
            dhuhr: p?.dhuhr === 'ontime' || p?.dhuhr === 'late' ? p.dhuhr : 'none',
            asr: p?.asr === 'ontime' || p?.asr === 'late' ? p.asr : 'none',
            maghrib: p?.maghrib === 'ontime' || p?.maghrib === 'late' ? p.maghrib : 'none',
            isha: p?.isha === 'ontime' || p?.isha === 'late' ? p.isha : 'none',
          },
          excused: Boolean((v as Partial<DailyPrayerLog>).excused),
          updatedAtIso:
            typeof (v as Partial<DailyPrayerLog>).updatedAtIso === 'string'
              ? (v as Partial<DailyPrayerLog>).updatedAtIso!
              : new Date().toISOString(),
        };
      }
    }
    const q = parsed.qada;
    return {
      version: 1,
      excusedModeActive: Boolean(parsed.excusedModeActive),
      days,
      qada: {
        fastingDays: clampNonNegativeInt(q?.fastingDays),
        prayers: {
          fajr: clampNonNegativeInt(q?.prayers?.fajr),
          dhuhr: clampNonNegativeInt(q?.prayers?.dhuhr),
          asr: clampNonNegativeInt(q?.prayers?.asr),
          maghrib: clampNonNegativeInt(q?.prayers?.maghrib),
          isha: clampNonNegativeInt(q?.prayers?.isha),
        },
        completedFastingDays: clampNonNegativeInt(q?.completedFastingDays),
        completedPrayersTotal: clampNonNegativeInt(q?.completedPrayersTotal),
      },
    };
  } catch {
    return fallback;
  }
}

export function savePrayerJournal(state: PrayerJournalState): PrayerJournalState {
  const keys = Object.keys(state.days).sort();
  const trimmedDays = { ...state.days };
  if (keys.length > MAX_STORED_DAYS) {
    for (const oldKey of keys.slice(0, keys.length - MAX_STORED_DAYS)) {
      delete trimmedDays[oldKey];
    }
  }
  const normalized: PrayerJournalState = {
    ...state,
    days: trimmedDays,
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('noor-prayer-journal-updated'));
    }
  } catch {
    // ignore storage quota
  }
  return normalized;
}

export function countCompletedPrayers(log?: DailyPrayerLog): number {
  if (!log) return 0;
  let count = 0;
  for (const k of PRAYER_JOURNAL_KEYS) {
    if (log.prayers[k] === 'ontime' || log.prayers[k] === 'late') count += 1;
  }
  return count;
}

export function getOrCreateDayLog(state: PrayerJournalState, dateKey: string): DailyPrayerLog {
  const existing = state.days[dateKey];
  if (existing) return existing;
  return {
    prayers: createEmptyDayPrayers(),
    excused: false,
    updatedAtIso: new Date().toISOString(),
  };
}

export function cyclePrayerMark(
  state: PrayerJournalState,
  dateKey: string,
  prayer: JournalPrayerKey
): PrayerJournalState {
  const day = getOrCreateDayLog(state, dateKey);
  const current = day.prayers[prayer];
  const nextMark: PrayerMarkState =
    current === 'none' ? 'ontime' : current === 'ontime' ? 'late' : 'none';
  const nextState: PrayerJournalState = {
    ...state,
    days: {
      ...state.days,
      [dateKey]: {
        ...day,
        excused: false,
        prayers: {
          ...day.prayers,
          [prayer]: nextMark,
        },
        updatedAtIso: new Date().toISOString(),
      },
    },
  };
  return savePrayerJournal(nextState);
}

export function setExcusedModeForToday(
  state: PrayerJournalState,
  active: boolean,
  todayKey: string = getJournalDateKey()
): PrayerJournalState {
  const day = getOrCreateDayLog(state, todayKey);
  const nextState: PrayerJournalState = {
    ...state,
    excusedModeActive: active,
    days: {
      ...state.days,
      [todayKey]: {
        ...day,
        excused: active,
        updatedAtIso: new Date().toISOString(),
      },
    },
  };
  return savePrayerJournal(nextState);
}

export function syncExcusedModeIfActive(
  state: PrayerJournalState,
  todayKey: string = getJournalDateKey()
): PrayerJournalState {
  if (!state.excusedModeActive) return state;
  const existing = state.days[todayKey];
  if (existing?.excused) return state;
  return setExcusedModeForToday(state, true, todayKey);
}

export function adjustQadaFasting(state: PrayerJournalState, delta: number): PrayerJournalState {
  const prev = state.qada.fastingDays;
  const nextVal = Math.max(0, prev + delta);
  const completedGain = delta < 0 ? Math.max(0, prev - nextVal) : 0;
  return savePrayerJournal({
    ...state,
    qada: {
      ...state.qada,
      fastingDays: nextVal,
      completedFastingDays: state.qada.completedFastingDays + completedGain,
    },
  });
}

export function adjustQadaPrayer(
  state: PrayerJournalState,
  prayer: JournalPrayerKey,
  delta: number
): PrayerJournalState {
  const prev = state.qada.prayers[prayer];
  const nextVal = Math.max(0, prev + delta);
  const completedGain = delta < 0 ? Math.max(0, prev - nextVal) : 0;
  return savePrayerJournal({
    ...state,
    qada: {
      ...state.qada,
      prayers: {
        ...state.qada.prayers,
        [prayer]: nextVal,
      },
      completedPrayersTotal: state.qada.completedPrayersTotal + completedGain,
    },
  });
}

export function addBulkQadaDays(state: PrayerJournalState, daysCount: number): PrayerJournalState {
  const safeDays = clampNonNegativeInt(daysCount);
  if (safeDays === 0) return state;
  return savePrayerJournal({
    ...state,
    qada: {
      ...state.qada,
      prayers: {
        fajr: state.qada.prayers.fajr + safeDays,
        dhuhr: state.qada.prayers.dhuhr + safeDays,
        asr: state.qada.prayers.asr + safeDays,
        maghrib: state.qada.prayers.maghrib + safeDays,
        isha: state.qada.prayers.isha + safeDays,
      },
    },
  });
}

export function getTotalRemainingQadaPrayers(state: PrayerJournalState): number {
  return PRAYER_JOURNAL_KEYS.reduce((sum, k) => sum + state.qada.prayers[k], 0);
}

/**
 * محاسبه رکورد پیوسته با پشتیبانی کامل از «حالت عذر شرعی»:
 * - روزهای ۵/۵ کامل رکورد را افزایش می‌دهند.
 * - روزهای معذور (excused) پل امن ایجاد می‌کنند و رکورد را هرگز نمی‌شکنند.
 * - اگر امروز هنوز تمام نشده و کمتر از ۵ نماز دارد، از دیروز بررسی می‌کند تا وسط روز رکورد صفر نشود.
 */
export function calculateProtectedStreak(
  state: PrayerJournalState,
  todayKey: string = getJournalDateKey()
): { streakDays: number; bridgedExcusedDays: number; todayComplete: boolean; todayExcused: boolean } {
  const todayLog = state.days[todayKey];
  const todayComplete = countCompletedPrayers(todayLog) === 5;
  const todayExcused = Boolean(todayLog?.excused || state.excusedModeActive);

  let cursor = todayComplete || todayExcused ? todayKey : shiftDateKey(todayKey, -1);
  let streakDays = 0;
  let bridgedExcusedDays = 0;

  for (let i = 0; i < MAX_STORED_DAYS; i++) {
    const log = state.days[cursor];
    const isTodayExcused = cursor === todayKey && todayExcused;
    if (log?.excused || isTodayExcused) {
      bridgedExcusedDays += 1;
      cursor = shiftDateKey(cursor, -1);
      continue;
    }
    if (countCompletedPrayers(log) === 5) {
      streakDays += 1;
      cursor = shiftDateKey(cursor, -1);
      continue;
    }
    break;
  }

  return { streakDays, bridgedExcusedDays, todayComplete, todayExcused };
}

export function getLast7DaysSummary(
  state: PrayerJournalState,
  todayKey: string = getJournalDateKey()
): Array<{
  dateKey: string;
  completedCount: number;
  excused: boolean;
  isToday: boolean;
}> {
  const list: Array<{
    dateKey: string;
    completedCount: number;
    excused: boolean;
    isToday: boolean;
  }> = [];
  for (let offset = -6; offset <= 0; offset++) {
    const key = shiftDateKey(todayKey, offset);
    const log = state.days[key];
    const isToday = offset === 0;
    list.push({
      dateKey: key,
      completedCount: countCompletedPrayers(log),
      excused: Boolean(log?.excused || (isToday && state.excusedModeActive)),
      isToday,
    });
  }
  return list;
}