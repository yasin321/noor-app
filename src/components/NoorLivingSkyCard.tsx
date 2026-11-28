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

const PHASE_META: Record<
  LivingSkyPhase,
  {
    label: string;
    skyTop: string;
    orbCore: string;
    orbGlow: string;
    Icon: typeof Sun;
  }
> = {
  night: {
    label: 'خلوت شب',
    skyTop: '#041221',
    orbCore: '#FFF8D6',
    orbGlow: '#FFAC33',
    Icon: Moon,
  },
  dawn: {
    label: 'سپیده‌دم',
    skyTop: '#0F2544',
    orbCore: '#FFF3C4',
    orbGlow: '#FFA24C',
    Icon: Sunrise,
  },
  morning: {
    label: 'صبح روشن',
    skyTop: '#0C3D52',
    orbCore: '#FFFBE0',
    orbGlow: '#FFCA4B',
    Icon: Sun,
  },
  noon: {
    label: 'میانه روز',
    skyTop: '#0F5662',
    orbCore: '#FFFFFF',
    orbGlow: '#FFD866',
    Icon: Sun,
  },
  afternoon: {
    label: 'عصر طلایی',
    skyTop: '#1C3D4D',
    orbCore: '#FFF2C2',
    orbGlow: '#F59B42',
    Icon: Sunset,
  },
  sunset: {
    label: 'شفق مغرب',
    skyTop: '#1B1738',
    orbCore: '#FFE5B4',
    orbGlow: '#F2744B',
    Icon: Sunset,
  },
};

const PRAYER_CYCLE_KEYS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export function parseClockToMinutes(value: string): number {
  const parts = String(value || '00:00').split(':').map(Number);
  const h = Number.isFinite(parts[0]) ? parts[0] : 0;
  const m = Number.isFinite(parts[1]) ? parts[1] : 0;
  return ((h % 24) + 24) % 24 * 60 + Math.max(0, Math.min(59, m));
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

// موقعیت دقیق گوی نورانی روی قوس محراب اسلیمی (viewBox: 0 0 360 300)
export function getArchOrbPoint(progress: number): { x: number; y: number } {
  const p = clamp01(progress);
  const theta = Math.PI * (0.94 + p * 1.12);
  const cx = 180;
  const cy = 184;
  const rx = 158;
  const ry = 156;
  return {
    x: Number((cx + rx * Math.cos(theta)).toFixed(2)),
    y: Number((cy + ry * Math.sin(theta)).toFixed(2)),
  };
}

function buildArchPathSegment(startP: number, endP: number, steps = 28): string {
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

  // توقف تایمر و انیمیشن‌ها در پس‌زمینه برای حفظ باتری گوشی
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

  // پالس نورانی هنگام تغییر فاز یا رسیدن به لحظه اذان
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

  // موقعیت خورشید در آسمان (روز) و هلال ماه (شب)
  const sunX = Number((58 + solarProgress * 244).toFixed(1));
  const sunY = Number((176 - Math.sin(solarProgress * Math.PI) * 110).toFixed(1));
  const isNight = phase === 'night';

  // مسیر کامل قوس + دنباله نورانی + نقطه گوی متحرک روی محراب
  const fullArchTrack = useMemo(() => buildArchPathSegment(0, 1, 36), []);
  const sweptTrailPath = useMemo(() => buildArchPathSegment(0, progress, 28), [progress]);
  const cometTailPath = useMemo(
    () => buildArchPathSegment(Math.max(0, progress - 0.24), progress, 18),
    [progress]
  );
  const orb = useMemo(() => getArchOrbPoint(progress), [progress]);

  // ستاره‌های آسمان شب و سپیده‌دم
  const stars = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        x: 26 + ((i * 67 + 17) % 308),
        y: 34 + ((i * 39 + 11) % 138),
        r: i % 5 === 0 ? 1.65 : i % 3 === 0 ? 1.2 : 0.85,
        delay: `${((i % 8) * 0.45).toFixed(2)}s`,
      })),
    []
  );

  // اطلاعات کپسول شیشه‌ای پایین (بدون تاریخ تکراری)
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
      {/* ۱. گرادیان زنده آسمان */}
      <div className="noor-sky-bg" />

      {/* ۲. صحنه برداری: ستاره‌ها، ماه/خورشید، ابرها، پرتو نور، مسجد لایه‌دار و برگ‌های گوشه */}
      <svg
        className="noor-sky-scene-svg"
        viewBox="0 0 360 300"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="nlsMoonHalo">
            <stop offset="0%" stopColor="#FFF4CC" stopOpacity="0.48" />
            <stop offset="55%" stopColor="#8DE5D8" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#8DE5D8" stopOpacity="0" />
          </radialGradient>

          <radialGradient id="nlsSunHalo">
            <stop offset="0%" stopColor="#FFF7CE" stopOpacity="0.95" />
            <stop offset="32%" stopColor="#FFD273" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#FFAE42" stopOpacity="0" />
          </radialGradient>

          <linearGradient id="nlsVolumetricGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFE9A6" stopOpacity="0.52" />
            <stop offset="100%" stopColor="#FFE9A6" stopOpacity="0" />
          </linearGradient>

          <linearGradient id="nlsDomeGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1B5D55" />
            <stop offset="55%" stopColor="#0D3431" />
            <stop offset="100%" stopColor="#061C1B" />
          </linearGradient>

          <linearGradient id="nlsHorizonMist" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2EE4B5" stopOpacity="0" />
            <stop offset="55%" stopColor="#1A6F63" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#041918" stopOpacity="0.92" />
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

        {/* هلال ماه درخشان (جایگاه ثابت با گروه انیمیشن مجزا — بدون باگ پرش) */}
        {isNight && (
          <g transform="translate(106 112)">
            <g className="nls-moon-float">
              <circle r="38" fill="url(#nlsMoonHalo)" />
              <path
                d="M 8 -20 A 22 22 0 1 0 18 14 A 18 18 0 1 1 8 -20 Z"
                fill="#FFF1C7"
                filter="drop-shadow(0 0 8px rgba(255, 232, 168, 0.7))"
              />
              <circle cx="14" cy="-14" r="1.4" fill="#FFF8DC" />
            </g>
          </g>
        )}

        {/* خورشید و پرتوهای چرخان (در روز، سپیده‌دم و شفق) */}
        {!isNight && (
          <g transform={`translate(${sunX} ${sunY})`}>
            <circle r="52" fill="url(#nlsSunHalo)" />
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
                  strokeOpacity="0.35"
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
            d="M 20 124 Q 44 108 72 118 Q 96 102 124 118 Q 144 114 156 128 L 20 132 Z"
            fill="rgba(220, 240, 236, 0.34)"
          />
          <path
            className="nls-cloud-b"
            d="M 218 112 Q 242 96 270 108 Q 294 92 322 108 Q 344 104 358 120 L 218 124 Z"
            fill="rgba(220, 240, 236, 0.28)"
          />
        </g>

        {/* پرتو نور حجمی مورب */}
        <path
          className="nls-volumetric-ray"
          d="M 46 36 L 116 36 L 186 246 L 86 246 Z"
          fill="url(#nlsVolumetricGrad)"
        />

        {/* مه افق پایین صحنه */}
        <rect x="0" y="180" width="360" height="120" fill="url(#nlsHorizonMist)" />

        {/* مسجد لایه‌دار در پایین-چپ (دقیقاً مطابق چیدمان گیف) */}
        <g className="nls-mosque">
          {/* ردیف دور افق و گنبدهای کوچک */}
          <path
            d="M 0 242 L 0 224 Q 14 212 28 224 L 44 224 L 44 214 L 116 214 Q 128 198 140 214 L 154 214 L 154 228 Q 186 226 216 238 L 216 266 L 0 266 Z"
            fill="#0A2B29"
            opacity="0.72"
          />

          {/* مناره بلند راستِ گنبد اصلی */}
          <g>
            <path
              d="M 88 232 L 90.5 162 L 94 146 L 97.5 162 L 100 232 Z"
              fill="#072121"
              stroke="#6EDBC0"
              strokeOpacity="0.38"
              strokeWidth="0.9"
            />
            {/* گلدسته و مأذنه */}
            <path d="M 86 168 L 102 168 L 99 162 L 89 162 Z" fill="#13453F" />
            <path d="M 88 182 L 100 182" stroke="#D9B76B" strokeOpacity="0.55" strokeWidth="1" />
            <path d="M 94 146 L 94 136" stroke="#F6D585" strokeWidth="1.4" strokeLinecap="round" />
            <circle cx="94" cy="140" r="1.4" fill="#FFE8A3" />
          </g>

          {/* مناره کوچکتر سمت راست */}
          <path
            d="M 134 234 L 135.8 188 L 138 178 L 140.2 188 L 142 234 Z"
            fill="#082424"
            opacity="0.88"
          />

          {/* گنبد اصلی بزرگ مسجد */}
          <path
            d="M 28 228 C 28 192, 46 174, 62 168 C 78 174, 96 192, 96 228 Z"
            fill="url(#nlsDomeGrad)"
            stroke="#8AEAD0"
            strokeOpacity="0.35"
            strokeWidth="1.1"
          />
          {/* نورپردازی لبه گنبد و علم بالای گنبد */}
          <path
            d="M 38 224 C 40 198, 50 182, 62 174"
            fill="none"
            stroke="#FFE3A3"
            strokeOpacity="0.45"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
          <path d="M 62 168 L 62 155" stroke="#F7D786" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="62" cy="160" r="1.6" fill="#FFE9A8" />

          {/* بدنه و رواق مسجد */}
          <path
            d="M 0 248 L 0 222 L 122 222 L 122 230 L 154 230 L 154 248 L 178 248 L 178 274 L 0 274 Z"
            fill="#051818"
          />

          {/* پنجره‌ها و چراغ‌های طلایی مسجد (در شب و شفق روشن) */}
          <g className="nls-mosque-lights">
            <rect x="37" y="230" width="4.5" height="7" rx="2.2" fill="#FFD36E" />
            <rect x="47" y="230" width="4.5" height="7" rx="2.2" fill="#FFE08C" />
            <rect x="59" y="228" width="6" height="9.5" rx="3" fill="#FFDD7E" />
            <rect x="71" y="230" width="4.5" height="7" rx="2.2" fill="#FFD36E" />
            <rect x="81" y="230" width="4.5" height="7" rx="2.2" fill="#FFC95C" />
            <circle cx="94" cy="165" r="2.2" fill="#FFE599" />
            <circle cx="138" cy="193" r="1.4" fill="#FFD77A" />
          </g>

          {/* تپه و پوشش تیره پایین برای نشستن تمیز کپسول پایین */}
          <path
            d="M 0 250 Q 92 238 186 254 Q 275 266 360 248 L 360 300 L 0 300 Z"
            fill="#041918"
          />
        </g>

        {/* شاخ‌وبرگ ظریف گوشه بالا-چپ (مشابه گیف برای عمق صحنه) */}
        <g className="nls-foliage" fill="#031413" opacity="0.72">
          <path d="M -4 -4 L 74 -4 C 54 12, 34 26, 22 52 C 12 72, 4 86, -4 96 Z" opacity="0.45" />
          <ellipse cx="14" cy="14" rx="14" ry="5.5" transform="rotate(28 14 14)" />
          <ellipse cx="32" cy="10" rx="13" ry="5" transform="rotate(14 32 10)" />
          <ellipse cx="22" cy="30" rx="12" ry="4.5" transform="rotate(42 22 30)" />
          <ellipse cx="10" cy="46" rx="11" ry="4.2" transform="rotate(55 10 46)" />
          <ellipse cx="48" cy="22" rx="10" ry="4" transform="rotate(22 48 22)" />
          <ellipse cx="8" cy="68" rx="9.5" ry="3.8" transform="rotate(64 8 68)" />
        </g>
      </svg>

      {/* ۳. طاق محراب اسلیمی نورانی + دنباله نور + گوی متحرک روی قوس */}
      <svg
        className="noor-sky-arch-svg"
        viewBox="0 0 360 300"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="nlsArchRim" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#9AFCE1" stopOpacity="0.88" />
            <stop offset="50%" stopColor="#3BD9AE" stopOpacity="0.62" />
            <stop offset="100%" stopColor="#F5CF6B" stopOpacity="0.72" />
          </linearGradient>

          <linearGradient id="nlsCometGrad" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#35D7AA" stopOpacity="0.1" />
            <stop offset="55%" stopColor="#F6CF69" stopOpacity="0.75" />
            <stop offset="100%" stopColor="#FFF7D4" stopOpacity="1" />
          </linearGradient>

          <radialGradient id="nlsOrbHalo">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
            <stop offset="28%" stopColor="#FFE189" stopOpacity="0.95" />
            <stop offset="60%" stopColor="#FFA42E" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#FFA42E" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* قاب طاق محراب اسلیمی (Pointed Ogee Arch) */}
        <path
          d="M 10 286 L 10 156 C 10 86, 62 46, 118 36 C 148 30, 168 18, 180 7 C 192 18, 212 30, 242 36 C 298 46, 350 86, 350 156 L 350 286"
          fill="none"
          stroke="url(#nlsArchRim)"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <path
          d="M 17 278 L 17 158 C 17 94, 66 56, 121 46 C 149 41, 168 30, 180 19 C 192 30, 211 41, 239 46 C 294 56, 343 94, 343 158 L 343 278"
          fill="none"
          stroke="rgba(128, 244, 212, 0.22)"
          strokeWidth="1"
          strokeLinecap="round"
        />

        {/* مسیر کامل کم‌نور حرکت گوی */}
        <path
          d={fullArchTrack}
          fill="none"
          stroke="rgba(164, 246, 224, 0.14)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        {/* مسیر طی‌شده از اذان قبلی تا الان */}
        <path
          d={sweptTrailPath}
          fill="none"
          stroke="rgba(247, 204, 98, 0.34)"
          strokeWidth="3.5"
          strokeLinecap="round"
        />

        {/* دنباله درخشان شهابی درست پشت گوی */}
        <path
          d={cometTailPath}
          fill="none"
          stroke="url(#nlsCometGrad)"
          strokeWidth="5.5"
          strokeLinecap="round"
        />

        {/* گوی نورانی طلایی-سفید متحرک */}
        <g transform={`translate(${orb.x} ${orb.y})`}>
          <g className="nls-orb-pulse">
            <circle r="22" fill="url(#nlsOrbHalo)" />
            <circle r="8.5" fill={meta.orbGlow} opacity="0.88" />
            <circle r="5.4" fill={meta.orbCore} />
          </g>
        </g>
      </svg>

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