import { useEffect, useMemo, useRef, useState } from 'react';
import { Clock, Moon, Sun, Sunrise, Sunset } from 'lucide-react';
import type { PrayerTimes } from '@/lib/prayerTimes';
import { toFaDigits } from '@/lib/jalali';
import '@/styles/noor-living-sky.css';

export type LivingSkyPhase = 'night' | 'dawn' | 'morning' | 'noon' | 'afternoon' | 'sunset';

export interface LivingSkyNextPrayer {
  key: string;
  nameLabel: string;
  time: string;
  remaining: string;
  progress?: number;
}

interface Props {
  times: PrayerTimes;
  nextPrayer: LivingSkyNextPrayer;
  timezone: string;
  now: Date;
}

const ALL_PHASES: readonly LivingSkyPhase[] = [
  'night',
  'dawn',
  'morning',
  'noon',
  'afternoon',
  'sunset',
] as const;

const PHASE_META: Record<
  LivingSkyPhase,
  {
    label: string;
    Icon: typeof Sun;
  }
> = {
  night: { label: 'خلوت شب', Icon: Moon },
  dawn: { label: 'سپیده‌دم', Icon: Sunrise },
  morning: { label: 'صبح روشن', Icon: Sun },
  noon: { label: 'میانه روز', Icon: Sun },
  afternoon: { label: 'عصر طلایی', Icon: Sunset },
  sunset: { label: 'شفق مغرب', Icon: Sunset },
};

const PRAYER_CYCLE_KEYS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

// ============================================================================
// ریاضی دقیق Cubic Bézier برای طاق محراب اسلیمی (viewBox: 0 0 360 300)
// هم خط محراب و هم حرکت گوی نور و دنباله ۳لایه از همین ۴ قطعه ساخته می‌شوند
// ============================================================================
type Pt = readonly [number, number];
type CubicSeg = readonly [Pt, Pt, Pt, Pt];

const OGEE_ARCH_SEGMENTS: readonly CubicSeg[] = [
  [[16, 212], [16, 94], [74, 48], [128, 36]],   // پای چپ تا شانه چپ
  [[128, 36], [154, 30], [170, 18], [180, 8]],  // شانه چپ تا نوک محراب
  [[180, 8], [190, 18], [206, 30], [232, 36]],  // نوک محراب تا شانه راست
  [[232, 36], [286, 48], [344, 94], [344, 212]], // شانه راست تا پای راست
] as const;

const OGEE_OUTER_ARCH_D =
  'M 16 286 L 16 212 C 16 94, 74 48, 128 36 C 154 30, 170 18, 180 8 C 190 18, 206 30, 232 36 C 286 48, 344 94, 344 212 L 344 286';

const OGEE_INNER_ARCH_D =
  'M 23 279 L 23 212 C 23 101, 78 57, 130 46 C 155 40, 170 29, 180 19 C 190 29, 205 40, 230 46 C 282 57, 337 101, 337 212 L 337 279';

function evalCubic(seg: CubicSeg, t: number): { x: number; y: number } {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  const x = uuu * seg[0][0] + 3 * uu * t * seg[1][0] + 3 * u * tt * seg[2][0] + ttt * seg[3][0];
  const y = uuu * seg[0][1] + 3 * uu * t * seg[1][1] + 3 * u * tt * seg[2][1] + ttt * seg[3][1];
  return { x, y };
}

interface ArchSample {
  x: number;
  y: number;
  s: number; // نرمال‌شده در [0, 1] بر اساس طول واقعی قوس
}

const ARCH_LUT: readonly ArchSample[] = (() => {
  const raw: Array<{ x: number; y: number; dist: number }> = [];
  const stepsPerSeg = 40;
  let totalDist = 0;
  let prev: { x: number; y: number } | null = null;

  for (let sIdx = 0; sIdx < OGEE_ARCH_SEGMENTS.length; sIdx++) {
    const seg = OGEE_ARCH_SEGMENTS[sIdx];
    const startStep = sIdx === 0 ? 0 : 1;
    for (let i = startStep; i <= stepsPerSeg; i++) {
      const pt = evalCubic(seg, i / stepsPerSeg);
      if (prev) {
        totalDist += Math.hypot(pt.x - prev.x, pt.y - prev.y);
      }
      raw.push({ x: pt.x, y: pt.y, dist: totalDist });
      prev = pt;
    }
  }

  return raw.map((item) => ({
    x: item.x,
    y: item.y,
    s: totalDist > 0 ? item.dist / totalDist : 0,
  }));
})();

export function getArchOrbPoint(progress: number): { x: number; y: number } {
  const p = clamp01(progress);
  if (p <= 0) {
    return { x: Number(ARCH_LUT[0].x.toFixed(2)), y: Number(ARCH_LUT[0].y.toFixed(2)) };
  }
  const last = ARCH_LUT[ARCH_LUT.length - 1];
  if (p >= 1) {
    return { x: Number(last.x.toFixed(2)), y: Number(last.y.toFixed(2)) };
  }

  // جست‌وجوی دودویی روی جدول طول قوس برای سرعت کاملاً یکنواخت گوی روی محراب
  let lo = 0;
  let hi = ARCH_LUT.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (ARCH_LUT[mid].s <= p) lo = mid;
    else hi = mid;
  }
  const a = ARCH_LUT[lo];
  const b = ARCH_LUT[hi];
  const span = Math.max(1e-6, b.s - a.s);
  const ratio = (p - a.s) / span;
  return {
    x: Number((a.x + (b.x - a.x) * ratio).toFixed(2)),
    y: Number((a.y + (b.y - a.y) * ratio).toFixed(2)),
  };
}

function buildArchPathSegment(startP: number, endP: number, steps = 32): string {
  const a = clamp01(startP);
  const b = clamp01(endP);
  if (b <= a) {
    const pt = getArchOrbPoint(a);
    return `M ${pt.x} ${pt.y}`;
  }
  const cmds: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = a + ((b - a) * i) / steps;
    const pt = getArchOrbPoint(t);
    cmds.push(`${i === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`);
  }
  return cmds.join(' ');
}

export function parseClockToMinutes(value: string): number {
  const parts = String(value || '00:00').split(':').map(Number);
  const h = Number.isFinite(parts[0]) ? parts[0] : 0;
  const m = Number.isFinite(parts[1]) ? parts[1] : 0;
  return (((h % 24) + 24) % 24) * 60 + Math.max(0, Math.min(59, m));
}

export function getCityClockSeconds(date: Date, timezone: string): number {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(date);
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
    const h = get('hour') % 24;
    const m = get('minute') % 60;
    const s = get('second') % 60;
    return h * 3600 + m * 60 + s;
  } catch {
    return date.getHours() * 3600 + date.getMinutes() * 60 + date.getSeconds();
  }
}

export function getLivingSkyPhase(nowMinutes: number, times: PrayerTimes): LivingSkyPhase {
  const fajr = parseClockToMinutes(times.fajr);
  const sunrise = parseClockToMinutes(times.sunrise);
  const dhuhr = parseClockToMinutes(times.dhuhr);
  const asr = parseClockToMinutes(times.asr);
  const maghrib = parseClockToMinutes(times.maghrib);
  const isha = parseClockToMinutes(times.isha);

  if (nowMinutes < fajr || nowMinutes >= isha) return 'night';
  if (nowMinutes < sunrise) return 'dawn';
  if (nowMinutes < dhuhr) return 'morning';
  if (nowMinutes < asr) return 'noon';
  if (nowMinutes < maghrib) return 'afternoon';
  return 'sunset';
}

export function getSolarArcProgress(nowMinutes: number, times: PrayerTimes): number {
  const sunrise = parseClockToMinutes(times.sunrise);
  const maghrib = parseClockToMinutes(times.maghrib);
  if (nowMinutes <= sunrise) return 0;
  if (nowMinutes >= maghrib) return 1;
  return clamp01((nowMinutes - sunrise) / Math.max(1, maghrib - sunrise));
}

export function getPrayerWindowProgress(
  citySeconds: number,
  times: PrayerTimes,
  nextKey: string
): number {
  const idx = PRAYER_CYCLE_KEYS.indexOf(nextKey as (typeof PRAYER_CYCLE_KEYS)[number]);
  const key = idx >= 0 ? PRAYER_CYCLE_KEYS[idx] : 'fajr';
  const prevKey =
    idx >= 0
      ? PRAYER_CYCLE_KEYS[(idx - 1 + PRAYER_CYCLE_KEYS.length) % PRAYER_CYCLE_KEYS.length]
      : 'isha';

  const startSec = parseClockToMinutes(times[prevKey]) * 60;
  let endSec = parseClockToMinutes(times[key]) * 60;
  let curSec = citySeconds;

  if (endSec <= startSec) endSec += 86400;
  if (curSec < startSec) curSec += 86400;

  return clamp01((curSec - startSec) / Math.max(1, endSec - startSec));
}

export function formatCountdownHMSFa(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  const raw = [
    String(h).padStart(2, '0'),
    String(m).padStart(2, '0'),
    String(s).padStart(2, '0'),
  ].join(':');
  return toFaDigits(raw);
}

function getShortCountdownTarget(key: string): string {
  switch (key) {
    case 'fajr':
      return 'تا اذان صبح';
    case 'sunrise':
      return 'تا طلوع';
    case 'dhuhr':
      return 'تا اذان ظهر';
    case 'asr':
      return 'تا اذان عصر';
    case 'maghrib':
      return 'تا اذان مغرب';
    case 'isha':
      return 'تا اذان عشاء';
    case 'midnight':
      return 'تا نیمه‌شب';
    default:
      return 'تا اذان';
  }
}

export function NoorLivingSkyCard({ times, nextPrayer, timezone, now }: Props) {
  const [clock, setClock] = useState<Date>(() => now);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [adhanPulse, setAdhanPulse] = useState<boolean>(false);
  const prevPhaseRef = useRef<LivingSkyPhase | null>(null);
  const prevPrayerKeyRef = useRef<string | null>(null);

  useEffect(() => {
    setClock(now);
  }, [now]);

  // توقف خودکار انیمیشن و تایمر در پس‌زمینه گوشی برای حفظ باتری
  useEffect(() => {
    const handleVisibility = () => {
      const hidden = typeof document !== 'undefined' && document.hidden;
      setIsPaused(hidden);
      if (!hidden) setClock(new Date());
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  useEffect(() => {
    if (isPaused) return;
    const timer = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, [isPaused]);

  const citySeconds = useMemo(() => getCityClockSeconds(clock, timezone), [clock, timezone]);
  const nowMinutes = Math.floor(citySeconds / 60);

  const phase = useMemo(() => getLivingSkyPhase(nowMinutes, times), [nowMinutes, times]);
  const meta = PHASE_META[phase];
  const PhaseIcon = meta.Icon;

  const progress = useMemo(
    () => getPrayerWindowProgress(citySeconds, times, nextPrayer.key),
    [citySeconds, times, nextPrayer.key]
  );

  const solarProgress = useMemo(() => getSolarArcProgress(nowMinutes, times), [nowMinutes, times]);

  // فلش نورانی کوتاه هنگام تغییر صحنه یا رسیدن لحظه اذان
  useEffect(() => {
    const phaseChanged = prevPhaseRef.current !== null && prevPhaseRef.current !== phase;
    const prayerChanged = prevPrayerKeyRef.current !== null && prevPrayerKeyRef.current !== nextPrayer.key;
    prevPhaseRef.current = phase;
    prevPrayerKeyRef.current = nextPrayer.key;
    if (phaseChanged || prayerChanged) {
      setAdhanPulse(true);
      const t = window.setTimeout(() => setAdhanPulse(false), 4200);
      return () => window.clearTimeout(t);
    }
  }, [phase, nextPrayer.key]);

  // شمارش معکوس دقیق ثانیه‌ای
  const targetSeconds = parseClockToMinutes(nextPrayer.time) * 60;
  let remainingSeconds = targetSeconds - citySeconds;
  if (remainingSeconds <= 0) remainingSeconds += 86400;
  const countdownText = formatCountdownHMSFa(remainingSeconds);
  const prayerTimeFa = toFaDigits(nextPrayer.time);

  // موقعیت خورشید در آسمان (روز)
  const sunX = Number((60 + solarProgress * 240).toFixed(1));
  const sunY = Number((174 - Math.sin(solarProgress * Math.PI) * 108).toFixed(1));
  const isNight = phase === 'night';

  // دنباله ۳لایه نورانی قفل‌شده روی منحنی Cubic Bézier محراب
  const sweptTrailPath = useMemo(() => buildArchPathSegment(0, progress, 36), [progress]);
  const cometOuterPath = useMemo(
    () => buildArchPathSegment(Math.max(0, progress - 0.28), progress, 24),
    [progress]
  );
  const cometCorePath = useMemo(
    () => buildArchPathSegment(Math.max(0, progress - 0.14), progress, 16),
    [progress]
  );
  const orb = useMemo(() => getArchOrbPoint(progress), [progress]);

  // ستاره‌های آسمان شب و سپیده‌دم
  const stars = useMemo(
    () =>
      Array.from({ length: 30 }, (_, i) => ({
        x: 28 + ((i * 67 + 19) % 304),
        y: 34 + ((i * 39 + 11) % 136),
        r: i % 5 === 0 ? 1.65 : i % 3 === 0 ? 1.2 : 0.85,
        delay: `${((i % 8) * 0.44).toFixed(2)}s`,
      })),
    []
  );

  // کپسول پایین: وقت خورشیدی بعدی + فاز زنده آسمان (بدون تاریخ تکراری)
  const solarPill = useMemo(() => {
    if (phase === 'night' || phase === 'dawn') {
      return { label: 'طلوع', time: toFaDigits(times.sunrise), Icon: Sunrise };
    }
    if (phase === 'sunset') {
      return { label: 'عشاء', time: toFaDigits(times.isha), Icon: Moon };
    }
    return { label: 'مغرب', time: toFaDigits(times.maghrib), Icon: Sunset };
  }, [phase, times.sunrise, times.maghrib, times.isha]);
  const SolarPillIcon = solarPill.Icon;

  return (
    <section
      className={`noor-living-sky scene-${phase} ${adhanPulse ? 'adhan-arrival' : ''} ${
        isPaused ? 'is-paused' : ''
      }`}
      dir="rtl"
      aria-label={`${nextPrayer.nameLabel} ساعت ${prayerTimeFa}`}
    >
      {/* ۱. ۶ لایه آسمان مجزا با Cross-fade واقعی روی GPU */}
      <div className="noor-sky-layers" aria-hidden="true">
        {ALL_PHASES.map((p) => (
          <div
            key={p}
            className={`noor-sky-layer noor-sky-layer--${p} ${phase === p ? 'is-active' : ''}`}
          />
        ))}
      </div>

      {/* ۲. صحنه برداری نسخه ۲: ستاره‌ها، ماه/خورشید، ابرها، مسجد سه‌بعدی ترک‌دار، سروها و برگ‌های گوشه */}
      <svg
        className="noor-sky-scene-svg"
        viewBox="0 0 360 300"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="nlsMoonHaloV2">
            <stop offset="0%" stopColor="#FFF5CE" stopOpacity="0.52" />
            <stop offset="52%" stopColor="#86E4D6" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#86E4D6" stopOpacity="0" />
          </radialGradient>

          <radialGradient id="nlsSunHaloV2">
            <stop offset="0%" stopColor="#FFF8D2" stopOpacity="0.96" />
            <stop offset="32%" stopColor="#FFD273" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#FFAE42" stopOpacity="0" />
          </radialGradient>

          <linearGradient id="nlsVolumetricGradV2" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFE9A6" stopOpacity="0.52" />
            <stop offset="100%" stopColor="#FFE9A6" stopOpacity="0" />
          </linearGradient>

          <linearGradient id="nlsDomeMainGrad" x1="15%" y1="10%" x2="88%" y2="95%">
            <stop offset="0%" stopColor="#2A8476" />
            <stop offset="42%" stopColor="#124B45" />
            <stop offset="80%" stopColor="#082827" />
            <stop offset="100%" stopColor="#041717" />
          </linearGradient>

          <linearGradient id="nlsDomeSideGrad" x1="20%" y1="10%" x2="85%" y2="95%">
            <stop offset="0%" stopColor="#1D625A" />
            <stop offset="60%" stopColor="#0A302E" />
            <stop offset="100%" stopColor="#051B1B" />
          </linearGradient>

          <linearGradient id="nlsMinaretGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#1E5F57" />
            <stop offset="48%" stopColor="#0B2F2E" />
            <stop offset="100%" stopColor="#051819" />
          </linearGradient>

          <radialGradient id="nlsCourtyardGlow">
            <stop offset="0%" stopColor="#FFD573" stopOpacity="0.72" />
            <stop offset="55%" stopColor="#FFAE42" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#FFAE42" stopOpacity="0" />
          </radialGradient>

          <linearGradient id="nlsHorizonMistV2" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2EE4B5" stopOpacity="0" />
            <stop offset="58%" stopColor="#155D54" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#031616" stopOpacity="0.94" />
          </linearGradient>
        </defs>

        {/* ستاره‌ها */}
        <g
          className={`nls-stars ${
            isNight ? 'is-visible' : phase === 'dawn' || phase === 'sunset' ? 'is-dim' : ''
          }`}
        >
          {stars.map((s, idx) => (
            <circle
              key={idx}
              cx={s.x}
              cy={s.y}
              r={s.r}
              fill="#FFF6D6"
              className="nls-star"
              style={{ animationDelay: s.delay }}
            />
          ))}
        </g>

        {/* هلال ماه درخشان (جایگاه ثابت با گروه انیمیشن مجزا — بدون پرش به گوشه) */}
        {isNight && (
          <g transform="translate(108 108)">
            <g className="nls-moon-float">
              <circle r="40" fill="url(#nlsMoonHaloV2)" />
              <path
                d="M 8 -21 A 23 23 0 1 0 19 15 A 19 19 0 1 1 8 -21 Z"
                fill="#FFF2C9"
                filter="drop-shadow(0 0 8px rgba(255, 232, 168, 0.72))"
              />
              <circle cx="15" cy="-15" r="1.5" fill="#FFF9DE" />
            </g>
          </g>
        )}

        {/* خورشید و پرتوهای چرخان */}
        {!isNight && (
          <g transform={`translate(${sunX} ${sunY})`}>
            <circle r="54" fill="url(#nlsSunHaloV2)" />
            <g className="nls-sun-rays-spin">
              {Array.from({ length: 10 }, (_, i) => (
                <line
                  key={i}
                  x1="0"
                  y1="-24"
                  x2="0"
                  y2="-46"
                  transform={`rotate(${i * 36})`}
                  stroke="#FFE9A3"
                  strokeWidth={i % 2 === 0 ? 1.5 : 0.9}
                  strokeOpacity="0.36"
                  strokeLinecap="round"
                />
              ))}
            </g>
            <circle r="13.5" fill="#FFE69B" />
            <circle r="9.5" fill="#FFFBE0" />
          </g>
        )}

        {/* ابرهای نرم متحرک */}
        <g className="nls-clouds">
          <path
            className="nls-cloud-a"
            d="M 18 122 Q 44 106 72 116 Q 96 100 124 116 Q 144 112 158 126 L 18 130 Z"
            fill="rgba(220, 240, 236, 0.34)"
          />
          <path
            className="nls-cloud-b"
            d="M 216 110 Q 242 94 270 106 Q 294 90 322 106 Q 344 102 358 118 L 216 122 Z"
            fill="rgba(220, 240, 236, 0.28)"
          />
        </g>

        {/* پرتو نور حجمی */}
        <path
          className="nls-volumetric-ray"
          d="M 44 34 L 116 34 L 188 248 L 84 248 Z"
          fill="url(#nlsVolumetricGradV2)"
        />

        {/* مه افق پایین صحنه */}
        <rect x="0" y="172" width="360" height="128" fill="url(#nlsHorizonMistV2)" />

        {/* =================================================================
            معماری بازطراحی‌شده مسجد نسخه ۲ (مقیاس +۱۰٪ برجسته در پایین-چپ)
            شامل: گنبد ترک‌دار، گردنه پنجره‌دار، دو گلدسته مقرنس‌دار، طاق‌های جناغی و سروها
           ================================================================= */}
        <g className="nls-mosque-v2" transform="translate(-8 -16) scale(1.1)">
          {/* پس‌زمینه محو شهر و گنبدهای دور */}
          <path
            d="M 0 246 L 0 228 Q 16 214 32 228 L 46 228 L 46 218 L 138 218 Q 152 204 166 218 L 184 218 L 184 232 Q 212 228 244 242 L 244 268 L 0 268 Z"
            fill="#0A2B2A"
            opacity="0.62"
          />

          {/* گنبد فرعی سمت راست */}
          <path
            d="M 102 224 C 102 204, 113 194, 124 190 C 135 194, 146 204, 146 224 Z"
            fill="url(#nlsDomeSideGrad)"
            stroke="#6CD8BC"
            strokeOpacity="0.28"
            strokeWidth="0.9"
          />
          <path d="M 124 190 L 124 182" stroke="#EBC979" strokeWidth="1.2" strokeLinecap="round" />

          {/* مناره بلند اصلی (چپ/راست گنبد) با دو طبقه مقرنس و گلدسته */}
          <g className="nls-minaret-main">
            <path
              d="M 91 232 L 93.2 152 L 96.5 138 L 99.8 152 L 102 232 Z"
              fill="url(#nlsMinaretGrad)"
              stroke="#77DFC4"
              strokeOpacity="0.36"
              strokeWidth="0.85"
            />
            {/* مقرنس و بالکن بالا */}
            <path d="M 88.5 159 L 104.5 159 L 102 153.5 L 91 153.5 Z" fill="#17514A" stroke="#D9B76B" strokeOpacity="0.55" strokeWidth="0.7" />
            <path d="M 90 162.5 L 103 162.5 L 101.2 159 L 91.8 159 Z" fill="#0B302E" />
            {/* بالکن میانی و کمربند طلایی */}
            <path d="M 89.5 182 L 103.5 182 L 101.5 177.5 L 91.5 177.5 Z" fill="#13453F" stroke="#D9B76B" strokeOpacity="0.45" strokeWidth="0.65" />
            <line x1="92" y1="196" x2="101" y2="196" stroke="#D9B76B" strokeOpacity="0.38" strokeWidth="0.8" />
            {/* کلاهک و عَلَم هلالی */}
            <path d="M 93.2 152 Q 96.5 137 99.8 152 Z" fill="#1D675E" />
            <path d="M 96.5 138 L 96.5 127" stroke="#F8D887" strokeWidth="1.35" strokeLinecap="round" />
            <circle cx="96.5" cy="131.5" r="1.45" fill="#FFE9A8" />
          </g>

          {/* مناره همراه سمت راست (قرینه ظریف‌تر با مقرنس) */}
          <g className="nls-minaret-twin">
            <path
              d="M 142 234 L 143.6 176 L 146 165 L 148.4 176 L 150 234 Z"
              fill="url(#nlsMinaretGrad)"
              stroke="#6ED8BD"
              strokeOpacity="0.3"
              strokeWidth="0.75"
            />
            <path d="M 140.2 182 L 151.8 182 L 149.8 177.5 L 142.2 177.5 Z" fill="#144943" stroke="#D9B76B" strokeOpacity="0.48" strokeWidth="0.6" />
            <path d="M 146 165 L 146 157" stroke="#F5D380" strokeWidth="1.15" strokeLinecap="round" />
            <circle cx="146" cy="160.5" r="1.2" fill="#FFE69E" />
          </g>

          {/* گنبد اصلی سه‌بعدی ترک‌دار (Ribbed Persian Dome) + گردنه پنجره‌دار */}
          <g className="nls-ribbed-dome">
            {/* گردنه استوانه‌ای زیر گنبد */}
            <rect x="33" y="211" width="56" height="12" fill="#0B3330" stroke="#7AE0C6" strokeOpacity="0.26" strokeWidth="0.75" />
            {/* بدنه پیازی-جناغی گنبد اصلی */}
            <path
              d="M 27 212 C 25 184, 43 166, 61 159 C 79 166, 97 184, 95 212 Z"
              fill="url(#nlsDomeMainGrad)"
              stroke="#8AEAD0"
              strokeOpacity="0.42"
              strokeWidth="1.05"
            />
            {/* ترک‌های برجسته عمودی گنبد (Ribs) */}
            <path d="M 61 160 L 61 211" fill="none" stroke="#9BF2DA" strokeOpacity="0.22" strokeWidth="0.85" />
            <path d="M 61 160 C 50 172, 43 190, 42 211" fill="none" stroke="#FFE5A5" strokeOpacity="0.32" strokeWidth="0.95" />
            <path d="M 61 160 C 72 172, 79 190, 80 211" fill="none" stroke="#62CBB0" strokeOpacity="0.22" strokeWidth="0.85" />
            <path d="M 61 160 C 42 171, 33 188, 33 211" fill="none" stroke="#FFE8B0" strokeOpacity="0.42" strokeWidth="1.1" />
            <path d="M 61 160 C 80 171, 89 188, 89 211" fill="none" stroke="#06201F" strokeOpacity="0.45" strokeWidth="0.95" />
            {/* نوار طلایی پایه گنبد */}
            <line x1="29" y1="212" x2="93" y2="212" stroke="#E7C677" strokeOpacity="0.58" strokeWidth="1.15" />
            {/* عَلَم سه‌گوی و هلال نوک گنبد */}
            <path d="M 61 159 L 61 143" stroke="#F9DA89" strokeWidth="1.5" strokeLinecap="round" />
            <circle cx="61" cy="153" r="2.1" fill="#F5CB65" />
            <circle cx="61" cy="147.5" r="1.5" fill="#FFE9A8" />
            <path d="M 59 143 A 2.6 2.6 0 1 0 63 143 A 2 2 0 1 1 59 143 Z" fill="#FFF3C8" />
          </g>

          {/* بدنه، ایوان و رواق اصلی مسجد */}
          <path
            d="M 2 248 L 2 222 L 156 222 L 156 232 L 178 232 L 178 248 L 200 248 L 200 266 L 2 266 Z"
            fill="#05191A"
            stroke="#36887A"
            strokeOpacity="0.26"
            strokeWidth="0.8"
          />
          {/* کنگره تزئینی بالای رواق */}
          <path
            d="M 10 222 L 152 222"
            stroke="#D9B76B"
            strokeOpacity="0.42"
            strokeWidth="1.2"
            strokeDasharray="4 3"
          />

          {/* هاله گرم نور حیاط مسجد */}
          <ellipse cx="76" cy="244" rx="58" ry="13" fill="url(#nlsCourtyardGlow)" className="nls-courtyard-glow" />

          {/* طاق‌های جناغی و پنجره‌های نورانی گردنه و رواق (در شب و شفق روشن) */}
          <g className="nls-mosque-lights">
            {/* پنجره‌های گردنه گنبد */}
            <rect x="41" y="214.5" width="3" height="5" rx="1.5" fill="#FFE18C" />
            <rect x="48" y="214.5" width="3" height="5" rx="1.5" fill="#FFD36E" />
            <rect x="55" y="214.5" width="3" height="5" rx="1.5" fill="#FFE599" />
            <rect x="63" y="214.5" width="3" height="5" rx="1.5" fill="#FFE599" />
            <rect x="70" y="214.5" width="3" height="5" rx="1.5" fill="#FFD36E" />
            <rect x="77" y="214.5" width="3" height="5" rx="1.5" fill="#FFE18C" />

            {/* ایوان مرکزی جناغی نورانی */}
            <path d="M 55 245 L 55 232 Q 61 224 67 232 L 67 245 Z" fill="#FFDC7C" />
            <path d="M 57.5 245 L 57.5 234 Q 61 228 64.5 234 L 64.5 245 Z" fill="#FFF4C8" opacity="0.82" />

            {/* طاق‌های جناغی طرفین ایوان */}
            <path d="M 30 244 L 30 234 Q 34 228 38 234 L 38 244 Z" fill="#FFD068" opacity="0.88" />
            <path d="M 42 244 L 42 234 Q 46 228 50 234 L 50 244 Z" fill="#FFDA78" opacity="0.92" />
            <path d="M 72 244 L 72 234 Q 76 228 80 234 L 80 244 Z" fill="#FFDA78" opacity="0.92" />
            <path d="M 84 244 L 84 234 Q 88 228 92 234 L 92 244 Z" fill="#FFD068" opacity="0.88" />
            <path d="M 114 244 L 114 235 Q 117.5 230 121 235 L 121 244 Z" fill="#FFC95C" opacity="0.78" />
            <path d="M 126 244 L 126 235 Q 129.5 230 133 235 L 133 244 Z" fill="#FFC95C" opacity="0.78" />

            {/* چراغ مأذنه‌های دو گلدسته */}
            <circle cx="96.5" cy="156.5" r="2.3" fill="#FFE79E" />
            <circle cx="96.5" cy="180" r="1.6" fill="#FFD678" />
            <circle cx="146" cy="180" r="1.7" fill="#FFE290" />
          </g>

          {/* درختان سرو ایرانی در کنار حیاط مسجد */}
          <g fill="#041515">
            <path d="M 12 248 Q 16 218 19 208 Q 22 218 26 248 Z" />
            <path d="M 21 248 Q 24 228 26 220 Q 28 228 31 248 Z" opacity="0.9" />
            <path d="M 155 248 Q 159 224 162 214 Q 165 224 169 248 Z" />
            <path d="M 166 248 Q 169 231 171 224 Q 173 231 176 248 Z" opacity="0.86" />
          </g>
        </g>

        {/* تپه و پوشش تیره پایین برای نشستن تمیز کپسول پایین */}
        <path
          d="M 0 250 Q 94 239 186 254 Q 274 265 360 248 L 360 300 L 0 300 Z"
          fill="#041717"
        />

        {/* شاخ‌وبرگ ظریف گوشه بالا-چپ (مشابه گیف) */}
        <g className="nls-foliage" fill="#031312" opacity="0.74">
          <path d="M -4 -4 L 74 -4 C 54 12, 34 26, 22 52 C 12 72, 4 86, -4 96 Z" opacity="0.45" />
          <ellipse cx="14" cy="14" rx="14" ry="5.5" transform="rotate(28 14 14)" />
          <ellipse cx="32" cy="10" rx="13" ry="5" transform="rotate(14 32 10)" />
          <ellipse cx="22" cy="30" rx="12" ry="4.5" transform="rotate(42 22 30)" />
          <ellipse cx="10" cy="46" rx="11" ry="4.2" transform="rotate(55 10 46)" />
          <ellipse cx="48" cy="22" rx="10" ry="4" transform="rotate(22 48 22)" />
          <ellipse cx="8" cy="68" rx="9.5" ry="3.8" transform="rotate(64 8 68)" />
        </g>
      </svg>

      {/* ۳. طاق محراب اسلیمی + دنباله سه‌لایه نورانی قفل‌شده روی Cubic Bézier */}
      <svg
        className="noor-sky-arch-svg"
        viewBox="0 0 360 300"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="nlsArchRimV2" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#9AFCE1" stopOpacity="0.9" />
            <stop offset="50%" stopColor="#3BD9AE" stopOpacity="0.62" />
            <stop offset="100%" stopColor="#F5CF6B" stopOpacity="0.74" />
          </linearGradient>

          <linearGradient id="nlsCometOuterGrad" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#35D7AA" stopOpacity="0.06" />
            <stop offset="55%" stopColor="#F6CF69" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#FFE69B" stopOpacity="0.82" />
          </linearGradient>

          <linearGradient id="nlsCometCoreGrad" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#F6CF69" stopOpacity="0.18" />
            <stop offset="65%" stopColor="#FFEFA8" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="1" />
          </linearGradient>
        </defs>

        {/* قاب طاق محراب اسلیمی (دقیقاً روی همان ۴ قطعه Cubic Bézier) */}
        <path
          d={OGEE_OUTER_ARCH_D}
          fill="none"
          stroke="url(#nlsArchRimV2)"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <path
          d={OGEE_INNER_ARCH_D}
          fill="none"
          stroke="rgba(128, 244, 212, 0.22)"
          strokeWidth="1"
          strokeLinecap="round"
        />

        {/* لایه ۱: مسیر طی‌شده از اذان قبلی تا لحظه فعلی */}
        <path
          d={sweptTrailPath}
          fill="none"
          stroke="rgba(247, 204, 98, 0.34)"
          strokeWidth="3.2"
          strokeLinecap="round"
        />

        {/* لایه ۲: هاله پهن شهابی پشت گوی */}
        <path
          d={cometOuterPath}
          fill="none"
          stroke="url(#nlsCometOuterGrad)"
          strokeWidth="7.2"
          strokeLinecap="round"
        />

        {/* لایه ۳: مغز درخشان سفید-طلایی درست پشت گوی */}
        <path
          d={cometCorePath}
          fill="none"
          stroke="url(#nlsCometCoreGrad)"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>

      {/* گوی نورانی کروی خالص (بدون کشیدگی بیضی، قفل‌شده روی مختصات Bézier) */}
      <div
        className="nls-orb-anchor"
        style={{
          left: `${((orb.x / 360) * 100).toFixed(3)}%`,
          top: `${((orb.y / 300) * 100).toFixed(3)}%`,
        }}
        aria-hidden="true"
      >
        <span className="nls-orb-halo" />
        <span className="nls-orb-ring" />
      </div>

      {/* ۴. ذرات نورانی شناور */}
      <div className="nls-particles" aria-hidden="true">
        {Array.from({ length: 10 }, (_, i) => (
          <span
            key={i}
            style={{
              left: `${12 + ((i * 29 + 7) % 78)}%`,
              top: `${24 + ((i * 23 + 11) % 58)}%`,
              animationDelay: `${(i * 0.57).toFixed(2)}s`,
            }}
          />
        ))}
      </div>

      {/* ۵. لایه متن خوانا و تایمر */}
      <div className="noor-sky-readability" aria-hidden="true" />
      <div className="noor-sky-content">
        {/* کپسول «نماز بعدی» زیر نوک محراب */}
        <div className="noor-sky-top-badge">
          <span className="noor-sky-live-dot" />
          <span>نماز بعدی</span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 2c-.6 1.7-2.2 3.1-4.3 4.6C5.9 8 5 9.6 5 11.4V20h14v-8.6c0-1.8-.9-3.4-2.7-4.8C14.2 5.1 12.6 3.7 12 2zm-8 9v9h2v-9H4zm14 0v9h2v-9h-2zm-8 9v-4a2 2 0 1 1 4 0v4h-4z" />
          </svg>
        </div>

        {/* عنوان نماز + ساعت طلایی درشت + شمارش معکوس ثانیه‌ای */}
        <div className="noor-sky-hero">
          <h2 className="noor-sky-prayer-name">{nextPrayer.nameLabel}</h2>
          <strong className="noor-sky-prayer-time">{prayerTimeFa}</strong>
          <div className="noor-sky-countdown-row">
            <Clock size={12} />
            <span className="noor-sky-countdown-digits">{countdownText}</span>
            <span>{getShortCountdownTarget(nextPrayer.key)}</span>
          </div>
        </div>

        {/* کپسول شیشه‌ای پایین: وقت خورشیدی + فاز زنده آسمان (بدون تاریخ تکراری) */}
        <div className="noor-sky-bottom-pill">
          <span className="noor-sky-pill-cell">
            <SolarPillIcon size={13} color="#F9CA57" />
            <span>{solarPill.label}</span>
            <strong className="noor-sky-pill-time">{solarPill.time}</strong>
          </span>

          <span className="noor-sky-pill-divider" aria-hidden="true" />

          <span className="noor-sky-pill-cell noor-sky-pill-phase">
            <PhaseIcon size={12} />
            <span>{meta.label}</span>
          </span>
        </div>
      </div>

      {/* فلش طلایی کوتاه لحظه اذان */}
      <div className="noor-sky-adhan-flash" aria-hidden="true" />
    </section>
  );
}

export default NoorLivingSkyCard;