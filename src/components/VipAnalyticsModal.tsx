import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Flame,
  Star,
  TrendingUp,
  Check,
  Award,
  Clock,
  Plus,
  Play,
  Pause,
  RotateCcw,
  Undo2,
  Sparkles,
  CheckCircle2,
  BookOpen,
} from 'lucide-react';
import { useTheme } from '@/hooks/useTheme';
import { toFaDigits } from '@/lib/jalali';
import {
  computeSpiritualDashboard,
  loadQazaLedger,
  saveQazaLedger,
  addBulkQazaDays,
  saveTodayPrayers,
  recordKhushuSession,
  SPIRITUAL_ANALYTICS_CHANGED_EVENT,
  type DailyPrayersState,
  type QazaLedger,
  type HeatmapCell,
} from '@/lib/spiritualAnalyticsEngine';

interface Props {
  onClose: () => void;
  initialTab?: string;
}

type ActiveBiTab = 'overview' | 'qaza_prayer' | 'khushu_focus' | 'badges_khatm';

const KHUSHU_DURATIONS = [5, 10, 15, 30] as const;
const KHUSHU_INTENTIONS = [
  'نماز با حضور قلب',
  'تلاوت آرام قرآن',
  'مناجات و دعا',
  'ذکر و آرامش دل',
] as const;

const PRAYER_ITEMS: Array<{ key: keyof DailyPrayersState; labelFa: string }> = [
  { key: 'fajr', labelFa: 'صبح' },
  { key: 'dhuhr', labelFa: 'ظهر' },
  { key: 'asr', labelFa: 'عصر' },
  { key: 'maghrib', labelFa: 'مغرب' },
  { key: 'isha', labelFa: 'عشاء' },
];

const QAZA_ROWS: Array<{ key: keyof Omit<QazaLedger, 'completedTotal'>; labelFa: string }> = [
  { key: 'fajr', labelFa: 'نماز قضای صبح (۲ رکعت)' },
  { key: 'dhuhr', labelFa: 'نماز قضای ظهر (۴ رکعت)' },
  { key: 'asr', labelFa: 'نماز قضای عصر (۴ رکعت)' },
  { key: 'maghrib', labelFa: 'نماز قضای مغرب (۳ رکعت)' },
  { key: 'isha', labelFa: 'نماز قضای عشاء (۴ رکعت)' },
  { key: 'ayat', labelFa: 'نماز آیات قضا' },
  { key: 'fastingDays', labelFa: 'روزه قضا (روز)' },
];

export function VipAnalyticsModal({ onClose, initialTab }: Props) {
  const { theme } = useTheme();
  const [tab, setTab] = useState<ActiveBiTab>(initialTab === 'vip' ? 'qaza_prayer' : 'overview');
  const [dash, setDash] = useState(() => computeSpiritualDashboard());
  const [qaza, setQaza] = useState<QazaLedger>(() => loadQazaLedger());
  const [selectedCell, setSelectedCell] = useState<HeatmapCell | null>(null);
  const [editingQazaKey, setEditingQazaKey] = useState<keyof Omit<QazaLedger, 'completedTotal'> | null>(null);
  const [editingQazaVal, setEditingQazaVal] = useState('');
  const [undoSnapshot, setUndoSnapshot] = useState<{ prev: QazaLedger; labelFa: string } | null>(null);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // تایمر زنده خلوت خشوع
  const [khushuMinutes, setKhushuMinutes] = useState<number>(15);
  const [khushuIntention, setKhushuIntention] = useState<string>(KHUSHU_INTENTIONS[0]);
  const [focusSecLeft, setFocusSecLeft] = useState<number>(15 * 60);
  const [focusRunning, setFocusRunning] = useState<boolean>(false);
  const [khushuNotice, setKhushuNotice] = useState<string | null>(null);

  useEffect(() => {
    const refresh = () => {
      setDash(computeSpiritualDashboard());
      setQaza(loadQazaLedger());
    };
    window.addEventListener(SPIRITUAL_ANALYTICS_CHANGED_EVENT, refresh);
    return () => window.removeEventListener(SPIRITUAL_ANALYTICS_CHANGED_EVENT, refresh);
  }, []);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!focusRunning) return;
    const id = window.setInterval(() => {
      setFocusSecLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setFocusRunning(false);
          recordKhushuSession(khushuMinutes, khushuIntention);
          setDash(computeSpiritualDashboard());
          setKhushuNotice(`✨ آفرین! خلوت ${toFaDigits(khushuMinutes)} دقیقه‌ای («${khushuIntention}») در کارنامه ثبت شد.`);
          return khushuMinutes * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [focusRunning, khushuMinutes, khushuIntention]);

  const armUndo = (prev: QazaLedger, labelFa: string) => {
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    setUndoSnapshot({ prev, labelFa });
    undoTimerRef.current = setTimeout(() => setUndoSnapshot(null), 5000);
  };

  const handleTogglePrayer = (key: keyof DailyPrayersState) => {
    const next: DailyPrayersState = { ...dash.todayPrayers, [key]: !dash.todayPrayers[key] };
    saveTodayPrayers(next);
    setDash(computeSpiritualDashboard());
  };

  const handleQazaDelta = (key: keyof Omit<QazaLedger, 'completedTotal'>, delta: number) => {
    const prev = { ...qaza };
    if (delta < 0 && qaza[key] <= 0) return;
    const nextVal = Math.max(0, qaza[key] + delta);
    const completedDelta = delta < 0 ? Math.abs(delta) : 0;
    const saved = saveQazaLedger({ ...qaza, [key]: nextVal }, completedDelta);
    setQaza(saved);
    setDash(computeSpiritualDashboard());
    if (completedDelta > 0) {
      armUndo(prev, '۱ مورد قضا به عنوان اداشده ثبت شد');
    }
  };

  const handleBulkAdd = (days: number, label: string) => {
    const prev = { ...qaza };
    const saved = addBulkQazaDays(days, qaza);
    setQaza(saved);
    setDash(computeSpiritualDashboard());
    armUndo(prev, `${label} به دفترچه قضا افزوده شد`);
  };

  const handleCommitDirectQaza = () => {
    if (!editingQazaKey) return;
    const parsed = Math.max(0, Math.min(99999, parseInt(editingQazaVal.replace(/[^\d]/g, ''), 10) || 0));
    const saved = saveQazaLedger({ ...qaza, [editingQazaKey]: parsed }, 0);
    setQaza(saved);
    setDash(computeSpiritualDashboard());
    setEditingQazaKey(null);
  };

  const handleUndoQaza = () => {
    if (!undoSnapshot) return;
    const restored = saveQazaLedger(undoSnapshot.prev, 0);
    setQaza(restored);
    setDash(computeSpiritualDashboard());
    setUndoSnapshot(null);
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
  };

  const handleSelectKhushuDuration = (mins: number) => {
    setFocusRunning(false);
    setKhushuMinutes(mins);
    setFocusSecLeft(mins * 60);
    setKhushuNotice(null);
  };

  const handleCompleteKhushuNow = () => {
    const elapsedSec = khushuMinutes * 60 - focusSecLeft;
    const loggedMins = Math.max(1, Math.round(elapsedSec / 60));
    setFocusRunning(false);
    setFocusSecLeft(khushuMinutes * 60);
    recordKhushuSession(loggedMins, khushuIntention);
    setDash(computeSpiritualDashboard());
    setKhushuNotice(`✨ خلوت ${toFaDigits(loggedMins)} دقیقه‌ای («${khushuIntention}») در کارنامه ثبت شد.`);
  };

  const getHeatCellBg = (level: 0 | 1 | 2 | 3 | 4) => {
    if (level === 0) return 'rgba(255, 255, 255, 0.06)';
    if (level === 1) return `color-mix(in srgb, ${theme.primary} 28%, transparent)`;
    if (level === 2) return `color-mix(in srgb, ${theme.primary} 52%, transparent)`;
    if (level === 3) return `color-mix(in srgb, ${theme.primary} 78%, transparent)`;
    return theme.accent;
  };

  const maxWeekdayScore = Math.max(1, ...dash.weekdayStats.map((w) => w.score));
  const totalQazaTracked = dash.qazaRemainingTotal + dash.qazaCompletedTotal;
  const qazaProgressPct =
    totalQazaTracked > 0 ? Math.min(100, Math.round((dash.qazaCompletedTotal / totalQazaTracked) * 100)) : 0;

  const focusTotalSec = khushuMinutes * 60;
  const focusProgress = focusTotalSec > 0 ? (focusTotalSec - focusSecLeft) / focusTotalSec : 0;
  const focusMinStr = toFaDigits(String(Math.floor(focusSecLeft / 60)).padStart(2, '0'));
  const focusSecStr = toFaDigits(String(focusSecLeft % 60).padStart(2, '0'));
  const ringR = 54;
  const ringC = 2 * Math.PI * ringR;
  const ringDashOffset = ringC * (1 - focusProgress);

  return createPortal(
    <div
      className="fixed inset-0 z-[999] flex items-center justify-center p-3 sm:p-4 animate-fade-in"
      style={{ background: 'rgba(0, 0, 0, 0.84)', backdropFilter: 'blur(10px)' }}
      dir="rtl"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        data-spiritual-analytics-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-3xl border p-4 space-y-4 shadow-2xl"
        style={{ background: theme.bg, borderColor: theme.border }}
      >
        {/* هدر یکپارچه با پوسته اپ (بدون ۳ دایره بی‌برچسب) */}
        <div className="flex items-center justify-between gap-2 pb-3 border-b" style={{ borderColor: theme.border }}>
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border"
              style={{
                background: `color-mix(in srgb, ${theme.primary} 16%, transparent)`,
                borderColor: `color-mix(in srgb, ${theme.primary} 38%, transparent)`,
                color: theme.accent,
              }}
            >
              <TrendingUp size={19} />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-black text-app truncate">گزارش و تحلیل معنوی</h2>
              <p className="text-[11px] text-muted truncate">کارنامه استمرار، دفترچه قضا و خلوت خشوع</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="بستن"
            onClick={onClose}
            className="min-h-[38px] px-3 py-1.5 rounded-2xl text-xs font-black flex items-center gap-1 shrink-0 active:scale-95"
            style={{ background: theme.surfaceAlt, color: theme.text }}
          >
            <X size={15} />
            <span>بستن</span>
          </button>
        </div>

        {/* تب‌بندی تمیز ۴بخشی با زبان ۱۰۰٪ فارسی */}
        <div
          className="grid grid-cols-4 gap-1 p-1 rounded-2xl border"
          style={{ background: theme.surface, borderColor: theme.border }}
          data-analytics-tabs="true"
        >
          {[
            { id: 'overview' as const, label: 'کارنامه' },
            { id: 'qaza_prayer' as const, label: 'نماز و قضا' },
            { id: 'khushu_focus' as const, label: 'خلوت خشوع' },
            { id: 'badges_khatm' as const, label: 'ختم و نشان' },
          ].map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-analytics-tab={item.id}
                onClick={() => setTab(item.id)}
                className="min-h-[38px] px-1.5 py-1.5 rounded-xl text-[11px] font-black transition-all truncate"
                style={{
                  background: active ? theme.primary : 'transparent',
                  color: active ? theme.bg : theme.textMuted,
                }}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* === تب ۱: کارنامه معنوی (داده ۱۰۰٪ واقعی) === */}
        {tab === 'overview' && (
          <div className="space-y-3.5" data-analytics-view="overview">
            {!dash.hasAnyActivity && (
              <div
                className="rounded-2xl p-4 border flex items-center justify-between gap-3"
                style={{
                  background: `linear-gradient(145deg, color-mix(in srgb, ${theme.primary} 15%, transparent), ${theme.surface})`,
                  borderColor: `color-mix(in srgb, ${theme.primary} 40%, transparent)`,
                }}
              >
                <div className="min-w-0">
                  <p className="text-xs font-black text-app">✨ نخستین نور کارنامه‌ات را روشن کن</p>
                  <p className="text-[11px] text-muted mt-0.5 leading-relaxed">
                    با ثبت اولین نماز امروز یا یک خلوت ۵دقیقه‌ای، نمودار واقعی حضور تو شکل می‌گیرد.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('qaza_prayer')}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl text-[11px] font-black shrink-0 active:scale-95"
                  style={{ background: theme.primary, color: theme.bg }}
                >
                  ثبت امروز
                </button>
              </div>
            )}

            {/* ۴ کارت شاخص کلیدی */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl p-3.5 border text-center space-y-1" style={{ background: theme.surface, borderColor: theme.border }}>
                <Flame size={20} color="#F59E0B" className="mx-auto" />
                <strong className="text-2xl font-black block tabular-nums" style={{ color: theme.accent }}>
                  {toFaDigits(dash.currentStreak)}
                </strong>
                <span className="text-xs font-black text-app block">زنجیره حضور</span>
                <span className="text-[11px] text-muted block">روزهای پیاپی فعال</span>
              </div>

              <div className="rounded-2xl p-3.5 border text-center space-y-1" style={{ background: theme.surface, borderColor: theme.border }}>
                <Star size={20} color="#FBBF24" className="mx-auto" />
                <strong className="text-2xl font-black block tabular-nums text-app">
                  {toFaDigits(dash.bestStreak)}
                </strong>
                <span className="text-xs font-black text-app block">بهترین رکورد</span>
                <span className="text-[11px] text-muted block">طولانی‌ترین پیوستگی</span>
              </div>

              <div className="rounded-2xl p-3.5 border text-center space-y-1" style={{ background: theme.surface, borderColor: theme.border }}>
                <span className="text-xs font-black text-muted block">نرخ استمرار ۳۰روزه</span>
                <strong className="text-2xl font-black block tabular-nums" style={{ color: theme.primary }}>
                  {toFaDigits(dash.consistency30Pct)}٪
                </strong>
                <span className="text-[11px] text-muted block">حضور در ماه اخیر</span>
              </div>

              <div className="rounded-2xl p-3.5 border text-center space-y-1" style={{ background: theme.surface, borderColor: theme.border }}>
                <span className="text-xs font-black text-muted block">کل امتیاز اعمال</span>
                <strong className="text-2xl font-black block tabular-nums text-app">
                  {toFaDigits(dash.totalActionsRecorded)}
                </strong>
                <span className="text-[11px] text-muted block">نماز، ذکر، قضا و خلوت</span>
              </div>
            </div>

            {/* مقایسه هفتگی */}
            <div
              className="rounded-2xl p-3.5 border flex items-center justify-between gap-2"
              style={{ background: theme.surface, borderColor: theme.border }}
            >
              <div className="min-w-0">
                <p className="text-[11px] text-muted">مقایسه این هفته با هفته گذشته</p>
                <p className="text-xs font-black text-app mt-0.5">
                  {toFaDigits(dash.thisWeekActions)} امتیاز این هفته · {toFaDigits(dash.lastWeekActions)} هفته قبل
                </p>
              </div>
              <span
                className="px-2.5 py-1 rounded-full text-[11px] font-black shrink-0"
                style={{
                  background: `color-mix(in srgb, ${theme.primary} 18%, transparent)`,
                  color: theme.accent,
                }}
              >
                {dash.weekDeltaPct === null
                  ? 'آغاز مسیر'
                  : `${dash.weekDeltaPct >= 0 ? '▲' : '▼'} ${toFaDigits(Math.abs(dash.weekDeltaPct))}٪`}
              </span>
            </div>

            {/* عملکرد این هفته (۷ روز کامل: ش تا ج) */}
            <div className="rounded-2xl p-3.5 border space-y-2.5" style={{ background: theme.surface, borderColor: theme.border }}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-app">عملکرد این هفته</span>
                <span className="text-[11px] font-bold" style={{ color: theme.accent }}>
                  {toFaDigits(dash.currentWeekDays.filter((d) => d.done).length)} از ۷ روز فعال
                </span>
              </div>
              <div className="grid grid-cols-7 gap-1.5 text-center">
                {dash.currentWeekDays.map((d) => (
                  <div key={d.dateKey} className="space-y-1">
                    <span className="text-[11px] font-bold text-muted block">{d.shortFa}</span>
                    <div
                      className="h-9 rounded-xl flex items-center justify-center border"
                      style={{
                        background: d.done ? theme.primary : 'rgba(255,255,255,0.04)',
                        borderColor: d.isToday ? '#FBBF24' : d.done ? theme.primary : theme.border,
                        color: d.done ? theme.bg : theme.textMuted,
                      }}
                    >
                      {d.done ? <Check size={14} strokeWidth={3} /> : <span className="text-[11px]">·</span>}
                    </div>
                    <span className="text-[11px] text-muted tabular-nums block">{toFaDigits(d.prayers)}/۵</span>
                  </div>
                ))}
              </div>
            </div>

            {/* ماتریس حرارتی تعاملی ۱۶ هفته اخیر */}
            <div className="rounded-2xl p-3.5 border space-y-2.5" style={{ background: theme.surface, borderColor: theme.border }}>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-black text-app">نمای حضور ۱۶ هفته اخیر</h3>
                  <p className="text-[11px] text-muted mt-0.5">برای دیدن جزئیات هر روز، روی مربع آن بزنید</p>
                </div>
                <span className="text-[11px] font-bold text-muted">هر مربع = ۱ روز</span>
              </div>

              <div className="overflow-x-auto pb-1">
                <div className="inline-flex gap-1.5" dir="ltr">
                  {dash.heatmapColumns.map((col, cIdx) => (
                    <div key={cIdx} className="flex flex-col gap-1.5">
                      {col.map((cell) => {
                        const isPicked = selectedCell?.dateKey === cell.dateKey;
                        return (
                          <button
                            key={cell.dateKey}
                            type="button"
                            data-heatmap-cell={cell.dateKey}
                            title={cell.labelFa}
                            onClick={() => setSelectedCell(cell)}
                            className="w-3.5 h-3.5 rounded-[4px] transition-transform active:scale-90"
                            style={{
                              background: getHeatCellBg(cell.level),
                              outline: isPicked ? '2px solid #FBBF24' : 'none',
                              outlineOffset: '1px',
                            }}
                          />
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>

              {selectedCell && (
                <div
                  data-heatmap-inspector="true"
                  className="rounded-xl px-3 py-2 border text-[11px] flex items-center justify-between gap-2"
                  style={{ background: theme.surfaceAlt, borderColor: theme.border }}
                >
                  <span className="font-black text-app truncate">{selectedCell.labelFa}</span>
                  <span className="text-muted shrink-0">
                    {selectedCell.totalPoints === 0
                      ? 'ثبتی انجام نشده'
                      : `${toFaDigits(selectedCell.prayers)} نماز · ${toFaDigits(selectedCell.dhikr)} ذکر · ${toFaDigits(selectedCell.khushuMinutes)} دق خلوت`}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between text-[11px] text-muted pt-0.5">
                <span>آرام</span>
                <div className="flex items-center gap-1">
                  {([0, 1, 2, 3, 4] as const).map((lv) => (
                    <span
                      key={lv}
                      className="w-3 h-3 rounded-[3px] inline-block"
                      style={{ background: getHeatCellBg(lv) }}
                    />
                  ))}
                </div>
                <span>پرنور</span>
              </div>
            </div>

            {/* نمودار ۷روز کامل هفته (ش ی د س چ پ ج — اصلاح ستون جاافتاده چهارشنبه) */}
            <div
              data-weekday-barchart="true"
              className="rounded-2xl p-3.5 border space-y-2.5"
              style={{ background: theme.surface, borderColor: theme.border }}
            >
              <div>
                <h3 className="text-xs font-black text-app">{dash.topWeekdaysLabelFa}</h3>
                <p className="text-[11px] text-muted mt-0.5">پربرکت‌ترین روزهای هفته در کارنامه شما</p>
              </div>
              <div className="grid grid-cols-7 gap-2 items-end h-24 pt-2">
                {dash.weekdayStats.map((w) => {
                  const heightPct = w.score > 0 ? Math.max(18, Math.round((w.score / maxWeekdayScore) * 100)) : 10;
                  return (
                    <div
                      key={w.dayIndex}
                      data-weekday-bar={w.shortFa}
                      className="flex flex-col items-center gap-1.5 h-full justify-end"
                    >
                      <div
                        className="w-full rounded-t-xl border-t-2 transition-all"
                        style={{
                          height: `${heightPct}%`,
                          background:
                            w.score > 0
                              ? `linear-gradient(180deg, color-mix(in srgb, ${theme.primary} 48%, transparent), color-mix(in srgb, ${theme.primary} 12%, transparent))`
                              : 'rgba(255,255,255,0.04)',
                          borderColor: w.score > 0 ? theme.accent : 'rgba(255,255,255,0.1)',
                        }}
                      />
                      <span className="text-[11px] font-bold text-muted">{w.shortFa}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* === تب ۲: نماز امروز و دفترچه حرفه‌ای قضا === */}
        {tab === 'qaza_prayer' && (
          <div className="space-y-3.5" data-analytics-view="qaza_prayer">
            {/* ثبت نمازهای امروز */}
            <div className="rounded-2xl p-3.5 border space-y-2.5" style={{ background: theme.surface, borderColor: theme.border }}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-black text-app">
                  🕌 ثبت نمازهای امروز ({toFaDigits(dash.prayedTodayCount)} از ۵)
                </h3>
                <span className="text-[11px] text-muted">لمس برای ثبت</span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {PRAYER_ITEMS.map((p) => {
                  const done = dash.todayPrayers[p.key];
                  return (
                    <button
                      key={p.key}
                      type="button"
                      data-prayer-toggle={p.key}
                      aria-pressed={done}
                      onClick={() => handleTogglePrayer(p.key)}
                      className="min-h-[56px] rounded-2xl border p-2 flex flex-col items-center justify-center gap-1 transition-all active:scale-95"
                      style={{
                        background: done ? theme.primary : theme.surfaceAlt,
                        borderColor: done ? theme.accent : theme.border,
                        color: done ? theme.bg : theme.text,
                      }}
                    >
                      <span className="text-xs font-black">{p.labelFa}</span>
                      <span className="text-[11px] font-bold opacity-90">{done ? '✓ خواندم' : 'ثبت'}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* دفترچه قضا + افزودن گروهی + نوار پیشرفت + واگرد */}
            <div className="rounded-2xl p-3.5 border space-y-3" style={{ background: theme.surface, borderColor: theme.border }}>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-black text-app">📒 مدیریت نماز و روزه قضا</h3>
                  <p className="text-[11px] text-muted mt-0.5">
                    باقی‌مانده: {toFaDigits(dash.qazaRemainingTotal)} · اداشده: {toFaDigits(dash.qazaCompletedTotal)}
                  </p>
                </div>
                {totalQazaTracked > 0 && (
                  <span className="text-xs font-black" style={{ color: theme.accent }}>
                    {toFaDigits(qazaProgressPct)}٪ جبران
                  </span>
                )}
              </div>

              {totalQazaTracked > 0 && (
                <div className="h-2 w-full rounded-full overflow-hidden bg-white/10">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${qazaProgressPct}%`, background: `linear-gradient(90deg, ${theme.primary}, #FBBF24)` }}
                  />
                </div>
              )}

              {/* افزودن سریع گروهی برای کاربرانی که چند ماه یا سال قضا دارند */}
              <div className="grid grid-cols-3 gap-1.5" data-qaza-bulk-bar="true">
                {[
                  { days: 1, label: '+۱ روز کامل' },
                  { days: 30, label: '+۱ ماه کامل' },
                  { days: 365, label: '+۱ سال کامل' },
                ].map((b) => (
                  <button
                    key={b.days}
                    type="button"
                    data-qaza-bulk-days={String(b.days)}
                    onClick={() => handleBulkAdd(b.days, b.label)}
                    className="min-h-[36px] px-2 py-1.5 rounded-xl border text-[11px] font-black active:scale-95"
                    style={{ background: theme.surfaceAlt, borderColor: theme.border, color: theme.text }}
                  >
                    {b.label}
                  </button>
                ))}
              </div>

              {undoSnapshot && (
                <div
                  data-qaza-undo-banner="true"
                  className="rounded-xl px-3 py-2 border flex items-center justify-between gap-2 text-[11px]"
                  style={{
                    background: 'rgba(251, 191, 36, 0.14)',
                    borderColor: 'rgba(251, 191, 36, 0.4)',
                    color: '#FEF08A',
                  }}
                >
                  <span className="font-bold truncate">{undoSnapshot.labelFa}</span>
                  <button
                    type="button"
                    data-qaza-undo-btn="true"
                    onClick={handleUndoQaza}
                    className="px-2.5 py-1 rounded-lg bg-amber-300 text-[#041512] font-black flex items-center gap-1 shrink-0 active:scale-95"
                  >
                    <Undo2 size={12} />
                    <span>واگرد</span>
                  </button>
                </div>
              )}

              <div className="space-y-2">
                {QAZA_ROWS.map((row) => {
                  const val = qaza[row.key];
                  const isEditing = editingQazaKey === row.key;
                  return (
                    <div
                      key={row.key}
                      data-qaza-row={row.key}
                      className="rounded-2xl px-3 py-2.5 border flex items-center justify-between gap-2"
                      style={{ background: theme.surfaceAlt, borderColor: theme.border }}
                    >
                      <span className="text-xs font-bold text-app min-w-0 truncate">{row.labelFa}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          data-qaza-done={row.key}
                          disabled={val <= 0}
                          onClick={() => handleQazaDelta(row.key, -1)}
                          className="min-h-[34px] px-2.5 py-1 rounded-full border text-[11px] font-black disabled:opacity-35 active:scale-95"
                          style={{
                            background: 'rgba(16, 185, 129, 0.18)',
                            borderColor: 'rgba(52, 211, 153, 0.45)',
                            color: '#6EE7B7',
                          }}
                        >
                          ۱ ادا شد ✓
                        </button>

                        {isEditing ? (
                          <input
                            type="number"
                            min={0}
                            autoFocus
                            value={editingQazaVal}
                            onChange={(e) => setEditingQazaVal(e.target.value)}
                            onBlur={handleCommitDirectQaza}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleCommitDirectQaza();
                            }}
                            className="w-14 px-1.5 py-1 rounded-lg border text-center text-xs font-black bg-black/30 text-white"
                            style={{ borderColor: theme.primary }}
                          />
                        ) : (
                          <button
                            type="button"
                            title="لمس برای ورود مستقیم عدد"
                            onClick={() => {
                              setEditingQazaKey(row.key);
                              setEditingQazaVal(String(val));
                            }}
                            className="min-w-[34px] px-1.5 py-1 rounded-lg text-center text-xs font-black text-app tabular-nums hover:bg-white/10"
                          >
                            {toFaDigits(val)}
                          </button>
                        )}

                        <button
                          type="button"
                          aria-label={`افزودن به ${row.labelFa}`}
                          onClick={() => handleQazaDelta(row.key, 1)}
                          className="w-8 h-8 rounded-full border flex items-center justify-center text-app active:scale-90"
                          style={{ background: theme.surface, borderColor: theme.border }}
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="text-[11px] text-muted text-center">
                نکته: برای ورود عدد دلخواه، کافی است روی عدد هر ردیف بزنید.
              </p>
            </div>
          </div>
        )}

        {/* === تب ۳: خلوت خشوع (تایمر زنده + انتخاب مدت و نیت + ثبت خودکار) === */}
        {tab === 'khushu_focus' && (
          <div
            data-analytics-view="khushu_focus"
            className="rounded-3xl p-5 border text-center space-y-4"
            style={{ background: theme.surface, borderColor: theme.border }}
          >
            {/* انتخاب مدت دلخواه */}
            <div className="grid grid-cols-4 gap-1.5">
              {KHUSHU_DURATIONS.map((m) => {
                const active = khushuMinutes === m;
                return (
                  <button
                    key={m}
                    type="button"
                    data-khushu-duration={String(m)}
                    onClick={() => handleSelectKhushuDuration(m)}
                    className="min-h-[36px] rounded-xl border text-xs font-black active:scale-95"
                    style={{
                      background: active ? theme.primary : theme.surfaceAlt,
                      borderColor: active ? theme.accent : theme.border,
                      color: active ? theme.bg : theme.text,
                    }}
                  >
                    {toFaDigits(m)} دقیقه
                  </button>
                );
              })}
            </div>

            {/* انتخاب نیت خلوت */}
            <div className="flex flex-wrap justify-center gap-1.5">
              {KHUSHU_INTENTIONS.map((intent) => {
                const active = khushuIntention === intent;
                return (
                  <button
                    key={intent}
                    type="button"
                    onClick={() => setKhushuIntention(intent)}
                    className="px-3 py-1 rounded-full border text-[11px] font-bold active:scale-95"
                    style={{
                      background: active ? `color-mix(in srgb, ${theme.primary} 22%, transparent)` : 'transparent',
                      borderColor: active ? theme.accent : theme.border,
                      color: active ? theme.accent : theme.textMuted,
                    }}
                  >
                    {intent}
                  </button>
                );
              })}
            </div>

            {/* حلقه نورانی زنده تایمر */}
            <div className="relative w-36 h-36 mx-auto flex items-center justify-center">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 128 128">
                <circle cx="64" cy="64" r={ringR} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="7" />
                <circle
                  cx="64"
                  cy="64"
                  r={ringR}
                  fill="none"
                  stroke={theme.accent}
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={ringC}
                  strokeDashoffset={ringDashOffset}
                  className="transition-all duration-700"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <Clock size={16} color={theme.accent} className={focusRunning ? 'animate-pulse mb-1' : 'mb-1'} />
                <span className="text-2xl font-black text-app tabular-nums" dir="ltr" data-khushu-clock="true">
                  {focusMinStr}:{focusSecStr}
                </span>
                <span className="text-[11px] text-muted mt-0.5">
                  {focusRunning ? 'نفس عمیق و آرام...' : khushuIntention}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                data-khushu-start-btn="true"
                onClick={() => {
                  setKhushuNotice(null);
                  setFocusRunning((r) => !r);
                }}
                className="min-h-[44px] px-5 py-2.5 rounded-2xl text-xs font-black flex items-center gap-1.5 shadow-lg active:scale-95"
                style={{ background: theme.primary, color: theme.bg }}
              >
                {focusRunning ? <Pause size={15} /> : <Play size={15} />}
                <span>{focusRunning ? 'مکث خلوت' : `شروع خلوت ${toFaDigits(khushuMinutes)} دقیقه‌ای`}</span>
              </button>

              {focusSecLeft < khushuMinutes * 60 && (
                <button
                  type="button"
                  data-khushu-finish-btn="true"
                  onClick={handleCompleteKhushuNow}
                  className="min-h-[44px] px-3.5 py-2.5 rounded-2xl border text-xs font-black active:scale-95"
                  style={{
                    background: 'rgba(16, 185, 129, 0.16)',
                    borderColor: 'rgba(52, 211, 153, 0.45)',
                    color: '#A7F3D0',
                  }}
                >
                  ثبت پایان
                </button>
              )}

              <button
                type="button"
                aria-label="بازنشانی"
                onClick={() => {
                  setFocusRunning(false);
                  setFocusSecLeft(khushuMinutes * 60);
                  setKhushuNotice(null);
                }}
                className="min-h-[44px] w-11 rounded-2xl border flex items-center justify-center text-muted active:scale-95"
                style={{ background: theme.surfaceAlt, borderColor: theme.border }}
              >
                <RotateCcw size={15} />
              </button>
            </div>

            {khushuNotice && (
              <p className="text-xs font-black text-emerald-300">{khushuNotice}</p>
            )}

            <p className="text-[11px] text-muted pt-1 border-t" style={{ borderColor: theme.border }}>
              مجموع خلوت‌های ثبت‌شده شما: {toFaDigits(dash.totalKhushuSessions)} جلسه ({toFaDigits(dash.totalKhushuMinutes)} دقیقه)
            </p>
          </div>
        )}

        {/* === تب ۴: ختم و نشان‌های پویا (با نوار پیشرفت واقعی) === */}
        {tab === 'badges_khatm' && (
          <div className="space-y-3" data-analytics-view="badges_khatm">
            {/* خلاصه مسیر رمضان، ذکر و خلوت */}
            <div
              className="rounded-2xl p-3.5 border grid grid-cols-3 gap-2 text-center"
              style={{
                background: `linear-gradient(145deg, color-mix(in srgb, ${theme.primary} 14%, transparent), ${theme.surface})`,
                borderColor: theme.border,
              }}
            >
              <div>
                <BookOpen size={15} color={theme.accent} className="mx-auto mb-1" />
                <strong className="text-sm font-black text-app block">{toFaDigits(dash.litLanternsCount)} / ۳۰</strong>
                <span className="text-[11px] text-muted">فانوس رمضان</span>
              </div>
              <div>
                <Sparkles size={15} color="#FBBF24" className="mx-auto mb-1" />
                <strong className="text-sm font-black text-app block">{toFaDigits(dash.todayDhikr)}</strong>
                <span className="text-[11px] text-muted">ذکر امروز</span>
              </div>
              <div>
                <Award size={15} color="#34D399" className="mx-auto mb-1" />
                <strong className="text-sm font-black text-app block">
                  {toFaDigits(dash.badges.filter((b) => b.unlocked).length)} / {toFaDigits(dash.badges.length)}
                </strong>
                <span className="text-[11px] text-muted">نشان کسب‌شده</span>
              </div>
            </div>

            {/* لیست نشان‌های واقعی با وضعیت باز/قفل و پیشرفت */}
            <div className="space-y-2">
              {dash.badges.map((b) => (
                <div
                  key={b.id}
                  data-badge-id={b.id}
                  data-badge-unlocked={b.unlocked ? 'true' : 'false'}
                  className="rounded-2xl p-3.5 border space-y-2"
                  style={{
                    background: b.unlocked
                      ? `linear-gradient(145deg, color-mix(in srgb, ${theme.primary} 16%, transparent), ${theme.surface})`
                      : theme.surface,
                    borderColor: b.unlocked ? 'rgba(251, 191, 36, 0.45)' : theme.border,
                    opacity: b.unlocked ? 1 : 0.85,
                  }}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        className="w-9 h-9 rounded-xl flex items-center justify-center text-base shrink-0"
                        style={{
                          background: b.unlocked ? 'rgba(251, 191, 36, 0.18)' : theme.surfaceAlt,
                        }}
                      >
                        {b.emoji}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-black text-app">{b.titleFa}</p>
                        <p className="text-[11px] text-muted mt-0.5 leading-relaxed">{b.descFa}</p>
                      </div>
                    </div>
                    <span
                      className="px-2 py-0.5 rounded-full text-[11px] font-black shrink-0 flex items-center gap-1"
                      style={{
                        background: b.unlocked ? 'rgba(16, 185, 129, 0.2)' : theme.surfaceAlt,
                        color: b.unlocked ? '#6EE7B7' : theme.textMuted,
                      }}
                    >
                      {b.unlocked ? (
                        <>
                          <CheckCircle2 size={11} />
                          <span>کسب شد</span>
                        </>
                      ) : (
                        <span>
                          {toFaDigits(b.current)}/{toFaDigits(b.target)}
                        </span>
                      )}
                    </span>
                  </div>

                  {!b.unlocked && (
                    <div className="h-1.5 w-full rounded-full overflow-hidden bg-white/10">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${b.progressPct}%`, background: theme.primary }}
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}