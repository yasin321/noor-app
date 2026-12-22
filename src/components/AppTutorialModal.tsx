import {
  applySelectedAdhanPrayers,
  loadSavedAdhanBells,
  loadHeaderNotifConfig,
  saveHeaderNotifConfig,
  syncPersistentHeaderNotificationFromStorage,
  type AdhanBellsMap,
  type PrayerBellKey,
} from '@/lib/persistentHeaderNotification';
import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  BellRing,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  MapPin,
  MessageSquare,
  Sliders,
  Sparkles,
  Volume2,
  Wifi,
  X,
  AlertTriangle,
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { requestPermission, rescheduleAll } from '@/lib/reminderService';
import { findNearestCity, saveCustomGpsCoords, setGuestCityId } from '@/lib/cities';

export const TUTORIAL_SEEN_KEY = 'noor_tutorial_seen_v1';

interface Props {
  onClose: () => void;
}

const TOTAL_SLIDES = 6;

function markTutorialSeen(): void {
  try {
    localStorage.setItem(TUTORIAL_SEEN_KEY, '1');
  } catch {}
}

function SlideArtwork({ index }: { index: number }) {
  // اسلاید ۱: آسمان زنده نور + محراب درخشان و اوقات شرعی
  if (index === 0) {
    return (
      <svg viewBox="0 0 280 156" className="w-full h-40 max-w-[280px] mx-auto drop-shadow-lg" aria-hidden="true">
        <defs>
          <linearGradient id="noorSkyBg0" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#082E2D" />
            <stop offset="55%" stopColor="#062028" />
            <stop offset="100%" stopColor="#04151B" />
          </linearGradient>
          <radialGradient id="noorOrb0" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stopColor="rgba(251, 191, 36, 0.55)" />
            <stop offset="60%" stopColor="rgba(52, 211, 153, 0.16)" />
            <stop offset="100%" stopColor="rgba(4, 21, 27, 0)" />
          </radialGradient>
        </defs>
        <rect x="6" y="6" width="268" height="144" rx="26" fill="url(#noorSkyBg0)" stroke="rgba(251, 191, 36, 0.42)" strokeWidth="1.4" />
        <ellipse cx="140" cy="64" rx="96" ry="52" fill="url(#noorOrb0)" />
        {/* ستاره‌های چشمک‌زن ظریف */}
        <circle cx="42" cy="36" r="1.8" fill="#FEF08A" opacity="0.85" />
        <circle cx="72" cy="24" r="1.3" fill="#A7F3D0" opacity="0.7" />
        <circle cx="222" cy="30" r="1.7" fill="#FEF08A" opacity="0.8" />
        <circle cx="242" cy="54" r="1.2" fill="#BAE6FD" opacity="0.7" />
        <path d="M 52 50 L 54 45 L 56 50 L 61 52 L 56 54 L 54 59 L 52 54 L 47 52 Z" fill="#FEF08A" opacity="0.85" />
        {/* ابر نرم لطیف */}
        <path d="M 30 82 Q 36 74 45 77 Q 52 70 62 76 Q 69 77 67 84 Z" fill="rgba(255,255,255,0.12)" />
        <path d="M 210 74 Q 216 67 224 70 Q 231 64 240 70 Q 246 72 243 78 Z" fill="rgba(255,255,255,0.11)" />
        {/* قوس محراب و خورشید/هلال زنده */}
        <path d="M 76 100 A 64 64 0 0 1 204 100" fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="6" strokeLinecap="round" />
        <path d="M 76 100 A 64 64 0 0 1 174 46" fill="none" stroke="#FBBF24" strokeWidth="6" strokeLinecap="round" />
        <circle cx="174" cy="46" r="11" fill="rgba(251, 191, 36, 0.25)" />
        <circle cx="174" cy="46" r="6.5" fill="#FEF08A" stroke="#051B1E" strokeWidth="2" />
        {/* گنبد کوچک فیروزه‌ای در مرکز */}
        <path d="M 116 98 C 116 74, 140 64, 140 56 C 140 64, 164 74, 164 98 Z" fill="rgba(16, 185, 129, 0.24)" stroke="#34D399" strokeWidth="1.5" />
        <circle cx="140" cy="52" r="2.2" fill="#FBBF24" />
        {/* برچسب شهر و هوا */}
        <rect x="166" y="16" width="88" height="20" rx="10" fill="rgba(16, 185, 129, 0.2)" stroke="rgba(52, 211, 153, 0.55)" />
        <circle cx="242" cy="26" r="3.2" fill="#34D399" />
        <rect x="180" y="23.5" width="52" height="5" rx="2.5" fill="#D1FAE5" />
        {/* ۵ کپسول اوقات شرعی پایین */}
        {[24, 72, 120, 168, 216].map((x, idx) => (
          <g key={x}>
            <rect
              x={x}
              y="108"
              width="40"
              height="30"
              rx="10"
              fill={idx === 2 ? 'rgba(251, 191, 36, 0.22)' : 'rgba(255, 255, 255, 0.06)'}
              stroke={idx === 2 ? '#FBBF24' : 'rgba(255, 255, 255, 0.14)'}
              strokeWidth={idx === 2 ? '1.5' : '1'}
            />
            <circle cx={x + 20} cy="119" r="3.5" fill={idx === 2 ? '#FEF08A' : '#6EE7B7'} opacity={idx === 2 ? 1 : 0.7} />
            <rect x={x + 9} y="128" width="22" height="3.5" rx="1.75" fill={idx === 2 ? '#FEF08A' : 'rgba(255,255,255,0.45)'} />
          </g>
        ))}
      </svg>
    );
  }

  // اسلاید ۲: همراه حال الان تو + تنفس ۳۰ثانیه‌ای و کارت استوری
  if (index === 1) {
    return (
      <svg viewBox="0 0 280 156" className="w-full h-40 max-w-[280px] mx-auto drop-shadow-lg" aria-hidden="true">
        <defs>
          <linearGradient id="noorMoodBg1" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#12213B" />
            <stop offset="55%" stopColor="#092932" />
            <stop offset="100%" stopColor="#061D22" />
          </linearGradient>
          <radialGradient id="noorBreathHalo" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(56, 189, 248, 0.45)" />
            <stop offset="100%" stopColor="rgba(56, 189, 248, 0)" />
          </radialGradient>
        </defs>
        <rect x="6" y="6" width="268" height="144" rx="26" fill="url(#noorMoodBg1)" stroke="rgba(56, 189, 248, 0.42)" strokeWidth="1.4" />
        {/* هاله تنفس آرام‌بخش سمت راست */}
        <circle cx="192" cy="76" r="54" fill="url(#noorBreathHalo)" />
        <circle cx="192" cy="76" r="42" fill="none" stroke="rgba(56, 189, 248, 0.28)" strokeWidth="1.5" strokeDasharray="4 4" />
        <circle cx="192" cy="76" r="30" fill="rgba(56, 189, 248, 0.18)" stroke="#38BDF8" strokeWidth="2" />
        {/* قلب لطیف وسط دایره تنفس */}
        <path
          d="M 192 89 C 192 89 175 78 175 68 C 175 62.5 179.5 59 184 59 C 187.5 59 190.4 61 192 63.8 C 193.6 61 196.5 59 200 59 C 204.5 59 209 62.5 209 68 C 209 78 192 89 192 89 Z"
          fill="#F472B6"
          stroke="#FCE7F3"
          strokeWidth="1.5"
        />
        {/* ۳ چیپ حال و هوا پایین راست */}
        <rect x="148" y="124" width="26" height="14" rx="7" fill="rgba(56,189,248,0.22)" stroke="#38BDF8" />
        <rect x="179" y="124" width="26" height="14" rx="7" fill="rgba(52,211,153,0.22)" stroke="#34D399" />
        <rect x="210" y="124" width="26" height="14" rx="7" fill="rgba(251,191,36,0.22)" stroke="#FBBF24" />
        {/* مینی کارت استوری طلایی سمت چپ */}
        <g transform="rotate(-5 74 78)">
          <rect x="30" y="22" width="84" height="110" rx="18" fill="#062328" stroke="#FBBF24" strokeWidth="1.8" />
          <path d="M 42 118 L 42 52 C 42 36, 56 30, 72 28 C 88 30, 102 36, 102 52 L 102 118 Z" fill="none" stroke="rgba(251,191,36,0.4)" strokeWidth="1.2" />
          <circle cx="72" cy="48" r="7" fill="rgba(251,191,36,0.25)" stroke="#FEF08A" strokeWidth="1.2" />
          <rect x="48" y="66" width="48" height="5.5" rx="2.75" fill="#FFFFFF" opacity="0.9" />
          <rect x="54" y="77" width="36" height="4.5" rx="2.25" fill="#A7F3D0" opacity="0.8" />
          <rect x="48" y="94" width="48" height="14" rx="7" fill="rgba(52,211,153,0.2)" stroke="#34D399" strokeWidth="1.1" />
        </g>
        {/* جرقه اشتراک‌گذاری */}
        <path d="M 126 34 L 128.5 28 L 131 34 L 137 36.5 L 131 39 L 128.5 45 L 126 39 L 120 36.5 Z" fill="#FEF08A" />
      </svg>
    );
  }

  // اسلاید ۳: دفترچه نماز و قضای روزه با حالت عذر شرعی (محافظ رکورد)
  if (index === 2) {
    return (
      <svg viewBox="0 0 280 156" className="w-full h-40 max-w-[280px] mx-auto drop-shadow-lg" aria-hidden="true">
        <defs>
          <linearGradient id="noorQadaBg2" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1D162C" />
            <stop offset="55%" stopColor="#092425" />
            <stop offset="100%" stopColor="#051817" />
          </linearGradient>
        </defs>
        <rect x="6" y="6" width="268" height="144" rx="26" fill="url(#noorQadaBg2)" stroke="rgba(244, 114, 182, 0.45)" strokeWidth="1.4" />
        {/* سپر هلالی حالت عذر شرعی سمت راست */}
        <path
          d="M 204 28 L 240 42 L 240 74 C 240 100, 224 118, 204 126 C 184 118, 168 100, 168 74 L 168 42 Z"
          fill="rgba(244, 114, 182, 0.18)"
          stroke="#F472B6"
          strokeWidth="2"
        />
        {/* هلال مهربان وسط سپر */}
        <path
          d="M 212 58 A 17 17 0 1 0 212 92 A 13 13 0 1 1 212 58 Z"
          fill="#F9A8D4"
        />
        {/* شعله رکورد طلایی بالای سپر */}
        <circle cx="236" cy="36" r="12" fill="rgba(251, 191, 36, 0.24)" stroke="#FBBF24" strokeWidth="1.4" />
        <path d="M 236 28 C 240 33, 241 39, 236 42 C 231 39, 232 33, 236 28 Z" fill="#FBBF24" />
        {/* کارت ۵ نماز روزانه سمت چپ */}
        <rect x="22" y="24" width="132" height="58" rx="16" fill="rgba(255,255,255,0.06)" stroke="rgba(52, 211, 153, 0.38)" />
        {[38, 63, 88, 113, 138].map((cx, idx) => (
          <g key={cx}>
            <circle
              cx={cx}
              cy="53"
              r="9.5"
              fill={idx < 4 ? '#10B981' : 'rgba(251, 191, 36, 0.25)'}
              stroke={idx < 4 ? '#6EE7B7' : '#FBBF24'}
              strokeWidth="1.4"
            />
            {idx < 4 ? (
              <path d={`M ${cx - 4} 53 L ${cx - 1} 56 L ${cx + 4.5} 49.5`} fill="none" stroke="#041511" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
            ) : (
              <circle cx={cx} cy="53" r="3" fill="#FEF08A" />
            )}
          </g>
        ))}
        {/* کارت دفترچه قضای روزه و نماز پایین چپ */}
        <rect x="22" y="92" width="132" height="40" rx="14" fill="rgba(16, 185, 129, 0.14)" stroke="rgba(52, 211, 153, 0.35)" />
        <rect x="34" y="104" width="44" height="6" rx="3" fill="#D1FAE5" />
        <rect x="34" y="115" width="30" height="4.5" rx="2.25" fill="rgba(209,250,229,0.6)" />
        <rect x="96" y="102" width="46" height="20" rx="10" fill="rgba(251,191,36,0.2)" stroke="#FBBF24" strokeWidth="1.2" />
        <circle cx="108" cy="112" r="4" fill="#34D399" />
        <circle cx="130" cy="112" r="4" fill="#FBBF24" />
      </svg>
    );
  }

  // اسلاید ۴: حلقه ختم خانوادگی (با لینک وب) + قرآن و ذکرشمار
  if (index === 3) {
    return (
      <svg viewBox="0 0 280 156" className="w-full h-40 max-w-[280px] mx-auto drop-shadow-lg" aria-hidden="true">
        <defs>
          <linearGradient id="noorKhatmBg3" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#0A2B22" />
            <stop offset="100%" stopColor="#041614" />
          </linearGradient>
        </defs>
        <rect x="6" y="6" width="268" height="144" rx="26" fill="url(#noorKhatmBg3)" stroke="rgba(52, 211, 153, 0.45)" strokeWidth="1.4" />
        {/* حلقه نورانی اعضای خانواده در مرکز */}
        <circle cx="140" cy="76" r="46" fill="none" stroke="rgba(251, 191, 36, 0.45)" strokeWidth="2.2" strokeDasharray="6 5" />
        <circle cx="140" cy="76" r="30" fill="rgba(16, 185, 129, 0.18)" stroke="#34D399" strokeWidth="1.6" />
        {/* قرآن باز لطیف در مرکز حلقه */}
        <path d="M 124 84 Q 132 79 140 84 Q 148 79 156 84 L 156 67 Q 148 63 140 68 Q 132 63 124 67 Z" fill="#FEF08A" opacity="0.92" />
        <line x1="140" y1="68" x2="140" y2="84" stroke="#062018" strokeWidth="1.5" />
        {/* ۶ آواتار ملوس اعضای خانواده دور حلقه */}
        {[
          { x: 140, y: 30, c: '#34D399' },
          { x: 180, y: 53, c: '#FBBF24' },
          { x: 180, y: 99, c: '#38BDF8' },
          { x: 140, y: 122, c: '#F472B6' },
          { x: 100, y: 99, c: '#A78BFA' },
          { x: 100, y: 53, c: '#FB923C' },
        ].map((n) => (
          <g key={`${n.x}-${n.y}`}>
            <circle cx={n.x} cy={n.y} r="10" fill="#06221B" stroke={n.c} strokeWidth="2" />
            <circle cx={n.x} cy={n.y - 2} r="3.2" fill={n.c} />
            <path d={`M ${n.x - 4.5} ${n.y + 5.5} Q ${n.x} ${n.y + 2} ${n.x + 4.5} ${n.y + 5.5}`} fill="none" stroke={n.c} strokeWidth="1.6" strokeLinecap="round" />
          </g>
        ))}
        {/* نشان لینک دعوت وب سمت چپ */}
        <rect x="20" y="24" width="56" height="22" rx="11" fill="rgba(56, 189, 248, 0.18)" stroke="#38BDF8" strokeWidth="1.2" />
        <circle cx="33" cy="35" r="4" fill="#38BDF8" />
        <rect x="42" y="32.5" width="24" height="5" rx="2.5" fill="#E0F2FE" />
        {/* دانه‌های تسبیح سمت راست */}
        <circle cx="242" cy="48" r="6" fill="#FBBF24" />
        <circle cx="248" cy="64" r="6" fill="#34D399" />
        <circle cx="246" cy="81" r="6" fill="#38BDF8" />
        <circle cx="238" cy="96" r="6" fill="#FEF08A" />
      </svg>
    );
  }

  // اسلاید ۵: خزانه ۱۰۰٪ آفلاین اذان و قبل/بعد اذان + قبله‌نما و مسجدیاب
  if (index === 4) {
    return (
      <svg viewBox="0 0 280 156" className="w-full h-40 max-w-[280px] mx-auto drop-shadow-lg" aria-hidden="true">
        <defs>
          <linearGradient id="noorOffBg4" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#092822" />
            <stop offset="100%" stopColor="#04151B" />
          </linearGradient>
        </defs>
        <rect x="6" y="6" width="268" height="144" rx="26" fill="url(#noorOffBg4)" stroke="rgba(251, 191, 36, 0.42)" strokeWidth="1.4" />
        {/* قبله‌نمای طلایی سمت راست */}
        <circle cx="198" cy="78" r="44" fill="rgba(4, 21, 17, 0.92)" stroke="#FBBF24" strokeWidth="2" />
        <circle cx="198" cy="78" r="34" fill="none" stroke="rgba(52, 211, 153, 0.3)" strokeDasharray="3 3" />
        <polygon points="198,42 206,78 198,72 190,78" fill="#FBBF24" />
        <polygon points="198,114 206,78 198,84 190,78" fill="rgba(255,255,255,0.22)" />
        <circle cx="198" cy="78" r="4.5" fill="#FEF08A" />
        {/* مکعب کوچک کعبه بالای قبله */}
        <rect x="192" y="21" width="12" height="12" rx="3" fill="#111827" stroke="#FBBF24" strokeWidth="1.4" />
        <line x1="192" y1="25" x2="204" y2="25" stroke="#FBBF24" strokeWidth="1.2" />
        {/* کارت خزانه صوت آفلاین سمت چپ بالا */}
        <rect x="22" y="24" width="114" height="50" rx="16" fill="rgba(16, 185, 129, 0.16)" stroke="#34D399" strokeWidth="1.4" />
        <rect x="38" y="42" width="5" height="16" rx="2.5" fill="#6EE7B7" />
        <rect x="48" y="35" width="5" height="30" rx="2.5" fill="#FBBF24" />
        <rect x="58" y="40" width="5" height="20" rx="2.5" fill="#34D399" />
        <rect x="68" y="45" width="5" height="10" rx="2.5" fill="#FEF08A" />
        <circle cx="112" cy="49" r="12" fill="#10B981" />
        <path d="M 107 49 L 110.5 52.5 L 117.5 45.5" fill="none" stroke="#041511" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        {/* کارت مسجدیاب پایین چپ */}
        <rect x="22" y="84" width="114" height="48" rx="16" fill="rgba(56, 189, 248, 0.14)" stroke="rgba(56, 189, 248, 0.45)" strokeWidth="1.3" />
        <path d="M 34 118 Q 66 108 106 96" fill="none" stroke="#34D399" strokeWidth="2.4" strokeDasharray="4 3" />
        <circle cx="42" cy="115" r="5" fill="#38BDF8" />
        <circle cx="106" cy="96" r="8" fill="rgba(251, 191, 36, 0.28)" stroke="#FBBF24" strokeWidth="1.5" />
        <circle cx="106" cy="96" r="3" fill="#FEF08A" />
      </svg>
    );
  }

  // اسلاید ۶: فعال‌سازی دسترسی‌ها و شروع وقت سحر
  return (
    <svg viewBox="0 0 280 120" className="w-full h-28 max-w-[260px] mx-auto drop-shadow-lg" aria-hidden="true">
      <rect x="8" y="8" width="264" height="104" rx="24" fill="rgba(7, 36, 29, 0.94)" stroke="rgba(251, 191, 36, 0.45)" strokeWidth="1.4" />
      <circle cx="140" cy="60" r="36" fill="rgba(251, 191, 36, 0.16)" stroke="#FBBF24" strokeWidth="2" />
      <circle cx="140" cy="60" r="24" fill="rgba(16, 185, 129, 0.28)" stroke="#34D399" strokeWidth="1.6" />
      <path d="M 130 60 L 137 67 L 151 52" fill="none" stroke="#FEF08A" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
      {/* نشان اعلان و مکان‌یاب دو طرف */}
      <circle cx="62" cy="60" r="18" fill="rgba(52, 211, 153, 0.16)" stroke="#34D399" strokeWidth="1.4" />
      <circle cx="62" cy="60" r="6" fill="#FEF08A" />
      <circle cx="218" cy="60" r="18" fill="rgba(56, 189, 248, 0.16)" stroke="#38BDF8" strokeWidth="1.4" />
      <circle cx="218" cy="58" r="5.5" fill="#38BDF8" />
    </svg>
  );
}

const INFO_SLIDES = [
  {
    badge: 'قدم اول · آسمان زنده و اوقات شرعی',
    title: 'آسمانِ هم‌رنگ با ساعت روز و اوقات دقیق',
    desc: 'آسمان زندهٔ وقت سحر با طلوع، ظهر، غروب و شب تغییر حال‌وهوا می‌دهد. با لمس نام شهر بالا، موقعیت شما خودکار تنظیم می‌شود و هر نماز با زنگولهٔ مستقل آمادهٔ پخش اذان است.',
    points: [
      'آسمان زنده و ۲۵ منظرهٔ مستند آفلاین + تقویم هجری/شمسی و آب‌وهوا',
      'لمس نام شهر بالا = تشخیص خودکار شهر و افق شرعی دقیق شما',
      'پخش مطمئن اذان روی صفحه قفل با قطع سریع توسط دکمه ولوم',
    ],
  },
  {
    badge: 'قدم دوم · همراه حال الان تو ✨ جدید',
    title: 'آیه، دعای همان لحظه، تنفس آرام‌بخش و کارت استوری',
    desc: 'در صفحهٔ خانه کافی است حال الانِ دلتان را انتخاب کنید؛ وقت سحر آیه و دعای کوتاه متناسب با همان حس، تمرین ۳۰ثانیه‌ای تنفس همراه با ذکر و کارت استوری آمادهٔ اشتراک‌گذاری به شما می‌دهد.',
    points: [
      '۹ حال واقعی (اضطراب، دلتنگی، شکرگزاری، گشایش رزق، آرامش خواب و...)',
      'تمرین ۳۰ ثانیه‌ای تنفس ۴-۲-۶ با ذکر آرام‌بخش و لرزش لطیف',
      'ساخت و اشتراک‌گذاری مستقیم کارت استوری باکیفیت در شبکه‌های اجتماعی',
    ],
  },
  {
    badge: 'قدم سوم · دفترچه نماز و حالت عذر شرعی ✨ جدید',
    title: 'ثبت نمازهای روزانه و قضا بدون شکستن رکورد',
    desc: 'در بخش قرآن ← تب «محاسبه»، نمازهای پنج‌گانهٔ امروز را با یک لمس ثبت کنید و قضای روزه و نمازها را منظم نگه دارید؛ با «حالت عذر شرعی» زنجیرهٔ رکورد شما هرگز نمی‌شکند.',
    points: [
      'ثبت تک‌لمسی نمازهای پنج‌گانه با نمایش روند ۷ روز اخیر',
      'حالت عذر شرعی (محافظ رکورد) + ثبت سریع روزهٔ قضای ماه رمضان',
      'دفترچهٔ قضای روزه و نماز (+۱ ماه / +۱ سال) با حفظ کامل حریم خصوصی',
    ],
  },
  {
    badge: 'قدم چهارم · حلقه ختم خانوادگی و قرآن',
    title: 'ختم گروهی با لینک وب (حتی بدون نصب اپ!)',
    desc: 'حلقهٔ ختم قرآن، صلوات یا ذکر بسازید و لینکش را در ایتا، بله، تلگرام یا واتساپ بفرستید تا خانواده و دوستان حتی از مرورگر بدون نصب اپلیکیشن سهم خود را ثبت کنند.',
    points: [
      'مشارکت زندهٔ خانواده در ختم قرآن و صلوات با لینک وب فوری',
      'تلاوت آیه‌به‌آیه قرآن، گنجینهٔ دعاها و ذکرشمار چندانگشتی روان',
      'پیشنهاد هوشمند ذکر و سوره متناسب با ساعت روز و مناسبت‌ها',
    ],
  },
  {
    badge: 'قدم پنجم · خزانه ۱۰۰٪ آفلاین، قبله و مسجدیاب',
    title: 'بدون اینترنت هم همیشه همراه شماست',
    desc: 'مؤذن‌های جدید، نواهای پیش و پس از اذان و تصاویر مناسبتی با یک لمس روی حافظهٔ گوشی ذخیره می‌شوند تا حتی در حالت پرواز پخش شوند؛ قبله‌نما و مسجدیاب هوشمند نیز همیشه در دسترس‌اند.',
    points: [
      'دانلود و ذخیرهٔ ۱۰۰٪ آفلاین اذان‌ها، تعقیبات و والپیپرهای جدید',
      'کوک خودکار پیش از اذان و تلاوت کامل پس از نماز (دعای ماه رجب ۳۰ دقیقه بعد از مغرب پیش‌فرض فعال است و از تنظیمات قابل تغییر یا خاموش‌کردن است)',
      'قبله‌نمای دقیق نیتیو، مسجدیاب روی نقشه و شخصی‌سازی کامل در تنظیمات',
    ],
  },
];

export function AppTutorialModal({ onClose }: Props) {
  const [slide, setSlide] = useState(0);
  // هر دو مجوز به‌صورت پیش‌فرض روشن و آمادهٔ فعال‌سازی هستند
  const [enableNotif, setEnableNotif] = useState(true);
  const [enableGps, setEnableGps] = useState(true);
  const [enableHeaderNotif, setEnableHeaderNotif] = useState<boolean>(() => loadHeaderNotifConfig().enabled);
  const [selectedPrayers, setSelectedPrayers] = useState<AdhanBellsMap>(() => loadSavedAdhanBells());
  const [applying, setApplying] = useState(false);

  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);

  const handleClose = () => {
    markTutorialSeen();
    onClose();
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const goNext = () => setSlide((s) => Math.min(TOTAL_SLIDES - 1, s + 1));
  const goPrev = () => setSlide((s) => Math.max(0, s - 1));

  const handleTouchStart = (e: React.TouchEvent) => {
    e.stopPropagation();
    if (e.touches.length !== 1) return;
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    e.stopPropagation();
    if (touchStartX.current === null || touchStartY.current === null || !e.changedTouches.length) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    const dy = e.changedTouches[0].clientY - touchStartY.current;
    touchStartX.current = null;
    touchStartY.current = null;
    if (Math.abs(dx) < 42 || Math.abs(dy) > Math.abs(dx) * 0.85) return;
    // در چیدمان راست‌به‌چپ: کشیدن به راست = اسلاید بعدی، کشیدن به چپ = اسلاید قبلی
    if (dx > 0) goNext();
    else goPrev();
  };

  const handleFinishAndActivate = async () => {
    if (applying) return;
    setApplying(true);
    markTutorialSeen();

    try {
      applySelectedAdhanPrayers(selectedPrayers);
      saveHeaderNotifConfig({
        enabled: Boolean(enableNotif && enableHeaderNotif),
        showWeather: true,
      });

      if (enableNotif) {
        try {
          localStorage.setItem('noor_guest_notif_enabled', 'true');
        } catch {}
        if (Capacitor.isNativePlatform()) {
          try {
            const status = await requestPermission();
            if (status === 'granted') {
              void rescheduleAll(true);
              void syncPersistentHeaderNotificationFromStorage({
                enabled: Boolean(enableHeaderNotif),
                showWeather: true,
              });
            }
          } catch {}
        }
      } else if (Capacitor.isNativePlatform()) {
        void syncPersistentHeaderNotificationFromStorage({ enabled: false });
      }

      if (enableGps && typeof navigator !== 'undefined' && navigator.geolocation) {
        await new Promise<void>((resolve) => {
          let settled = false;
          const finish = () => {
            if (!settled) {
              settled = true;
              resolve();
            }
          };
          const guardTimer = window.setTimeout(finish, 4000);
          try {
            navigator.geolocation.getCurrentPosition(
              (pos) => {
                window.clearTimeout(guardTimer);
                try {
                  const lat = Number(pos.coords.latitude.toFixed(5));
                  const lng = Number(pos.coords.longitude.toFixed(5));
                  const { city: nearest, distanceKm } = findNearestCity(lat, lng);
                  const label =
                    distanceKm <= 35 ? nearest.nameFa : 'موقعیت GPS (' + nearest.nameFa + ')';
                  saveCustomGpsCoords(lat, lng, label);
                  setGuestCityId(nearest.id);
                  window.dispatchEvent(new Event('noor-city-changed'));
                } catch {}
                finish();
              },
              () => {
                window.clearTimeout(guardTimer);
                finish();
              },
              { enableHighAccuracy: false, timeout: 3500, maximumAge: 300000 }
            );
          } catch {
            window.clearTimeout(guardTimer);
            finish();
          }
        });
      }
    } finally {
      setApplying(false);
      onClose();
    }
  };

  const isLastSlide = slide === TOTAL_SLIDES - 1;
  const activeInfo = INFO_SLIDES[Math.min(slide, INFO_SLIDES.length - 1)];

  const ctaLabel = applying
    ? 'در حال فعال‌سازی دسترسی‌ها...'
    : enableNotif && enableGps
    ? 'فعال‌سازی هر دو دسترسی و شروع وقت سحر'
    : enableNotif
    ? 'فعال‌سازی اعلان اذان و شروع وقت سحر'
    : enableGps
    ? 'فعال‌سازی مکان‌یاب و شروع وقت سحر'
    : 'ادامه و ورود به وقت سحر';

  const modalUi = (
    <div
      data-no-swipe="true"
      onTouchStart={handleTouchStart}
      onTouchMove={(e) => e.stopPropagation()}
      onTouchEnd={handleTouchEnd}
      className="fixed inset-0 z-[10000] flex items-center justify-center p-3.5"
      style={{
        background: 'rgba(2, 12, 10, 0.9)',
        backdropFilter: 'blur(10px)',
        paddingTop: 'max(14px, env(safe-area-inset-top))',
        paddingBottom: 'max(14px, env(safe-area-inset-bottom))',
      }}
      dir="rtl"
    >
      <div
        className="w-full max-w-md rounded-[28px] border shadow-2xl flex flex-col overflow-hidden"
        style={{
          maxHeight: '92vh',
          background: 'linear-gradient(175deg, #092820 0%, #041612 65%, #03110E 100%)',
          borderColor: 'rgba(251, 191, 36, 0.34)',
          color: '#ECFDF5',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* نوار بالای آلبوم */}
        <div
          className="flex items-center justify-between px-4 py-3 border-b shrink-0"
          style={{ borderColor: 'rgba(255, 255, 255, 0.08)' }}
        >
          <div className="flex items-center gap-2">
            <span
              className="w-7 h-7 rounded-xl flex items-center justify-center"
              style={{ background: 'rgba(251, 191, 36, 0.16)', border: '1px solid rgba(251, 191, 36, 0.4)' }}
            >
              <Sparkles size={14} color="#FBBF24" />
            </span>
            <div>
              <p className="text-xs font-black text-white leading-tight">راهنمای وقت سحر</p>
              <p className="text-[10px]" style={{ color: 'rgba(167, 243, 208, 0.72)' }}>
                اسلاید {slide + 1} از {TOTAL_SLIDES}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="بستن راهنما"
            className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1 border"
            style={{
              background: 'rgba(255, 255, 255, 0.05)',
              borderColor: 'rgba(255, 255, 255, 0.12)',
              color: 'rgba(236, 253, 245, 0.82)',
            }}
          >
            <span>رد کردن</span>
            <X size={13} />
          </button>
        </div>

        {/* بدنه اسلاید */}
        <div className="flex-1 overflow-y-auto px-4 pt-3.5 pb-3 space-y-3">
          <SlideArtwork index={slide} />

          {!isLastSlide ? (
            <div className="space-y-2.5 text-right">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black"
                style={{
                  background: 'rgba(251, 191, 36, 0.14)',
                  border: '1px solid rgba(251, 191, 36, 0.32)',
                  color: '#FDE68A',
                }}
              >
                {slide === 0 && <BellRing size={11} color="#FBBF24" />}
                {slide === 1 && <Volume2 size={11} color="#FBBF24" />}
                {slide === 2 && <Compass size={11} color="#FBBF24" />}
                {slide === 3 && <Wifi size={11} color="#FBBF24" />}
                {slide === 4 && <Sliders size={11} color="#FBBF24" />}
                <span>{activeInfo.badge}</span>
              </div>

              <h2 className="text-base font-black text-white leading-snug">{activeInfo.title}</h2>
              <p className="text-xs leading-relaxed" style={{ color: 'rgba(209, 250, 229, 0.84)' }}>
                {activeInfo.desc}
              </p>

              <div className="space-y-1.5 pt-1">
                {activeInfo.points.map((pt, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2 rounded-2xl px-3 py-2 border text-[11px] leading-relaxed"
                    style={{
                      background: 'rgba(255, 255, 255, 0.04)',
                      borderColor: 'rgba(255, 255, 255, 0.08)',
                      color: '#ECFDF5',
                    }}
                  >
                    <span
                      className="w-4 h-4 rounded-full flex items-center justify-center shrink-0 mt-0.5"
                      style={{ background: 'rgba(16, 185, 129, 0.24)', color: '#34D399' }}
                    >
                      <Check size={10} strokeWidth={3} />
                    </span>
                    <span>{pt}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-2.5 text-right">
              <div>
                <h2 className="text-base font-black text-white leading-snug">
                  فعال‌سازی دسترسی‌های ضروری برای بهترین تجربه
                </h2>
                <p className="text-[11px] mt-1 leading-relaxed" style={{ color: 'rgba(209, 250, 229, 0.78)' }}>
                  هر دو گزینه برای پخش دقیق اذان و تشخیص خودکار شهر آماده شده‌اند؛ اگر مایل نبودید می‌توانید تیک هر کدام را بردارید.
                </p>
              </div>

              {/* کارت بزرگ و برجسته ۱: اعلان اذان و سوره (پیش‌فرض روشن) */}
              <button
                type="button"
                role="switch"
                aria-checked={enableNotif}
                onClick={() => setEnableNotif((v) => !v)}
                className="w-full rounded-2xl p-3.5 border text-right transition-all active:scale-[0.99]"
                style={{
                  background: enableNotif
                    ? 'linear-gradient(135deg, rgba(251, 191, 36, 0.18) 0%, rgba(16, 52, 40, 0.85) 100%)'
                    : 'rgba(255, 255, 255, 0.03)',
                  borderColor: enableNotif ? 'rgba(251, 191, 36, 0.72)' : 'rgba(255, 255, 255, 0.12)',
                  boxShadow: enableNotif ? '0 8px 22px rgba(251, 191, 36, 0.16)' : 'none',
                }}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
                      style={{
                        background: enableNotif ? 'rgba(251, 191, 36, 0.24)' : 'rgba(255, 255, 255, 0.06)',
                        border: enableNotif
                          ? '1px solid rgba(251, 191, 36, 0.55)'
                          : '1px solid rgba(255, 255, 255, 0.12)',
                      }}
                    >
                      <BellRing size={20} color={enableNotif ? '#FBBF24' : '#94A3B8'} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-black text-white">فعال‌سازی اعلان اذان و سوره</span>
                        <span
                          className="px-1.5 py-0.5 rounded-md text-[9px] font-black"
                          style={{
                            background: 'rgba(251, 191, 36, 0.22)',
                            color: '#FDE68A',
                          }}
                        >
                          ضروری
                        </span>
                      </div>
                      <p className="text-[10.5px] mt-0.5 leading-snug" style={{ color: 'rgba(209, 250, 229, 0.78)' }}>
                        برای پخش سر وقت اذان، سوره‌های کوک‌شده و یادآورها
                      </p>
                    </div>
                  </div>

                  {/* سوییچ بزرگ فنری دارای تیک */}
                  <div
                    className="w-12 h-7 rounded-full p-1 flex items-center shrink-0 transition-all"
                    style={{
                      background: enableNotif ? '#FBBF24' : 'rgba(255, 255, 255, 0.16)',
                      justifyContent: enableNotif ? 'flex-start' : 'flex-end',
                    }}
                  >
                    <span className="w-5 h-5 rounded-full bg-white shadow flex items-center justify-center">
                      {enableNotif && <Check size={12} color="#B45309" strokeWidth={3} />}
                    </span>
                  </div>
                </div>

                {!enableNotif && (
                  <div
                    className="mt-2.5 pt-2 border-t flex items-center gap-1.5 text-[10px] font-bold"
                    style={{ borderColor: 'rgba(255,255,255,0.08)', color: '#FCA5A5' }}
                  >
                    <AlertTriangle size={12} />
                    <span>بدون این مجوز، اذان و سوره‌های کوک‌شده پخش نخواهند شد (از تنظیمات قابل فعال‌سازی است).</span>
                  </div>
                )}
              </button>

              {/* انتخاب شکیل اذان‌های فعال در بدو ورود */}
              {enableNotif && (
                <div
                  data-onboarding-prayer-picker="true"
                  className="rounded-2xl p-3 border space-y-2 text-right"
                  style={{
                    background: 'rgba(10, 38, 30, 0.72)',
                    borderColor: 'rgba(251, 191, 36, 0.28)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-black text-white">کدام اذان‌ها پخش شوند؟</span>
                    <span className="text-[9.5px]" style={{ color: 'rgba(253, 230, 138, 0.85)' }}>
                      بعداً قابل تغییر است
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {(
                      [
                        { key: 'fajr', label: 'صبح' },
                        { key: 'dhuhr', label: 'ظهر' },
                        { key: 'asr', label: 'عصر' },
                        { key: 'maghrib', label: 'مغرب' },
                        { key: 'isha', label: 'عشاء' },
                      ] as { key: PrayerBellKey; label: string }[]
                    ).map((item) => {
                      const active = Boolean(selectedPrayers[item.key]);
                      return (
                        <button
                          key={item.key}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            setSelectedPrayers((prev) => ({
                              ...prev,
                              [item.key]: !prev[item.key],
                            }))
                          }
                          className="py-2 px-1 rounded-xl border text-[11px] font-black flex items-center justify-center gap-1 transition-all active:scale-95"
                          style={{
                            background: active ? 'rgba(251, 191, 36, 0.22)' : 'rgba(255, 255, 255, 0.04)',
                            borderColor: active ? 'rgba(251, 191, 36, 0.72)' : 'rgba(255, 255, 255, 0.12)',
                            color: active ? '#FEF08A' : 'rgba(209, 250, 229, 0.62)',
                          }}
                        >
                          {active && <Check size={10} strokeWidth={3} />}
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* کارت اختیاری اعلان دائمی هدر گوشی (تاریخ شمسی + مانده تا اذان + دمای مینیمال) */}
              {enableNotif && (
                <button
                  type="button"
                  role="switch"
                  data-onboarding-header-notif="true"
                  aria-checked={enableHeaderNotif}
                  onClick={() => setEnableHeaderNotif((v) => !v)}
                  className="w-full rounded-2xl p-3 border text-right transition-all active:scale-[0.99] space-y-2"
                  style={{
                    background: enableHeaderNotif
                      ? 'linear-gradient(135deg, rgba(16, 185, 129, 0.2) 0%, rgba(7, 36, 30, 0.9) 100%)'
                      : 'rgba(255, 255, 255, 0.03)',
                    borderColor: enableHeaderNotif ? 'rgba(52, 211, 153, 0.65)' : 'rgba(255, 255, 255, 0.12)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-black text-white">اعلان دائمی هدر گوشی</span>
                        <span
                          className="px-1.5 py-0.5 rounded-md text-[9px] font-black"
                          style={{ background: 'rgba(52, 211, 153, 0.2)', color: '#A7F3D0' }}
                        >
                          اختیاری · ۰٪ باتری
                        </span>
                      </div>
                      <p className="text-[10px] mt-0.5 leading-snug" style={{ color: 'rgba(209, 250, 229, 0.78)' }}>
                        عدد روز شمسی بالای گوشی + تاریخ دقیق و شمارش معکوس زنده تا اذان بعدی
                      </p>
                    </div>
                    <div
                      className="w-11 h-6 rounded-full p-0.5 flex items-center shrink-0 transition-all"
                      style={{
                        background: enableHeaderNotif ? '#10B981' : 'rgba(255, 255, 255, 0.16)',
                        justifyContent: enableHeaderNotif ? 'flex-start' : 'flex-end',
                      }}
                    >
                      <span className="w-5 h-5 rounded-full bg-white shadow flex items-center justify-center">
                        {enableHeaderNotif && <Check size={11} color="#065F46" strokeWidth={3} />}
                      </span>
                    </div>
                  </div>

                  {/* پیش‌نمایش شکیل نوار اعلان */}
                  <div
                    className="rounded-xl px-2.5 py-1.5 border flex items-center justify-between gap-2 text-[10px]"
                    style={{
                      background: 'rgba(3, 17, 14, 0.72)',
                      borderColor: 'rgba(255, 255, 255, 0.09)',
                    }}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-black shrink-0"
                        style={{ background: 'rgba(251, 191, 36, 0.22)', color: '#FDE68A' }}
                      >
                        ۱۷
                      </span>
                      <span className="truncate font-bold" style={{ color: '#ECFDF5' }}>
                        سه‌شنبه ۱۷ آذر · تا اذان مغرب · ☀️ ۱۸°
                      </span>
                    </div>
                    <span className="font-black shrink-0" style={{ color: '#34D399' }}>
                      ۰۱:۲۴
                    </span>
                  </div>
                </button>
              )}

              {/* کارت بزرگ و برجسته ۲: مکان‌یاب دقیق GPS (پیش‌فرض روشن) */}
              <button
                type="button"
                role="switch"
                aria-checked={enableGps}
                onClick={() => setEnableGps((v) => !v)}
                className="w-full rounded-2xl p-3.5 border text-right transition-all active:scale-[0.99]"
                style={{
                  background: enableGps
                    ? 'linear-gradient(135deg, rgba(16, 185, 129, 0.22) 0%, rgba(8, 44, 34, 0.88) 100%)'
                    : 'rgba(255, 255, 255, 0.03)',
                  borderColor: enableGps ? 'rgba(52, 211, 153, 0.72)' : 'rgba(255, 255, 255, 0.12)',
                  boxShadow: enableGps ? '0 8px 22px rgba(16, 185, 129, 0.16)' : 'none',
                }}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
                      style={{
                        background: enableGps ? 'rgba(16, 185, 129, 0.24)' : 'rgba(255, 255, 255, 0.06)',
                        border: enableGps
                          ? '1px solid rgba(52, 211, 153, 0.55)'
                          : '1px solid rgba(255, 255, 255, 0.12)',
                      }}
                    >
                      <MapPin size={20} color={enableGps ? '#34D399' : '#94A3B8'} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-black text-white">فعال‌سازی مکان‌یاب دقیق (GPS)</span>
                        <span
                          className="px-1.5 py-0.5 rounded-md text-[9px] font-black"
                          style={{
                            background: 'rgba(16, 185, 129, 0.24)',
                            color: '#6EE7B7',
                          }}
                        >
                          ضروری
                        </span>
                      </div>
                      <p className="text-[10.5px] mt-0.5 leading-snug" style={{ color: 'rgba(209, 250, 229, 0.78)' }}>
                        برای محاسبه دقیق اوقات شرعی شهر شما، قبله‌نما و مسجدیاب
                      </p>
                    </div>
                  </div>

                  <div
                    className="w-12 h-7 rounded-full p-1 flex items-center shrink-0 transition-all"
                    style={{
                      background: enableGps ? '#10B981' : 'rgba(255, 255, 255, 0.16)',
                      justifyContent: enableGps ? 'flex-start' : 'flex-end',
                    }}
                  >
                    <span className="w-5 h-5 rounded-full bg-white shadow flex items-center justify-center">
                      {enableGps && <Check size={12} color="#047857" strokeWidth={3} />}
                    </span>
                  </div>
                </div>

                {!enableGps && (
                  <div
                    className="mt-2.5 pt-2 border-t flex items-center gap-1.5 text-[10px] font-bold"
                    style={{ borderColor: 'rgba(255,255,255,0.08)', color: '#FDE68A' }}
                  >
                    <AlertTriangle size={12} />
                    <span>می‌توانید هر زمان از بالای خانه یا تنظیمات شهر را دستی یا خودکار انتخاب کنید.</span>
                  </div>
                )}
              </button>

              {/* کارت ارتباط با یاسین */}
              <div
                className="rounded-2xl p-3 border flex items-start gap-2.5"
                style={{
                  background: 'rgba(251, 191, 36, 0.08)',
                  borderColor: 'rgba(251, 191, 36, 0.28)',
                }}
              >
                <div
                  className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
                  style={{ background: 'rgba(251, 191, 36, 0.16)' }}
                >
                  <MessageSquare size={15} color="#FBBF24" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-black" style={{ color: '#FDE68A' }}>
                    بخش ارتباط با یاسین
                  </p>
                  <p className="text-[10.5px] mt-0.5 leading-relaxed" style={{ color: 'rgba(236, 253, 245, 0.8)' }}>
                    پیشنهاد، ایده یا نقدی دارید؟ در بخش «ارتباط با سازنده» داخل تنظیمات همیشه منتظر نظرات ارزشمند شما هستم.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* فوتر آلبوم: نقطه‌های پیشرفت + دکمه‌های ناوبری */}
        <div
          className="px-4 py-3 border-t space-y-2.5 shrink-0"
          style={{
            borderColor: 'rgba(255, 255, 255, 0.08)',
            background: 'rgba(3, 18, 14, 0.86)',
          }}
        >
          <div className="flex items-center justify-center gap-1.5">
            {Array.from({ length: TOTAL_SLIDES }).map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setSlide(idx)}
                aria-label={'اسلاید ' + (idx + 1)}
                className="h-1.5 rounded-full transition-all"
                style={{
                  width: slide === idx ? '22px' : '7px',
                  background: slide === idx ? '#FBBF24' : 'rgba(255, 255, 255, 0.22)',
                }}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            {slide > 0 && (
              <button
                type="button"
                onClick={goPrev}
                className="px-3.5 py-2.5 rounded-2xl text-xs font-bold border flex items-center gap-1 shrink-0"
                style={{
                  background: 'rgba(255, 255, 255, 0.05)',
                  borderColor: 'rgba(255, 255, 255, 0.14)',
                  color: '#ECFDF5',
                }}
              >
                <ChevronRight size={15} />
                <span>قبلی</span>
              </button>
            )}

            {!isLastSlide ? (
              <button
                type="button"
                onClick={goNext}
                className="flex-1 py-2.5 rounded-2xl text-xs font-black flex items-center justify-center gap-1.5 shadow-lg transition-transform active:scale-[0.98]"
                style={{
                  background: 'linear-gradient(135deg, #FBBF24 0%, #D97706 100%)',
                  color: '#041511',
                }}
              >
                <span>اسلاید بعدی</span>
                <ChevronLeft size={16} />
              </button>
            ) : (
              <button
                type="button"
                disabled={applying}
                onClick={() => void handleFinishAndActivate()}
                className="flex-1 py-3 rounded-2xl text-xs font-black shadow-xl transition-transform active:scale-[0.98] disabled:opacity-70"
                style={{
                  background:
                    enableNotif || enableGps
                      ? 'linear-gradient(135deg, #FBBF24 0%, #D97706 100%)'
                      : 'rgba(255, 255, 255, 0.12)',
                  color: enableNotif || enableGps ? '#041511' : '#ECFDF5',
                }}
              >
                {ctaLabel}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalUi, document.body) : modalUi;
}
