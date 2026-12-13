import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Sparkles, X, Play, Square, Calendar, Sliders, ChevronLeft, CheckCircle2, BookOpen } from 'lucide-react';
import { useTheme } from '@/hooks/useTheme';
import { HIJRI_OFFSET_CHANGED_EVENT } from '@/lib/hijriCalendar';
import { toFaDigits } from '@/lib/jalali';
import {
  getFaslNoorJourneyStatus,
  getDayOccasions,
  getDailyRecommendedDua,
} from '@/data/shiaIranCalendarData';
import { loadFaslNoorConfig, FASL_NOOR_CHANGED_EVENT } from '@/lib/faslNoorStore';
import { claimGlobalAudioChannel, releaseGlobalAudioChannel } from '@/lib/globalAudioBus';
import {
  getDailyHorizonAyah,
  loadFastingLog,
  toggleTodayFastingStatus,
  formatFastingDateKey,
  getFastingSummary,
  FASTING_LOG_CHANGED_EVENT,
} from '@/lib/ramadanCompanionStore';

interface Props {
  now: Date;
  onOpenCalendar: () => void;
  onOpenFaslSettings: () => void;
}

export function FaslNoorHomeStrip({ now, onOpenCalendar, onOpenFaslSettings }: Props) {
  const { theme } = useTheme();
  const [cfg, setCfg] = useState(() => loadFaslNoorConfig());
  const [fastingLog, setFastingLog] = useState(() => loadFastingLog());
  const [, setTick] = useState(0);
  const [showModal, setShowModal] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const sync = () => {
      setCfg(loadFaslNoorConfig());
      setFastingLog(loadFastingLog());
      setTick((v) => v + 1);
    };
    window.addEventListener(FASL_NOOR_CHANGED_EVENT, sync);
    window.addEventListener(HIJRI_OFFSET_CHANGED_EVENT, sync);
    window.addEventListener(FASTING_LOG_CHANGED_EVENT, sync);
    return () => {
      window.removeEventListener(FASL_NOOR_CHANGED_EVENT, sync);
      window.removeEventListener(HIJRI_OFFSET_CHANGED_EVENT, sync);
      window.removeEventListener(FASTING_LOG_CHANGED_EVENT, sync);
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

  const journey = getFaslNoorJourneyStatus(now);
  const occasions = getDayOccasions(now);
  const dailyDua = getDailyRecommendedDua(now);
  const dailyAyah = getDailyHorizonAyah(now);
  const todayKey = formatFastingDateKey(now);
  const isTodayFasted = fastingLog.days[todayKey] === 'fasted';
  const fastSummary = getFastingSummary(fastingLog);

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
      void el.play().catch(() => setIsPlayingAudio(false));
    } catch {
      setIsPlayingAudio(false);
    }
  };

  const categoryColor = (cat: string) => {
    if (cat === 'martyrdom') return { border: 'rgba(248, 113, 113, 0.5)', bg: 'rgba(127, 29, 29, 0.22)', text: '#FECACA' };
    if (cat === 'holiday') return { border: 'rgba(239, 68, 68, 0.5)', bg: 'rgba(239, 68, 68, 0.14)', text: '#FCA5A5' };
    if (cat === 'birth') return { border: 'rgba(52, 211, 153, 0.5)', bg: 'rgba(16, 185, 129, 0.15)', text: '#A7F3D0' };
    return { border: 'rgba(251, 191, 36, 0.45)', bg: 'rgba(251, 191, 36, 0.12)', text: '#FEF08A' };
  };

  const daysUntilRamadan = typeof journey.daysUntilRamadan === 'number' ? journey.daysUntilRamadan : 0;
  const horizonHeadline =
    journey.mode === 'ramadan'
      ? `ضیافت ماه مبارک رمضان · ${journey.hijriFormattedFa}`
      : daysUntilRamadan > 0
      ? `${toFaDigits(daysUntilRamadan)} روز تا ضیافت ماه مبارک رمضان`
      : journey.titleFa;

  const horizonSubline =
    journey.mode === 'ramadan'
      ? 'هر روز یک آیه، دعای روز و ثبت نورانی روزه‌داری'
      : `ایستگاه امروز: ${journey.hijriFormattedFa} · آماده شدن دل برای سحرهای رمضان`;

  return (
    <>
      {/* کارت اتمسفریک و آرام «افق استقبال از ماه مبارک رمضان» (استاندارد WCAG بدون دکمه تو در تو) */}
      <section
        data-ramadan-horizon-card="true"
        aria-label="افق استقبال از ماه مبارک رمضان"
        className="w-full rounded-3xl border p-3.5 text-right relative overflow-hidden shadow-lg space-y-2.5"
        style={{
          background: journey.isMourning
            ? 'radial-gradient(circle at 12% 18%, rgba(185, 28, 28, 0.24), transparent 55%), linear-gradient(145deg, rgba(36, 12, 16, 0.94) 0%, rgba(14, 7, 10, 0.97) 100%)'
            : 'radial-gradient(circle at 10% 18%, rgba(251, 191, 36, 0.18), transparent 52%), radial-gradient(circle at 88% 82%, rgba(16, 185, 129, 0.2), transparent 55%), linear-gradient(145deg, rgba(8, 42, 34, 0.92) 0%, rgba(4, 18, 15, 0.97) 100%)',
          borderColor: journey.isMourning ? 'rgba(248, 113, 113, 0.36)' : 'rgba(251, 191, 36, 0.34)',
        }}
      >
        {/* نور ملایم هلال و فانوس در پس‌زمینه بدون شلوغی */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute -left-2 -top-2 w-24 h-24 opacity-25"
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

        {/* بخش بالایی قابل لمس برای باز کردن مودال اعمال و دعای امروز */}
        <button
          type="button"
          data-fasl-noor-strip="true"
          onClick={() => setShowModal(true)}
          className="relative z-10 w-full text-right space-y-2.5 transition-opacity active:opacity-90"
        >
        {/* ردیف بالا: شمارش معکوس شاعرانه + وضعیت روز */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="text-sm leading-none" aria-hidden="true">{journey.moonEmoji}</span>
              <span className="text-[10px] font-black tracking-wide" style={{ color: '#FDE68A' }}>
                {journey.mode === 'ramadan' ? 'میهمانی خدا' : 'افق استقبال از رمضان'}
              </span>
            </div>
            <h3 className="text-xs sm:text-[13px] font-black text-white mt-0.5 leading-snug">
              {horizonHeadline}
            </h3>
            <p className="text-[10px] mt-0.5 truncate" style={{ color: 'rgba(167, 243, 208, 0.85)' }}>
              {horizonSubline}
            </p>
          </div>
          <span
            className="px-2.5 py-1 rounded-full text-[10px] font-black shrink-0 flex items-center gap-0.5 border"
            style={{
              background: 'rgba(255, 255, 255, 0.08)',
              borderColor: 'rgba(251, 191, 36, 0.3)',
              color: '#FEF08A',
            }}
          >
            <span>{journey.badgeFa}</span>
            <ChevronLeft size={12} />
          </span>
        </div>

        {/* آیه کوتاه روزانه (منطبق با پژوهش کاربران: یک آیه آرامش‌بخش در روز) */}
        <div
          data-daily-horizon-ayah="true"
          className="relative z-10 rounded-2xl px-3 py-2 border space-y-1"
          style={{
            background: 'rgba(255, 255, 255, 0.045)',
            borderColor: 'rgba(255, 255, 255, 0.09)',
          }}
        >
          <div className="flex items-center justify-between gap-2 text-[9.5px]">
            <span className="font-black flex items-center gap-1" style={{ color: '#6EE7B7' }}>
              <BookOpen size={11} /> آیه نور امروز
            </span>
            <span className="text-emerald-200/75 font-bold">
              سوره {dailyAyah.surahFa} · آیه {toFaDigits(dailyAyah.ayahNum)}
            </span>
          </div>
          <p className="quran-mushaf-text text-xs sm:text-[13px] font-bold text-white leading-relaxed truncate">
            {dailyAyah.arabic}
          </p>
          <p className="text-[10px] text-emerald-100/80 leading-relaxed line-clamp-1">
            {dailyAyah.translationFa}
          </p>
        </div>

        </button>

        {/* ردیف پایین هم‌تراز: ثبت سریع روزه‌داری + شمارنده نرم روزهای نورانی */}
        <div className="relative z-10 flex items-center justify-between gap-2 pt-0.5">
          <button
            type="button"
            data-fasting-today-toggle="true"
            aria-pressed={isTodayFasted}
            onClick={() => setFastingLog(toggleTodayFastingStatus('fasted', now))}
            className="px-2.5 py-1 rounded-full border text-[10px] font-black flex items-center gap-1 transition-all active:scale-95"
            style={{
              background: isTodayFasted ? 'rgba(16, 185, 129, 0.28)' : 'rgba(255, 255, 255, 0.06)',
              borderColor: isTodayFasted ? '#34D399' : 'rgba(255, 255, 255, 0.16)',
              color: isTodayFasted ? '#ECFDF5' : '#D1FAE5',
            }}
          >
            <CheckCircle2 size={12} color={isTodayFasted ? '#34D399' : '#A7F3D0'} />
            <span>{isTodayFasted ? 'روزه امروز ثبت شد ✨' : 'ثبت روزه امروز'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="text-[10px] font-bold text-amber-200/90"
            data-fasting-count-badge="true"
          >
            {fastSummary.fastedCount > 0
              ? `🌟 ${toFaDigits(fastSummary.fastedCount)} روز روزه ثبت‌شده`
              : 'لمس برای اعمال و دعای امروز ←'}
          </button>
        </div>
      </section>

      {/* مودال وسط‌چین اعمال، مناسبت، پیگیری روزه و دعای اختصاصی امروز */}
      {showModal &&
        createPortal(
          <div
            className="fixed inset-0 z-[999] flex items-center justify-center p-4 animate-fade-in"
            style={{ background: 'rgba(0, 0, 0, 0.82)', backdropFilter: 'blur(7px)' }}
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
              className="w-full max-w-md max-h-[86dvh] overflow-y-auto rounded-3xl border p-4 space-y-3.5 shadow-2xl"
              style={{ background: theme.surface, borderColor: theme.border }}
            >
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b" style={{ borderColor: theme.border }}>
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-lg">{journey.moonEmoji}</span>
                  <div className="min-w-0">
                    <h2 className="text-sm font-black text-app truncate">افق رمضان و اعمال امروز</h2>
                    <p className="text-[10.5px] text-muted truncate">{journey.hijriFormattedFa}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    stopAudio();
                    setShowModal(false);
                  }}
                  className="p-1.5 rounded-xl text-muted"
                >
                  <X size={18} />
                </button>
              </div>

              {/* کارت پیگیری نرم روزه‌داری */}
              <div
                className="p-3 rounded-2xl border flex items-center justify-between gap-2"
                style={{ background: theme.surfaceAlt, borderColor: theme.border }}
              >
                <div className="min-w-0">
                  <p className="text-xs font-black text-app">🌙 ردیاب روزه‌داری (رجب، شعبان و رمضان)</p>
                  <p className="text-[10.5px] text-muted mt-0.5">
                    ثبت‌شده: {toFaDigits(fastSummary.fastedCount)} روز · قضا/یادآوری: {toFaDigits(fastSummary.missedCount)} روز
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setFastingLog(toggleTodayFastingStatus('fasted', now))}
                  className="px-3 py-1.5 rounded-xl text-[11px] font-black shrink-0 active:scale-95"
                  style={{
                    background: isTodayFasted ? '#10B981' : theme.primary,
                    color: '#041512',
                  }}
                >
                  {isTodayFasted ? '✓ روزه‌دارم' : '+ ثبت امروز'}
                </button>
              </div>

              {/* مناسبت‌های امروز */}
              {occasions.length > 0 && (
                <div className="space-y-1.5">
                  {occasions.map((occ, idx) => {
                    const st = categoryColor(occ.category);
                    return (
                      <div
                        key={idx}
                        className="p-2.5 rounded-2xl border space-y-0.5"
                        style={{ background: st.bg, borderColor: st.border }}
                      >
                        <span className="text-[10px] font-black block" style={{ color: st.text }}>
                          {occ.badge}
                        </span>
                        <p className="text-xs font-bold text-app leading-relaxed">{occ.title}</p>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* دعای اختصاصی امروز */}
              <div
                className="p-3.5 rounded-2xl border space-y-2.5"
                style={{
                  background: 'linear-gradient(155deg, rgba(10, 48, 39, 0.72) 0%, rgba(5, 22, 18, 0.92) 100%)',
                  borderColor: 'rgba(251, 191, 36, 0.4)',
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-black text-amber-300 block">{dailyDua.badgeFa}</span>
                    <h3 className="text-xs font-black text-white mt-0.5">{dailyDua.titleFa}</h3>
                    <p className="text-[10px] text-emerald-200/80 mt-0.5">{dailyDua.subtitleFa}</p>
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

                <p className="text-sm font-bold text-white leading-loose text-right" style={{ fontFamily: 'Vazirmatn, serif' }}>
                  {dailyDua.arabic}
                </p>
                <p className="text-[11px] leading-relaxed pt-2 border-t text-emerald-100/85" style={{ borderColor: 'rgba(255,255,255,0.12)' }}>
                  {dailyDua.persian}
                </p>
              </div>

              {/* میان‌برهای تنظیم پخش خودکار و تقویم */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  data-open-fasl-settings="true"
                  onClick={() => {
                    stopAudio();
                    setShowModal(false);
                    onOpenFaslSettings();
                  }}
                  className="py-2.5 px-3 rounded-2xl text-xs font-black flex items-center justify-center gap-1.5 active:scale-95"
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
                  className="py-2.5 px-3 rounded-2xl border text-xs font-black flex items-center justify-center gap-1.5 text-app active:scale-95"
                  style={{ borderColor: theme.border, background: theme.surfaceAlt }}
                >
                  <Calendar size={14} color={theme.accent} />
                  <span>تقویم کامل</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}