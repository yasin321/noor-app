import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Sparkles, X, Play, Square, Calendar, Sliders, ChevronLeft } from 'lucide-react';
import { useTheme } from '@/hooks/useTheme';
import { HIJRI_OFFSET_CHANGED_EVENT } from '@/lib/hijriCalendar';
import {
  getFaslNoorJourneyStatus,
  getDayOccasions,
  getDailyRecommendedDua,
} from '@/data/shiaIranCalendarData';
import { loadFaslNoorConfig, FASL_NOOR_CHANGED_EVENT } from '@/lib/faslNoorStore';

interface Props {
  now: Date;
  onOpenCalendar: () => void;
  onOpenFaslSettings: () => void;
}

export function FaslNoorHomeStrip({ now, onOpenCalendar, onOpenFaslSettings }: Props) {
  const { theme } = useTheme();
  const [cfg, setCfg] = useState(() => loadFaslNoorConfig());
  const [, setTick] = useState(0);
  const [showModal, setShowModal] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const sync = () => {
      setCfg(loadFaslNoorConfig());
      setTick((v) => v + 1);
    };
    window.addEventListener(FASL_NOOR_CHANGED_EVENT, sync);
    window.addEventListener(HIJRI_OFFSET_CHANGED_EVENT, sync);
    return () => {
      window.removeEventListener(FASL_NOOR_CHANGED_EVENT, sync);
      window.removeEventListener(HIJRI_OFFSET_CHANGED_EVENT, sync);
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
  };

  useEffect(() => () => stopAudio(), []);

  if (!cfg.showHomeStrip) return null;

  const journey = getFaslNoorJourneyStatus(now);
  const occasions = getDayOccasions(now);
  const dailyDua = getDailyRecommendedDua(now);

  const toggleDuaAudio = () => {
    if (isPlayingAudio) {
      stopAudio();
      return;
    }
    try {
      const el = new Audio(dailyDua.audioUrl);
      audioRef.current = el;
      el.onended = () => setIsPlayingAudio(false);
      el.onerror = () => setIsPlayingAudio(false);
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

  return (
    <>
      {/* نوار باریک و مینیمال مسیر فصل نور + فاز ماه */}
      <button
        type="button"
        data-fasl-noor-strip="true"
        onClick={() => setShowModal(true)}
        className="w-full px-3.5 py-2 rounded-2xl border text-right transition-all active:scale-[0.99] space-y-1.5"
        style={{
          background: journey.isMourning
            ? 'linear-gradient(135deg, rgba(42, 13, 18, 0.88) 0%, rgba(18, 8, 11, 0.94) 100%)'
            : 'linear-gradient(135deg, rgba(10, 48, 39, 0.85) 0%, rgba(5, 22, 18, 0.94) 100%)',
          borderColor: journey.isMourning ? 'rgba(248, 113, 113, 0.4)' : 'rgba(251, 191, 36, 0.35)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-sm leading-none shrink-0" aria-hidden="true">
              {journey.moonEmoji}
            </span>
            <span className="text-[11.5px] font-black text-white truncate">{journey.titleFa}</span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <span
              className="px-2 py-0.5 rounded-full text-[9.5px] font-black"
              style={{
                background: 'rgba(255, 255, 255, 0.1)',
                color: journey.highlightColor,
              }}
            >
              {journey.badgeFa}
            </span>
            <ChevronLeft size={13} color={journey.highlightColor} />
          </div>
        </div>

        {/* خط ممتد مسیر با ۳ نقطهٔ نورانی */}
        <div className="space-y-1">
          <div className="relative h-1.5 w-full rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.12)' }}>
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${journey.progressPercent}%`,
                background: journey.isMourning
                  ? 'linear-gradient(90deg, #991B1B, #F87171)'
                  : 'linear-gradient(90deg, #10B981, #FBBF24)',
              }}
            />
            {journey.mode === 'ramadan' && (
              <>
                <span className="absolute top-0 bottom-0 w-1 rounded-full bg-amber-200" style={{ right: '63%' }} />
                <span className="absolute top-0 bottom-0 w-1 rounded-full bg-amber-200" style={{ right: '70%' }} />
                <span className="absolute top-0 bottom-0 w-1 rounded-full bg-amber-200" style={{ right: '76%' }} />
              </>
            )}
          </div>
          <div className="flex items-center justify-between text-[9px] font-bold" style={{ color: 'rgba(209, 250, 229, 0.78)' }}>
            <span>{journey.milestones[0]}</span>
            <span>{journey.milestones[1]}</span>
            <span>{journey.milestones[2]}</span>
          </div>
        </div>
      </button>

      {/* مودال وسط‌چین اعمال، مناسبت و دعای اختصاصی امروز */}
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
                    <h2 className="text-sm font-black text-app truncate">فصل نور و اعمال امروز</h2>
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
                  className="py-2.5 px-3 rounded-2xl border text-xs font-black flex items-center justify-center gap-1.5 active:scale-95"
                  style={{ borderColor: theme.border, color: theme.text }}
                >
                  <Calendar size={14} />
                  <span>تقویم کامل</span>
                </button>
              </div>

              <div className="flex items-center justify-center gap-1 text-[10px] text-muted">
                <Sparkles size={11} />
                <span>
                  {cfg.masterEnabled
                    ? 'پخش خودکار فصل نور برای ماه‌های رجب، شعبان و رمضان فعال است.'
                    : 'پخش خودکار فصل نور خاموش است (از دکمه بالا هر زمان خواستید فعال کنید).'}
                </span>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}