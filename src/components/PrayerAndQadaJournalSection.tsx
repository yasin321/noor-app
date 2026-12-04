import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Flame,
  Minus,
  Moon,
  Plus,
  Shield,
  Sparkles,
} from 'lucide-react';
import { useTheme } from '@/hooks/useTheme';
import { useI18n } from '@/i18n';
import { toFaDigits } from '@/lib/jalali';
import {
  PRAYER_JOURNAL_KEYS,
  addBulkQadaDays,
  adjustQadaFasting,
  adjustQadaPrayer,
  calculateProtectedStreak,
  countCompletedPrayers,
  cyclePrayerMark,
  getJournalDateKey,
  getLast7DaysSummary,
  getTotalRemainingQadaPrayers,
  loadPrayerJournal,
  setExcusedModeForToday,
  syncExcusedModeIfActive,
  type JournalPrayerKey,
  type PrayerJournalState,
} from '@/lib/prayerJournalStore';

const PRAYER_META: Record<JournalPrayerKey, { fa: string; en: string }> = {
  fajr: { fa: 'صبح', en: 'Fajr' },
  dhuhr: { fa: 'ظهر', en: 'Dhuhr' },
  asr: { fa: 'عصر', en: 'Asr' },
  maghrib: { fa: 'مغرب', en: 'Maghrib' },
  isha: { fa: 'عشا', en: 'Isha' },
};

export function PrayerAndQadaJournalSection() {
  const { theme } = useTheme();
  const { lang, dir } = useI18n();
  const isFa = lang === 'fa';
  const todayKey = getJournalDateKey();

  const [journal, setJournal] = useState<PrayerJournalState>(() =>
    syncExcusedModeIfActive(loadPrayerJournal(), todayKey)
  );
  const [qadaOpen, setQadaOpen] = useState(false);
  const [miniToast, setMiniToast] = useState<string | null>(null);

  useEffect(() => {
    const refresh = () => setJournal(loadPrayerJournal());
    window.addEventListener('noor-prayer-journal-updated', refresh);
    return () => window.removeEventListener('noor-prayer-journal-updated', refresh);
  }, []);

  const flashToast = (msg: string) => {
    setMiniToast(msg);
    window.setTimeout(() => setMiniToast((prev) => (prev === msg ? null : prev)), 2200);
  };

  const todayLog = journal.days[todayKey];
  const todayDoneCount = countCompletedPrayers(todayLog);
  const isTodayExcused = Boolean(todayLog?.excused || journal.excusedModeActive);
  const streakInfo = useMemo(
    () => calculateProtectedStreak(journal, todayKey),
    [journal, todayKey]
  );
  const last7Days = useMemo(
    () => getLast7DaysSummary(journal, todayKey),
    [journal, todayKey]
  );
  const totalQadaPrayers = getTotalRemainingQadaPrayers(journal);

  const fmt = (n: number) => (isFa ? toFaDigits(String(n)) : String(n));

  const handleTogglePrayer = (key: JournalPrayerKey) => {
    if (isTodayExcused) return;
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(15);
      } catch {
        // ignore
      }
    }
    const next = cyclePrayerMark(journal, todayKey, key);
    setJournal(next);
    if (countCompletedPrayers(next.days[todayKey]) === 5) {
      flashToast(isFa ? '✨ آفرین! هر ۵ نماز امروز کامل ثبت شد' : '✨ Mashallah! All 5 prayers logged today');
    }
  };

  const handleToggleExcused = () => {
    const nextActive = !isTodayExcused;
    const next = setExcusedModeForToday(journal, nextActive, todayKey);
    setJournal(next);
    flashToast(
      nextActive
        ? isFa
          ? '🌙 حالت عذر شرعی روشن شد · رکورد شما محفوظ می‌ماند'
          : '🌙 Excused Mode enabled · Your streak stays safe'
        : isFa
        ? '☀️ حالت عذر شرعی خاموش شد · ثبت نمازهای روزانه فعال است'
        : '☀️ Excused Mode off · Daily prayer logging active'
    );
  };

  return (
    <div dir={dir} className="space-y-3">
      {/* کارت اصلی دفترچه نماز امروز + رکورد محفوظ + حالت عذر شرعی */}
      <div
        className="rounded-3xl p-3.5 border space-y-3"
        style={{
          background: isTodayExcused
            ? `linear-gradient(145deg, ${theme.card} 0%, rgba(244, 114, 182, 0.14) 100%)`
            : `linear-gradient(145deg, ${theme.card} 0%, color-mix(in srgb, ${theme.primary} 12%, ${theme.card}) 100%)`,
          borderColor: isTodayExcused ? '#F472B6' : theme.border,
        }}
      >
        {/* ردیف بالا: عنوان + بج رکورد امن */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="min-w-0">
            <h3 className="text-xs font-black flex items-center gap-1.5" style={{ color: theme.text }}>
              <Sparkles size={13} color={isTodayExcused ? '#F472B6' : theme.accent} />
              <span>{isFa ? 'دفترچه نماز امروز' : "Today's Prayer Journal"}</span>
            </h3>
            <p className="text-[10px] font-medium opacity-75 mt-0.5" style={{ color: theme.text }}>
              {isTodayExcused
                ? isFa
                  ? 'حالت عذر شرعی فعال · رکورد شما بدون توقف محفوظ است'
                  : 'Excused Mode active · Streak safely protected'
                : isFa
                ? `${fmt(todayDoneCount)} از ۵ نماز ثبت شده (لمس ۱: اول وقت · لمس ۲: ادا شد)`
                : `${fmt(todayDoneCount)} of 5 logged (Tap 1: On-time · Tap 2: Done)`}
            </p>
          </div>

          <span
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-black border shrink-0"
            style={{
              background: 'rgba(251, 191, 36, 0.14)',
              borderColor: 'rgba(251, 191, 36, 0.45)',
              color: '#FBBF24',
            }}
          >
            <Flame size={12} />
            <span>
              {isFa ? `${fmt(streakInfo.streakDays)} روز رکورد` : `${fmt(streakInfo.streakDays)}d streak`}
            </span>
          </span>
        </div>

        {/* سوییچ محترمانه حالت عذر شرعی (ویژه حفظ رکورد بانوان و ایام معذوریت) */}
        <div
          className="rounded-2xl px-3 py-2.5 border flex items-center justify-between gap-2"
          style={{
            background: isTodayExcused ? 'rgba(244, 114, 182, 0.12)' : theme.bg,
            borderColor: isTodayExcused ? 'rgba(244, 114, 182, 0.5)' : theme.border,
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Shield size={15} color={isTodayExcused ? '#F472B6' : theme.primary} className="shrink-0" />
            <div className="min-w-0">
              <div className="text-[11px] font-black truncate" style={{ color: theme.text }}>
                {isFa ? 'حالت عذر شرعی (توقف بدون شکستن رکورد)' : 'Excused Mode (Pause Without Losing Streak)'}
              </div>
              <div className="text-[9.5px] font-medium opacity-75 truncate" style={{ color: theme.text }}>
                {isFa
                  ? 'در ایام عذر شرعی، زنجیرهٔ عبادت شما محفوظ می‌ماند'
                  : 'Protects your worship streak gently during excused days'}
              </div>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={isTodayExcused}
            onClick={handleToggleExcused}
            className="w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 flex items-center"
            style={{
              background: isTodayExcused ? '#EC4899' : 'rgba(148, 163, 184, 0.35)',
              justifyContent: isTodayExcused ? 'flex-end' : 'flex-start',
            }}
          >
            <span className="w-5 h-5 rounded-full bg-white shadow-sm block" />
          </button>
        </div>

        {/* بدنه نمازهای ۵گانه یا پیام آرام حالت عذر شرعی */}
        {isTodayExcused ? (
          <div
            className="rounded-2xl p-3 border text-center space-y-2.5"
            style={{
              background: 'rgba(244, 114, 182, 0.08)',
              borderColor: 'rgba(244, 114, 182, 0.32)',
            }}
          >
            <div className="text-xs font-extrabold" style={{ color: theme.text }}>
              <Moon size={14} className="inline mx-1" color="#F472B6" />
              {isFa
                ? 'رکورد شما امن و محفوظ است؛ ذکر و دعا همچنان در آرامش ادامه دارد.'
                : 'Your streak is safely preserved; dhikr and dua remain always open.'}
            </div>
            <button
              type="button"
              onClick={() => {
                setJournal(adjustQadaFasting(journal, 1));
                setQadaOpen(true);
                flashToast(isFa ? '📅 +۱ روزه قضا به دفترچه اضافه شد' : '📅 +1 Qada fast added to your ledger');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-black border transition-transform active:scale-95"
              style={{
                background: 'rgba(244, 114, 182, 0.16)',
                borderColor: '#F472B6',
                color: theme.text,
              }}
            >
              <Plus size={12} />
              <span>{isFa ? 'ثبت ۱ روزه قضا برای امروز (ماه رمضان)' : 'Log +1 Qada Fast for Today'}</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-5 gap-1.5">
            {PRAYER_JOURNAL_KEYS.map((key) => {
              const mark = todayLog?.prayers[key] ?? 'none';
              const isOntime = mark === 'ontime';
              const isLate = mark === 'late';
              const active = isOntime || isLate;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleTogglePrayer(key)}
                  className="rounded-2xl py-2.5 px-1 border flex flex-col items-center justify-center gap-1 transition-transform active:scale-95"
                  style={{
                    background: isOntime
                      ? 'rgba(52, 211, 153, 0.18)'
                      : isLate
                      ? 'rgba(251, 191, 36, 0.16)'
                      : theme.bg,
                    borderColor: isOntime ? '#34D399' : isLate ? '#FBBF24' : theme.border,
                    color: theme.text,
                  }}
                >
                  <span
                    className="w-6 h-6 rounded-full flex items-center justify-center border text-[10px] font-black"
                    style={{
                      background: isOntime
                        ? '#10B981'
                        : isLate
                        ? '#F59E0B'
                        : 'transparent',
                      borderColor: active ? 'transparent' : theme.border,
                      color: active ? '#041418' : theme.text,
                    }}
                  >
                    {active ? <Check size={13} strokeWidth={3} /> : '○'}
                  </span>
                  <span className="text-[10.5px] font-black">
                    {isFa ? PRAYER_META[key].fa : PRAYER_META[key].en}
                  </span>
                  <span className="text-[8.5px] font-bold opacity-75">
                    {isOntime
                      ? isFa
                        ? 'اول وقت'
                        : 'On time'
                      : isLate
                      ? isFa
                        ? 'ادا شد'
                        : 'Done'
                      : '—'}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* نوار ۷ روز اخیر */}
        <div className="flex items-center justify-between gap-2 pt-1 border-t" style={{ borderColor: theme.border }}>
          <span className="text-[10px] font-bold opacity-75" style={{ color: theme.text }}>
            {isFa ? 'روند ۷ روز اخیر:' : 'Last 7 days:'}
          </span>
          <div className="flex items-center gap-1.5">
            {last7Days.map((d) => {
              const bg = d.excused
                ? '#F472B6'
                : d.completedCount === 5
                ? '#34D399'
                : d.completedCount > 0
                ? '#FBBF24'
                : 'rgba(148, 163, 184, 0.28)';
              return (
                <span
                  key={d.dateKey}
                  title={`${d.dateKey}: ${d.excused ? 'Excused' : `${d.completedCount}/5`}`}
                  className="w-5 h-5 rounded-lg flex items-center justify-center text-[9px] font-black border"
                  style={{
                    background: bg,
                    borderColor: d.isToday ? theme.accent : 'transparent',
                    color: d.excused || d.completedCount > 0 ? '#041418' : theme.text,
                  }}
                >
                  {d.excused ? '🌙' : d.completedCount === 5 ? '✓' : d.completedCount > 0 ? fmt(d.completedCount) : '·'}
                </span>
              );
            })}
          </div>
        </div>
      </div>

      {/* دفترچه آکاردئونی قضای روزه و نمازهای پنج‌گانه */}
      <div
        className="rounded-3xl border overflow-hidden"
        style={{ background: theme.card, borderColor: theme.border }}
      >
        <button
          type="button"
          onClick={() => setQadaOpen((v) => !v)}
          className="w-full px-3.5 py-3 flex items-center justify-between gap-2 text-right transition-colors"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-base" aria-hidden="true">📒</span>
            <div className="min-w-0">
              <div className="text-xs font-black truncate" style={{ color: theme.text }}>
                {isFa ? 'دفترچه قضای روزه و نماز' : 'Qada Fasting & Prayer Ledger'}
              </div>
              <div className="text-[10px] font-semibold opacity-75 truncate" style={{ color: theme.text }}>
                {isFa
                  ? `روزه باقی‌مانده: ${fmt(journal.qada.fastingDays)} روز · نماز قضا: ${fmt(totalQadaPrayers)} نوبت`
                  : `Fasts left: ${fmt(journal.qada.fastingDays)} · Qada prayers: ${fmt(totalQadaPrayers)}`}
              </div>
            </div>
          </div>
          {qadaOpen ? (
            <ChevronUp size={16} color={theme.text} />
          ) : (
            <ChevronDown size={16} color={theme.text} />
          )}
        </button>

        {qadaOpen && (
          <div className="px-3.5 pb-3.5 pt-1 space-y-3 border-t" style={{ borderColor: theme.border }}>
            {/* بخش ۱: قضای روزه */}
            <div
              className="rounded-2xl p-3 border flex items-center justify-between gap-2"
              style={{ background: theme.bg, borderColor: theme.border }}
            >
              <div>
                <div className="text-xs font-black" style={{ color: theme.text }}>
                  {isFa ? '🌙 قضای روزه' : '🌙 Qada Fasts'}
                </div>
                <div className="text-[10px] font-semibold opacity-75" style={{ color: theme.text }}>
                  {isFa
                    ? `ادا شده تا امروز: ${fmt(journal.qada.completedFastingDays)} روز`
                    : `Completed so far: ${fmt(journal.qada.completedFastingDays)} days`}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label={isFa ? 'یک روزه قضا ادا شد' : 'Complete 1 Qada fast'}
                  onClick={() => {
                    if (journal.qada.fastingDays === 0) return;
                    setJournal(adjustQadaFasting(journal, -1));
                    flashToast(isFa ? '🎉 قبول باشد! ۱ روزه قضا کم شد' : '🎉 Accepted! 1 Qada fast completed');
                  }}
                  className="w-8 h-8 rounded-xl border flex items-center justify-center transition-transform active:scale-95"
                  style={{
                    background: 'rgba(52, 211, 153, 0.16)',
                    borderColor: '#34D399',
                    color: '#34D399',
                    opacity: journal.qada.fastingDays === 0 ? 0.4 : 1,
                  }}
                >
                  <Minus size={14} />
                </button>
                <span className="min-w-[2.2rem] text-center text-sm font-black tabular-nums" style={{ color: theme.text }}>
                  {fmt(journal.qada.fastingDays)}
                </span>
                <button
                  type="button"
                  aria-label={isFa ? 'افزودن یک روزه قضا' : 'Add 1 Qada fast'}
                  onClick={() => setJournal(adjustQadaFasting(journal, 1))}
                  className="w-8 h-8 rounded-xl border flex items-center justify-center transition-transform active:scale-95"
                  style={{ background: theme.card, borderColor: theme.border, color: theme.text }}
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>

            {/* بخش ۲: قضای نمازهای پنج‌گانه */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[11px] font-black" style={{ color: theme.text }}>
                  {isFa
                    ? `🕌 قضای نمازها (ادا شده: ${fmt(journal.qada.completedPrayersTotal)})`
                    : `🕌 Qada Prayers (Done: ${fmt(journal.qada.completedPrayersTotal)})`}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setJournal(addBulkQadaDays(journal, 30));
                      flashToast(isFa ? '۱ ماه (۳۰ روز) به قضای ۵ نماز اضافه شد' : 'Added 1 month (30 days) of Qada prayers');
                    }}
                    className="px-2 py-1 rounded-lg border text-[9.5px] font-black transition-transform active:scale-95"
                    style={{ background: theme.bg, borderColor: theme.border, color: theme.primary }}
                  >
                    {isFa ? '+۱ ماه' : '+1 mo'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setJournal(addBulkQadaDays(journal, 365));
                      flashToast(isFa ? '۱ سال (۳۶۵ روز) به قضای ۵ نماز اضافه شد' : 'Added 1 year (365 days) of Qada prayers');
                    }}
                    className="px-2 py-1 rounded-lg border text-[9.5px] font-black transition-transform active:scale-95"
                    style={{ background: theme.bg, borderColor: theme.border, color: theme.accent }}
                  >
                    {isFa ? '+۱ سال' : '+1 yr'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-1.5">
                {PRAYER_JOURNAL_KEYS.map((key) => {
                  const remaining = journal.qada.prayers[key];
                  return (
                    <div
                      key={key}
                      className="rounded-xl px-3 py-2 border flex items-center justify-between gap-2"
                      style={{ background: theme.bg, borderColor: theme.border }}
                    >
                      <span className="text-xs font-extrabold" style={{ color: theme.text }}>
                        {isFa ? `نماز ${PRAYER_META[key].fa}` : PRAYER_META[key].en}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (remaining === 0) return;
                            setJournal(adjustQadaPrayer(journal, key, -1));
                            flashToast(
                              isFa
                                ? `✅ قبول باشد! ۱ نماز قضای ${PRAYER_META[key].fa} کم شد`
                                : `✅ Accepted! 1 ${PRAYER_META[key].en} Qada completed`
                            );
                          }}
                          className="w-7 h-7 rounded-lg border flex items-center justify-center transition-transform active:scale-95"
                          style={{
                            background: 'rgba(52, 211, 153, 0.16)',
                            borderColor: '#34D399',
                            color: '#34D399',
                            opacity: remaining === 0 ? 0.4 : 1,
                          }}
                        >
                          <Minus size={13} />
                        </button>
                        <span className="min-w-[2.4rem] text-center text-xs font-black tabular-nums" style={{ color: theme.text }}>
                          {fmt(remaining)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setJournal(adjustQadaPrayer(journal, key, 1))}
                          className="w-7 h-7 rounded-lg border flex items-center justify-center transition-transform active:scale-95"
                          style={{ background: theme.card, borderColor: theme.border, color: theme.text }}
                        >
                          <Plus size={13} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {miniToast && (
        <div
          className="text-center text-[11px] font-black py-1.5 px-3 rounded-xl"
          style={{ background: 'rgba(52, 211, 153, 0.16)', color: '#6EE7B7' }}
        >
          {miniToast}
        </div>
      )}
    </div>
  );
}