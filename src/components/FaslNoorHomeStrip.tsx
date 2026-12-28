import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Sparkles,
  X,
  Play,
  Square,
  Calendar,
  Sliders,
  ChevronLeft,
  CheckCircle2,
  BookOpen,
  ListMusic,
  BellRing,
  Eye,
  Flame,
  Moon,
  Share2,
  Gift,
} from 'lucide-react';
import { useTheme } from '@/hooks/useTheme';
import { HIJRI_OFFSET_CHANGED_EVENT } from '@/lib/hijriCalendar';
import { toFaDigits } from '@/lib/jalali';
import {
  getFaslNoorJourneyStatus,
  getDayOccasions,
  getDailyRecommendedDua,
  getRamadanDailyDua,
} from '@/data/shiaIranCalendarData';
import { loadFaslNoorConfig, setQuietRamadanDailyDuaNotif, FASL_NOOR_CHANGED_EVENT } from '@/lib/faslNoorStore';
import { rescheduleAll } from '@/lib/reminderService';
import { claimGlobalAudioChannel, releaseGlobalAudioChannel } from '@/lib/globalAudioBus';
import { shareRamadanStoryCard, shareNoorGiftInvite } from '@/lib/ramadanStoryCard';
import {
  getDailyHorizonAyah,
  loadFastingLog,
  toggleTodayFastingStatus,
  formatFastingDateKey,
  getFastingSummary,
  FASTING_LOG_CHANGED_EVENT,
  resolveRamadanPhaseContext,
  getJuzMicroAyahForDate,
  loadRamadanHabitStore,
  markRamadanHabit,
  getLitRamadanLanternDays,
  computeRamadanIftarSuhoorStatus,
  isPreIftarGoldenWindow,
  getRamadanPreviewPreset,
  setRamadanPreviewPreset,
  resolveRamadanPreviewDate,
  isRamadanPreviewUnlocked,
  RAMADAN_HABITS_CHANGED_EVENT,
  RAMADAN_PREVIEW_CHANGED_EVENT,
  type RamadanPreviewPreset,
} from '@/lib/ramadanCompanionStore';

interface Props {
  now: Date;
  times?: { fajr?: string; maghrib?: string };
  onOpenCalendar: () => void;
  onOpenFaslSettings: () => void;
  onOpenQuranPlaylist?: () => void;
  onOpenQuranSurah?: (surahNumber: number) => void;
  onOpenAdhanAlarms?: () => void;
  onStartDhikr?: (dhikrId: string, targetCount?: number) => void;
}

const PREVIEW_OPTIONS: Array<{ id: RamadanPreviewPreset; labelFa: string }> = [
  { id: 'live', labelFa: 'امروز (واقعی)' },
  { id: 'threshold_2d', labelFa: '۲ روز مانده' },
  { id: 'ramadan_day1', labelFa: 'روز ۱ رمضان' },
  { id: 'ramadan_day2', labelFa: 'روز ۲ رمضان' },
  { id: 'qadr_night21', labelFa: 'شب ۲۱ قدر' },
];

type SanctuaryTab = 'today' | 'lanterns' | 'prep';

export function FaslNoorHomeStrip({
  now,
  times,
  onOpenCalendar,
  onOpenFaslSettings,
  onOpenQuranPlaylist,
  onOpenQuranSurah,
  onOpenAdhanAlarms,
  onStartDhikr,
}: Props) {
  const { theme } = useTheme();
  const [cfg, setCfg] = useState(() => loadFaslNoorConfig());
  const [fastingLog, setFastingLog] = useState(() => loadFastingLog());
  const [habitStore, setHabitStore] = useState(() => loadRamadanHabitStore());
  const [previewPreset, setPreviewPreset] = useState<RamadanPreviewPreset>(() => getRamadanPreviewPreset());
  const [previewUnlocked, setPreviewUnlocked] = useState(() => isRamadanPreviewUnlocked());
  const [showPreviewBar, setShowPreviewBar] = useState(false);
  const [modalTab, setModalTab] = useState<SanctuaryTab>('today');
  const [, setTick] = useState(0);
  const [showModal, setShowModal] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const sync = () => {
      setCfg(loadFaslNoorConfig());
      setFastingLog(loadFastingLog());
      setHabitStore(loadRamadanHabitStore());
      setPreviewPreset(getRamadanPreviewPreset());
      setPreviewUnlocked(isRamadanPreviewUnlocked());
      setTick((v) => v + 1);
    };
    window.addEventListener(FASL_NOOR_CHANGED_EVENT, sync);
    window.addEventListener(HIJRI_OFFSET_CHANGED_EVENT, sync);
    window.addEventListener(FASTING_LOG_CHANGED_EVENT, sync);
    window.addEventListener(RAMADAN_HABITS_CHANGED_EVENT, sync);
    window.addEventListener(RAMADAN_PREVIEW_CHANGED_EVENT, sync);
    return () => {
      window.removeEventListener(FASL_NOOR_CHANGED_EVENT, sync);
      window.removeEventListener(HIJRI_OFFSET_CHANGED_EVENT, sync);
      window.removeEventListener(FASTING_LOG_CHANGED_EVENT, sync);
      window.removeEventListener(RAMADAN_HABITS_CHANGED_EVENT, sync);
      window.removeEventListener(RAMADAN_PREVIEW_CHANGED_EVENT, sync);
    };
  }, []);

  const stopAudio = () => {
    if (audioRef.current) {
      try {
        audioRef.current.pause();
        audioRef.current.src = '';
      } catch {}
      audioRef.current = null;
    }
    setIsPlayingAudio(false);
    releaseGlobalAudioChannel('ramadan_horizon_dua');
  };

  useEffect(() => () => stopAudio(), []);

  if (!cfg.showHomeStrip) return null;

  const effectiveDate = resolveRamadanPreviewDate(now, previewPreset);
  const phaseCtx = resolveRamadanPhaseContext(
    effectiveDate,
    undefined,
    previewPreset === 'live' ? times?.maghrib : undefined
  );
  const isGoldenIftar = (phaseCtx.phase === 'ramadan' || phaseCtx.phase === 'qadr') && isPreIftarGoldenWindow(now, times);
  const journey = getFaslNoorJourneyStatus(effectiveDate);
  const occasions = getDayOccasions(effectiveDate);
  const dailyDua = getDailyRecommendedDua(effectiveDate);
  const ramadanExactDua = phaseCtx.ramadanDay > 0 ? getRamadanDailyDua(phaseCtx.ramadanDay) : null;
  const dailyAyah = getDailyHorizonAyah(effectiveDate);
  const juzMicroAyah = getJuzMicroAyahForDate(effectiveDate);
  const iftarCountdown = computeRamadanIftarSuhoorStatus(now, times);

  const todayKey = formatFastingDateKey(effectiveDate);
  const isTodayFasted = fastingLog.days[todayKey] === 'fasted';
  const fastSummary = getFastingSummary(fastingLog);
  const todayHabits = habitStore.byDate[todayKey] || {};
  const isOneAyahDone = Boolean(todayHabits.readOneAyah);
  const litLanternDays = getLitRamadanLanternDays(fastingLog, habitStore);

  const toggleDuaAudio = () => {
    if (!dailyDua.audioUrl) return;
    if (isPlayingAudio) {
      stopAudio();
      return;
    }
    try {
      const el = new Audio(dailyDua.audioUrl);
      audioRef.current = el;
      el.onended = () => setIsPlayingAudio(false);
      el.onerror = () => setIsPlayingAudio(false);
      claimGlobalAudioChannel('ramadan_horizon_dua', () => stopAudio());
      setIsPlayingAudio(true);
      setHabitStore(markRamadanHabit('readDailyDua', true, effectiveDate, phaseCtx.ramadanDay || undefined));
      void el.play().catch(() => setIsPlayingAudio(false));
    } catch {
      setIsPlayingAudio(false);
    }
  };

  const categoryColor = (cat: string) => {
    if (cat === 'martyrdom') return { border: 'rgba(248, 113, 113, 0.45)', bg: 'rgba(127, 29, 29, 0.2)', text: '#FECACA' };
    if (cat === 'holiday') return { border: 'rgba(239, 68, 68, 0.45)', bg: 'rgba(239, 68, 68, 0.14)', text: '#FCA5A5' };
    if (cat === 'birth') return { border: 'rgba(52, 211, 153, 0.45)', bg: 'rgba(16, 185, 129, 0.14)', text: '#A7F3D0' };
    return { border: 'rgba(251, 191, 36, 0.4)', bg: 'rgba(251, 191, 36, 0.12)', text: '#FEF08A' };
  };

  const isInRamadan = phaseCtx.phase === 'ramadan' || phaseCtx.phase === 'qadr';
  const isThreshold = phaseCtx.phase === 'threshold';

  const cardBackground =
    phaseCtx.phase === 'qadr'
      ? 'radial-gradient(circle at 14% 16%, rgba(251, 191, 36, 0.24), transparent 52%), radial-gradient(circle at 86% 84%, rgba(99, 102, 241, 0.24), transparent 55%), linear-gradient(145deg, rgba(16, 20, 48, 0.96) 0%, rgba(7, 11, 26, 0.98) 100%)'
      : journey.isMourning
      ? 'radial-gradient(circle at 12% 18%, rgba(185, 28, 28, 0.22), transparent 55%), linear-gradient(145deg, rgba(36, 12, 16, 0.94) 0%, rgba(14, 7, 10, 0.97) 100%)'
      : isGoldenIftar
      ? 'radial-gradient(circle at 15% 15%, rgba(251, 146, 60, 0.3), transparent 55%), radial-gradient(circle at 85% 85%, rgba(168, 85, 247, 0.2), transparent 56%), linear-gradient(145deg, rgba(45, 24, 34, 0.96) 0%, rgba(16, 14, 24, 0.98) 100%)'
      : isInRamadan
      ? 'radial-gradient(circle at 12% 14%, rgba(251, 191, 36, 0.22), transparent 52%), radial-gradient(circle at 88% 86%, rgba(16, 185, 129, 0.22), transparent 56%), linear-gradient(145deg, rgba(9, 44, 36, 0.96) 0%, rgba(4, 19, 16, 0.98) 100%)'
      : isThreshold
      ? 'radial-gradient(circle at 14% 18%, rgba(245, 158, 11, 0.24), transparent 52%), radial-gradient(circle at 86% 80%, rgba(16, 185, 129, 0.22), transparent 54%), linear-gradient(145deg, rgba(20, 44, 34, 0.95) 0%, rgba(7, 21, 17, 0.98) 100%)'
      : 'radial-gradient(circle at 10% 18%, rgba(251, 191, 36, 0.16), transparent 52%), radial-gradient(circle at 88% 82%, rgba(16, 185, 129, 0.18), transparent 55%), linear-gradient(145deg, rgba(8, 40, 32, 0.94) 0%, rgba(4, 18, 15, 0.98) 100%)';

  const cardBorderColor =
    phaseCtx.phase === 'qadr'
      ? 'rgba(251, 191, 36, 0.48)'
      : journey.isMourning
      ? 'rgba(248, 113, 113, 0.34)'
      : isInRamadan || isThreshold
      ? 'rgba(251, 191, 36, 0.4)'
      : 'rgba(251, 191, 36, 0.26)';

  const phaseEyebrow =
    phaseCtx.phase === 'qadr'
      ? 'لیالی پرفضیلت قدر · احیا و تقدیر'
      : phaseCtx.phase === 'ramadan'
      ? `میهمانی خدا · ${phaseCtx.decadeLabelFa}`
      : isThreshold
      ? 'آستانه رؤیت هلال · آمادگی نهایی'
      : 'افق استقبال از رمضان';

  const horizonHeadline =
    phaseCtx.phase === 'qadr'
      ? `شب ${toFaDigits(phaseCtx.ramadanDay)} رمضان · شب قدر (خیرٌ مِن ألفِ شَهر)`
      : phaseCtx.phase === 'ramadan'
      ? `روز ${toFaDigits(phaseCtx.ramadanDay)} ماه مبارک رمضان · جزء ${toFaDigits(phaseCtx.ramadanDay)}`
      : isThreshold
      ? `تنها ${toFaDigits(phaseCtx.daysUntilRamadan)} روز تا حلول ماه مبارک رمضان`
      : phaseCtx.daysUntilRamadan > 0
      ? `${toFaDigits(phaseCtx.daysUntilRamadan)} روز تا ضیافت ماه مبارک رمضان`
      : journey.titleFa;

  const horizonSubline =
    phaseCtx.phase === 'qadr'
      ? 'سوره قدر، دعای جوشن کبیر و ۱۰۰ استغفار آرام در دل شب'
      : phaseCtx.phase === 'ramadan'
      ? `دعای اختصاصی روز ${toFaDigits(phaseCtx.ramadanDay)} · فقط ۱ آیه از جزء امروز`
      : isThreshold
      ? 'کوک سحر و افطار، ذخیره آفلاین سوره‌ها و پلی‌لیست قرآن'
      : `ایستگاه امروز: ${journey.hijriFormattedFa} · تمرین روزانه با ۱ آیه نور`;

  const horizonBadgeLabel =
    phaseCtx.phase === 'qadr'
      ? '🌌 شب قدر'
      : phaseCtx.phase === 'ramadan'
      ? `دعای روز ${toFaDigits(phaseCtx.ramadanDay)}`
      : phaseCtx.daysUntilRamadan > 0
      ? `${toFaDigits(phaseCtx.daysUntilRamadan)} روز تا رمضان`
      : journey.badgeFa;

  const openSanctuary = (tab: SanctuaryTab = 'today') => {
    setModalTab(tab);
    setShowModal(true);
  };

  const handleOpenPlaylist = () => {
    setHabitStore(markRamadanHabit('listenedPlaylist', true, effectiveDate, phaseCtx.ramadanDay || undefined));
    setShowModal(false);
    stopAudio();
    if (onOpenQuranPlaylist) onOpenQuranPlaylist();
    else onOpenFaslSettings();
  };

  const handleOpenSurah = (surahNum: number) => {
    setHabitStore(markRamadanHabit('readOneAyah', true, effectiveDate, phaseCtx.ramadanDay || undefined));
    setShowModal(false);
    stopAudio();
    if (onOpenQuranSurah) onOpenQuranSurah(surahNum);
    else onOpenCalendar();
  };

  const handleOpenAlarms = () => {
    setShowModal(false);
    stopAudio();
    if (onOpenAdhanAlarms) onOpenAdhanAlarms();
    else onOpenFaslSettings();
  };

  const handleLaunchQadrOrDailyDhikr = () => {
    setShowModal(false);
    stopAudio();
    if (onStartDhikr) {
      onStartDhikr(phaseCtx.phase === 'qadr' ? 'astaghfirullah' : 'salawat', 100);
    }
  };

  const showPreviewControls = previewUnlocked || previewPreset !== 'live';

  return (
    <>
      {/* کارت فلگشیپ ۲۰۲۶ رمضان: ۳ لایه آرام، گوشه‌های هم‌مرکز ۲۴/۱۶/۱۲، کف فونت ۱۱px */}
      <section
        data-ramadan-horizon-card="true"
        data-ramadan-phase={phaseCtx.phase}
        aria-label="افق استقبال از ماه مبارک رمضان"
        className="w-full rounded-3xl border p-4 text-right relative overflow-hidden shadow-lg space-y-3"
        style={{
          background: cardBackground,
          borderColor: cardBorderColor,
        }}
      >
        {/* هلال و فانوس مینیمال در پس‌زمینه */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute -left-2 -top-2 w-24 h-24 opacity-20"
          viewBox="0 0 96 96"
          fill="none"
        >
          <path
            d="M54 14C37 16 24 30 24 48C24 66 38 80 56 80C64 80 71 77 77 72C68 74 58 70 52 62C46 54 45 43 49 33C52 26 57 20 64 16C61 15 57 14 54 14Z"
            fill="#FBBF24"
          />
          <circle cx="72" cy="28" r="2.2" fill="#FEF08A" />
          <circle cx="64" cy="40" r="1.4" fill="#A7F3D0" />
        </svg>

        {previewPreset !== 'live' && (
          <div className="relative z-10 flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-amber-400/15 border border-amber-300/35 text-[11px]">
            <span className="font-black text-amber-200 flex items-center gap-1 min-w-0 truncate">
              <Eye size={12} className="shrink-0" />
              <span className="truncate">پیش‌نمایش: {PREVIEW_OPTIONS.find((o) => o.id === previewPreset)?.labelFa}</span>
            </span>
            <button
              type="button"
              onClick={() => setPreviewPreset(setRamadanPreviewPreset('live'))}
              className="font-black text-emerald-200 underline shrink-0"
            >
              امروز
            </button>
          </div>
        )}

        {/* لایه ۱ و ۲: هدر + باکس مصحفی تمیز (بدون دکمه تو در تو) */}
        <button
          type="button"
          data-fasl-noor-strip="true"
          onClick={() => openSanctuary('today')}
          className="relative z-10 w-full text-right space-y-2.5 transition-opacity active:opacity-90"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-sm leading-none" aria-hidden="true">{journey.moonEmoji}</span>
                <span className="text-[11px] font-black tracking-wide truncate" style={{ color: '#FDE68A' }}>
                  {phaseEyebrow}
                </span>
              </div>
              <h3 className="text-[13.5px] font-black text-white mt-0.5 leading-snug">
                {horizonHeadline}
              </h3>
              <p className="text-[11px] mt-0.5 leading-relaxed" style={{ color: 'rgba(167, 243, 208, 0.85)' }}>
                {horizonSubline}
              </p>
            </div>
            <span
              className="px-2.5 py-1 rounded-full text-[11px] font-black shrink-0 flex items-center gap-0.5"
              style={{
                background: 'rgba(255, 255, 255, 0.08)',
                color: '#FEF08A',
              }}
            >
              <span>{horizonBadgeLabel}</span>
              <ChevronLeft size={13} />
            </span>
          </div>

          {(isInRamadan || isThreshold) && iftarCountdown && (
            <div
              data-ramadan-iftar-bar="true"
              className="rounded-2xl px-3 py-2 space-y-1.5"
              style={{ background: 'rgba(251, 191, 36, 0.1)' }}
            >
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-black text-amber-200 flex items-center gap-1">
                  <Moon size={12} />
                  <span>{iftarCountdown.labelFa}</span>
                </span>
                <span className="font-black text-white tabular-nums">
                  {toFaDigits(iftarCountdown.remainingHours)}:{toFaDigits(String(iftarCountdown.remainingMinutes).padStart(2, '0'))} ({toFaDigits(iftarCountdown.targetClock)})
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full overflow-hidden bg-white/10">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${iftarCountdown.progressPercent}%`,
                    background: 'linear-gradient(90deg, #10B981 0%, #FBBF24 100%)',
                  }}
                />
              </div>
            </div>
          )}

          <div
            data-daily-horizon-ayah="true"
            className="relative z-10 rounded-2xl px-3.5 py-2.5 space-y-1"
            style={{ background: 'rgba(255, 255, 255, 0.055)' }}
          >
            {isInRamadan && ramadanExactDua ? (
              <>
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-black flex items-center gap-1" style={{ color: '#FDE68A' }}>
                    <Sparkles size={12} /> دعای روز {toFaDigits(phaseCtx.ramadanDay)} رمضان
                  </span>
                  <span className="text-emerald-200/80 font-bold">
                    آیه نور امروز · جزء {toFaDigits(juzMicroAyah.juz)}
                  </span>
                </div>
                <p className="quran-mushaf-text text-[13.5px] font-bold text-white leading-relaxed line-clamp-2">
                  {ramadanExactDua.arabic}
                </p>
                <p className="text-[11px] text-emerald-100/85 leading-relaxed line-clamp-1">
                  {ramadanExactDua.persian}
                </p>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-black flex items-center gap-1" style={{ color: '#6EE7B7' }}>
                    <BookOpen size={12} /> آیه نور امروز
                  </span>
                  <span className="text-emerald-200/80 font-bold">
                    سوره {dailyAyah.surahFa} · آیه {toFaDigits(dailyAyah.ayahNum)}
                  </span>
                </div>
                <p className="quran-mushaf-text text-[13.5px] font-bold text-white leading-relaxed truncate">
                  {dailyAyah.arabic}
                </p>
                <p className="text-[11px] text-emerald-100/85 leading-relaxed line-clamp-1">
                  {dailyAyah.translationFa}
                </p>
              </>
            )}
          </div>
        </button>

        {/* لایه ۳: نوار اقدام یک‌خطی آرام + ثبت روزه (هم‌تراز در ۳۶۰px و فونت بزرگ سامسونگ) */}
        <div className="relative z-10 grid grid-cols-3 gap-2">
          <button
            type="button"
            data-ramadan-one-ayah-btn="true"
            onClick={() => openSanctuary('today')}
            className="min-h-[38px] px-2 py-1.5 rounded-xl text-[11px] font-black flex items-center justify-center gap-1 transition-all active:scale-95 min-w-0"
            style={{
              background: isOneAyahDone ? 'rgba(16, 185, 129, 0.24)' : 'rgba(251, 191, 36, 0.16)',
              color: isOneAyahDone ? '#A7F3D0' : '#FEF08A',
            }}
          >
            <BookOpen size={12} className="shrink-0" />
            <span className="truncate">{isOneAyahDone ? '۱ آیه ✓' : '۱ آیه امروز'}</span>
          </button>

          <button
            type="button"
            data-ramadan-playlist-btn="true"
            onClick={handleOpenPlaylist}
            className="min-h-[38px] px-2 py-1.5 rounded-xl text-[11px] font-black flex items-center justify-center gap-1 transition-all active:scale-95 min-w-0"
            style={{ background: 'rgba(255, 255, 255, 0.06)', color: '#D1FAE5' }}
          >
            <ListMusic size={12} className="shrink-0 text-amber-300" />
            <span className="truncate">پلی‌لیست</span>
          </button>

          <button
            type="button"
            data-ramadan-alarm-btn="true"
            onClick={handleOpenAlarms}
            className="min-h-[38px] px-2 py-1.5 rounded-xl text-[11px] font-black flex items-center justify-center gap-1 transition-all active:scale-95 min-w-0"
            style={{ background: 'rgba(255, 255, 255, 0.06)', color: '#D1FAE5' }}
          >
            <BellRing size={12} className="shrink-0 text-emerald-300" />
            <span className="truncate">کوک اذان</span>
          </button>
        </div>

        <div className="relative z-10 flex items-center justify-between gap-2 pt-0.5">
          <button
            type="button"
            data-fasting-today-toggle="true"
            aria-pressed={isTodayFasted}
            onClick={() => setFastingLog(toggleTodayFastingStatus('fasted', effectiveDate))}
            className="px-3 py-1 rounded-full border text-[11px] font-black flex items-center gap-1.5 transition-all active:scale-95"
            style={{
              background: isTodayFasted ? 'rgba(16, 185, 129, 0.28)' : 'rgba(255, 255, 255, 0.06)',
              borderColor: isTodayFasted ? '#34D399' : 'rgba(255, 255, 255, 0.14)',
              color: isTodayFasted ? '#ECFDF5' : '#D1FAE5',
            }}
          >
            <CheckCircle2 size={13} color={isTodayFasted ? '#34D399' : '#A7F3D0'} />
            <span>{isTodayFasted ? 'روزه امروز ثبت شد ✨' : 'ثبت روزه امروز'}</span>
          </button>

          <button
            type="button"
            onClick={() => openSanctuary('lanterns')}
            className="text-[11px] font-bold text-amber-200/90 truncate"
            data-fasting-count-badge="true"
          >
            {fastSummary.fastedCount > 0
              ? `🌟 ${toFaDigits(fastSummary.fastedCount)} روز روزه ثبت‌شده`
              : `🏮 ${toFaDigits(litLanternDays.size)} از ۳۰ فانوس`}
          </button>
        </div>
      </section>

      {/* مودال ۳تبه فلگشیپ ۲۰۲۶ پناهگاه رمضان (بدون اسکرول فرساینده) */}
      {showModal &&
        createPortal(
          <div
            className="fixed inset-0 z-[999] flex items-center justify-center p-4 animate-fade-in"
            style={{ background: 'rgba(0, 0, 0, 0.84)', backdropFilter: 'blur(10px)' }}
            dir="rtl"
            onClick={() => {
              stopAudio();
              setShowModal(false);
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              data-fasl-noor-modal="true"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md max-h-[88dvh] overflow-y-auto rounded-3xl border p-4 space-y-3.5 shadow-2xl"
              style={{ background: theme.surface, borderColor: theme.border }}
            >
              {/* هدر مودال (دکمه اول همیشه دکمه بستن است) */}
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b" style={{ borderColor: theme.border }}>
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-lg">{journey.moonEmoji}</span>
                  <div className="min-w-0">
                    <h2 className="text-sm font-black text-app truncate">
                      {isInRamadan
                        ? `ضیافت رمضان · روز ${toFaDigits(phaseCtx.ramadanDay)} از ۳۰`
                        : isThreshold
                        ? 'آستانه حلول ماه مبارک رمضان'
                        : 'پناهگاه رمضان و عادت معنوی'}
                    </h2>
                    <p className="text-[11px] text-muted truncate">{journey.hijriFormattedFa} · {phaseCtx.decadeLabelFa}</p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="بستن"
                  onClick={() => {
                    stopAudio();
                    setShowModal(false);
                  }}
                  className="p-2 rounded-xl text-muted active:scale-95"
                >
                  <X size={18} />
                </button>
              </div>

              {/* کنترل تب‌بندی شیشه‌ای ۳بخشی (استاندارد ۲۰۲۶) */}
              <div
                className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl"
                style={{ background: 'rgba(255, 255, 255, 0.05)' }}
                data-ramadan-sanctuary-tabs="true"
              >
                {[
                  { id: 'today' as const, label: 'امروز و دعا' },
                  { id: 'lanterns' as const, label: 'باغ ۳۰ فانوس' },
                  { id: 'prep' as const, label: 'آمادگی و هدیه' },
                ].map((tb) => {
                  const active = modalTab === tb.id;
                  return (
                    <button
                      key={tb.id}
                      type="button"
                      data-ramadan-tab={tb.id}
                      onClick={() => setModalTab(tb.id)}
                      className="min-h-[36px] px-2 py-1.5 rounded-xl text-[11px] font-black transition-all truncate"
                      style={{
                        background: active ? theme.primary : 'transparent',
                        color: active ? '#041512' : theme.textMuted,
                      }}
                    >
                      {tb.label}
                    </button>
                  );
                })}
              </div>

              {/* === تب ۱: امروز (چک‌لیست آستانه + ۱ آیه جزء امروز + دعای روز ۱..۳۰) === */}
              {modalTab === 'today' && (
                <div className="space-y-3">
                  {isThreshold && (
                    <div
                      data-ramadan-threshold-checklist="true"
                      className="p-3.5 rounded-2xl border space-y-2"
                      style={{
                        background: 'linear-gradient(145deg, rgba(245, 158, 11, 0.14) 0%, rgba(16, 185, 129, 0.1) 100%)',
                        borderColor: 'rgba(251, 191, 36, 0.4)',
                      }}
                    >
                      <p className="text-xs font-black text-amber-200">
                        ✨ فقط {toFaDigits(phaseCtx.daysUntilRamadan)} روز مانده — ۳ کار ساده برای شروع بی‌دغدغه:
                      </p>
                      <div className="space-y-1.5 text-[11.5px]">
                        <button
                          type="button"
                          onClick={() => { stopAudio(); setShowModal(false); onOpenFaslSettings(); }}
                          className="w-full text-right p-2.5 rounded-xl bg-black/20 flex items-center justify-between gap-2 text-white font-bold active:scale-[0.99]"
                        >
                          <span>۱. فعال‌سازی ربّنای پیش از افطار و دعای روزانه</span>
                          <ChevronLeft size={14} className="text-amber-300 shrink-0" />
                        </button>
                        <button
                          type="button"
                          onClick={handleOpenAlarms}
                          className="w-full text-right p-2.5 rounded-xl bg-black/20 flex items-center justify-between gap-2 text-white font-bold active:scale-[0.99]"
                        >
                          <span>۲. کوک سوره پس از اذان (واقعه، یس یا ملک کامل)</span>
                          <ChevronLeft size={14} className="text-amber-300 shrink-0" />
                        </button>
                        <button
                          type="button"
                          onClick={handleOpenPlaylist}
                          className="w-full text-right p-2.5 rounded-xl bg-black/20 flex items-center justify-between gap-2 text-white font-bold active:scale-[0.99]"
                        >
                          <span>۳. ذخیره آفلاین ۱۱ سوره و پلی‌لیست شبانه</span>
                          <ChevronLeft size={14} className="text-amber-300 shrink-0" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* کارت «فقط ۱ آیه از جزء امروز بخوان» */}
                  <div
                    data-ramadan-micro-ayah-card="true"
                    className="p-4 rounded-2xl border space-y-2.5"
                    style={{
                      background: 'linear-gradient(155deg, rgba(16, 185, 129, 0.14) 0%, rgba(6, 26, 22, 0.88) 100%)',
                      borderColor: isOneAyahDone ? 'rgba(52, 211, 153, 0.52)' : 'rgba(52, 211, 153, 0.25)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-black text-emerald-300 flex items-center gap-1">
                        <BookOpen size={13} />
                        <span>فقط ۱ آیه از جزء {toFaDigits(juzMicroAyah.juz)} امروز</span>
                      </span>
                      <span className="font-bold text-amber-200/90">
                        سوره {juzMicroAyah.surahFa} · آیه {toFaDigits(juzMicroAyah.ayahNum)}
                      </span>
                    </div>

                    <p className="quran-mushaf-text text-[15px] font-bold text-white leading-loose text-right">
                      {juzMicroAyah.arabic}
                    </p>
                    <p className="text-xs text-emerald-100/90 leading-relaxed">
                      {juzMicroAyah.translationFa}
                    </p>
                    <p className="text-[11px] text-amber-100/85 leading-relaxed pt-2 border-t border-white/10">
                      💡 {juzMicroAyah.reflectionFa}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        data-mark-one-ayah-read="true"
                        aria-pressed={isOneAyahDone}
                        onClick={() =>
                          setHabitStore(
                            markRamadanHabit('readOneAyah', !isOneAyahDone, effectiveDate, phaseCtx.ramadanDay || undefined)
                          )
                        }
                        className="flex-1 min-h-[40px] py-2 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 active:scale-95"
                        style={{
                          background: isOneAyahDone ? '#10B981' : '#FBBF24',
                          color: '#041512',
                        }}
                      >
                        <CheckCircle2 size={14} />
                        <span>{isOneAyahDone ? 'فانوس امروز روشن شد ✨' : 'خواندم · روشن کردن فانوس'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenSurah(juzMicroAyah.curatedSurahLink)}
                        className="min-h-[40px] py-2 px-3 rounded-xl text-[11px] font-black text-emerald-100 bg-white/10 active:scale-95"
                      >
                        قرآن
                      </button>
                      <button
                        type="button"
                        data-ramadan-story-share-btn="true"
                        onClick={async () => {
                          const res = await shareRamadanStoryCard({
                            eyebrowFa: isInRamadan ? `روز ${toFaDigits(phaseCtx.ramadanDay)} رمضان · جزء ${toFaDigits(juzMicroAyah.juz)}` : 'آیه نور امروز · وقت سحر',
                            badgeFa: `سوره ${juzMicroAyah.surahFa} · آیه ${toFaDigits(juzMicroAyah.ayahNum)}`,
                            arabic: juzMicroAyah.arabic,
                            translationFa: juzMicroAyah.translationFa,
                            reflectionFa: juzMicroAyah.reflectionFa,
                          });
                          setShareFeedback(res === 'downloaded' ? '✨ تصویر استوری ذخیره شد' : '✨ کارت استوری آماده ارسال شد');
                          window.setTimeout(() => setShareFeedback(null), 3000);
                        }}
                        className="min-h-[40px] py-2 px-3 rounded-xl text-[11px] font-black text-amber-200 bg-amber-400/15 flex items-center gap-1 active:scale-95"
                      >
                        <Share2 size={13} />
                        <span>استوری</span>
                      </button>
                    </div>
                    {shareFeedback && (
                      <p className="text-[11px] font-black text-amber-200 text-center pt-0.5">{shareFeedback}</p>
                    )}
                  </div>

                  {/* کارت دعای اختصاصی امروز */}
                  <div
                    data-ramadan-daily-dua-card="true"
                    className="p-4 rounded-2xl border space-y-2.5"
                    style={{
                      background: 'linear-gradient(155deg, rgba(10, 48, 39, 0.72) 0%, rgba(5, 22, 18, 0.92) 100%)',
                      borderColor: 'rgba(251, 191, 36, 0.36)',
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-black text-amber-300 block">
                          {isInRamadan ? `🌙 دعای روز ${toFaDigits(phaseCtx.ramadanDay)} ماه مبارک رمضان` : dailyDua.badgeFa}
                        </span>
                        <h3 className="text-xs font-black text-white mt-0.5">
                          {isInRamadan ? `دعای روز ${toFaDigits(phaseCtx.ramadanDay)} رمضان` : dailyDua.titleFa}
                        </h3>
                      </div>
                      {dailyDua.audioUrl && (
                        <button
                          type="button"
                          onClick={toggleDuaAudio}
                          className="px-3 py-1.5 rounded-full text-[11px] font-black flex items-center gap-1 shrink-0 active:scale-95"
                          style={{
                            background: isPlayingAudio ? 'rgba(239, 68, 68, 0.25)' : 'rgba(251, 191, 36, 0.2)',
                            color: isPlayingAudio ? '#FECACA' : '#FEF08A',
                          }}
                        >
                          {isPlayingAudio ? <Square size={11} fill="currentColor" /> : <Play size={11} fill="currentColor" />}
                          <span>{isPlayingAudio ? 'توقف' : 'پخش'}</span>
                        </button>
                      )}
                    </div>

                    <p className="text-[14.5px] font-bold text-white leading-loose text-right" style={{ fontFamily: 'Vazirmatn, serif' }}>
                      {ramadanExactDua ? ramadanExactDua.arabic : dailyDua.arabic}
                    </p>
                    <p className="text-xs leading-relaxed pt-2 border-t text-emerald-100/85" style={{ borderColor: 'rgba(255,255,255,0.12)' }}>
                      {ramadanExactDua ? ramadanExactDua.persian : dailyDua.persian}
                    </p>

                    {onStartDhikr && (
                      <button
                        type="button"
                        data-ramadan-tasbih-cta="true"
                        onClick={handleLaunchQadrOrDailyDhikr}
                        className="w-full min-h-[40px] py-2 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 text-amber-200 bg-amber-400/12 active:scale-95"
                      >
                        <Flame size={13} />
                        <span>
                          {phaseCtx.phase === 'qadr'
                            ? 'شروع ۱۰۰ مرتبه استغفار شب قدر در ذکرشمار'
                            : 'شروع ذکر نورانی امروز در ذکرشمار'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* === تب ۲: باغ ۳۰ فانوس ۳دهه‌ای + ردیاب روزه‌داری === */}
              {modalTab === 'lanterns' && (
                <div className="space-y-3">
                  <div
                    data-ramadan-30-lanterns="true"
                    className="p-4 rounded-2xl border space-y-3"
                    style={{ background: theme.surfaceAlt, borderColor: theme.border }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-black text-app">🏮 باغ ۳۰ فانوس رمضان</p>
                      <span className="text-[11px] font-black text-amber-300">
                        {toFaDigits(litLanternDays.size)} از ۳۰ روشن
                      </span>
                    </div>
                    {[
                      { label: 'دهه اول · رحمت (۱ تا ۱۰)', start: 1 },
                      { label: 'دهه دوم · مغفرت (۱۱ تا ۲۰)', start: 11 },
                      { label: 'دهه سوم · رهایی و شب‌های قدر (۲۱ تا ۳۰)', start: 21 },
                    ].map((dec) => (
                      <div key={dec.start} className="space-y-1.5">
                        <div className="text-[11px] font-bold text-muted">{dec.label}</div>
                        <div className="grid grid-cols-5 gap-1.5">
                          {Array.from({ length: 10 }, (_, idx) => {
                            const dayNum = dec.start + idx;
                            const isLit = litLanternDays.has(dayNum);
                            const isTodayDay = phaseCtx.ramadanDay === dayNum;
                            const isQadr = dayNum === 19 || dayNum === 21 || dayNum === 23;
                            return (
                              <div
                                key={dayNum}
                                title={`روز ${toFaDigits(dayNum)} رمضان`}
                                className="h-8 rounded-xl flex items-center justify-center gap-0.5 text-[11px] font-black border"
                                style={{
                                  background: isLit
                                    ? 'radial-gradient(circle, rgba(251,191,36,0.4) 0%, rgba(245,158,11,0.18) 100%)'
                                    : isTodayDay
                                    ? 'rgba(16, 185, 129, 0.24)'
                                    : 'rgba(255, 255, 255, 0.04)',
                                  borderColor: isLit
                                    ? '#FBBF24'
                                    : isQadr
                                    ? 'rgba(167, 139, 250, 0.6)'
                                    : isTodayDay
                                    ? '#34D399'
                                    : 'rgba(255, 255, 255, 0.1)',
                                  color: isLit ? '#FEF08A' : isQadr ? '#DDD6FE' : 'rgba(255,255,255,0.72)',
                                  boxShadow: isLit ? '0 0 10px rgba(251, 191, 36, 0.3)' : undefined,
                                }}
                              >
                                {isLit && <span className="text-[10px]" aria-hidden="true">✨</span>}
                                <span>{toFaDigits(dayNum)}</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                    <p className="text-[11px] text-muted leading-relaxed">
                      با انجام حتی یک کار (روزه، ۱ آیه، دعای روز یا پلی‌لیست) فانوس آن روز بدون استرس روشن می‌شود.
                    </p>
                  </div>

                  <div
                    className="p-3.5 rounded-2xl border flex items-center justify-between gap-2"
                    style={{ background: theme.surfaceAlt, borderColor: theme.border }}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-black text-app">🌙 ردیاب روزه‌داری</p>
                      <p className="text-[11px] text-muted mt-0.5">
                        ثبت‌شده: {toFaDigits(fastSummary.fastedCount)} روز · قضا: {toFaDigits(fastSummary.missedCount)} روز
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFastingLog(toggleTodayFastingStatus('fasted', effectiveDate))}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-black shrink-0 active:scale-95"
                      style={{ background: isTodayFasted ? '#10B981' : theme.primary, color: '#041512' }}
                    >
                      {isTodayFasted ? '✓ روزه‌دارم' : '+ ثبت امروز'}
                    </button>
                  </div>
                </div>
              )}

              {/* === تب ۳: آمادگی، هدیه به عزیزان و مناسبت‌ها === */}
              {modalTab === 'prep' && (
                <div className="space-y-3">
                  {/* کارت ۱لمسی اعلان متنی آرام دعای هر روز رمضان (متن کامل در نوتیفیکیشن) */}
                  <div
                    data-ramadan-daily-dua-notif-card="true"
                    className="p-4 rounded-2xl border space-y-2.5"
                    style={{
                      background: 'linear-gradient(145deg, rgba(16, 185, 129, 0.14) 0%, rgba(4, 21, 17, 0.9) 100%)',
                      borderColor: cfg.masterEnabled && cfg.ramadan.enabled ? 'rgba(52, 211, 153, 0.5)' : 'rgba(255, 255, 255, 0.14)',
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-black text-emerald-200 flex items-center gap-1.5">
                          <BellRing size={13} className="shrink-0 text-amber-300" />
                          <span>اعلان آرام دعای هر روز رمضان</span>
                        </p>
                        <p className="text-[11px] text-emerald-100/80 mt-0.5 leading-relaxed">
                          ارسال متن کامل عربی و فارسی دعای همان روز در نوتیفیکیشن گوشی (بدون صدای آژیر)
                        </p>
                      </div>
                      <button
                        type="button"
                        data-ramadan-dua-notif-toggle="true"
                        aria-pressed={cfg.masterEnabled && cfg.ramadan.enabled}
                        onClick={() => {
                          const currentlyOn = cfg.masterEnabled && cfg.ramadan.enabled;
                          const preferredPrayer = cfg.ramadan.prayers.includes('fajr') && !cfg.ramadan.prayers.includes('dhuhr') ? 'fajr' : 'dhuhr';
                          const next = setQuietRamadanDailyDuaNotif(!currentlyOn, preferredPrayer, 15);
                          setCfg(next);
                          void rescheduleAll().catch(() => {});
                        }}
                        className="w-12 h-7 rounded-full transition-all relative shrink-0"
                        style={{
                          background: cfg.masterEnabled && cfg.ramadan.enabled ? '#10B981' : 'rgba(255,255,255,0.16)',
                        }}
                      >
                        <div
                          className="absolute top-1 w-5 h-5 rounded-full bg-white transition-all shadow"
                          style={{ right: cfg.masterEnabled && cfg.ramadan.enabled ? '4px' : '24px' }}
                        />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { id: 'dhuhr' as const, label: '۱۵ دق بعد نماز ظهر (پیشنهادی)' },
                        { id: 'fajr' as const, label: '۱۵ دق بعد نماز صبح' },
                      ].map((slot) => {
                        const active = cfg.masterEnabled && cfg.ramadan.enabled && cfg.ramadan.prayers.includes(slot.id);
                        return (
                          <button
                            key={slot.id}
                            type="button"
                            data-ramadan-dua-notif-slot={slot.id}
                            onClick={() => {
                              const next = setQuietRamadanDailyDuaNotif(true, slot.id, 15);
                              setCfg(next);
                              void rescheduleAll().catch(() => {});
                            }}
                            className="min-h-[36px] px-2.5 py-1.5 rounded-xl border text-[11px] font-black active:scale-95"
                            style={{
                              background: active ? 'rgba(251, 191, 36, 0.2)' : 'rgba(255,255,255,0.05)',
                              borderColor: active ? '#FBBF24' : 'rgba(255,255,255,0.14)',
                              color: active ? '#FEF08A' : '#D1FAE5',
                            }}
                          >
                            {slot.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div
                    className="p-4 rounded-2xl border space-y-2"
                    style={{ background: theme.surfaceAlt, borderColor: theme.border }}
                  >
                    <p className="text-xs font-black text-amber-200">✨ ۳ گام طلایی برای یک رمضان آرام</p>
                    <div className="space-y-2 text-xs">
                      <button
                        type="button"
                        onClick={() => { stopAudio(); setShowModal(false); onOpenFaslSettings(); }}
                        className="w-full text-right p-2.5 rounded-xl bg-black/20 flex items-center justify-between gap-2 text-white font-bold active:scale-[0.99]"
                      >
                        <span>۱. فعال‌سازی ربّنای افطار و دعای روزانه</span>
                        <ChevronLeft size={15} className="text-amber-300 shrink-0" />
                      </button>
                      <button
                        type="button"
                        onClick={handleOpenAlarms}
                        className="w-full text-right p-2.5 rounded-xl bg-black/20 flex items-center justify-between gap-2 text-white font-bold active:scale-[0.99]"
                      >
                        <span>۲. کوک سوره کامل پس از اذان (واقعه، یس، ملک)</span>
                        <ChevronLeft size={15} className="text-amber-300 shrink-0" />
                      </button>
                      <button
                        type="button"
                        onClick={handleOpenPlaylist}
                        className="w-full text-right p-2.5 rounded-xl bg-black/20 flex items-center justify-between gap-2 text-white font-bold active:scale-[0.99]"
                      >
                        <span>۳. ذخیره آفلاین ۱۱ سوره در پلی‌لیست قرآن</span>
                        <ChevronLeft size={15} className="text-amber-300 shrink-0" />
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    data-ramadan-gift-invite-btn="true"
                    onClick={async () => {
                      const res = await shareNoorGiftInvite();
                      setShareFeedback(res === 'shared' ? '🎁 دعوت‌نامه با موفقیت ارسال شد' : '🎁 متن دعوت‌نامه کپی شد؛ برای عزیزانت بفرست');
                      window.setTimeout(() => setShareFeedback(null), 3200);
                    }}
                    className="w-full p-4 rounded-2xl border flex items-center justify-between gap-2 text-right active:scale-[0.99]"
                    style={{
                      background: 'linear-gradient(135deg, rgba(251, 191, 36, 0.14) 0%, rgba(16, 185, 129, 0.14) 100%)',
                      borderColor: 'rgba(251, 191, 36, 0.34)',
                    }}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-black text-amber-200 flex items-center gap-1.5">
                        <Gift size={14} className="shrink-0" />
                        <span className="truncate">هدیه «وقت سحر» به خانواده و دوستان</span>
                      </p>
                      <p className="text-[11px] text-emerald-100/85 mt-1 leading-relaxed">
                        کاملاً رایگان و بدون تبلیغ · یک هدیه نورانی و ماندگار برای ماه رمضان
                      </p>
                    </div>
                    <ChevronLeft size={16} className="text-amber-300 shrink-0" />
                  </button>
                  {shareFeedback && (
                    <p className="text-[11px] font-black text-amber-200 text-center">{shareFeedback}</p>
                  )}

                  {occasions.length > 0 && (
                    <div className="space-y-1.5">
                      {occasions.map((occ, idx) => {
                        const st = categoryColor(occ.category);
                        return (
                          <div
                            key={idx}
                            className="p-3 rounded-2xl border space-y-0.5"
                            style={{ background: st.bg, borderColor: st.border }}
                          >
                            <span className="text-[11px] font-black block" style={{ color: st.text }}>
                              {occ.badge}
                            </span>
                            <p className="text-xs font-bold text-app leading-relaxed">{occ.title}</p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* میان‌برهای ثابت پایین مودال */}
              <div className="grid grid-cols-2 gap-2 pt-2 border-t" style={{ borderColor: theme.border }}>
                <button
                  type="button"
                  data-open-fasl-settings="true"
                  onClick={() => {
                    stopAudio();
                    setShowModal(false);
                    onOpenFaslSettings();
                  }}
                  className="min-h-[42px] py-2.5 px-3 rounded-2xl text-xs font-black flex items-center justify-center gap-1.5 active:scale-95"
                  style={{ background: theme.primary, color: theme.bg }}
                >
                  <Sliders size={14} />
                  <span>پخش خودکار دعاها</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopAudio();
                    setShowModal(false);
                    onOpenCalendar();
                  }}
                  className="min-h-[42px] py-2.5 px-3 rounded-2xl border text-xs font-black flex items-center justify-center gap-1.5 text-app active:scale-95"
                  style={{ borderColor: theme.border, background: theme.surfaceAlt }}
                >
                  <Calendar size={14} color={theme.accent} />
                  <span>تقویم کامل</span>
                </button>
              </div>

              {/* نوار پیش‌نمایش تست (فقط پس از ۵ لمس روی Yasin Studio در تنظیمات نمایان می‌شود) */}
              {showPreviewControls && (
                <div className="pt-2 border-t" style={{ borderColor: theme.border }}>
                  <button
                    type="button"
                    data-ramadan-preview-toggle="true"
                    onClick={() => setShowPreviewBar((p) => !p)}
                    className="w-full text-[11px] font-bold text-amber-200/90 flex items-center justify-center gap-1 py-1"
                  >
                    <Eye size={12} />
                    <span>{showPreviewBar ? 'بستن پیش‌نمایش فازهای رمضان' : 'پیش‌نمایش فازهای رمضان (ابزار تست)'}</span>
                  </button>
                  {showPreviewBar && (
                    <div className="flex flex-wrap gap-1.5 justify-center pt-2" data-ramadan-preview-bar="true">
                      {PREVIEW_OPTIONS.map((opt) => {
                        const active = previewPreset === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            data-ramadan-preview-btn={opt.id}
                            onClick={() => setPreviewPreset(setRamadanPreviewPreset(opt.id))}
                            className="px-3 py-1.5 rounded-full text-[11px] font-black border active:scale-95"
                            style={{
                              background: active ? '#FBBF24' : 'rgba(255,255,255,0.06)',
                              borderColor: active ? '#FBBF24' : 'rgba(255,255,255,0.16)',
                              color: active ? '#041512' : '#E2E8F0',
                            }}
                          >
                            {opt.labelFa}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}