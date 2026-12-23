import { getHijriOffsetDays, getHijriParts } from '@/lib/hijriCalendar';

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

// ============================================================================
// PR #13: 4-PHASE RAMADAN ENGINE, 30-JUZ MICRO-AYAH HABIT & 30-LANTERN GARDEN
// ============================================================================

export type RamadanExperiencePhase = 'horizon' | 'threshold' | 'ramadan' | 'qadr' | 'regular';

export type RamadanPreviewPreset =
  | 'live'
  | 'threshold_2d'
  | 'ramadan_day1'
  | 'ramadan_day2'
  | 'qadr_night21';

export const RAMADAN_PREVIEW_STORAGE_KEY = 'noor_ramadan_preview_preset_v1';
export const RAMADAN_PREVIEW_CHANGED_EVENT = 'noor-ramadan-preview-changed';

export function getRamadanPreviewPreset(): RamadanPreviewPreset {
  try {
    const raw = sessionStorage.getItem(RAMADAN_PREVIEW_STORAGE_KEY);
    if (
      raw === 'threshold_2d' ||
      raw === 'ramadan_day1' ||
      raw === 'ramadan_day2' ||
      raw === 'qadr_night21'
    ) {
      return raw;
    }
  } catch {}
  return 'live';
}

export function setRamadanPreviewPreset(preset: RamadanPreviewPreset): RamadanPreviewPreset {
  try {
    if (preset === 'live') {
      sessionStorage.removeItem(RAMADAN_PREVIEW_STORAGE_KEY);
    } else {
      sessionStorage.setItem(RAMADAN_PREVIEW_STORAGE_KEY, preset);
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(RAMADAN_PREVIEW_CHANGED_EVENT, { detail: preset }));
    }
  } catch {}
  return preset;
}

export function resolveRamadanPreviewDate(
  baseDate: Date,
  preset: RamadanPreviewPreset,
  offsetDays: number = getHijriOffsetDays()
): Date {
  if (preset === 'live') return baseDate;
  const targetMap: Record<Exclude<RamadanPreviewPreset, 'live'>, { hm: number; hd: number }> = {
    threshold_2d: { hm: 8, hd: 28 },
    ramadan_day1: { hm: 9, hd: 1 },
    ramadan_day2: { hm: 9, hd: 2 },
    qadr_night21: { hm: 9, hd: 21 },
  };
  const target = targetMap[preset];
  for (let delta = -30; delta <= 365; delta++) {
    const cand = new Date(
      baseDate.getFullYear(),
      baseDate.getMonth(),
      baseDate.getDate() + delta,
      baseDate.getHours(),
      baseDate.getMinutes(),
      baseDate.getSeconds()
    );
    const hp = getHijriParts(cand, offsetDays);
    if (hp.hm === target.hm && hp.hd === target.hd) {
      return cand;
    }
  }
  return baseDate;
}

export interface RamadanPhaseContext {
  phase: RamadanExperiencePhase;
  hijriMonth: number;
  hijriDay: number;
  ramadanDay: number; // 1..30 in Ramadan, 0 outside
  daysUntilRamadan: number;
  isQadrNight: boolean;
  decadeIndex: 1 | 2 | 3; // 1: رحمت، 2: مغفرت، 3: رهایی
  decadeLabelFa: string;
}

export function resolveRamadanPhaseContext(
  date: Date = new Date(),
  offsetDays: number = getHijriOffsetDays(),
  maghribClock?: string
): RamadanPhaseContext {
  const maghribMin = parseClockMinutes(maghribClock);
  const isAfterMaghrib =
    maghribMin !== null && date.getHours() * 60 + date.getMinutes() >= maghribMin;
  const dayHp = getHijriParts(date, offsetDays);
  const nextDayDate = isAfterMaghrib
    ? new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1, date.getHours(), date.getMinutes(), date.getSeconds())
    : date;
  const afterMaghribHp = isAfterMaghrib ? getHijriParts(nextDayDate, offsetDays) : dayHp;
  // شروع شب قمری پس از مغرب فقط برای ورود به ماه رمضان و لیالی قدر (شب ۱۹/۲۱/۲۳) اعمال می‌شود
  // تا در رجب و شعبان عدد شمارش معکوس با تاریخ روز و نشانگر کارت ۱ روز اختلاف پیدا نکند.
  const hp = afterMaghribHp.hm === 9 ? afterMaghribHp : dayHp;
  if (hp.hm === 9) {
    const rDay = Math.min(30, Math.max(1, hp.hd));
    const isQadr = rDay === 19 || rDay === 21 || rDay === 23;
    const decadeIndex: 1 | 2 | 3 = rDay <= 10 ? 1 : rDay <= 20 ? 2 : 3;
    const decadeLabelFa =
      decadeIndex === 1
        ? 'دهه اول · رحمت الهی'
        : decadeIndex === 2
        ? 'دهه دوم · مغفرت و آرامش'
        : 'دهه سوم · لیالی قدر و رهایی';
    return {
      phase: isQadr ? 'qadr' : 'ramadan',
      hijriMonth: hp.hm,
      hijriDay: hp.hd,
      ramadanDay: rDay,
      daysUntilRamadan: 0,
      isQadrNight: isQadr,
      decadeIndex,
      decadeLabelFa,
    };
  }
  if (hp.hm === 7 || hp.hm === 8) {
    const elapsed = hp.hm === 7 ? hp.hd : 30 + hp.hd;
    const daysLeft = Math.max(1, 60 - elapsed);
    return {
      phase: daysLeft <= 3 ? 'threshold' : 'horizon',
      hijriMonth: hp.hm,
      hijriDay: hp.hd,
      ramadanDay: 0,
      daysUntilRamadan: daysLeft,
      isQadrNight: false,
      decadeIndex: 1,
      decadeLabelFa: daysLeft <= 3 ? 'آستانه رؤیت هلال رمضان' : 'مسیر آماده شدن برای رمضان',
    };
  }
  return {
    phase: 'regular',
    hijriMonth: hp.hm,
    hijriDay: hp.hd,
    ramadanDay: 0,
    daysUntilRamadan: 0,
    isQadrNight: false,
    decadeIndex: 1,
    decadeLabelFa: 'انس روزانه با قرآن',
  };
}

export interface JuzMicroAyah {
  juz: number;
  surahNumber: number;
  surahFa: string;
  ayahNum: number;
  arabic: string;
  translationFa: string;
  reflectionFa: string;
  curatedSurahLink: number; // Opens matching curated offline-ready Surah in Quran modal
}

export const RAMADAN_30_JUZ_MICRO_AYAHS: JuzMicroAyah[] = [
  { juz: 1, surahNumber: 2, surahFa: 'بقره', ayahNum: 152, arabic: 'فَاذْكُرُونِي أَذْكُرْكُمْ وَاشْكُرُوا لِي وَلَا تَكْفُرُونِ', translationFa: 'پس مرا یاد کنید تا شما را یاد کنم و شکر مرا به جای آورید.', reflectionFa: 'شروع رمضان با یک وعدهٔ روشن: هر بار دلت به یاد او می‌افتد، او تو را یاد کرده است.', curatedSurahLink: 36 },
  { juz: 2, surahNumber: 2, surahFa: 'بقره', ayahNum: 186, arabic: 'وَإِذَا سَأَلَكَ عِبَادِي عَنِّي فَإِنِّي قَرِيبٌ ۖ أُجِيبُ دَعْوَةَ الدَّاعِ إِذَا دَعَانِ', translationFa: 'هرگاه بندگانم از تو درباره من بپرسند، بگو: من نزدیکم و دعای دعاکننده را اجابت می‌کنم.', reflectionFa: 'در روز دوم، یک آرزوی واقعی دلت را بی‌واسطه و آرام با خدا در میان بگذار.', curatedSurahLink: 55 },
  { juz: 3, surahNumber: 2, surahFa: 'بقره', ayahNum: 286, arabic: 'لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا', translationFa: 'خداوند هیچ‌کس را جز به اندازه توانش تکلیف نمی‌کند.', reflectionFa: 'عبادت مسابقه نیست؛ همان قدم کوچکی که از دل برآید، نزد خدا ارزشمند است.', curatedSurahLink: 56 },
  { juz: 4, surahNumber: 3, surahFa: 'آل‌عمران', ayahNum: 139, arabic: 'وَلَا تَهِنُوا وَلَا تَحْزَنُوا وَأَنتُمُ الْأَعْلَوْنَ إِن كُنتُم مُّؤْمِنِينَ', translationFa: 'سست نشوید و اندوهگین مباشید؛ شما برترید اگر اهل ایمان باشید.', reflectionFa: 'امروز در برابر خستگی یا ناامیدی، دوباره شانه‌هایت را صاف کن.', curatedSurahLink: 36 },
  { juz: 5, surahNumber: 4, surahFa: 'نساء', ayahNum: 28, arabic: 'يُرِيدُ اللَّهُ أَن يُخَفِّفَ عَنكُمْ', translationFa: 'خداوند می‌خواهد بار را از دوش شما سبک کند.', reflectionFa: 'دین برای سنگین‌تر کردن زندگی نیامده؛ برای آرامش و سبک‌بالی دل است.', curatedSurahLink: 67 },
  { juz: 6, surahNumber: 5, surahFa: 'مائده', ayahNum: 2, arabic: 'وَتَعَاوَنُوا عَلَى الْبِرِّ وَالتَّقْوَىٰ', translationFa: 'در نیکوکاری و پرهیزگاری یکدیگر را یاری کنید.', reflectionFa: 'امروز با یک پیام مهربان یا کمک کوچک، گره کار یک نفر را سبک کن.', curatedSurahLink: 55 },
  { juz: 7, surahNumber: 6, surahFa: 'انعام', ayahNum: 54, arabic: 'كَتَبَ رَبُّكُمْ عَلَىٰ نَفْسِهِ الرَّحْمَةَ', translationFa: 'پروردگارتان رحمت و مهربانی را بر خود مقرر کرده است.', reflectionFa: 'اصل در رابطهٔ تو با خدا رحمت است، نه سخت‌گیری.', curatedSurahLink: 56 },
  { juz: 8, surahNumber: 7, surahFa: 'اعراف', ayahNum: 56, arabic: 'إِنَّ رَحْمَتَ اللَّهِ قَرِيبٌ مِّنَ الْمُحْسِنِينَ', translationFa: 'بی‌تردید رحمت خداوند به نیکوکاران نزدیک است.', reflectionFa: 'نیکی کوچک امروزت می‌تواند درِ رحمت بزرگی را باز کند.', curatedSurahLink: 67 },
  { juz: 9, surahNumber: 7, surahFa: 'اعراف', ayahNum: 156, arabic: 'وَرَحْمَتِي وَسِعَتْ كُلَّ شَيْءٍ', translationFa: 'و رحمت من همه چیز را در بر گرفته است.', reflectionFa: 'هیچ خطایی بزرگ‌تر از آغوش رحمت پروردگار نیست.', curatedSurahLink: 55 },
  { juz: 10, surahNumber: 9, surahFa: 'توبه', ayahNum: 40, arabic: 'لَا تَحْزَنْ إِنَّ اللَّهَ مَعَنَا', translationFa: 'اندوهگین مباش؛ همانا خداوند با ماست.', reflectionFa: 'پایان دههٔ اول: در تنهایی‌های امروزت یادت باشد که تنها نیستی.', curatedSurahLink: 36 },
  { juz: 11, surahNumber: 10, surahFa: 'یونس', ayahNum: 62, arabic: 'أَلَا إِنَّ أَوْلِيَاءَ اللَّهِ لَا خَوْفٌ عَلَيْهِمْ وَلَا هُمْ يَحْزَنُونَ', translationFa: 'آگاه باشید که دوستان خدا نه ترسی دارند و نه اندوهگین می‌شوند.', reflectionFa: 'شروع دههٔ مغفرت با رها کردن نگرانی‌های فردا.', curatedSurahLink: 71 },
  { juz: 12, surahNumber: 11, surahFa: 'هود', ayahNum: 88, arabic: 'وَمَا تَوْفِيقِي إِلَّا بِاللَّهِ ۚ عَلَيْهِ تَوَكَّلْتُ وَإِلَيْهِ أُنِيبُ', translationFa: 'توفیق من جز به یاری خدا نیست؛ بر او توکل کردم و به سوی او بازمی‌گردم.', reflectionFa: 'قبل از کارهای مهم امروز، موفقیتش را به او بسپار.', curatedSurahLink: 56 },
  { juz: 13, surahNumber: 13, surahFa: 'رعد', ayahNum: 28, arabic: 'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ', translationFa: 'بدانید که تنها با یاد خداوند دل‌ها آرام می‌گیرد.', reflectionFa: 'سی ثانیه سکوت و چند صلوات آرام، نبض روزت را عوض می‌کند.', curatedSurahLink: 59 },
  { juz: 14, surahNumber: 15, surahFa: 'حجر', ayahNum: 97, arabic: 'وَلَقَدْ نَعْلَمُ أَنَّكَ يَضِيقُ صَدْرُكَ بِمَا يَقُولُونَ', translationFa: 'و ما به‌خوبی می‌دانیم که دلت از سخنانی که می‌گویند تنگ می‌شود.', reflectionFa: 'اگر از حرف دیگران دلگیری، خدا تنگی دلت را می‌بیند.', curatedSurahLink: 36 },
  { juz: 15, surahNumber: 17, surahFa: 'اسراء', ayahNum: 82, arabic: 'وَنُنَزِّلُ مِنَ الْقُرْآنِ مَا هُوَ شِفَاءٌ وَرَحْمَةٌ لِّلْمُؤْمِنِينَ', translationFa: 'و از قرآن آنچه مایه شفا و رحمت برای مؤمنان است نازل می‌کنیم.', reflectionFa: 'نیمهٔ ماه رمضان؛ شب و روز ولادت امام حسن مجتبی (ع) و شفای دل با قرآن.', curatedSurahLink: 55 },
  { juz: 16, surahNumber: 20, surahFa: 'طه', ayahNum: 25, arabic: 'رَبِّ اشْرَحْ لِي صَدْرِي ۝ وَيَسِّرْ لِي أَمْرِي', translationFa: 'پروردگارا! سینه‌ام را گشاده کن و کارم را برایم آسان گردان.', reflectionFa: 'زیباترین دعای کوتاه پیش از هر گفت‌وگو یا تصمیم مهم.', curatedSurahLink: 67 },
  { juz: 17, surahNumber: 21, surahFa: 'انبیاء', ayahNum: 87, arabic: 'لَّا إِلَٰهَ إِلَّا أَنتَ سُبْحَانَكَ إِنِّي كُنتُ مِنَ الظَّالِمِينَ', translationFa: 'معبودی جز تو نیست، منزّهی تو؛ همانا من از ستمکاران بودم.', reflectionFa: 'ذکر یونسیه؛ کلید گشایش در لحظه‌های بن‌بست و دل‌تنگی.', curatedSurahLink: 71 },
  { juz: 18, surahNumber: 24, surahFa: 'نور', ayahNum: 35, arabic: 'اللَّهُ نُورُ السَّمَاوَاتِ وَالْأَرْضِ', translationFa: 'خداوند نور آسمان‌ها و زمین است.', reflectionFa: 'نور هدایت در ساده‌ترین لحظه‌های همین روز جاری است.', curatedSurahLink: 59 },
  { juz: 19, surahNumber: 25, surahFa: 'فرقان', ayahNum: 74, arabic: 'رَبَّنَا هَبْ لَنَا مِنْ أَزْوَاجِنَا وَذُرِّيَّاتِنَا قُرَّةَ أَعْيُنٍ', translationFa: 'پروردگارا! از همسران و فرزندانمان مایه روشنی چشم به ما ببخش.', reflectionFa: 'نخستین شب قدر؛ برای آرامش و عاقبت‌به‌خیری خانواده‌ات دعا کن.', curatedSurahLink: 97 },
  { juz: 20, surahNumber: 27, surahFa: 'نمل', ayahNum: 62, arabic: 'أَمَّن يُجِيبُ الْمُضْطَرَّ إِذَا دَعَاهُ وَيَكْشِفُ السُّوءَ', translationFa: 'کیست که دعای درمانده را هنگام خواندن اجابت کند و گرفتاری را برطرف سازد؟', reflectionFa: 'در پایان دههٔ دوم، برای همهٔ بیماران و گرفتاران دعا کن.', curatedSurahLink: 36 },
  { juz: 21, surahNumber: 29, surahFa: 'عنکبوت', ayahNum: 69, arabic: 'وَالَّذِينَ جَاهَدُوا فِينَا لَنَهْدِيَنَّهُمْ سُبُلَنَا', translationFa: 'کسانی که در راه ما تلاش کنند، بی‌گمان آنان را به راه‌های خود هدایت می‌کنیم.', reflectionFa: 'شب بیست‌ویکم و شب شهادت مولای متقیان (ع)؛ راه روشن در انتظار قدم توست.', curatedSurahLink: 97 },
  { juz: 22, surahNumber: 35, surahFa: 'فاطر', ayahNum: 2, arabic: 'مَّا يَفْتَحِ اللَّهُ لِلنَّاسِ مِن رَّحْمَةٍ فَلَا مُمْسِكَ لَهَا', translationFa: 'هر رحمتی را که خدا به روی مردم بگشاید، هیچ‌کس توان بستن آن را ندارد.', reflectionFa: 'اگر خدا بخواهد دری باز شود، تمام قفل‌ها بی‌اثرند.', curatedSurahLink: 56 },
  { juz: 23, surahNumber: 36, surahFa: 'یس', ayahNum: 82, arabic: 'إِنَّمَا أَمْرُهُ إِذَا أَرَادَ شَيْئًا أَن يَقُولَ لَهُ كُن فَيَكُونُ', translationFa: 'فرمان او چون چیزی را اراده کند، تنها این است که می‌گوید باش، پس می‌شود.', reflectionFa: 'شب بیست‌وسوم قدر؛ امشب با تمام امیدت تقدیر سال جدیدت را از او بخواه.', curatedSurahLink: 97 },
  { juz: 24, surahNumber: 39, surahFa: 'زمر', ayahNum: 53, arabic: 'قُلْ يَا عِبَادِيَ الَّذِينَ أَسْرَفُوا عَلَىٰ أَنفُسِهِمْ لَا تَقْنَطُوا مِن رَّحْمَةِ اللَّهِ', translationFa: 'بگو ای بندگان من که بر خود اسراف کرده‌اید، هرگز از رحمت خدا ناامید نشوید.', reflectionFa: 'امیدوارکننده‌ترین آیهٔ قرآن؛ از همین امروز صفحهٔ تازه باز کن.', curatedSurahLink: 55 },
  { juz: 25, surahNumber: 42, surahFa: 'شوری', ayahNum: 19, arabic: 'اللَّهُ لَطِيفٌ بِعِبَادِهِ يَرْزُقُ مَن يَشَاءُ', translationFa: 'خداوند نسبت به بندگانش بسیار مهربان و باریک‌بین است و به هر کس بخواهد روزی می‌دهد.', reflectionFa: 'لطف پنهان خدا گاهی در جاهایی کار می‌کند که اصلاً تصورش را نمی‌کنی.', curatedSurahLink: 56 },
  { juz: 26, surahNumber: 49, surahFa: 'حجرات', ayahNum: 12, arabic: 'اجْتَنِبُوا كَثِيرًا مِّنَ الظَّنِّ إِنَّ بَعْضَ الظَّنِّ إِثْمٌ', translationFa: 'از بسیاری از گمان‌ها بپرهیزید که پاره‌ای از گمان‌ها گناه است.', reflectionFa: 'امروز با خوش‌بینی و سبک کردن دل از قضاوت، آرامش بیشتری تجربه کن.', curatedSurahLink: 59 },
  { juz: 27, surahNumber: 55, surahFa: 'الرحمن', ayahNum: 60, arabic: 'هَلْ جَزَاءُ الْإِحْسَانِ إِلَّا الْإِحْسَانُ', translationFa: 'آیا پاداش نیکی جز نیکی است؟', reflectionFa: 'هیچ خوبی‌ای که در سکوت انجام داده‌ای گم نمی‌شود.', curatedSurahLink: 55 },
  { juz: 28, surahNumber: 65, surahFa: 'طلاق', ayahNum: 3, arabic: 'وَمَن يَتَوَكَّلْ عَلَى اللَّهِ فَهُوَ حَسْبُهُ', translationFa: 'و هر کس بر خدا توکل کند، خداوند برای او کافی است.', reflectionFa: 'روزهای پایانی ضیافت؛ تکیه‌گاهت را محکم‌تر کن.', curatedSurahLink: 59 },
  { juz: 29, surahNumber: 71, surahFa: 'نوح', ayahNum: 10, arabic: 'فَقُلْتُ اسْتَغْفِرُوا رَبَّكُمْ إِنَّهُ كَانَ غَفَّارًا', translationFa: 'گفتم از پروردگارتان آمرزش بخواهید که او بسیار آمرزنده است.', reflectionFa: 'استغفار آخر ماه، بار سبک برای ورود به عید فطر است.', curatedSurahLink: 71 },
  { juz: 30, surahNumber: 94, surahFa: 'انشراح', ayahNum: 6, arabic: 'إِنَّ مَعَ الْعُسْرِ يُسْرًا', translationFa: 'بی‌تردید همراه هر سختی، آسانی و گشایشی است.', reflectionFa: 'وداع شیرین با رمضان؛ عادت نورانی روزانه‌ات را بعد از عید هم زنده نگه دار.', curatedSurahLink: 91 },
];

export function getJuzMicroAyahForDate(
  date: Date = new Date(),
  offsetDays: number = getHijriOffsetDays()
): JuzMicroAyah {
  const ctx = resolveRamadanPhaseContext(date, offsetDays);
  if (ctx.ramadanDay >= 1 && ctx.ramadanDay <= 30) {
    return RAMADAN_30_JUZ_MICRO_AYAHS[ctx.ramadanDay - 1];
  }
  const dayOfYear = Math.floor(
    (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(date.getFullYear(), 0, 0)) / 86_400_000
  );
  return RAMADAN_30_JUZ_MICRO_AYAHS[Math.abs(dayOfYear) % RAMADAN_30_JUZ_MICRO_AYAHS.length];
}

export interface RamadanDailyHabitEntry {
  readOneAyah?: boolean;
  readDailyDua?: boolean;
  listenedPlaylist?: boolean;
  ramadanDay?: number;
}

export interface RamadanHabitStore {
  byDate: Record<string, RamadanDailyHabitEntry>;
}

const RAMADAN_HABITS_KEY = 'noor_ramadan_micro_habits_v1';
export const RAMADAN_HABITS_CHANGED_EVENT = 'noor-ramadan-habits-changed';

export function loadRamadanHabitStore(): RamadanHabitStore {
  try {
    const raw = localStorage.getItem(RAMADAN_HABITS_KEY);
    if (!raw) return { byDate: {} };
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.byDate === 'object' && parsed.byDate !== null) {
      return { byDate: parsed.byDate as Record<string, RamadanDailyHabitEntry> };
    }
  } catch {}
  return { byDate: {} };
}

export function markRamadanHabit(
  habit: 'readOneAyah' | 'readDailyDua' | 'listenedPlaylist',
  value: boolean,
  date: Date = new Date(),
  ramadanDay?: number
): RamadanHabitStore {
  const store = loadRamadanHabitStore();
  const key = formatFastingDateKey(date);
  const current = store.byDate[key] || {};
  const nextEntry: RamadanDailyHabitEntry = {
    ...current,
    [habit]: value,
    ...(ramadanDay && ramadanDay >= 1 && ramadanDay <= 30 ? { ramadanDay } : {}),
  };
  const updated: RamadanHabitStore = {
    byDate: {
      ...store.byDate,
      [key]: nextEntry,
    },
  };
  try {
    localStorage.setItem(RAMADAN_HABITS_KEY, JSON.stringify(updated));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(RAMADAN_HABITS_CHANGED_EVENT, { detail: updated }));
    }
  } catch {}
  return updated;
}

export function getLitRamadanLanternDays(
  fastingLog: FastingLogStore,
  habitStore: RamadanHabitStore,
  offsetDays: number = getHijriOffsetDays()
): Set<number> {
  const lit = new Set<number>();
  for (const [dateKey, entry] of Object.entries(habitStore.byDate)) {
    const active = Boolean(entry.readOneAyah || entry.readDailyDua || entry.listenedPlaylist);
    if (!active) continue;
    if (entry.ramadanDay && entry.ramadanDay >= 1 && entry.ramadanDay <= 30) {
      lit.add(entry.ramadanDay);
    } else {
      const [y, m, d] = dateKey.split('-').map(Number);
      if (y && m && d) {
        const hp = getHijriParts(new Date(y, m - 1, d, 12, 0, 0), offsetDays);
        if (hp.hm === 9 && hp.hd >= 1 && hp.hd <= 30) lit.add(hp.hd);
      }
    }
  }
  for (const [dateKey, status] of Object.entries(fastingLog.days)) {
    if (status !== 'fasted') continue;
    const [y, m, d] = dateKey.split('-').map(Number);
    if (y && m && d) {
      const hp = getHijriParts(new Date(y, m - 1, d, 12, 0, 0), offsetDays);
      if (hp.hm === 9 && hp.hd >= 1 && hp.hd <= 30) lit.add(hp.hd);
    }
  }
  return lit;
}

export interface IftarSuhoorCountdown {
  targetType: 'iftar' | 'suhoor';
  labelFa: string;
  targetClock: string;
  remainingHours: number;
  remainingMinutes: number;
  progressPercent: number;
}

function parseClockMinutes(clock?: string): number | null {
  if (!clock) return null;
  const clean = clock
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632))
    .trim();
  const [h, m] = clean.split(':').map((v) => parseInt(v, 10));
  if (isNaN(h) || isNaN(m)) return null;
  return h * 60 + m;
}

export function computeRamadanIftarSuhoorStatus(
  now: Date,
  times?: { fajr?: string; maghrib?: string }
): IftarSuhoorCountdown | null {
  const fajrMin = parseClockMinutes(times?.fajr);
  const maghribMin = parseClockMinutes(times?.maghrib);
  if (fajrMin === null || maghribMin === null || maghribMin <= fajrMin) return null;

  const nowMin = now.getHours() * 60 + now.getMinutes();
  if (nowMin >= fajrMin && nowMin < maghribMin) {
    const rem = maghribMin - nowMin;
    const pct = Math.min(100, Math.max(2, Math.round(((nowMin - fajrMin) / (maghribMin - fajrMin)) * 100)));
    return {
      targetType: 'iftar',
      labelFa: 'تا اذان مغرب (افطار)',
      targetClock: times?.maghrib || '',
      remainingHours: Math.floor(rem / 60),
      remainingMinutes: rem % 60,
      progressPercent: pct,
    };
  }

  const remToFajr = nowMin < fajrMin ? fajrMin - nowMin : 1440 - nowMin + fajrMin;
  const nightTotal = 1440 - (maghribMin - fajrMin);
  const nightElapsed = nowMin >= maghribMin ? nowMin - maghribMin : 1440 - maghribMin + nowMin;
  const pct = Math.min(100, Math.max(2, Math.round((nightElapsed / Math.max(1, nightTotal)) * 100)));
  return {
    targetType: 'suhoor',
    labelFa: 'تا اذان صبح (سحری)',
    targetClock: times?.fajr || '',
    remainingHours: Math.floor(remToFajr / 60),
    remainingMinutes: remToFajr % 60,
    progressPercent: pct,
  };
}

export function isPreIftarGoldenWindow(
  now: Date,
  times?: { fajr?: string; maghrib?: string }
): boolean {
  const status = computeRamadanIftarSuhoorStatus(now, times);
  if (!status || status.targetType !== 'iftar') return false;
  const totalRemMin = status.remainingHours * 60 + status.remainingMinutes;
  return totalRemMin > 0 && totalRemMin <= 30;
}

export const RAMADAN_PREVIEW_UNLOCKED_KEY = 'noor_ramadan_preview_unlocked_v1';

export function isRamadanPreviewUnlocked(): boolean {
  try {
    return localStorage.getItem(RAMADAN_PREVIEW_UNLOCKED_KEY) === '1';
  } catch {
    return false;
  }
}

export function setRamadanPreviewUnlocked(unlocked: boolean): boolean {
  try {
    if (unlocked) {
      localStorage.setItem(RAMADAN_PREVIEW_UNLOCKED_KEY, '1');
    } else {
      localStorage.removeItem(RAMADAN_PREVIEW_UNLOCKED_KEY);
      sessionStorage.removeItem(RAMADAN_PREVIEW_STORAGE_KEY);
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(RAMADAN_PREVIEW_CHANGED_EVENT, { detail: unlocked ? 'unlocked' : 'locked' }));
    }
  } catch {}
  return unlocked;
}
