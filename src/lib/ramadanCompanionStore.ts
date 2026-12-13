export interface DailyInspirationAyah {
  surahFa: string;
  ayahNum: number;
  arabic: string;
  translationFa: string;
}

export const DAILY_RAMADAN_HORIZON_AYAHS: DailyInspirationAyah[] = [
  {
    surahFa: 'بقره',
    ayahNum: 186,
    arabic: 'وَإِذَا سَأَلَكَ عِبَادِي عَنِّي فَإِنِّي قَرِيبٌ ۖ أُجِيبُ دَعْوَةَ الدَّاعِ إِذَا دَعَانِ',
    translationFa: 'و چون بندگانم از تو درباره من بپرسند، بگو: من نزدیکم؛ دعای دعاکننده را آنگاه که مرا بخواند اجابت می‌کنم.',
  },
  {
    surahFa: 'انشراح',
    ayahNum: 6,
    arabic: 'إِنَّ مَعَ الْعُسْرِ يُسْراً',
    translationFa: 'بی‌تردید همراه هر سختی، آسانی و گشایشی است.',
  },
  {
    surahFa: 'رعد',
    ayahNum: 28,
    arabic: 'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ',
    translationFa: 'آگاه باشید که تنها با یاد خداوند دل‌ها آرامش می‌یابد.',
  },
  {
    surahFa: 'بقره',
    ayahNum: 183,
    arabic: 'يَا أَيُّهَا الَّذِينَ آمَنُوا كُتِبَ عَلَيْكُمُ الصِّيَامُ لَعَلَّكُمْ تَتَّقُونَ',
    translationFa: 'ای کسانی که ایمان آورده‌اید! روزه بر شما مقرر شد تا شاید پرهیزگار و نورانی شوید.',
  },
  {
    surahFa: 'طلاق',
    ayahNum: 3,
    arabic: 'وَمَن يَتَوَكَّلْ عَلَى اللَّهِ فَهُوَ حَسْبُهُ',
    translationFa: 'و هر کس بر خداوند توکل کند، خدا برای او کافی است.',
  },
  {
    surahFa: 'زمر',
    ayahNum: 53,
    arabic: 'لَا تَقْنَطُوا مِن رَّحْمَةِ اللَّهِ ۚ إِنَّ اللَّهَ يَغْفِرُ الذُّنُوبَ جَمِيعاً',
    translationFa: 'هرگز از رحمت خداوند ناامید نشوید؛ همانا خدا همه گناهان را می‌آمرزد.',
  },
  {
    surahFa: 'لیل',
    ayahNum: 7,
    arabic: 'فَسَنُيَسِّرُهُ لِلْيُسْرَىٰ',
    translationFa: 'پس به‌زودی راه آسانی و خوشبختی را برای او هموار می‌سازیم.',
  },
  {
    surahFa: 'نوح',
    ayahNum: 10,
    arabic: 'فَقُلْتُ اسْتَغْفِرُوا رَبَّكُمْ إِنَّهُ كَانَ غَفَّاراً',
    translationFa: 'گفتم از پروردگارتان آمرزش بخواهید که او بسیار آمرزنده است.',
  },
  {
    surahFa: 'ضحی',
    ayahNum: 5,
    arabic: 'وَلَسَوْفَ يُعْطِيكَ رَبُّكَ فَتَرْضَىٰ',
    translationFa: 'و به‌زودی پروردگارت آن‌قدر به تو عطا می‌کند تا خشنود شوی.',
  },
  {
    surahFa: 'شمس',
    ayahNum: 9,
    arabic: 'قَدْ أَفْلَحَ مَن زَكَّاهَا',
    translationFa: 'بی‌گمان هر کس جان خود را پاکیزه ساخت، رستگار شد.',
  },
];

export function getDailyHorizonAyah(date: Date = new Date()): DailyInspirationAyah {
  const dayOfYear = Math.floor(
    (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(date.getFullYear(), 0, 0)) / 86_400_000
  );
  return DAILY_RAMADAN_HORIZON_AYAHS[Math.abs(dayOfYear) % DAILY_RAMADAN_HORIZON_AYAHS.length];
}

export type FastingDayStatus = 'fasted' | 'missed';

export interface FastingLogStore {
  days: Record<string, FastingDayStatus>; // YYYY-MM-DD -> status
}

const FASTING_LOG_KEY = 'noor_ramadan_fasting_log_v1';
export const FASTING_LOG_CHANGED_EVENT = 'noor-fasting-log-changed';

export function formatFastingDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function loadFastingLog(): FastingLogStore {
  try {
    const raw = localStorage.getItem(FASTING_LOG_KEY);
    if (!raw) return { days: {} };
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.days === 'object' && parsed.days !== null) {
      return { days: parsed.days as Record<string, FastingDayStatus> };
    }
    return { days: {} };
  } catch {
    return { days: {} };
  }
}

export function toggleTodayFastingStatus(
  status: FastingDayStatus = 'fasted',
  date: Date = new Date()
): FastingLogStore {
  const store = loadFastingLog();
  const key = formatFastingDateKey(date);
  const nextDays = { ...store.days };
  if (nextDays[key] === status) {
    delete nextDays[key];
  } else {
    nextDays[key] = status;
  }
  const updated: FastingLogStore = { days: nextDays };
  try {
    localStorage.setItem(FASTING_LOG_KEY, JSON.stringify(updated));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(FASTING_LOG_CHANGED_EVENT, { detail: updated }));
    }
  } catch {}
  return updated;
}

export function getFastingSummary(store: FastingLogStore): { fastedCount: number; missedCount: number } {
  let fastedCount = 0;
  let missedCount = 0;
  for (const v of Object.values(store.days)) {
    if (v === 'fasted') fastedCount += 1;
    else if (v === 'missed') missedCount += 1;
  }
  return { fastedCount, missedCount };
}