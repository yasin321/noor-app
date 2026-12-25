import { createPortal } from 'react-dom';
import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  Download,
  Hand,
  Heart,
  RotateCcw,
  Share2,
  Wind,
  X,
} from 'lucide-react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { useTheme } from '@/hooks/useTheme';

interface NativeMoodShareBridge {
  shareContent(opts: {
    title?: string;
    text?: string;
    imageBase64?: string;
    fileName?: string;
  }): Promise<{ shared?: boolean }>;
}
const NativeMoodShare = registerPlugin<NativeMoodShareBridge>('NoorAlarm');
import { useI18n } from '@/i18n';
import { toFaDigits } from '@/lib/jalali';
import {
  MOOD_GUIDANCE_CATALOG,
  advanceCardIndexForMood,
  getMoodById,
  getRecentMoodHistory,
  getSavedCardIndexForMood,
  recordMoodCheckIn,
  type MoodGuidanceCard,
  type MoodId,
} from '@/data/moodGuidanceCatalog';

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function renderMoodStoryCardDataUrl(opts: {
  moodEmoji: string;
  moodLabel: string;
  accentHex: string;
  surahBadge: string;
  reflection: string;
  dua: string;
  dhikrArabic: string;
  isFa: boolean;
}): string | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const bgGrad = ctx.createLinearGradient(0, 0, 1080, 1350);
  bgGrad.addColorStop(0, '#041422');
  bgGrad.addColorStop(0.55, '#072733');
  bgGrad.addColorStop(1, '#041C1A');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 1080, 1350);

  const glow = ctx.createRadialGradient(540, 420, 40, 540, 420, 520);
  glow.addColorStop(0, `${opts.accentHex}38`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1080, 1350);

  ctx.strokeStyle = 'rgba(249, 204, 89, 0.52)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(64, 1270);
  ctx.lineTo(64, 340);
  ctx.bezierCurveTo(64, 155, 250, 90, 540, 58);
  ctx.bezierCurveTo(830, 90, 1016, 155, 1016, 340);
  ctx.lineTo(1016, 1270);
  ctx.closePath();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(82, 227, 182, 0.24)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(86, 1248);
  ctx.lineTo(86, 348);
  ctx.bezierCurveTo(86, 178, 264, 114, 540, 84);
  ctx.bezierCurveTo(816, 114, 994, 178, 994, 348);
  ctx.lineTo(994, 1248);
  ctx.closePath();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.direction = opts.isFa ? 'rtl' : 'ltr';
  const fontFamily = 'Vazirmatn, Tahoma, system-ui, sans-serif';

  ctx.fillStyle = '#F9CC59';
  ctx.font = `700 34px ${fontFamily}`;
  ctx.fillText(`${opts.moodEmoji}  ${opts.moodLabel}`, 540, 210);

  ctx.fillStyle = '#6BF2C7';
  ctx.font = `700 28px ${fontFamily}`;
  ctx.fillText(opts.surahBadge, 540, 268);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 44px ${fontFamily}`;
  const reflLines = wrapCanvasText(ctx, opts.reflection, 820);
  let y = 415;
  for (const line of reflLines) {
    ctx.fillText(line, 540, y);
    y += 72;
  }

  y += 26;
  ctx.strokeStyle = 'rgba(249, 204, 89, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(320, y);
  ctx.lineTo(760, y);
  ctx.stroke();
  y += 74;

  ctx.fillStyle = '#D7F7EE';
  ctx.font = `600 34px ${fontFamily}`;
  const duaLines = wrapCanvasText(ctx, `«${opts.dua}»`, 800);
  for (const line of duaLines) {
    ctx.fillText(line, 540, y);
    y += 58;
  }

  const pillY = Math.min(1045, Math.max(y + 42, 920));
  ctx.fillStyle = 'rgba(5, 40, 36, 0.85)';
  ctx.strokeStyle = opts.accentHex;
  ctx.lineWidth = 2.5;
  drawRoundedRectPath(ctx, 140, pillY, 800, 108, 54);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFE9A3';
  ctx.font = `800 36px ${fontFamily}`;
  ctx.fillText(opts.dhikrArabic, 540, pillY + 67);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.font = `700 26px ${fontFamily}`;
  ctx.fillText(
    opts.isFa ? 'وقت سحر · نصب رایگان از کافه‌بازار' : 'Sahar Time · Living Prayer & Soul Companion',
    540,
    1220
  );

  return canvas.toDataURL('image/png');
}

export function getBreathingPhaseState(elapsedSec: number): {
  phase: 'inhale' | 'hold' | 'exhale';
  scale: number;
  remainingInCycle: number;
} {
  const cycleSec = ((elapsedSec % 12) + 12) % 12;
  if (cycleSec < 4) {
    return { phase: 'inhale', scale: 1.18, remainingInCycle: 4 - cycleSec };
  }
  if (cycleSec < 6) {
    return { phase: 'hold', scale: 1.18, remainingInCycle: 6 - cycleSec };
  }
  return { phase: 'exhale', scale: 0.84, remainingInCycle: 12 - cycleSec };
}

interface MoodGuidanceModalProps {
  initialMoodId: MoodId;
  onClose: () => void;
  onOpenSurah: (surahNumber: number) => void;
  onStartDhikr: (preferredDhikrId: string, targetCount: number) => void;
}

export function MoodGuidanceModal({
  initialMoodId,
  onClose,
  onOpenSurah,
  onStartDhikr,
}: MoodGuidanceModalProps) {
  const { theme } = useTheme();
  const { lang, dir } = useI18n();
  const isFa = lang === 'fa';

  const [selectedMoodId, setSelectedMoodId] = useState<MoodId>(initialMoodId);
  const [cardIndex, setCardIndex] = useState<number>(() => getSavedCardIndexForMood(initialMoodId));
  const [history, setHistory] = useState(() => getRecentMoodHistory());
  const [breathingActive, setBreathingActive] = useState(false);
  const [breathElapsed, setBreathElapsed] = useState(0);
  const [copied, setCopied] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  const mood = useMemo(() => getMoodById(selectedMoodId), [selectedMoodId]);
  const card: MoodGuidanceCard = mood.cards[cardIndex % mood.cards.length] ?? mood.cards[0];

  useEffect(() => {
    const next = recordMoodCheckIn(selectedMoodId);
    setHistory(next);
    setCardIndex(getSavedCardIndexForMood(selectedMoodId));
    setBreathingActive(false);
    setBreathElapsed(0);
    window.dispatchEvent(new Event('noor-mood-updated'));
  }, [selectedMoodId]);

  useEffect(() => {
    if (!breathingActive) return;
    if (breathElapsed >= 30) {
      setBreathingActive(false);
      setShareFeedback(isFa ? '✨ ۳۰ ثانیه آرام‌سازی کامل شد' : '✨ 30-second calm reset complete');
      const doneTimer = window.setTimeout(() => setShareFeedback(null), 2600);
      return () => window.clearTimeout(doneTimer);
    }
    const tick = window.setInterval(() => {
      setBreathElapsed((prev) => {
        const next = prev + 1;
        const mod = next % 12;
        if ((mod === 0 || mod === 4 || mod === 6) && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          try {
            navigator.vibrate(25);
          } catch {
            // ignore
          }
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(tick);
  }, [breathingActive, breathElapsed, isFa]);

  const breathState = getBreathingPhaseState(breathElapsed);
  const breathRemainingTotal = Math.max(0, 30 - breathElapsed);

  const surahBadge = isFa
    ? `${card.surahNameFa} · آیه ${toFaDigits(String(card.ayahNumber))}`
    : `${card.surahNameEn} · Ayah ${card.ayahNumber}`;

  const reflectionText = isFa ? card.reflectionFa : card.reflectionEn;
  const duaText = isFa ? card.duaFa : card.duaEn;
  const microStepText = isFa ? card.microStepFa : card.microStepEn;

  const handleNextCard = () => {
    const next = advanceCardIndexForMood(selectedMoodId, cardIndex);
    setCardIndex(next);
  };

  const handleCopyText = async () => {
    const text = [
      `${mood.emoji} ${isFa ? mood.labelFa : mood.labelEn} (${surahBadge})`,
      '',
      reflectionText,
      '',
      `🤲 ${duaText}`,
      `📿 ${card.dhikrArabic}`,
      '',
      isFa ? '— وقت سحر' : '— Sahar Time',
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setShareFeedback(isFa ? 'امکان کپی مستقیم نبود' : 'Clipboard unavailable');
      window.setTimeout(() => setShareFeedback(null), 2000);
    }
  };

  const handleShareStoryCard = async () => {
    // اطمینان از بارگذاری فونت Vazirmatn پیش از رسم کارت ۱۰۸۰×۱۳۵۰
    if (typeof document !== 'undefined' && 'fonts' in document) {
      try {
        await Promise.race([
          (document as Document & { fonts?: { ready?: Promise<unknown> } }).fonts?.ready,
          new Promise((r) => window.setTimeout(r, 600)),
        ]);
      } catch {}
    }

    const dataUrl = renderMoodStoryCardDataUrl({
      moodEmoji: mood.emoji,
      moodLabel: isFa ? mood.labelFa : mood.labelEn,
      accentHex: mood.accentHex,
      surahBadge,
      reflection: reflectionText,
      dua: duaText,
      dhikrArabic: card.dhikrArabic,
      isFa,
    });
    if (!dataUrl) return;

    const shareTitle = isFa ? 'همراه دل · وقت سحر' : 'Sahar Time · Soul Companion';
    const shareCaption = isFa
      ? `${mood.emoji} ${mood.labelFa} (${surahBadge})\n${reflectionText}\n\n✨ وقت سحر (نصب رایگان از کافه‌بازار)`
      : `${mood.emoji} ${mood.labelEn} (${surahBadge})\n${reflectionText}\n\n✨ Sahar Time`;

    // ۱. در اندروید: استفاده مستقیم از FileProvider + Android Share Sheet (ایتا، بله، تلگرام، واتساپ، اینستاگرام)
    if (Capacitor.isNativePlatform()) {
      try {
        await NativeMoodShare.shareContent({
          title: shareTitle,
          text: shareCaption,
          imageBase64: dataUrl,
          fileName: `noor_mood_${mood.id}_story.png`,
        });
        setShareFeedback(isFa ? '✨ کارت استوری آماده اشتراک‌گذاری شد!' : '✨ Story card ready to share!');
        window.setTimeout(() => setShareFeedback(null), 2400);
        return;
      } catch {
        // ادامه به مسیر وب/دانلود
      }
    }

    try {
      const blob = await (await fetch(dataUrl)).blob();
      const file = new File([blob], `noor-${mood.id}-card.png`, { type: 'image/png' });
      const nav = navigator as Navigator & {
        canShare?: (data: ShareData) => boolean;
      };
      if (typeof nav.share === 'function' && (!nav.canShare || nav.canShare({ files: [file] }))) {
        await nav.share({
          files: [file],
          title: shareTitle,
          text: shareCaption,
        });
        return;
      }
    } catch {
      // fallback to download
    }

    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `noor-${mood.id}-story.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setShareFeedback(isFa ? '🖼️ کارت استوری ذخیره شد!' : '🖼️ Story card saved!');
    window.setTimeout(() => setShareFeedback(null), 2400);
  };

  const recentEmojis = useMemo(
    () => history.slice(0, 5).map((r) => getMoodById(r.moodId)),
    [history]
  );

  const modalPortalNode = (
    <div
      dir={dir}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/75 backdrop-blur-md"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={isFa ? 'همراه حال الان تو' : 'Soul Companion'}
    >
      <div
        className="w-full max-w-md max-h-[90dvh] rounded-[28px] border shadow-2xl flex flex-col overflow-hidden"
        style={{
          background: theme.bg,
          borderColor: mood.accentHex,
          boxShadow: `0 20px 55px rgba(0, 0, 0, 0.55), 0 0 28px ${mood.glowHex}`,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Header */}
        <div
          className="px-4 py-3.5 border-b flex items-center justify-between gap-2 shrink-0"
          style={{
            background: `linear-gradient(135deg, ${mood.glowHex}, ${theme.card})`,
            borderColor: theme.border,
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-10 h-10 rounded-2xl flex items-center justify-center text-xl shrink-0 border"
              style={{ background: 'rgba(0,0,0,0.25)', borderColor: mood.accentHex }}
            >
              {mood.emoji}
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-black truncate" style={{ color: theme.text }}>
                {isFa ? mood.labelFa : mood.labelEn}
              </h2>
              <p className="text-[10.5px] font-bold truncate" style={{ color: mood.accentHex }}>
                {isFa ? mood.shortTagFa : mood.shortTagEn} · {surahBadge}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isFa ? 'بستن' : 'Close'}
            className="w-9 h-9 rounded-2xl border flex items-center justify-center transition-transform active:scale-95 shrink-0"
            style={{ background: theme.card, borderColor: theme.border, color: theme.text }}
          >
            <X size={17} />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 space-y-3.5 overflow-y-auto flex-1">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {MOOD_GUIDANCE_CATALOG.map((item) => {
              const active = item.id === selectedMoodId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedMoodId(item.id)}
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[10.5px] font-extrabold transition-transform active:scale-95"
                  style={{
                    background: active ? item.glowHex : theme.card,
                    borderColor: active ? item.accentHex : theme.border,
                    color: theme.text,
                    opacity: active ? 1 : 0.72,
                  }}
                >
                  <span>{item.emoji}</span>
                  <span>{isFa ? item.labelFa : item.labelEn}</span>
                </button>
              );
            })}
          </div>

          <div
            className="rounded-3xl p-4 border relative overflow-hidden space-y-3"
            style={{
              background: `linear-gradient(160deg, ${theme.card} 0%, ${mood.glowHex} 100%)`,
              borderColor: mood.accentHex,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10.5px] font-black"
                style={{
                  background: 'rgba(0,0,0,0.28)',
                  color: mood.accentHex,
                  border: `1px solid ${mood.accentHex}`,
                }}
              >
                <BookOpen size={12} />
                <span>{surahBadge}</span>
              </span>

              {mood.cards.length > 1 && (
                <button
                  type="button"
                  onClick={handleNextCard}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black border transition-transform active:scale-95"
                  style={{
                    background: 'rgba(0,0,0,0.25)',
                    borderColor: theme.border,
                    color: theme.text,
                  }}
                >
                  <RotateCcw size={11} />
                  <span>{isFa ? 'پیام بعدی' : 'Next'}</span>
                </button>
              )}
            </div>

            <p className="text-[13.5px] font-bold leading-7" style={{ color: theme.text }}>
              {reflectionText}
            </p>

            <div
              className="rounded-2xl p-3 border"
              style={{
                background: 'rgba(0,0,0,0.24)',
                borderColor: 'rgba(255,255,255,0.12)',
              }}
            >
              <div className="flex items-center gap-1.5 mb-1 text-[10.5px] font-black" style={{ color: '#F9CC59' }}>
                <Heart size={12} />
                <span>{isFa ? 'دعای کوتاه این لحظه' : 'Short Dua for Right Now'}</span>
              </div>
              <p className="text-xs font-semibold leading-6" style={{ color: theme.text }}>
                «{duaText}»
              </p>
            </div>

            <p className="text-[11px] font-semibold leading-5 opacity-80" style={{ color: theme.text }}>
              💡 {microStepText}
            </p>
          </div>

          <div
            className="rounded-3xl p-3.5 border"
            style={{ background: theme.card, borderColor: theme.border }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Wind size={16} color={mood.accentHex} />
                <div>
                  <div className="text-xs font-black" style={{ color: theme.text }}>
                    {isFa ? '۳۰ ثانیه تنفس آرام‌بخش با ذکر' : '30-Sec Breathing + Dhikr Reset'}
                  </div>
                  <div className="text-[10px] font-medium opacity-75" style={{ color: theme.text }}>
                    {isFa ? 'دم ۴ث · مکث ۲ث · بازدم ۶ث' : 'Inhale 4s · Hold 2s · Exhale 6s'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (breathingActive) {
                    setBreathingActive(false);
                  } else {
                    setBreathElapsed(0);
                    setBreathingActive(true);
                  }
                }}
                className="px-3 py-1.5 rounded-xl text-[11px] font-black border transition-transform active:scale-95"
                style={{
                  background: breathingActive ? 'rgba(239, 68, 68, 0.16)' : mood.glowHex,
                  borderColor: breathingActive ? '#F87171' : mood.accentHex,
                  color: theme.text,
                }}
              >
                {breathingActive
                  ? isFa
                    ? 'توقف'
                    : 'Stop'
                  : isFa
                  ? 'شروع آرام‌سازی'
                  : 'Start Calm'}
              </button>
            </div>

            {breathingActive && (
              <div className="mt-3.5 flex flex-col items-center justify-center py-3 gap-3">
                <div
                  className="w-24 h-24 rounded-full flex flex-col items-center justify-center border-2 transition-transform duration-1000 ease-in-out"
                  style={{
                    transform: `scale(${breathState.scale})`,
                    background: `radial-gradient(circle, ${mood.glowHex} 0%, rgba(0,0,0,0.3) 100%)`,
                    borderColor: mood.accentHex,
                    boxShadow: `0 0 24px ${mood.glowHex}`,
                  }}
                >
                  <span className="text-lg font-black tabular-nums" style={{ color: '#F9CC59' }}>
                    {isFa ? toFaDigits(String(breathRemainingTotal)) : breathRemainingTotal}s
                  </span>
                  <span className="text-[10px] font-black" style={{ color: theme.text }}>
                    {breathState.phase === 'inhale'
                      ? isFa
                        ? 'دم آرام'
                        : 'Inhale'
                      : breathState.phase === 'hold'
                      ? isFa
                        ? 'مکث'
                        : 'Hold'
                      : isFa
                      ? 'بازدم'
                      : 'Exhale'}
                  </span>
                </div>
                <p className="text-xs font-extrabold text-center" style={{ color: mood.accentHex }}>
                  {breathState.phase === 'exhale'
                    ? isFa
                      ? mood.breathOutFa
                      : mood.breathOutEn
                    : isFa
                    ? mood.breathInFa
                    : mood.breathInEn}
                </p>
                <p className="text-sm font-black text-center" style={{ color: '#FFE9A3' }}>
                  {card.dhikrArabic}
                </p>
              </div>
            )}
          </div>

          <div
            className="rounded-3xl p-3.5 border space-y-3"
            style={{ background: theme.card, borderColor: theme.border }}
          >
            <div className="text-center space-y-1">
              <div className="text-[10px] font-black opacity-75" style={{ color: theme.text }}>
                {isFa ? 'ذکر آرام‌بخش این حال' : 'Recommended Dhikr'}
              </div>
              <div className="text-base font-black" style={{ color: '#F9CC59' }}>
                {card.dhikrArabic}
              </div>
              <div className="text-[11px] font-bold opacity-75" style={{ color: theme.text }}>
                {isFa
                  ? `${card.dhikrLabelFa} · ${toFaDigits(String(card.dhikrTarget))} مرتبه`
                  : `${card.dhikrLabelEn} · ${card.dhikrTarget}×`}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onOpenSurah(card.surahNumber)}
                className="py-2.5 px-3 rounded-2xl border text-xs font-black flex items-center justify-center gap-1.5 transition-transform active:scale-95"
                style={{
                  background: `color-mix(in srgb, ${theme.primary} 16%, transparent)`,
                  borderColor: theme.primary,
                  color: theme.text,
                }}
              >
                <BookOpen size={14} color={theme.primary} />
                <span>{isFa ? 'مطالعه در قرآن' : 'Open Surah'}</span>
              </button>

              <button
                type="button"
                onClick={() => onStartDhikr(card.preferredDhikrId, card.dhikrTarget)}
                className="py-2.5 px-3 rounded-2xl border text-xs font-black flex items-center justify-center gap-1.5 transition-transform active:scale-95"
                style={{
                  background: `color-mix(in srgb, ${theme.accent} 16%, transparent)`,
                  borderColor: theme.accent,
                  color: theme.text,
                }}
              >
                <Hand size={14} color={theme.accent} />
                <span>{isFa ? 'شروع در تسبیح' : 'Start Tasbih'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleShareStoryCard}
              className="py-2.5 px-3 rounded-2xl border text-xs font-black flex items-center justify-center gap-1.5 transition-transform active:scale-95"
              style={{
                background: mood.glowHex,
                borderColor: mood.accentHex,
                color: theme.text,
              }}
            >
              {typeof navigator !== 'undefined' && 'share' in navigator ? (
                <Share2 size={14} color={mood.accentHex} />
              ) : (
                <Download size={14} color={mood.accentHex} />
              )}
              <span>{isFa ? 'ساخت کارت استوری' : 'Share Story Card'}</span>
            </button>

            <button
              type="button"
              onClick={handleCopyText}
              className="py-2.5 px-3 rounded-2xl border text-xs font-black flex items-center justify-center gap-1.5 transition-transform active:scale-95"
              style={{ background: theme.card, borderColor: theme.border, color: theme.text }}
            >
              {copied ? <Check size={14} color="#34D399" /> : <Copy size={14} />}
              <span>{copied ? (isFa ? 'کپی شد' : 'Copied') : isFa ? 'کپی متن' : 'Copy Text'}</span>
            </button>
          </div>

          {shareFeedback && (
            <div
              className="text-center text-[11px] font-black py-1.5 px-3 rounded-xl"
              style={{ background: 'rgba(52, 211, 153, 0.16)', color: '#6EE7B7' }}
            >
              {shareFeedback}
            </div>
          )}

          {recentEmojis.length > 0 && (
            <div
              className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl border text-[10px]"
              style={{ background: theme.card, borderColor: theme.border, color: theme.text }}
            >
              <span className="opacity-75">
                {isFa ? '🔒 نبض حال‌های اخیر (فقط روی گوشی شما):' : '🔒 Recent mood pulse (on-device only):'}
              </span>
              <span className="flex items-center gap-1 text-sm">
                {recentEmojis.map((m, idx) => (
                  <span key={`${m.id}-${idx}`} title={isFa ? m.labelFa : m.labelEn}>
                    {m.emoji}
                  </span>
                ))}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
  return typeof document !== 'undefined' ? createPortal(modalPortalNode, document.body) : modalPortalNode;
}

export default MoodGuidanceModal;