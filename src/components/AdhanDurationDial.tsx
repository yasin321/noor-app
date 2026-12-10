import { useRef, useState } from 'react';
import { Play, Square, Sparkles } from 'lucide-react';
import { useTheme } from '@/hooks/useTheme';
import { ADHAN_DURATION_STOPS, type AdhanPlaybackDurationMode } from '@/lib/adhans';

interface Props {
  value: AdhanPlaybackDurationMode;
  onChange: (mode: AdhanPlaybackDurationMode) => void;
  fadeOutEnabled?: boolean;
  onToggleFadeOut?: (next: boolean) => void;
  onTestPreview?: () => void;
  isPreviewing?: boolean;
  reciterLabel?: string;
}

const START_DEG = 135; // Bottom-left
const SWEEP_DEG = 270; // 270° luxury crown sweep
const CX = 110;
const CY = 110;
const R = 82;

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function describeArc(cx: number, cy: number, radius: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, radius, startAngle);
  const end = polarToCartesian(cx, cy, radius, endAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

export function AdhanDurationDial({ value, onChange, fadeOutEnabled = true, onToggleFadeOut, onTestPreview, isPreviewing = false, reciterLabel }: Props) {
  const { theme } = useTheme();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const stops = ADHAN_DURATION_STOPS;
  const maxIdx = stops.length - 1;
  const activeIdx = Math.max(
    0,
    stops.findIndex((s) => s.mode === value)
  );
  const activeStop = stops[activeIdx] ?? stops[maxIdx];
  const isFull = activeStop.mode === 'full';
  const progress = maxIdx > 0 ? activeIdx / maxIdx : 1;
  const currentAngle = START_DEG + progress * SWEEP_DEG;

  const triggerHapticTick = () => {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(10);
      }
    } catch {}
  };

  const commitIndex = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(maxIdx, nextIdx));
    if (clamped !== activeIdx) {
      triggerHapticTick();
      onChange(stops[clamped].mode);
    }
  };

  const resolveIndexFromPointer = (clientX: number, clientY: number) => {
    const el = svgRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let deg = (Math.atan2(clientY - cy, clientX - cx) * 180) / Math.PI;
    if (deg < 0) deg += 360;

    // Normalize relative to START_DEG (135° clockwise across 270° to 45°)
    let rel = (deg - START_DEG + 360) % 360;
    if (rel > SWEEP_DEG) {
      // Bottom dead-zone (45°..135°): snap to nearest boundary
      rel = rel < SWEEP_DEG + (360 - SWEEP_DEG) / 2 ? SWEEP_DEG : 0;
    }
    const idx = Math.round((rel / SWEEP_DEG) * maxIdx);
    commitIndex(idx);
  };

  const thumbPos = polarToCartesian(CX, CY, R, currentAngle);
  const trackPath = describeArc(CX, CY, R, START_DEG, START_DEG + SWEEP_DEG);
  const activePath = progress > 0.001 ? describeArc(CX, CY, R, START_DEG, currentAngle) : '';

  const quickPresets: { mode: AdhanPlaybackDurationMode; label: string }[] = [
    { mode: '10s', label: '۱۰ ثانیه' },
    { mode: '30s', label: '۳۰ ثانیه' },
    { mode: '60s', label: '۱ دقیقه' },
    { mode: 'full', label: 'اذان کامل' },
  ];

  return (
    <div
      data-adhan-duration-dial="true"
      className="mb-4 p-4 rounded-3xl border space-y-3"
      style={{
        background: 'linear-gradient(160deg, rgba(10, 48, 39, 0.78) 0%, rgba(5, 22, 18, 0.94) 100%)',
        borderColor: isFull ? 'rgba(251, 191, 36, 0.55)' : 'rgba(52, 211, 153, 0.42)',
        boxShadow: '0 10px 28px rgba(0, 0, 0, 0.28)',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Sparkles size={14} color="#FBBF24" />
            <h2 className="text-sm font-black text-white">گردونهٔ مدت پخش اذان</h2>
          </div>
          <p className="text-[11px] mt-0.5" style={{ color: 'rgba(167, 243, 208, 0.8)' }}>
            حلقه را بچرخانید · پخش دقیق به اندازهٔ ثانیهٔ انتخابی شما
          </p>
        </div>
        <span
          className="px-2.5 py-1 rounded-full text-[10px] font-black shrink-0"
          style={{
            background: isFull ? 'rgba(251, 191, 36, 0.2)' : 'rgba(16, 185, 129, 0.2)',
            color: isFull ? '#FEF08A' : '#A7F3D0',
          }}
        >
          {activeStop.shortFa}
        </span>
      </div>

      {/* گردونهٔ تعاملی ۲۷۰ درجه‌ای با قفل اسکرول لمسی */}
      <div className="flex flex-col items-center">
        <div
          role="slider"
          tabIndex={0}
          aria-label="مدت پخش اذان"
          aria-valuemin={0}
          aria-valuemax={maxIdx}
          aria-valuenow={activeIdx}
          aria-valuetext={activeStop.labelFa}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
              e.preventDefault();
              commitIndex(activeIdx + 1);
            } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
              e.preventDefault();
              commitIndex(activeIdx - 1);
            }
          }}
          className="relative w-[220px] h-[205px] select-none outline-none focus-visible:ring-2 focus-visible:ring-amber-300 rounded-full"
          style={{ touchAction: 'none' }}
        >
          <svg
            ref={svgRef}
            viewBox="0 0 220 210"
            className="w-full h-full overflow-visible cursor-grab active:cursor-grabbing"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setDragging(true);
              resolveIndexFromPointer(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (!dragging) return;
              resolveIndexFromPointer(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              setDragging(false);
              try {
                e.currentTarget.releasePointerCapture(e.pointerId);
              } catch {}
            }}
            onPointerCancel={() => setDragging(false)}
          >
            <defs>
              <linearGradient id="saharDialGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#10B981" />
                <stop offset="60%" stopColor="#34D399" />
                <stop offset="100%" stopColor="#FBBF24" />
              </linearGradient>
            </defs>

            {/* دایرهٔ مرکزی شیشه‌ای */}
            <circle cx={CX} cy={CY} r={62} fill="rgba(4, 21, 18, 0.85)" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />

            {/* ریل پس‌زمینه */}
            <path d={trackPath} fill="none" stroke="rgba(255, 255, 255, 0.12)" strokeWidth="12" strokeLinecap="round" />

            {/* قوس نورانی مقدار انتخابی */}
            {activePath && (
              <path
                d={activePath}
                fill="none"
                stroke={isFull ? '#FBBF24' : 'url(#saharDialGrad)'}
                strokeWidth="12"
                strokeLinecap="round"
              />
            )}

            {/* خط‌کش ایست‌های مغناطیسی دور محیط */}
            {stops.map((st, idx) => {
              const deg = START_DEG + (idx / maxIdx) * SWEEP_DEG;
              const pDot = polarToCartesian(CX, CY, R, deg);
              const pLbl = polarToCartesian(CX, CY, R + 21, deg);
              const passed = idx <= activeIdx;
              const isCurrent = idx === activeIdx;
              return (
                <g key={st.mode}>
                  <circle
                    cx={pDot.x}
                    cy={pDot.y}
                    r={isCurrent ? 3.5 : 2.2}
                    fill={passed ? '#FEF08A' : 'rgba(255,255,255,0.32)'}
                  />
                  <text
                    x={pLbl.x}
                    y={pLbl.y}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize="8.5"
                    fontWeight={isCurrent ? '900' : '700'}
                    fill={isCurrent ? '#FEF08A' : 'rgba(167, 243, 208, 0.7)'}
                  >
                    {st.shortFa}
                  </text>
                </g>
              );
            })}

            {/* دستهٔ درخشان گردونه */}
            <g>
              <circle
                cx={thumbPos.x}
                cy={thumbPos.y}
                r={dragging ? 15 : 13}
                fill={isFull ? 'rgba(251, 191, 36, 0.28)' : 'rgba(52, 211, 153, 0.28)'}
              />
              <circle
                cx={thumbPos.x}
                cy={thumbPos.y}
                r="8.5"
                fill="#FFFFFF"
                stroke={isFull ? '#F59E0B' : '#10B981'}
                strokeWidth="3"
              />
            </g>
          </svg>

          {/* هستهٔ زنده وسط گردونه */}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-10 text-center pb-2">
            <span
              data-dial-value-label="true"
              className="text-lg font-black leading-tight"
              style={{ color: isFull ? '#FEF08A' : '#FFFFFF' }}
            >
              {isFull ? '∞ کامل' : activeStop.labelFa}
            </span>
            <span className="text-[10px] font-bold mt-1 leading-snug" style={{ color: '#A7F3D0' }}>
              {activeStop.descFa}
            </span>
            {reciterLabel && (
              <span className="text-[9px] mt-1 truncate max-w-[105px]" style={{ color: 'rgba(253, 230, 138, 0.75)' }}>
                {reciterLabel}
              </span>
            )}
          </div>
        </div>

        {/* دکمهٔ تست آنی دقیقاً به اندازهٔ مدت انتخابی روی گردونه */}
        {onTestPreview && (
          <button
            type="button"
            onClick={onTestPreview}
            className="mt-1 px-4 py-2 rounded-full border text-xs font-black flex items-center gap-1.5 transition-all active:scale-95"
            style={{
              background: isPreviewing ? 'rgba(239, 68, 68, 0.22)' : 'rgba(251, 191, 36, 0.16)',
              borderColor: isPreviewing ? 'rgba(248, 113, 113, 0.65)' : 'rgba(251, 191, 36, 0.55)',
              color: isPreviewing ? '#FECACA' : '#FEF08A',
            }}
          >
            {isPreviewing ? <Square size={12} fill="currentColor" /> : <Play size={12} fill="currentColor" />}
            <span>{isPreviewing ? 'توقف پیش‌نمایش' : `تست دقیق (${activeStop.labelFa})`}</span>
          </button>
        )}
      </div>

      {/* سوییچ انتخابی کاربر برای پایان نرم یا قطع دقیق */}
      {onToggleFadeOut && (
        <div
          className="rounded-2xl border px-3 py-2.5 flex items-center justify-between gap-2.5"
          style={{
            background: 'rgba(255, 255, 255, 0.04)',
            borderColor: fadeOutEnabled ? 'rgba(52, 211, 153, 0.4)' : 'rgba(255, 255, 255, 0.12)',
          }}
        >
          <div className="min-w-0">
            <p className="text-[11.5px] font-black text-white">پایان نرم صدا (Fade-out ۲.۵ ثانیه)</p>
            <p className="text-[10px] mt-0.5 leading-relaxed" style={{ color: 'rgba(167, 243, 208, 0.78)' }}>
              {isFull
                ? 'در حالت اذان کامل، صوت تا پایان طبیعی پخش می‌شود (این تنظیم برای مدت‌های محدود ذخیره می‌ماند).'
                : fadeOutEnabled
                ? 'در ۲.۵ ثانیهٔ پایانی صدا نرم کم می‌شود و سپس متوقف می‌گردد.'
                : 'صدا تا آخرین ثانیه با ولوم ثابت می‌ماند و دقیقاً سرِ ثانیه قطع می‌شود.'}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-label="پایان نرم صدا"
            aria-checked={fadeOutEnabled}
            data-adhan-fadeout-toggle="true"
            onClick={() => {
              triggerHapticTick();
              onToggleFadeOut(!fadeOutEnabled);
            }}
            className="w-11 h-6 rounded-full p-0.5 flex items-center shrink-0 transition-all"
            style={{
              background: fadeOutEnabled ? '#10B981' : 'rgba(255, 255, 255, 0.18)',
              justifyContent: fadeOutEnabled ? 'flex-start' : 'flex-end',
            }}
          >
            <span className="w-5 h-5 rounded-full bg-white shadow block" />
          </button>
        </div>
      )}

      {/* ۴ چیپ میان‌بر سریع زیر گردونه */}
      <div className="grid grid-cols-4 gap-1.5 pt-1">
        {quickPresets.map((opt) => {
          const active = value === opt.mode;
          return (
            <button
              key={opt.mode}
              type="button"
              data-dial-preset={opt.mode}
              onClick={() => {
                triggerHapticTick();
                onChange(opt.mode);
              }}
              className="py-2 px-1.5 rounded-xl border text-[11px] font-black text-center transition-all active:scale-95"
              style={{
                background: active ? theme.primary : 'rgba(255, 255, 255, 0.05)',
                borderColor: active ? theme.primary : 'rgba(255, 255, 255, 0.12)',
                color: active ? theme.bg : '#ECFDF5',
              }}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}