import { getTodayTotal, getTodayRounds } from '@/lib/tasbihStorage';
import {
  loadFastingLog,
  getFastingSummary,
  loadRamadanHabitStore,
  getLitRamadanLanternDays,
} from '@/lib/ramadanCompanionStore';
import { recordDailyLog } from '@/lib/deenIntelligenceStore';

export const SPIRITUAL_ANALYTICS_CHANGED_EVENT = 'noor-spiritual-analytics-changed';

export interface DailyPrayersState {
  fajr: boolean;
  dhuhr: boolean;
  asr: boolean;
  maghrib: boolean;
  isha: boolean;
}

export interface QazaLedger {
  fajr: number;
  dhuhr: number;
  asr: number;
  maghrib: number;
  isha: number;
  ayat: number;
  fastingDays: number;
  completedTotal: number;
}

export interface SpiritualDayEntry {
  dateKey: string;
  prayers: number;
  dhikr: number;
  khushuMinutes: number;
  khushuSessions: number;
  qazaDone: number;
}

export interface KhushuSessionLog {
  id: string;
  dateKey: string;
  minutes: number;
  intention: string;
  completedAt: number;
}

export interface HeatmapCell {
  dateKey: string;
  labelFa: string;
  level: 0 | 1 | 2 | 3 | 4;
  prayers: number;
  dhikr: number;
  khushuMinutes: number;
  qazaDone: number;
  totalPoints: number;
}

export interface WeekdayStat {
  dayIndex: number; // 0=Sat .. 6=Fri
  shortFa: string;
  fullFa: string;
  score: number;
  activeDays: number;
}

export interface SpiritualBadgeItem {
  id: string;
  titleFa: string;
  descFa: string;
  emoji: string;
  current: number;
  target: number;
  unlocked: boolean;
  progressPct: number;
}

export interface SpiritualDashboardSnapshot {
  todayKey: string;
  todayPrayers: DailyPrayersState;
  prayedTodayCount: number;
  todayDhikr: number;
  todayRounds: number;
  currentStreak: number;
  bestStreak: number;
  consistency30Pct: number;
  totalActionsRecorded: number;
  thisWeekActions: number;
  lastWeekActions: number;
  weekDeltaPct: number | null;
  currentWeekDays: Array<{
    dateKey: string;
    shortFa: string;
    prayers: number;
    done: boolean;
    isToday: boolean;
  }>;
  heatmapColumns: HeatmapCell[][];
  weekdayStats: WeekdayStat[]; // ALWAYS 7 days: ش ی د س چ پ ج
  topWeekdaysLabelFa: string;
  totalKhushuMinutes: number;
  totalKhushuSessions: number;
  fastedDaysCount: number;
  litLanternsCount: number;
  qazaRemainingTotal: number;
  qazaCompletedTotal: number;
  badges: SpiritualBadgeItem[];
  hasAnyActivity: boolean;
}

const PRAYERS_TODAY_KEY = 'noor_vip_prayers_today_v1';
const QAZA_LEDGER_KEY = 'noor_vip_qaza_ledger_v1';
const HISTORY_KEY = 'noor_spiritual_daily_history_v1';
const KHUSHU_SESSIONS_KEY = 'noor_khushu_sessions_v1';

const PERSIAN_WEEKDAYS: Array<{ shortFa: string; fullFa: string }> = [
  { shortFa: 'ش', fullFa: 'شنبه‌ها' },
  { shortFa: 'ی', fullFa: 'یکشنبه‌ها' },
  { shortFa: 'د', fullFa: 'دوشنبه‌ها' },
  { shortFa: 'س', fullFa: 'سه‌شنبه‌ها' },
  { shortFa: 'چ', fullFa: 'چهارشنبه‌ها' },
  { shortFa: 'پ', fullFa: 'پنجشنبه‌ها' },
  { shortFa: 'ج', fullFa: 'جمعه‌ها' },
];

export function formatLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getPersianWeekdayIndex(date: Date): number {
  // JS getDay(): 0=Sun..6=Sat -> Persian week: 0=Sat, 1=Sun, ..., 6=Fri
  return (date.getDay() + 1) % 7;
}

function formatPersianShortDate(date: Date): string {
  try {
    return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }).format(date);
  } catch {
    return formatLocalDateKey(date);
  }
}

function dispatchAnalyticsChanged(): void {
  try {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(SPIRITUAL_ANALYTICS_CHANGED_EVENT));
    }
  } catch {}
}

export function loadDailyHistory(): Record<string, SpiritualDayEntry> {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, SpiritualDayEntry>) : {};
  } catch {
    return {};
  }
}

function saveDailyHistory(history: Record<string, SpiritualDayEntry>): void {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  } catch {}
}

function upsertTodayHistory(patch: Partial<SpiritualDayEntry>, now: Date = new Date()): void {
  const key = formatLocalDateKey(now);
  const history = loadDailyHistory();
  const cur: SpiritualDayEntry = history[key] || {
    dateKey: key,
    prayers: 0,
    dhikr: 0,
    khushuMinutes: 0,
    khushuSessions: 0,
    qazaDone: 0,
  };
  history[key] = { ...cur, ...patch, dateKey: key };
  saveDailyHistory(history);
}

export function loadTodayPrayers(now: Date = new Date()): DailyPrayersState {
  const todayKey = formatLocalDateKey(now);
  const empty: DailyPrayersState = { fajr: false, dhuhr: false, asr: false, maghrib: false, isha: false };
  try {
    const raw = localStorage.getItem(PRAYERS_TODAY_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return empty;
    if ('dateKey' in parsed && 'prayers' in parsed) {
      if (parsed.dateKey !== todayKey) return empty;
      return { ...empty, ...(parsed.prayers as Partial<DailyPrayersState>) };
    }
    return empty;
  } catch {
    return empty;
  }
}

export function getTodayPrayedCount(now: Date = new Date()): number {
  return Object.values(loadTodayPrayers(now)).filter(Boolean).length;
}

export function saveTodayPrayers(next: DailyPrayersState, now: Date = new Date()): DailyPrayersState {
  const todayKey = formatLocalDateKey(now);
  try {
    localStorage.setItem(PRAYERS_TODAY_KEY, JSON.stringify({ dateKey: todayKey, prayers: next }));
  } catch {}
  const count = Object.values(next).filter(Boolean).length;
  const dhikr = getTodayTotal();
  upsertTodayHistory({ prayers: count, dhikr }, now);
  try {
    recordDailyLog({ completedTasks: count, plannedTasks: 5, dhikrCount: dhikr });
  } catch {}
  dispatchAnalyticsChanged();
  return next;
}

export function loadQazaLedger(): QazaLedger {
  const empty: QazaLedger = {
    fajr: 0,
    dhuhr: 0,
    asr: 0,
    maghrib: 0,
    isha: 0,
    ayat: 0,
    fastingDays: 0,
    completedTotal: 0,
  };
  try {
    const raw = localStorage.getItem(QAZA_LEDGER_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<QazaLedger>;
    if (!parsed || typeof parsed !== 'object') return empty;
    return {
      fajr: Math.max(0, Math.floor(Number(parsed.fajr) || 0)),
      dhuhr: Math.max(0, Math.floor(Number(parsed.dhuhr) || 0)),
      asr: Math.max(0, Math.floor(Number(parsed.asr) || 0)),
      maghrib: Math.max(0, Math.floor(Number(parsed.maghrib) || 0)),
      isha: Math.max(0, Math.floor(Number(parsed.isha) || 0)),
      ayat: Math.max(0, Math.floor(Number(parsed.ayat) || 0)),
      fastingDays: Math.max(0, Math.floor(Number(parsed.fastingDays) || 0)),
      completedTotal: Math.max(0, Math.floor(Number(parsed.completedTotal) || 0)),
    };
  } catch {
    return empty;
  }
}

export function saveQazaLedger(next: QazaLedger, completedDelta = 0, now: Date = new Date()): QazaLedger {
  const safe: QazaLedger = {
    fajr: Math.max(0, Math.floor(next.fajr)),
    dhuhr: Math.max(0, Math.floor(next.dhuhr)),
    asr: Math.max(0, Math.floor(next.asr)),
    maghrib: Math.max(0, Math.floor(next.maghrib)),
    isha: Math.max(0, Math.floor(next.isha)),
    ayat: Math.max(0, Math.floor(next.ayat)),
    fastingDays: Math.max(0, Math.floor(next.fastingDays)),
    completedTotal: Math.max(0, Math.floor((next.completedTotal || 0) + Math.max(0, completedDelta))),
  };
  try {
    localStorage.setItem(QAZA_LEDGER_KEY, JSON.stringify(safe));
  } catch {}
  if (completedDelta > 0) {
    const key = formatLocalDateKey(now);
    const cur = loadDailyHistory()[key];
    upsertTodayHistory({ qazaDone: (cur?.qazaDone || 0) + completedDelta }, now);
  }
  dispatchAnalyticsChanged();
  return safe;
}

export function addBulkQazaDays(days: number, current: QazaLedger = loadQazaLedger()): QazaLedger {
  const d = Math.max(1, Math.floor(days));
  return saveQazaLedger({
    ...current,
    fajr: current.fajr + d,
    dhuhr: current.dhuhr + d,
    asr: current.asr + d,
    maghrib: current.maghrib + d,
    isha: current.isha + d,
  });
}

export function loadKhushuSessions(): KhushuSessionLog[] {
  try {
    const raw = localStorage.getItem(KHUSHU_SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as KhushuSessionLog[]) : [];
  } catch {
    return [];
  }
}

export function recordKhushuSession(minutes: number, intention: string, now: Date = new Date()): KhushuSessionLog[] {
  const cleanMinutes = Math.max(1, Math.round(minutes));
  const key = formatLocalDateKey(now);
  const existing = loadKhushuSessions();
  const entry: KhushuSessionLog = {
    id: `khushu_${now.getTime()}`,
    dateKey: key,
    minutes: cleanMinutes,
    intention,
    completedAt: now.getTime(),
  };
  const updated = [entry, ...existing].slice(0, 200);
  try {
    localStorage.setItem(KHUSHU_SESSIONS_KEY, JSON.stringify(updated));
  } catch {}
  const cur = loadDailyHistory()[key];
  upsertTodayHistory(
    {
      khushuMinutes: (cur?.khushuMinutes || 0) + cleanMinutes,
      khushuSessions: (cur?.khushuSessions || 0) + 1,
    },
    now
  );
  dispatchAnalyticsChanged();
  return updated;
}

function dayEntryPoints(entry?: SpiritualDayEntry): number {
  if (!entry) return 0;
  return (
    entry.prayers +
    entry.qazaDone +
    entry.khushuSessions * 2 +
    (entry.dhikr >= 100 ? 2 : entry.dhikr > 0 ? 1 : 0)
  );
}

function pointsToHeatLevel(pts: number): 0 | 1 | 2 | 3 | 4 {
  if (pts <= 0) return 0;
  if (pts <= 2) return 1;
  if (pts <= 4) return 2;
  if (pts <= 6) return 3;
  return 4;
}

export function computeSpiritualDashboard(now: Date = new Date()): SpiritualDashboardSnapshot {
  const todayKey = formatLocalDateKey(now);
  const todayPrayers = loadTodayPrayers(now);
  const prayedTodayCount = Object.values(todayPrayers).filter(Boolean).length;
  const todayDhikr = getTodayTotal();
  const todayRounds = getTodayRounds();
  const qaza = loadQazaLedger();
  const khushuSessions = loadKhushuSessions();
  const fastingLog = loadFastingLog();
  const fastingSummary = getFastingSummary(fastingLog);
  const litLanternsCount = getLitRamadanLanternDays(fastingLog, loadRamadanHabitStore()).size;

  const history = { ...loadDailyHistory() };
  const liveToday: SpiritualDayEntry = {
    dateKey: todayKey,
    prayers: Math.max(history[todayKey]?.prayers || 0, prayedTodayCount),
    dhikr: Math.max(history[todayKey]?.dhikr || 0, todayDhikr),
    khushuMinutes: history[todayKey]?.khushuMinutes || 0,
    khushuSessions: history[todayKey]?.khushuSessions || 0,
    qazaDone: history[todayKey]?.qazaDone || 0,
  };
  if (dayEntryPoints(liveToday) > 0) {
    history[todayKey] = liveToday;
  }

  // Current & Best Streak over the last 365 days
  let currentStreak = 0;
  let bestStreak = 0;
  let running = 0;
  let activeLast30 = 0;
  let thisWeekActions = 0;
  let lastWeekActions = 0;
  let totalActionsRecorded = 0;
  let totalDhikrRecorded = 0;
  let hadFullFivePrayerDay = prayedTodayCount === 5;

  const weekdayTotals = Array.from({ length: 7 }, () => ({ score: 0, activeDays: 0 }));

  for (let i = 0; i < 365; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const k = formatLocalDateKey(d);
    const entry = history[k];
    const pts = dayEntryPoints(entry);
    if (entry && entry.prayers >= 5) hadFullFivePrayerDay = true;
    totalActionsRecorded += pts;
    totalDhikrRecorded += entry?.dhikr || 0;

    if (i < 30 && pts > 0) activeLast30 += 1;
    if (i < 7) thisWeekActions += pts;
    else if (i < 14) lastWeekActions += pts;

    if (pts > 0) {
      const wd = getPersianWeekdayIndex(d);
      weekdayTotals[wd].score += pts;
      weekdayTotals[wd].activeDays += 1;
    }

    if (pts > 0) {
      running += 1;
      if (running > bestStreak) bestStreak = running;
    } else {
      if (i === 0) {
        // Still allow streak from yesterday if today hasn't been logged yet
      } else {
        running = 0;
      }
    }
  }

  // Exact current streak (including today or continuing from yesterday)
  let streakCursor = 0;
  const todayPts = dayEntryPoints(history[todayKey]);
  const startOffset = todayPts > 0 ? 0 : 1;
  for (let i = startOffset; i < 365; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    if (dayEntryPoints(history[formatLocalDateKey(d)]) > 0) {
      streakCursor += 1;
    } else {
      break;
    }
  }
  currentStreak = streakCursor;
  if (currentStreak > bestStreak) bestStreak = currentStreak;

  const consistency30Pct = Math.round((activeLast30 / 30) * 100);
  const weekDeltaPct =
    lastWeekActions > 0 ? Math.round(((thisWeekActions - lastWeekActions) / lastWeekActions) * 100) : null;

  // Current Persian Week Strip (Saturday .. Friday — ALL 7 DAYS)
  const todayWd = getPersianWeekdayIndex(now);
  const currentWeekDays = PERSIAN_WEEKDAYS.map((wd, idx) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - todayWd + idx);
    const k = formatLocalDateKey(d);
    const prayers = k === todayKey ? prayedTodayCount : history[k]?.prayers || 0;
    return {
      dateKey: k,
      shortFa: wd.shortFa,
      prayers,
      done: prayers > 0 || dayEntryPoints(history[k]) > 0,
      isToday: k === todayKey,
    };
  });

  // 16-week real activity heatmap (16 columns × 7 Persian weekdays)
  const totalWeeks = 16;
  const startOfCurrentWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - todayWd);
  const heatmapColumns: HeatmapCell[][] = [];
  for (let w = totalWeeks - 1; w >= 0; w--) {
    const col: HeatmapCell[] = [];
    for (let r = 0; r < 7; r++) {
      const cellDate = new Date(
        startOfCurrentWeek.getFullYear(),
        startOfCurrentWeek.getMonth(),
        startOfCurrentWeek.getDate() - w * 7 + r
      );
      const k = formatLocalDateKey(cellDate);
      const entry = history[k];
      const pts = dayEntryPoints(entry);
      col.push({
        dateKey: k,
        labelFa: formatPersianShortDate(cellDate),
        level: pointsToHeatLevel(pts),
        prayers: entry?.prayers || 0,
        dhikr: entry?.dhikr || 0,
        khushuMinutes: entry?.khushuMinutes || 0,
        qazaDone: entry?.qazaDone || 0,
        totalPoints: pts,
      });
    }
    heatmapColumns.push(col);
  }

  // All 7 weekday stats (ش ی د س چ پ ج) — fixes missing چ (Wednesday)
  const weekdayStats: WeekdayStat[] = PERSIAN_WEEKDAYS.map((wd, idx) => ({
    dayIndex: idx,
    shortFa: wd.shortFa,
    fullFa: wd.fullFa,
    score: weekdayTotals[idx].score,
    activeDays: weekdayTotals[idx].activeDays,
  }));

  const sortedByScore = [...weekdayStats].filter((w) => w.score > 0).sort((a, b) => b.score - a.score);
  const topWeekdaysLabelFa =
    sortedByScore.length >= 2
      ? `${sortedByScore[0].fullFa} و ${sortedByScore[1].fullFa}`
      : sortedByScore.length === 1
      ? sortedByScore[0].fullFa
      : 'در انتظار نخستین ثبت حضور';

  const totalKhushuMinutes = khushuSessions.reduce((acc, s) => acc + s.minutes, 0);
  const totalKhushuSessions = khushuSessions.length;
  const qazaRemainingTotal =
    qaza.fajr + qaza.dhuhr + qaza.asr + qaza.maghrib + qaza.isha + qaza.ayat + qaza.fastingDays;
  const qazaCompletedTotal = qaza.completedTotal || 0;

  const mkBadge = (id: string, titleFa: string, descFa: string, emoji: string, current: number, target: number): SpiritualBadgeItem => ({
    id,
    titleFa,
    descFa,
    emoji,
    current: Math.min(current, target),
    target,
    unlocked: current >= target,
    progressPct: Math.min(100, Math.round((current / Math.max(1, target)) * 100)),
  });

  const badges: SpiritualBadgeItem[] = [
    mkBadge(
      'starter',
      'آغازگر طریق نور',
      'ثبت اولین نماز، ذکر یا خلوت معنوی در «وقت سحر»',
      '🌱',
      totalActionsRecorded > 0 ? 1 : 0,
      1
    ),
    mkBadge(
      'streak3',
      'استمرار سه‌روزه',
      '۳ روز متوالی حضور معنوی و ثبت برنامه روزانه',
      '🔥',
      bestStreak,
      3
    ),
    mkBadge(
      'five_prayers',
      'همدم نماز اول وقت',
      'ثبت کامل هر ۵ وعده نماز در یک روز',
      '🕌',
      hadFullFivePrayerDay ? 5 : prayedTodayCount,
      5
    ),
    mkBadge(
      'qaza_keeper',
      'پویندهٔ جبران قضا',
      'ادای حداقل ۵ مورد نماز یا روزهٔ قضا',
      '🕊️',
      qazaCompletedTotal,
      5
    ),
    mkBadge(
      'dhikr_1000',
      'ذاکر هزارتایی',
      'عبور از مرز ۱٬۰۰۰ ذکر ثبت‌شده در کارنامه معنوی',
      '💎',
      Math.max(totalDhikrRecorded, todayDhikr),
      1000
    ),
    mkBadge(
      'khushu_3',
      'عهدبندان خلوت خشوع',
      'تکمیل حداقل ۳ جلسه خلوت و آرامش معنوی',
      '👑',
      totalKhushuSessions,
      3
    ),
  ];

  return {
    todayKey,
    todayPrayers,
    prayedTodayCount,
    todayDhikr,
    todayRounds,
    currentStreak,
    bestStreak,
    consistency30Pct,
    totalActionsRecorded,
    thisWeekActions,
    lastWeekActions,
    weekDeltaPct,
    currentWeekDays,
    heatmapColumns,
    weekdayStats,
    topWeekdaysLabelFa,
    totalKhushuMinutes,
    totalKhushuSessions,
    fastedDaysCount: fastingSummary.fastedCount,
    litLanternsCount,
    qazaRemainingTotal,
    qazaCompletedTotal,
    badges,
    hasAnyActivity: totalActionsRecorded > 0 || qazaCompletedTotal > 0 || fastingSummary.fastedCount > 0,
  };
}