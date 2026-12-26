import { PrayerAndQadaJournalSection } from '@/components/PrayerAndQadaJournalSection';
import { QuranPlaylistSection } from '@/components/QuranPlaylistSection';
import { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen,
  Heart,
  Bookmark,
  ChevronRight,
  ChevronLeft,
  Check,
  X,
  Sparkles,
  Lock,
  BellRing,
  BellOff,
  Play,
  Square,
  Volume2,
  Gauge,
  Zap,
  ListMusic,
} from 'lucide-react';
import { useTheme } from '@/hooks/useTheme';
import { useI18n, type AppLang } from '@/i18n';
import {
  loadQuranContinuity,
  saveQuranContinuity,
  loadMuhasabaEntries,
  addMuhasabaEntry,
  type MuhasabaEntry,
} from '@/lib/deenIntelligenceStore';
import { fetchSurahAyahs, type QuranAyahItem } from '@/lib/quranCatalog';
import {
  loadSurahAlarms,
  scheduleSurahNativeAlarm,
  cancelSurahNativeAlarm,
  triggerSurahAlarmTest10s,
  getSurahAudioDescriptor,
  type SurahAlarmAnchor,
  type SurahAlarmRecord,
} from '@/lib/surahAlarmService';
import { toFaDigits, toJalaliShort } from '@/lib/jalali';
import { ZARRAB_SURAH_NUMBER, ZARRAB_ESFAHANI_PHRASES } from '@/lib/zarrabEsfahaniData';
import type { DuaCatalogEntry } from '@/data/duasCatalog';
import { DUA_ID_TO_PLAYLIST_TRACK_ID, PLAYLIST_SPEED_OPTIONS, addTrackToFirstPlaylist } from '@/lib/quranPlaylistStore';
import { Download as SaveSurahIcon, CheckCircle2 as SurahSavedIcon } from 'lucide-react';
import {
  SURAH_VAULT_UPDATED_EVENT,
  isSurahSavedOnDevice,
  getSavedSurahPlayableUrl,
  syncSurahOfflineVault,
  downloadSurahToDeviceVault,
  getHydratedAyahUrl,
  hydrateAndCacheAyahUrl,
} from '@/lib/surahOfflineVault';
import { claimGlobalAudioChannel, releaseGlobalAudioChannel } from '@/lib/globalAudioBus';

interface Props {
  initialMode?: 'quran' | 'playlist' | 'duas' | 'muhasaba';
  initialSurahNumber?: number;
  initialDuaId?: string;
  khatmCompleteLabel?: string;
  onCompleteForKhatm?: () => void;
  onClose: () => void;
  onUpdated?: () => void;
}

export interface SelectedSurahInfo {
  number: number;
  nameFa: string;
  shortLabel: string;
  revelationPlace: 'مکی' | 'مدنی';
  revelationIcon: string;
  ayahCount: number;
  bestTimeFa: string;
  virtueFa: string;
  hadithSourceFa: string;
  parhizgarSurahUrl: string;
}

export const CURATED_SURAHS: SelectedSurahInfo[] = [
  {
    number: ZARRAB_SURAH_NUMBER,
    nameFa: 'صلوات ابوالحسن ضراب اصفهانی',
    shortLabel: 'صلوات ضراب',
    revelationPlace: 'مدنی',
    revelationIcon: '✨',
    ayahCount: ZARRAB_ESFAHANI_PHRASES.length,
    virtueFa: 'عمل ویژه عصر جمعه در مفاتیح‌الجنان (مأثور از امام زمان عج) — با نوای استاد محسن فرهمند آزاد و ترجمه استاد انصاریان',
    bestTimeFa: 'عصر روز جمعه (پس از نماز عصر تا غروب آفتاب)',
    hadithSourceFa: 'مفاتیح‌الجنان · اعمال عصر جمعه (مصباح‌المتهجد شیخ طوسی)',
    parhizgarSurahUrl: '/adhans/post_zarrab_esfahani.mp3',
  },
  {
    number: 56,
    nameFa: 'سوره مبارکه واقعه',
    shortLabel: 'واقعه',
    revelationPlace: 'مکی',
    revelationIcon: '🕋',
    ayahCount: 96,
    bestTimeFa: 'هر شب پس از نماز مغرب و عشاء',
    virtueFa: 'امان از تنگدستی، گشایش روزی حلال و بی‌نیازی در دنیا.',
    hadithSourceFa: 'امام صادق (ع): هر کس هر شب پیش از خواب سوره واقعه را بخواند، هرگز محتاج نمی‌شود.',
    parhizgarSurahUrl: 'https://server8.mp3quran.net/afs/056.mp3',
  },
  {
    number: 36,
    nameFa: 'سوره مبارکه یس',
    shortLabel: 'یس (قلب قرآن)',
    revelationPlace: 'مکی',
    revelationIcon: '🕋',
    ayahCount: 83,
    bestTimeFa: 'پس از نماز صبح و شب‌های جمعه',
    virtueFa: 'قلب قرآن؛ خواندن آن در آغاز روز موجب شادی، حفاظت الهی و روا شدن حاجات است.',
    hadithSourceFa: 'پیامبر اکرم (ص): قلب قرآن سوره یس است؛ هر کس در آغاز روز آن را بخواند تا شب در فرح و خیر است.',
    parhizgarSurahUrl: 'https://server8.mp3quran.net/afs/036.mp3',
  },
  {
    number: 67,
    nameFa: 'سوره مبارکه ملک (تبارک)',
    shortLabel: 'ملک (تبارک)',
    revelationPlace: 'مکی',
    revelationIcon: '🕋',
    ayahCount: 30,
    bestTimeFa: 'هر شب پیش از خواب یا بعد از عشاء',
    virtueFa: 'سوره مانعه و منجیه؛ آرامش در خواب، حفظ در پناه الهی و هدیه نورانی برای والدین.',
    hadithSourceFa: 'امام باقر (ع): سوره ملک قاری خود را در دنیا و آخرت در پناه رحمت خدا قرار می‌دهد.',
    parhizgarSurahUrl: 'https://server8.mp3quran.net/afs/067.mp3',
  },
  {
    number: 55,
    nameFa: 'سوره مبارکه الرحمن',
    shortLabel: 'الرحمن (عروس)',
    revelationPlace: 'مدنی',
    revelationIcon: '🕌',
    ayahCount: 78,
    bestTimeFa: 'پس از نماز صبح و روزهای جمعه',
    virtueFa: 'عروس قرآن؛ شکرگزاری بر نعمت‌های الهی، صفای دل و گشایش در برکات مادی و معنوی.',
    hadithSourceFa: 'امام صادق (ع): از خواندن سوره الرحمن و قیام به آن غفلت نکنید.',
    parhizgarSurahUrl: 'https://server8.mp3quran.net/afs/055.mp3',
  },
  {
    number: 51,
    nameFa: 'سوره مبارکه ذاریات',
    shortLabel: 'ذاریات (رزق)',
    revelationPlace: 'مکی',
    revelationIcon: '🕋',
    ayahCount: 60,
    bestTimeFa: 'هر روز پس از نماز صبح یا ظهر',
    virtueFa: 'اصلاح امر معاش، برکت در کسب‌وکار و روزی فراوان از فضل پروردگار.',
    hadithSourceFa: 'امام صادق (ع): هر کس در روز یا شب سوره ذاریات را بخواند، خداوند معیشت او را اصلاح فرماید.',
    parhizgarSurahUrl: 'https://server8.mp3quran.net/afs/051.mp3',
  },
  {
    number: 37,
    nameFa: 'سوره مبارکه صافات',
    shortLabel: 'صافات (جمعه)',
    revelationPlace: 'مکی',
    revelationIcon: '🕋',
    ayahCount: 182,
    bestTimeFa: 'روزهای جمعه (صبح یا ظهر جمعه)',
    virtueFa: 'ایمنی از آفات و بلایا، وسعت روزی در دنیا و حفظ خانواده از هر گزند.',
    hadithSourceFa: 'امام صادق (ع): هر کس در روز جمعه سوره صافات را بخواند، در دنیا به او روزی فراوان عطا می‌شود.',
    parhizgarSurahUrl: 'https://server8.mp3quran.net/afs/037.mp3',
  },

  {
    number: 59,
    nameFa: 'سوره مبارکه حشر',
    shortLabel: 'حشر',
    revelationPlace: 'مدنی',
    revelationIcon: '🕌',
    ayahCount: 24,
    bestTimeFa: '۴۰ روز پی‌درپی پس از نماز صبح یا مغرب',
    virtueFa: 'ختم مجرب ۴۰ روزه برای برآورده شدن حاجات بزرگ، گشایش امور و نورانیت دل با اسماء حسنای الهی.',
    hadithSourceFa: 'پیامبر اکرم (ص): هر کس آیات پایانی سوره حشر را بخواند، هفتاد هزار فرشته برای او آمرزش می‌طلبند.',
    parhizgarSurahUrl: 'https://server8.mp3quran.net/afs/059.mp3',
  },
  {
    number: 71,
    nameFa: 'سوره مبارکه نوح',
    shortLabel: 'نوح',
    revelationPlace: 'مکی',
    revelationIcon: '🕋',
    ayahCount: 28,
    bestTimeFa: 'پس از نماز صبح یا هنگام استغفار و طلب برکت',
    virtueFa: 'آیات پربرکت استغفار، نزول رزق فراوان، آرامش خانواده و ایمنی از غم و تنگدستی.',
    hadithSourceFa: 'امام صادق (ع): هر کس بر خواندن سوره نوح مداومت کند، به خواست خدا حاجت‌هایش آسان برآورده شود.',
    parhizgarSurahUrl: 'https://server8.mp3quran.net/afs/071.mp3',
  },
  {
    number: 91,
    nameFa: 'سوره مبارکه شمس',
    shortLabel: 'شمس',
    revelationPlace: 'مکی',
    revelationIcon: '🕋',
    ayahCount: 15,
    bestTimeFa: 'همراه با سوره لیل در برنامه روزانه یا شبانه',
    virtueFa: 'تزکیه نفس، گشایش روزی و برکت فراوان؛ توصیه‌شده برای قرائت همراه با سوره لیل.',
    hadithSourceFa: 'امام صادق (ع) در ثواب‌الاعمال: هر کس سوره شمس و لیل را بخواند، هر آنچه آفتاب بر آن بتابد برایش شهادت دهد.',
    parhizgarSurahUrl: 'https://server8.mp3quran.net/afs/091.mp3',
  },
  {
    number: 92,
    nameFa: 'سوره مبارکه لیل',
    shortLabel: 'لیل',
    revelationPlace: 'مکی',
    revelationIcon: '🕋',
    ayahCount: 21,
    bestTimeFa: 'شب‌ها پیش از خواب و همراه با سوره شمس',
    virtueFa: 'آسان شدن مسیر زندگی (فَسَنُيَسِّرُهُ لِلْيُسْرَىٰ)، برکت مال، خواب آرام و رضایت الهی.',
    hadithSourceFa: 'پیامبر اکرم (ص): هر کس سوره لیل را بخواند، خداوند آن‌قدر به او عطا کند تا خشنود شود و سختی را از او بردارد.',
    parhizgarSurahUrl: 'https://server8.mp3quran.net/afs/092.mp3',
  },
  {
    number: 97,
    nameFa: 'سوره مبارکه قدر',
    shortLabel: 'قدر (انا انزلناه)',
    revelationPlace: 'مکی',
    revelationIcon: '🕋',
    ayahCount: 5,
    bestTimeFa: 'بعد از نماز صبح و عصر پنجشنبه',
    virtueFa: 'آرامش روح والدین، ایمنی از هراس و برآورده شدن حاجات.',
    hadithSourceFa: 'امام رضا (ع): هر کس بر مزار مؤمنی ۷ بار سوره قدر بخواند، خداوند او و صاحب قبر را می‌آمرزد.',
    parhizgarSurahUrl: 'https://server8.mp3quran.net/afs/097.mp3',
  },
];

const CURATED_SURAH_I18N: Record<number, { en: string; es: string; shortEn: string; shortEs: string }> = {
  56: { en: "Surah Al-Waqi'ah", es: 'Sura Al-Wáqiah', shortEn: "Al-Waqi'ah", shortEs: 'Al-Wáqiah' },
  36: { en: 'Surah Ya-Sin', es: 'Sura Ya-Sin', shortEn: 'Ya-Sin', shortEs: 'Ya-Sin' },
  67: { en: 'Surah Al-Mulk', es: 'Sura Al-Mulk', shortEn: 'Al-Mulk', shortEs: 'Al-Mulk' },
  55: { en: 'Surah Ar-Rahman', es: 'Sura Ar-Rahmán', shortEn: 'Ar-Rahman', shortEs: 'Ar-Rahmán' },
  51: { en: 'Surah Adh-Dhariyat', es: 'Sura Adh-Dhariyat', shortEn: 'Adh-Dhariyat', shortEs: 'Adh-Dhariyat' },
  37: { en: 'Surah As-Saffat', es: 'Sura As-Saffat', shortEn: 'As-Saffat', shortEs: 'As-Saffat' },
  62: { en: "Surah Al-Jumu'ah", es: "Sura Al-Yumu'ah", shortEn: "Al-Jumu'ah", shortEs: "Al-Yumu'ah" },
  97: { en: 'Surah Al-Qadr', es: 'Sura Al-Qadr', shortEn: 'Al-Qadr', shortEs: 'Al-Qadr' },
  112: { en: 'Surah Al-Ikhlas', es: 'Sura Al-Ijlás', shortEn: 'Al-Ikhlas', shortEs: 'Al-Ijlás' },
};

function getCuratedSurahName(s: SelectedSurahInfo, lang: AppLang): string {
  const m = CURATED_SURAH_I18N[s.number];
  if (!m) return s.nameFa;
  if (lang === 'en') return m.en;
  if (lang === 'es') return m.es;
  return s.nameFa;
}

function getCuratedSurahShort(s: SelectedSurahInfo, lang: AppLang): string {
  const m = CURATED_SURAH_I18N[s.number];
  if (!m) return s.shortLabel;
  if (lang === 'en') return m.shortEn;
  if (lang === 'es') return m.shortEs;
  return s.shortLabel;
}

const AYAHS_PER_MUSHAF_PAGE = 10;
const SURAH_AYAH_COUNTS = [
  7,286,200,176,120,165,206,75,129,109,123,111,43,52,99,128,111,110,98,135,
  112,78,118,64,77,227,93,88,69,60,34,30,73,54,45,83,182,88,75,85,
  54,53,89,59,37,35,38,29,18,45,60,49,62,55,78,96,29,22,24,13,
  14,11,11,18,12,12,30,52,52,44,28,28,20,56,40,31,50,40,46,42,
  29,19,36,25,22,17,19,26,30,20,15,21,11,8,8,19,5,8,8,11,
  11,8,3,9,5,4,7,3,6,3,5,4,5,6,
];

function getGlobalAyahNumber(surahNumber: number, ayahInSurah: number): number {
  let offset = 0;
  for (let i = 0; i < surahNumber - 1; i++) {
    offset += SURAH_AYAH_COUNTS[i] || 0;
  }
  return offset + ayahInSurah;
}

const PLAYBACK_SPEEDS = [1, 1.25, 1.5, 2, 3];

function stripArabicDiacritics(s: string): string {
  return s
    .replace(/[ً-ٰٟۖ-ۭ]/g, '')
    .replace(/[ٱأإآ]/g, 'ا')
    .trim();
}

function stripLeadingBasmala(arabicText: string, surahNum: number, ayahNum: number): string {
  if (surahNum === 1 || surahNum === 9 || ayahNum !== 1) return arabicText;
  const trimmed = arabicText.trim();
  const words = trimmed.split(/[ \t\n\r]+/);
  if (words.length > 4) {
    const firstFour = stripArabicDiacritics(words.slice(0, 4).join(' '));
    if (firstFour === 'بسم الله الرحمن الرحيم') {
      return words.slice(4).join(' ').trim();
    }
  }
  return trimmed;
}

function applyAudioPlaybackRate(el: HTMLAudioElement, rate: number): void {
  const safe = Number.isFinite(rate) && rate >= 0.5 && rate <= 3.0 ? rate : 1.0;
  try {
    el.defaultPlaybackRate = safe;
    el.playbackRate = safe;
    const ext = el as HTMLAudioElement & {
      preservesPitch?: boolean;
      webkitPreservesPitch?: boolean;
      mozPreservesPitch?: boolean;
    };
    ext.preservesPitch = true;
    ext.webkitPreservesPitch = true;
    ext.mozPreservesPitch = true;
  } catch {}
}

function buildAyahCandidateUrls(surahNumber: number, ayahNum: number): string[] {
  const sPad = String(surahNumber).padStart(3, '0');
  const aPad = String(ayahNum).padStart(3, '0');
  const globalNum = getGlobalAyahNumber(surahNumber, ayahNum);
  return [
    'https://everyayah.com/data/Alafasy_64kbps/' + sPad + aPad + '.mp3',
    'https://verses.quran.com/Alafasy/mp3/' + sPad + aPad + '.mp3',
    'https://everyayah.com/data/Parhizgar_48kbps/' + sPad + aPad + '.mp3',
    'https://cdn.islamic.network/quran/audio/128/ar.alafasy/' + globalNum + '.mp3',
  ];
}

export function QuranAndMuhasabaModal({
  initialMode = 'quran',
  initialSurahNumber,
  initialDuaId,
  khatmCompleteLabel,
  onCompleteForKhatm,
  onClose,
  onUpdated,
}: Props) {
  const { theme } = useTheme();
  const { lang, dir, isRtl, t, formatDigits } = useI18n();
  const [showAllSurahsGrid, setShowAllSurahsGrid] = useState<boolean>(false);
  const opensZarrabAsDua = initialSurahNumber === ZARRAB_SURAH_NUMBER;
  const [mode, setMode] = useState<'quran' | 'playlist' | 'duas' | 'bookmarks' | 'muhasaba'>(
    initialDuaId || opensZarrabAsDua ? 'duas' : initialMode
  );
  const [duasList, setDuasList] = useState<DuaCatalogEntry[]>([]);
  const [loadingDuas, setLoadingDuas] = useState(false);
  const [selectedDuaId, setSelectedDuaId] = useState<string>(
    initialDuaId || 'salawat_zarrab'
  );
  const [isPlayingDuaAudio, setIsPlayingDuaAudio] = useState(false);
  const [surahVaultTick, setSurahVaultTick] = useState(0);
  const [savingSurahToPhone, setSavingSurahToPhone] = useState(false);
  const [duaPlaybackRate, setDuaPlaybackRate] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('noor_dua_playback_speed_v1'));
      return PLAYLIST_SPEED_OPTIONS.includes(saved as (typeof PLAYLIST_SPEED_OPTIONS)[number]) ? saved : 1;
    } catch {
      return 1;
    }
  });
  const duaPlaybackRateRef = useRef<number>(duaPlaybackRate);
  const duaAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (mode !== 'duas' || duasList.length > 0) return;
    let alive = true;
    setLoadingDuas(true);
    void import('@/data/duasCatalog')
      .then((mod) => {
        if (!alive) return;
        setDuasList(mod.DUAS_CATALOG);
      })
      .finally(() => {
        if (alive) setLoadingDuas(false);
      });
    return () => {
      alive = false;
    };
  }, [mode, duasList.length]);

  useEffect(() => {
    return () => {
      if (duaAudioRef.current) {
        duaAudioRef.current.pause();
        duaAudioRef.current = null;
      }
    };
  }, []);
  const [qState, setQState] = useState(() => {
    const loaded = loadQuranContinuity();
    if (typeof initialSurahNumber === 'number') {
      const matched = initialSurahNumber === ZARRAB_SURAH_NUMBER ? undefined : CURATED_SURAHS.find((s) => s.number === initialSurahNumber);
      if (matched) {
        const next = {
          ...loaded,
          surahIndex: matched.number,
          surahNameFa: matched.nameFa,
          ayahNumber: 1,
          totalAyahs: matched.ayahCount,
          lastReadIso: new Date().toISOString(),
        };
        saveQuranContinuity(next);
        return next;
      }
    }
    return loaded;
  });

  const [ayahs, setAyahs] = useState<QuranAyahItem[]>([]);
  const [loadingSurah, setLoadingSurah] = useState(false);
  const [isPlayingRecitation, setIsPlayingRecitation] = useState(false);
  const [isOfflineSingleTrack, setIsOfflineSingleTrack] = useState(false);
  const [playingAyahNumber, setPlayingAyahNumber] = useState<number | null>(null);
  const [playbackRate, setPlaybackRate] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('noor_quran_ayah_speed_v1'));
      return Number.isFinite(saved) && saved >= 0.75 && saved <= 2 ? saved : 1;
    } catch {
      return 1;
    }
  });

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const preloadAudioRef = useRef<HTMLAudioElement | null>(null);
  const isPlayingRef = useRef<boolean>(false);
  const playSessionTokenRef = useRef<number>(0);
  const playbackRateRef = useRef<number>(playbackRate);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressOriginRef = useRef<{ x: number; y: number } | null>(null);
  const longPressTriggeredRef = useRef<boolean>(false);
  const ayahStallTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const QURAN_BOOKMARK_HOLD_MS = 950;
  const QURAN_BOOKMARK_CANCEL_MOVE_PX = 8;

  const cancelAyahLongPress = useCallback(() => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    longPressOriginRef.current = null;
  }, []);

  const [surahAlarms, setSurahAlarms] = useState<Record<number, SurahAlarmRecord>>(() =>
    loadSurahAlarms()
  );
  const [selectedAnchor, setSelectedAnchor] = useState<SurahAlarmAnchor>('maghrib');
  const [offsetMinutes, setOffsetMinutes] = useState<number>(30);
  const [customTime, setCustomTime] = useState<string>('21:00');

  const [entries, setEntries] = useState(() => loadMuhasabaEntries());
  const [mood, setMood] = useState<MuhasabaEntry['mood']>('peaceful');
  const [gratitude, setGratitude] = useState('');
  const [reflection, setReflection] = useState('');
  const [tomorrow, setTomorrow] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const currentSurah =
    CURATED_SURAHS.find((s) => s.number === qState.surahIndex && s.number !== ZARRAB_SURAH_NUMBER) ?? CURATED_SURAHS.find((s) => s.number !== ZARRAB_SURAH_NUMBER) ?? CURATED_SURAHS[0];
  const activeSurahAlarm = surahAlarms[currentSurah.number];

  const showToast = useCallback((m: string) => {
    setToast(m);
    window.setTimeout(() => setToast(null), 3500);
  }, []);

  const stopSurahAudio = useCallback(() => {
    playSessionTokenRef.current += 1;
    if (ayahStallTimerRef.current) { clearTimeout(ayahStallTimerRef.current); ayahStallTimerRef.current = null; }
    isPlayingRef.current = false;
    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.onloadedmetadata = null;
      audioRef.current.oncanplay = null;
      audioRef.current.onplay = null;
      audioRef.current.onplaying = null;
      audioRef.current.ontimeupdate = null;
      try {
        audioRef.current.pause();
      } catch {}
    }
    if (preloadAudioRef.current) {
      try {
        preloadAudioRef.current.removeAttribute('src');
        preloadAudioRef.current.load();
      } catch {}
    }
    setIsPlayingRecitation(false);
    setIsOfflineSingleTrack(false);
    setPlayingAyahNumber(null);
    releaseGlobalAudioChannel('quran_ayah_player');
  }, []);

  useEffect(() => {
    return () => {
      stopSurahAudio();
    };
  }, [stopSurahAudio]);

  // هماهنگی تنظیمات فرم یادآور پایین صفحه با سوره انتخاب‌شده بالا
  useEffect(() => {
    const saved = surahAlarms[currentSurah.number];
    if (saved) {
      setSelectedAnchor(saved.anchor);
      setOffsetMinutes(saved.offsetMinutes);
      setCustomTime(saved.customTime || '21:00');
    } else {
      setSelectedAnchor(currentSurah.number === 36 || currentSurah.number === 51 ? 'fajr' : 'maghrib');
      setOffsetMinutes(30);
    }
  }, [currentSurah.number, surahAlarms]);

  useEffect(() => {
    let active = true;
    stopSurahAudio();
    setLoadingSurah(true);
    if (currentSurah.number === ZARRAB_SURAH_NUMBER) {
      setAyahs(ZARRAB_ESFAHANI_PHRASES);
      setLoadingSurah(false);
      return () => { active = false; };
    }
    fetchSurahAyahs(currentSurah.number, undefined, lang).then((list) => {
      if (!active) return;
      const cleaned = list.map((item) => ({
        ...item,
        arabic: stripLeadingBasmala(item.arabic, currentSurah.number, item.number),
      }));
      setAyahs(cleaned);
      setLoadingSurah(false);
    });
    return () => {
      active = false;
    };
  }, [currentSurah.number, stopSurahAudio, lang]);

  useEffect(() => {
    const onVault = () => setSurahVaultTick((v) => v + 1);
    window.addEventListener(SURAH_VAULT_UPDATED_EVENT, onVault);
    void syncSurahOfflineVault().then(() => setSurahVaultTick((v) => v + 1));
    return () => window.removeEventListener(SURAH_VAULT_UPDATED_EVENT, onVault);
  }, []);

  const handleChangeSpeed = (nextSpeed: number) => {
    setPlaybackRate(nextSpeed);
    playbackRateRef.current = nextSpeed;
    try { localStorage.setItem('noor_quran_ayah_speed_v1', String(nextSpeed)); } catch {}
    if (audioRef.current) {
      applyAudioPlaybackRate(audioRef.current, nextSpeed);
    }
  };

  const updateQuranPosition = useCallback(
    (surahNumber: number, ayahNumber: number) => {
      const meta = CURATED_SURAHS.find((s) => s.number === surahNumber) ?? CURATED_SURAHS[0];
      const clamped = Math.max(1, Math.min(meta.ayahCount, ayahNumber));
      setQState((prev) => {
        const next = {
          ...prev,
          surahIndex: meta.number,
          surahNameFa: meta.nameFa,
          ayahNumber: clamped,
          totalAyahs: meta.ayahCount,
          lastReadIso: new Date().toISOString(),
        };
        saveQuranContinuity(next);
        return next;
      });
      onUpdated?.();
    },
    [onUpdated]
  );

  // اسکرول نرم و همزمان آیه عربی + ترجمه فارسی پس از تغییر آیه یا ورق‌خوردن خودکار صفحه
  const safeAyahIdx = Math.max(0, Math.min(Math.max(0, ayahs.length - 1), qState.ayahNumber - 1));
  const currentPageIndex = Math.floor(safeAyahIdx / AYAHS_PER_MUSHAF_PAGE);
  const totalPages = Math.max(1, Math.ceil(ayahs.length / AYAHS_PER_MUSHAF_PAGE));
  const visibleAyahs = ayahs.slice(
    currentPageIndex * AYAHS_PER_MUSHAF_PAGE,
    (currentPageIndex + 1) * AYAHS_PER_MUSHAF_PAGE
  );

  useEffect(() => {
    if (playingAyahNumber === null) return;
    const rafId = window.requestAnimationFrame(() => {
      const ayahEl = document.getElementById('mushaf-ayah-' + playingAyahNumber);
      if (ayahEl) {
        ayahEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      const transEl = document.getElementById('mushaf-trans-' + playingAyahNumber);
      if (transEl) {
        transEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [playingAyahNumber, currentPageIndex]);

  const startAyahByAyahPlayback = useCallback(
    (startAyah: number) => {
      stopSurahAudio();
      claimGlobalAudioChannel('quran_ayah_player', () => stopSurahAudio());
      const myToken = ++playSessionTokenRef.current;
      isPlayingRef.current = true;
      setIsPlayingRecitation(true);
      setIsOfflineSingleTrack(false);

      const player = audioRef.current ?? new Audio();
      audioRef.current = player;
      const preloader = preloadAudioRef.current ?? new Audio();
      preloader.preload = 'auto';
      preloadAudioRef.current = preloader;

      const surahNum = currentSurah.number;
      const maxAyah = Math.max(currentSurah.ayahCount, ayahs.length || currentSurah.ayahCount);

      const preloadNextAyah = (nextAyah: number) => {
        if (nextAyah > maxAyah) return;
        const nextUrls = buildAyahCandidateUrls(surahNum, nextAyah);
        try {
          preloader.src = nextUrls[0];
          preloader.load();
        } catch {}
      };

      const playOfflineBundledFallback = (fromAyah = startAyah) => {
        if (playSessionTokenRef.current !== myToken || !isPlayingRef.current) return;
        const desc = getSurahAudioDescriptor(surahNum);
        const savedPhoneUrl = getSavedSurahPlayableUrl(surahNum);
        const localSrc = savedPhoneUrl || desc.bundledPath;
        if (!localSrc) {
          stopSurahAudio();
          showToast('این سوره هنوز روی گوشی ذخیره نشده؛ یک‌بار با اینترنت دکمه «ذخیره روی گوشی» را بزنید.');
          return;
        }
        const safeStart = Math.max(1, Math.min(maxAyah, fromAyah));
        setIsOfflineSingleTrack(true);
        setPlayingAyahNumber(safeStart);
        updateQuranPosition(surahNum, safeStart);

        player.onended = null;
        player.onerror = null;
        player.onloadedmetadata = null;
        player.onplay = null;
        player.onplaying = null;
        player.ontimeupdate = null;
        player.src = localSrc;
        applyAudioPlaybackRate(player, playbackRateRef.current);

        player.onloadedmetadata = () => {
          if (playSessionTokenRef.current !== myToken) return;
          applyAudioPlaybackRate(player, playbackRateRef.current);
          if (safeStart > 1 && Number.isFinite(player.duration) && player.duration > 0) {
            try {
              player.currentTime = ((safeStart - 1) / maxAyah) * player.duration;
            } catch {}
          }
        };
        player.onplay = () => applyAudioPlaybackRate(player, playbackRateRef.current);
        player.onplaying = () => applyAudioPlaybackRate(player, playbackRateRef.current);
        player.ontimeupdate = () => {
          if (playSessionTokenRef.current !== myToken || !isPlayingRef.current) return;
          if (!Number.isFinite(player.duration) || player.duration <= 0) return;
          const ratio = Math.max(0, Math.min(0.9999, player.currentTime / player.duration));
          const approxAyah = Math.min(maxAyah, Math.max(1, Math.floor(ratio * maxAyah) + 1));
          setPlayingAyahNumber((prev) => {
            if (prev !== approxAyah) updateQuranPosition(surahNum, approxAyah);
            return approxAyah;
          });
        };
        player.onended = () => {
          if (playSessionTokenRef.current === myToken) {
            stopSurahAudio();
            showToast('تلاوت ' + currentSurah.nameFa + ' به پایان رسید ✨');
          }
        };
        player.onerror = () => {
          if (playSessionTokenRef.current === myToken) {
            stopSurahAudio();
            showToast('پخش فایل آفلاین ممکن نشد؛ یک‌بار دیگر سوره را ذخیره کنید.');
          }
        };
        player
          .play()
          .then(() => {
            applyAudioPlaybackRate(player, playbackRateRef.current);
          })
          .catch(() => {
            if (playSessionTokenRef.current === myToken) stopSurahAudio();
          });
      };

      const playAyahStep = (ayahNum: number, urlIndex = 0) => {
        if (playSessionTokenRef.current !== myToken || !isPlayingRef.current) return;
        if (ayahNum > maxAyah) {
          stopSurahAudio();
          showToast('تلاوت ' + currentSurah.nameFa + ' به پایان رسید ✨');
          return;
        }

        const candidates = buildAyahCandidateUrls(surahNum, ayahNum);
        if (urlIndex >= candidates.length) {
          if (ayahNum === startAyah || Boolean(getSavedSurahPlayableUrl(surahNum))) {
            playOfflineBundledFallback(ayahNum);
          } else {
            stopSurahAudio();
            showToast('اتصال اینترنت برای ادامه تلاوت آیه‌به‌آیه قطع شد.');
          }
          return;
        }

        setPlayingAyahNumber(ayahNum);
        updateQuranPosition(surahNum, ayahNum);

        if (urlIndex === 0) {
          preloadNextAyah(ayahNum + 1);
        }

        const rawTargetUrl = candidates[urlIndex];
        const targetUrl = getHydratedAyahUrl(rawTargetUrl);
        player.onended = null;
        player.onerror = null;
        player.onloadedmetadata = null;
        player.oncanplay = null;
        player.onplay = null;

        player.src = targetUrl;
        applyAudioPlaybackRate(player, playbackRateRef.current);

        player.onloadedmetadata = () => {
          if (playSessionTokenRef.current === myToken) {
            applyAudioPlaybackRate(player, playbackRateRef.current);
          }
        };
        player.oncanplay = () => {
          if (playSessionTokenRef.current === myToken) {
            applyAudioPlaybackRate(player, playbackRateRef.current);
          }
        };
        player.onplay = () => {
          if (playSessionTokenRef.current === myToken) {
            applyAudioPlaybackRate(player, playbackRateRef.current);
          }
        };
        player.onplaying = () => {
          if (playSessionTokenRef.current === myToken) {
            if (ayahStallTimerRef.current) {
              clearTimeout(ayahStallTimerRef.current);
              ayahStallTimerRef.current = null;
            }
            applyAudioPlaybackRate(player, playbackRateRef.current);
            void hydrateAndCacheAyahUrl(rawTargetUrl);
            if (ayahNum === startAyah && !isSurahSavedOnDevice(surahNum)) {
              void downloadSurahToDeviceVault(surahNum, 'afasy').then((r) => {
                if (r.ok) setSurahVaultTick((v) => v + 1);
              });
            }
          }
        };
        player.onended = () => {
          if (playSessionTokenRef.current !== myToken || !isPlayingRef.current) return;
          if (ayahStallTimerRef.current) {
            clearTimeout(ayahStallTimerRef.current);
            ayahStallTimerRef.current = null;
          }
          playAyahStep(ayahNum + 1, 0);
        };
        player.onerror = () => {
          if (playSessionTokenRef.current !== myToken || !isPlayingRef.current) return;
          if (ayahStallTimerRef.current) {
            clearTimeout(ayahStallTimerRef.current);
            ayahStallTimerRef.current = null;
          }
          playAyahStep(ayahNum, urlIndex + 1);
        };

        if (ayahStallTimerRef.current) {
          clearTimeout(ayahStallTimerRef.current);
          ayahStallTimerRef.current = null;
        }
        ayahStallTimerRef.current = setTimeout(() => {
          if (playSessionTokenRef.current !== myToken || !isPlayingRef.current) return;
          if (player.readyState < 2 || player.paused) {
            playAyahStep(ayahNum, urlIndex + 1);
          }
        }, 6500);

        player
          .play()
          .then(() => {
            if (playSessionTokenRef.current === myToken) {
              applyAudioPlaybackRate(player, playbackRateRef.current);
            }
          })
          .catch(() => {
            if (playSessionTokenRef.current !== myToken || !isPlayingRef.current) return;
            playAyahStep(ayahNum, urlIndex + 1);
          });
      };

      if (surahNum === ZARRAB_SURAH_NUMBER) {
        const totalPhrases = Math.max(1, ZARRAB_ESFAHANI_PHRASES.length);
        const startIdx = Math.max(1, Math.min(totalPhrases, startAyah));
        setIsOfflineSingleTrack(false);
        setPlayingAyahNumber(startIdx);
        updateQuranPosition(surahNum, startIdx);

        player.onended = null;
        player.onerror = null;
        player.onloadedmetadata = null;
        player.oncanplay = null;
        player.onplay = null;
        player.ontimeupdate = null;

        player.src = '/adhans/post_zarrab_esfahani.mp3';
        applyAudioPlaybackRate(player, playbackRateRef.current);

        player.onloadedmetadata = () => {
          if (playSessionTokenRef.current !== myToken) return;
          applyAudioPlaybackRate(player, playbackRateRef.current);
          if (startIdx > 1 && Number.isFinite(player.duration) && player.duration > 0) {
            try {
              player.currentTime = ((startIdx - 1) / totalPhrases) * player.duration;
            } catch {}
          }
        };
        player.onplay = () => {
          if (playSessionTokenRef.current === myToken) {
            applyAudioPlaybackRate(player, playbackRateRef.current);
          }
        };
        player.ontimeupdate = () => {
          if (playSessionTokenRef.current !== myToken || !isPlayingRef.current) return;
          if (!Number.isFinite(player.duration) || player.duration <= 0) return;
          const ratio = Math.max(0, Math.min(0.9999, player.currentTime / player.duration));
          const computedPhrase = Math.min(totalPhrases, Math.max(1, Math.floor(ratio * totalPhrases) + 1));
          setPlayingAyahNumber((prev) => {
            if (prev !== computedPhrase) {
              updateQuranPosition(surahNum, computedPhrase);
            }
            return computedPhrase;
          });
        };
        player.onended = () => {
          if (playSessionTokenRef.current === myToken) {
            stopSurahAudio();
            showToast('قرائت صلوات ابوالحسن ضراب اصفهانی به پایان رسید');
          }
        };
        player.onerror = () => {
          if (playSessionTokenRef.current === myToken) {
            stopSurahAudio();
            showToast('پخش صوتی ممکن نشد.');
          }
        };
        player.play().then(() => {
          if (playSessionTokenRef.current === myToken) {
            applyAudioPlaybackRate(player, playbackRateRef.current);
          }
        }).catch(() => {
          if (playSessionTokenRef.current === myToken) stopSurahAudio();
        });
        return;
      }

      const isOfflineNow = typeof navigator !== 'undefined' && navigator.onLine === false;
      if (isOfflineNow && getSavedSurahPlayableUrl(surahNum)) {
        playOfflineBundledFallback(startAyah);
        return;
      }
      playAyahStep(Math.max(1, startAyah), 0);
    },
    [ayahs.length, currentSurah.ayahCount, currentSurah.nameFa, currentSurah.number, showToast, stopSurahAudio, updateQuranPosition]
  );

  const togglePlayRecitation = (startAyah: number) => {
    if (isPlayingRef.current || isPlayingRecitation) {
      stopSurahAudio();
      return;
    }
    startAyahByAyahPlayback(startAyah);
  };

  const handleToggleBookmarkAyah = (ayah: QuranAyahItem) => {
    const exists = qState.bookmarks.some(
      (b) => b.surahNameFa === currentSurah.nameFa && b.ayahNumber === ayah.number
    );
    if (exists) {
      const filtered = qState.bookmarks.filter(
        (b) => !(b.surahNameFa === currentSurah.nameFa && b.ayahNumber === ayah.number)
      );
      const next = { ...qState, bookmarks: filtered };
      setQState(next);
      saveQuranContinuity(next);
      showToast('نشانک آیه ' + toFaDigits(ayah.number) + ' برداشته شد.');
      onUpdated?.();
      return;
    }
    if ('vibrate' in navigator) navigator.vibrate?.(25);
    const next = {
      ...qState,
      bookmarks: [
        {
          surahNumber: currentSurah.number,
          surahNameFa: currentSurah.nameFa,
          ayahNumber: ayah.number,
          arabic: ayah.arabic,
          note: (ayah.translation || ayah.translationFa).slice(0, 80),
        },
        ...qState.bookmarks,
      ].slice(0, 40),
    };
    setQState(next);
    saveQuranContinuity(next);
    showToast('🔖 آیه ' + toFaDigits(ayah.number) + ' «' + currentSurah.nameFa + '» در نشانک‌ها ذخیره شد!');
    onUpdated?.();
  };

  const handleScheduleSurahReminder = async () => {
    const { descFa, isTomorrow } = await scheduleSurahNativeAlarm({
      surahNumber: currentSurah.number,
      surahNameFa: currentSurah.nameFa,
      virtueFa: currentSurah.virtueFa,
      anchor: selectedAnchor,
      offsetMinutes,
      customTime,
      speed: playbackRate,
    });
    setSurahAlarms(loadSurahAlarms());
    showToast(
      '🔔 پخش خودکار «' +
        currentSurah.nameFa +
        '» برای ' +
        (isTomorrow ? 'فردا ' : 'امروز ') +
        descFa +
        ' (پخش کامل) با سرعت ' +
        toFaDigits(playbackRate) +
        'x روی صفحه قفل کوک شد!'
    );
    onUpdated?.();
  };

  const handleCancelSurahReminder = async () => {
    await cancelSurahNativeAlarm(currentSurah.number);
    setSurahAlarms(loadSurahAlarms());
    showToast('🔕 یادآور خودکار «' + currentSurah.nameFa + '» خاموش شد.');
    onUpdated?.();
  };

  const handleTestSurahAlarm10s = async () => {
    const scheduled = await triggerSurahAlarmTest10s({
      surahNumber: currentSurah.number,
      surahNameFa: currentSurah.nameFa,
      virtueFa: currentSurah.virtueFa,
      speed: playbackRate,
    });
    if (scheduled) {
      showToast('⏱️ تست تلاوت «' + currentSurah.nameFa + '» برای ۱۰ ثانیه بعد کوک شد؛ صفحه را قفل کنید!');
    } else {
      startAyahByAyahPlayback(visibleAyahs[0]?.number ?? 1);
      showToast('🔊 پیش‌نمایش تلاوت در مرورگر اجرا شد (تست قفل صفحه روی گوشی اندروید فعال است).');
    }
  };

  const handleSaveMuhasaba = () => {
    if (!gratitude.trim() && !reflection.trim()) {
      showToast('لطفاً حداقل یک جمله شکرگزاری یا یادداشت وارد کنید.');
      return;
    }
    addMuhasabaEntry({
      date: toJalaliShort(new Date()),
      mood,
      gratitudeNote: gratitude.trim() || 'شکر نعمت سلامتی و فرصت بندگی',
      selfReflection: reflection.trim() || 'مراقبه بر آرامش و خوش‌خلقی با خانواده',
      tomorrowIntention: tomorrow.trim() || 'نماز اول وقت و قرائت قرآن',
    });
    setEntries(loadMuhasabaEntries());
    setGratitude('');
    setReflection('');
    setTomorrow('');
    showToast('✨ یادداشت محاسبه نفس به‌صورت کاملاً خصوصی روی گوشی ذخیره شد.');
    onUpdated?.();
  };

  const node = (
    <div
      className="fixed inset-0 z-[999] overflow-hidden flex items-stretch sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
      style={{ background: 'rgba(0,0,0,0.86)', backdropFilter: 'blur(7px)' }}
      dir="rtl"
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full sm:max-w-2xl h-[100dvh] sm:h-auto sm:max-h-[90dvh] sm:rounded-3xl px-4 pb-4 sm:px-5 sm:pb-5 pt-0 border-0 sm:border shadow-2xl overflow-y-auto overscroll-contain"
        style={{ background: theme.surface, borderColor: theme.border }}
      >
        <div className="sticky top-0 z-20 -mx-4 sm:-mx-5 px-4 sm:px-5 pt-4 sm:pt-5 pb-3 mb-3 flex items-center justify-between border-b" style={{ background: theme.surface, borderColor: theme.border }}>
          <div className="flex items-center gap-2">
            <BookOpen size={19} color={theme.primary} />
            <h2 className="text-base font-black text-app">سوره‌های برگزیده قرآن</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              stopSurahAudio();
              onClose();
            }}
            className="text-muted p-1"
          >
            <X size={20} />
          </button>
        </div>

        {toast && (
          <div
            className="mb-3 rounded-2xl px-3 py-2.5 text-xs font-bold text-center shadow-lg"
            style={{ background: theme.primary, color: theme.bg }}
          >
            {toast}
          </div>
        )}

        <div
          className="grid grid-cols-5 gap-1 p-1 rounded-2xl mb-3.5"
          style={{ background: 'color-mix(in srgb, ' + theme.primary + ' 10%, transparent)' }}
        >
          <button
            type="button"
            onClick={() => setMode('quran')}
            className="py-2 rounded-xl text-[10.5px] font-bold flex items-center justify-center gap-1"
            style={{
              background: mode === 'quran' ? theme.primary : 'transparent',
              color: mode === 'quran' ? theme.bg : theme.textMuted,
            }}
          >
            <BookOpen size={12} /> سوره‌ها
          </button>
          <button
            type="button"
            data-quran-tab="playlist"
            onClick={() => {
              stopSurahAudio();
              setMode('playlist');
            }}
            className="py-2 rounded-xl text-[10px] font-bold flex items-center justify-center gap-1"
            style={{
              background: mode === 'playlist' ? theme.primary : 'transparent',
              color: mode === 'playlist' ? theme.bg : theme.textMuted,
            }}
          >
            <ListMusic size={12} /> پلی‌لیست
          </button>
          <button
            type="button"
            onClick={() => setMode('duas')}
            className="py-2 rounded-xl text-[10.5px] font-bold flex items-center justify-center gap-1"
            style={{
              background: mode === 'duas' ? theme.primary : 'transparent',
              color: mode === 'duas' ? theme.bg : theme.textMuted,
            }}
          >
            <Sparkles size={12} /> دعاها
          </button>
          <button
            type="button"
            onClick={() => setMode('bookmarks')}
            className="py-2 rounded-xl text-[10.5px] font-bold flex items-center justify-center gap-1"
            style={{
              background: mode === 'bookmarks' ? theme.accent : 'transparent',
              color: mode === 'bookmarks' ? theme.bg : theme.accent,
            }}
          >
            <Bookmark size={12} /> نشانک ({toFaDigits(qState.bookmarks.length)})
          </button>
          <button
            type="button"
            onClick={() => setMode('muhasaba')}
            className="py-2 rounded-xl text-[10.5px] font-bold flex items-center justify-center gap-1"
            style={{
              background: mode === 'muhasaba' ? theme.primary : 'transparent',
              color: mode === 'muhasaba' ? theme.bg : theme.textMuted,
            }}
          >
            <Heart size={12} /> محاسبه
          </button>
        </div>

        {mode === 'playlist' ? (
          <QuranPlaylistSection />
        ) : mode === 'quran' ? (
          <div className="space-y-3.5">
            <div>
              <div className="flex items-center justify-between mb-2 px-1 gap-2">
                <span className="text-[11px] font-bold text-muted">انتخاب سوره:</span>
                <button
                  type="button"
                  onClick={() => setShowAllSurahsGrid((v) => !v)}
                  className="text-[10px] font-black px-2.5 py-1 rounded-full border"
                  style={{ borderColor: theme.border, color: theme.primary, background: theme.bg }}
                >
                  {showAllSurahsGrid ? 'نمای فشرده ▴' : 'نمایش همه ' + toFaDigits(CURATED_SURAHS.filter((s) => s.number !== ZARRAB_SURAH_NUMBER).length) + ' سوره ▾'}
                </button>
              </div>
              {!showAllSurahsGrid && (
                <div
                  data-no-swipe="true"
                  onTouchStart={(e) => e.stopPropagation()}
                  onTouchMove={(e) => e.stopPropagation()}
                  onTouchEnd={(e) => e.stopPropagation()}
                  className="flex items-center gap-1.5 overflow-x-auto pb-1.5 touch-pan-x"
                  style={{ scrollbarWidth: 'none', WebkitOverflowScrolling: 'touch' }}
                >
                  {CURATED_SURAHS.filter((s) => s.number !== ZARRAB_SURAH_NUMBER).map((s) => {
                    const active = currentSurah.number === s.number;
                    const hasAlarm = Boolean(surahAlarms[s.number]?.enabled);
                    return (
                      <button
                        key={s.number}
                        type="button"
                        onClick={() => updateQuranPosition(s.number, 1)}
                        className="shrink-0 px-3 py-1.5 rounded-full border text-xs font-black flex items-center gap-1.5 transition-all"
                        style={{
                          borderColor: active ? theme.primary : theme.border,
                          background: active ? theme.primary : theme.bg,
                          color: active ? theme.bg : theme.text,
                        }}
                      >
                        <span>{s.nameFa.replace(/^سوره\s+(?:مبارکه\s+)?/, '')}</span>
                        {hasAlarm && <span className="text-[10px]">⏰</span>}
                      </button>
                    );
                  })}
                </div>
              )}
              <div className={showAllSurahsGrid ? 'grid grid-cols-3 gap-2' : 'hidden'}>
                {CURATED_SURAHS.filter((s) => s.number !== ZARRAB_SURAH_NUMBER).map((s) => {
                  const active = currentSurah.number === s.number;
                  const hasAlarm = Boolean(surahAlarms[s.number]?.enabled);
                  return (
                    <button
                      key={s.number}
                      type="button"
                      onClick={() => updateQuranPosition(s.number, 1)}
                      className="p-2.5 rounded-2xl border text-right transition-all flex flex-col justify-between relative overflow-hidden"
                      style={{
                        borderColor: active ? theme.primary : theme.border,
                        background: active
                          ? 'radial-gradient(circle at top left, color-mix(in srgb, ' + theme.primary + ' 26%, ' + theme.surface + '), ' + theme.surface + ')'
                          : theme.bg,
                        boxShadow: active ? '0 6px 18px color-mix(in srgb, ' + theme.primary + ' 18%, transparent)' : undefined,
                      }}
                    >
                      <div className="flex items-center justify-between w-full mb-1">
                        <span className="text-sm" title={s.revelationPlace}>
                          {s.revelationIcon}
                          {hasAlarm && <span className="text-[10px] mr-0.5">🔔</span>}
                        </span>
                        <span
                          className="text-[9px] font-bold px-1.5 py-0.5 rounded-md"
                          style={{
                            background: s.revelationPlace === 'مکی' ? 'rgba(245,158,11,0.16)' : 'rgba(16,185,129,0.16)',
                            color: s.revelationPlace === 'مکی' ? '#fbbf24' : '#34d399',
                          }}
                        >
                          {s.revelationPlace} · {toFaDigits(s.ayahCount)}
                        </span>
                      </div>
                      <p className="text-xs font-black text-app truncate">{getCuratedSurahShort(s, lang)}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div
              className="rounded-2xl p-3.5 border space-y-1.5"
              style={{
                background: 'radial-gradient(circle at top right, color-mix(in srgb, ' + theme.accent + ' 16%, transparent), ' + theme.surface + ')',
                borderColor: 'color-mix(in srgb, ' + theme.accent + ' 45%, ' + theme.border + ')',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-primary">
                  {currentSurah.revelationIcon} {getCuratedSurahName(currentSurah, lang)} ({currentSurah.revelationPlace === 'مکی' ? t('quran.meccan') : t('quran.medinan')} — {formatDigits(currentSurah.ayahCount)} {t('quran.ayahWord')})
                </span>
                <span className="text-[10px] font-bold text-accent">⏰ {currentSurah.bestTimeFa}</span>
              </div>
              <p className="text-xs font-bold text-app leading-relaxed">{currentSurah.virtueFa}</p>
              <p className="text-[11px] text-muted leading-relaxed">📚 {currentSurah.hadithSourceFa}</p>
            </div>

            <div
              className="p-3 rounded-2xl border space-y-2.5"
              style={{
                borderColor: isPlayingRecitation ? theme.accent : theme.primary,
                background: 'color-mix(in srgb, ' + theme.primary + ' 12%, transparent)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Volume2 className="shrink-0" color={theme.primary} size={18} />
                  <div className="min-w-0">
                    <p className="text-xs font-black text-app truncate">
                      🎙️ ترتیل استاد شهریار پرهیزگار
                    </p>
                    <p className="text-[10px] text-muted truncate">
                      {isPlayingRecitation
                        ? isOfflineSingleTrack
                          ? 'ılılı پخش آفلاین یکپارچه سوره (سرعت ' + toFaDigits(playbackRate) + 'x)'
                          : 'ılılı آیه ' +
                            toFaDigits(playingAyahNumber ?? qState.ayahNumber) +
                            ' از ' +
                            toFaDigits(currentSurah.ayahCount) +
                            ' · ورق‌زدن خودکار فعال'
                        : 'پخش آیه‌به‌آیه با ورق‌زدن خودکار صفحه مصحف'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => togglePlayRecitation(playingAyahNumber ?? visibleAyahs[0]?.number ?? 1)}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 shadow-md"
                  style={{
                    background: isPlayingRecitation ? '#ef4444' : theme.primary,
                    color: isPlayingRecitation ? '#ffffff' : theme.bg,
                  }}
                >
                  {isPlayingRecitation ? <Square size={12} /> : <Play size={12} />}
                  <span>{isPlayingRecitation ? 'توقف' : 'پخش ترتیل'}</span>
                </button>
              </div>

              {currentSurah.number !== ZARRAB_SURAH_NUMBER && (() => {
                void surahVaultTick;
                const savedOnPhone = isSurahSavedOnDevice(currentSurah.number);
                return (
                  <div className="flex items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: theme.border }}>
                    <span className="text-[10px] font-bold flex items-center gap-1 min-w-0 truncate" style={{ color: savedOnPhone ? '#6EE7B7' : theme.textMuted }}>
                      {savedOnPhone ? <SurahSavedIcon size={12} color="#34D399" /> : <SaveSurahIcon size={12} color={theme.accent} />}
                      <span className="truncate">
                        {savedOnPhone ? '⚡ ذخیره دائمی روی گوشی (پخش آفلاین آماده)' : 'ذخیره یک‌باره روی گوشی (بدون نیاز به دانلود مجدد)'}
                      </span>
                    </span>
                    {!savedOnPhone && (
                      <button
                        type="button"
                        data-save-single-surah="true"
                        disabled={savingSurahToPhone}
                        onClick={() => {
                          setSavingSurahToPhone(true);
                          void downloadSurahToDeviceVault(currentSurah.number, 'afasy').then((res) => {
                            setSavingSurahToPhone(false);
                            setSurahVaultTick((v) => v + 1);
                            if (res.ok) {
                              showToast(`✅ ${currentSurah.nameFa} برای همیشه روی گوشی ذخیره شد.`);
                            } else {
                              showToast('ذخیره روی گوشی انجام نشد؛ اتصال اینترنت را بررسی کنید.');
                            }
                          });
                        }}
                        className="px-2.5 py-1 rounded-xl text-[10px] font-black shrink-0 disabled:opacity-60 active:scale-95"
                        style={{ background: theme.accent, color: theme.bg }}
                      >
                        {savingSurahToPhone ? 'در حال ذخیره...' : '⬇️ ذخیره روی گوشی'}
                      </button>
                    )}
                  </div>
                );
              })()}

              <div className="flex items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: theme.border }}>
                <span className="text-[10px] font-bold text-muted flex items-center gap-1">
                  <Gauge size={12} color={theme.accent} /> سرعت پخش صوت:
                </span>
                <div className="flex gap-1" dir="ltr">
                  {PLAYBACK_SPEEDS.map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => handleChangeSpeed(spd)}
                      className="px-2 py-0.5 rounded-lg text-[10px] font-bold transition-all"
                      style={{
                        background:
                          playbackRate === spd
                            ? theme.accent
                            : 'color-mix(in srgb, ' + theme.primary + ' 10%, transparent)',
                        color: playbackRate === spd ? theme.bg : theme.textMuted,
                      }}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div
              className="rounded-3xl p-4 border-2 flex flex-col justify-between min-h-[50vh]"
              style={{
                background: 'radial-gradient(circle at top, color-mix(in srgb, ' + theme.primary + ' 14%, transparent), ' + theme.bg + ')',
                borderColor: theme.primary,
                boxShadow: 'inset 0 0 28px rgba(16, 185, 129, 0.08)',
              }}
            >
              <div className="flex items-center justify-between text-xs pb-2.5 mb-2 border-b" style={{ borderColor: theme.border }}>
                <span className="font-black text-primary">{getCuratedSurahName(currentSurah, lang)}</span>
                <span className="text-muted font-bold">
                  {t('quran.pageWord')} {formatDigits(currentPageIndex + 1)} {t('quran.ofWord')} {formatDigits(totalPages)} ({t('quran.totalWord')} {formatDigits(ayahs.length)} {t('quran.ayahWord')})
                </span>
              </div>

              {loadingSurah ? (
                <div className="py-16 text-center text-xs text-muted">در حال بارگذاری متن کامل سوره با خط عثمان طه...</div>
              ) : (
                <div className="space-y-4 my-auto">
                  {currentPageIndex === 0 && currentSurah.number !== 1 && currentSurah.number !== 9 && (
                    <p className="quran-mushaf-text text-center text-2xl font-bold text-primary py-1">
                      بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
                    </p>
                  )}
                  <div
                    className="p-4 rounded-2xl border text-justify dir-rtl"
                    style={{
                      background: 'color-mix(in srgb, ' + theme.surface + ' 92%, transparent)',
                      borderColor: theme.border,
                    }}
                  >
                    <p className="quran-mushaf-text text-[22px] font-bold text-app">
                      {visibleAyahs.map((a) => {
                        const isAyahPlaying = playingAyahNumber === a.number;
                        const isBookmarked = qState.bookmarks.some(
                          (b) => b.surahNameFa === currentSurah.nameFa && b.ayahNumber === a.number
                        );
                        return (
                          <span
                            id={'mushaf-ayah-' + a.number}
                            key={a.number}
                            data-mushaf-ayah={String(a.number)}
                            onClick={() => {
                              if (longPressTriggeredRef.current) {
                                longPressTriggeredRef.current = false;
                                return;
                              }
                              updateQuranPosition(currentSurah.number, a.number);
                              if (isPlayingRecitation) {
                                startAyahByAyahPlayback(a.number);
                              }
                            }}
                            onTouchStart={(e) => {
                              cancelAyahLongPress();
                              const touch = e.touches?.[0];
                              if (!touch) return;
                              longPressTriggeredRef.current = false;
                              longPressOriginRef.current = { x: touch.clientX, y: touch.clientY };
                              longPressTimerRef.current = window.setTimeout(() => {
                                if (!longPressOriginRef.current) return;
                                longPressTriggeredRef.current = true;
                                longPressTimerRef.current = null;
                                longPressOriginRef.current = null;
                                handleToggleBookmarkAyah(a);
                              }, QURAN_BOOKMARK_HOLD_MS);
                            }}
                            onTouchMove={(e) => {
                              const origin = longPressOriginRef.current;
                              const touch = e.touches?.[0];
                              if (!origin || !touch) {
                                cancelAyahLongPress();
                                return;
                              }
                              const dx = Math.abs(touch.clientX - origin.x);
                              const dy = Math.abs(touch.clientY - origin.y);
                              if (dx > QURAN_BOOKMARK_CANCEL_MOVE_PX || dy > QURAN_BOOKMARK_CANCEL_MOVE_PX) {
                                cancelAyahLongPress();
                              }
                            }}
                            onTouchEnd={() => {
                              cancelAyahLongPress();
                            }}
                            onTouchCancel={() => {
                              cancelAyahLongPress();
                            }}
                            onContextMenu={(e) => {
                              e.preventDefault();
                            }}
                            className="inline cursor-pointer rounded-lg px-1 py-0.5 transition-all select-none"
                            style={{
                              background: isAyahPlaying
                                ? 'color-mix(in srgb, ' + theme.accent + ' 34%, transparent)'
                                : isBookmarked
                                ? 'color-mix(in srgb, ' + theme.primary + ' 20%, transparent)'
                                : 'transparent',
                              boxShadow: isAyahPlaying
                                ? '0 0 0 1px color-mix(in srgb, ' + theme.accent + ' 65%, transparent)'
                                : undefined,
                            }}
                          >
                            {a.arabic}{' '}
                            <span
                              onClick={(e) => {
                                e.stopPropagation();
                                handleToggleBookmarkAyah(a);
                              }}
                              title="برای نشانک‌گذاری لمس کنید"
                              className="inline-flex items-center justify-center px-1.5 py-0.5 mx-1 rounded-full text-xs font-bold"
                              style={{
                                background: isAyahPlaying
                                  ? theme.accent
                                  : isBookmarked
                                  ? theme.accent
                                  : 'color-mix(in srgb, ' + theme.primary + ' 22%, transparent)',
                                color: isAyahPlaying || isBookmarked ? theme.bg : theme.primary,
                              }}
                            >
                              ﴿{toFaDigits(a.number)}{isBookmarked ? '🔖' : ''}﴾
                            </span>{' '}
                          </span>
                        );
                      })}
                    </p>
                  </div>

                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1 pt-1">
                    <p className="text-[11px] font-bold text-primary">
                      {t('quran.translationHeader')}
                    </p>
                    {visibleAyahs.map((a) => {
                      const isAyahPlaying = playingAyahNumber === a.number;
                      const isBookmarked = qState.bookmarks.some(
                        (b) => b.surahNameFa === currentSurah.nameFa && b.ayahNumber === a.number
                      );
                      return (
                        <div
                          id={'mushaf-trans-' + a.number}
                          key={a.number}
                          className="text-xs leading-relaxed border-b pb-1.5 px-2 py-1 rounded-xl flex items-start justify-between gap-2 transition-colors"
                          style={{
                            borderColor: theme.border,
                            background: isAyahPlaying
                              ? 'color-mix(in srgb, ' + theme.accent + ' 16%, transparent)'
                              : 'transparent',
                            color: isAyahPlaying ? theme.text : theme.textMuted,
                          }}
                        >
                          <div dir={dir} className={isRtl ? 'text-right' : 'text-left'}>
                            <strong className={isRtl ? 'text-accent ml-1' : 'text-accent mr-1'}>
                              ({formatDigits(a.number)})
                            </strong>
                            <span>{a.translation || a.translationFa}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleToggleBookmarkAyah(a)}
                            className="p-1 rounded-lg shrink-0"
                            style={{ color: isBookmarked ? theme.accent : theme.textMuted }}
                            title="ذخیره در نشانک‌ها"
                          >
                            <Bookmark size={14} fill={isBookmarked ? theme.accent : 'none'} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-3 mt-3 border-t" style={{ borderColor: theme.border }}>
                <button
                  type="button"
                  disabled={currentPageIndex === 0}
                  onClick={() => {
                    const prevStart = Math.max(1, (currentPageIndex - 1) * AYAHS_PER_MUSHAF_PAGE + 1);
                    updateQuranPosition(currentSurah.number, prevStart);
                  }}
                  className="px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1 border disabled:opacity-40"
                  style={{ borderColor: theme.border, color: theme.text }}
                >
                  <ChevronRight size={15} />
                  <span>صفحه قبل</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (visibleAyahs[0]) handleToggleBookmarkAyah(visibleAyahs[0]);
                  }}
                  className="px-3 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1"
                  style={{ background: 'color-mix(in srgb, ' + theme.accent + ' 16%, transparent)', color: theme.accent }}
                >
                  <Bookmark size={14} /> نشانک آیه
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const nextStart =
                      (currentPageIndex + 1) * AYAHS_PER_MUSHAF_PAGE < ayahs.length
                        ? (currentPageIndex + 1) * AYAHS_PER_MUSHAF_PAGE + 1
                        : 1;
                    updateQuranPosition(currentSurah.number, nextStart);
                  }}
                  className="px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1"
                  style={{ background: theme.primary, color: theme.bg }}
                >
                  <span>صفحه بعد</span>
                  <ChevronLeft size={15} />
                </button>
              </div>
            </div>

            {/* کوک نیتیو تلاوت خودکار سوره روی صفحه قفل (هم‌تراز با موتور تعقیبات) */}
            <div
              className="card-flat p-3.5 space-y-2.5 border"
              style={{
                borderColor: activeSurahAlarm?.enabled
                  ? theme.primary
                  : 'color-mix(in srgb, ' + theme.accent + ' 40%, ' + theme.border + ')',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <BellRing size={15} color={theme.accent} className="shrink-0" />
                  <span className="text-xs font-black text-app truncate">
                    کوک پخش خودکار «{currentSurah.nameFa}»:
                  </span>
                </div>
                {activeSurahAlarm?.enabled && (
                  <span
                    className="px-2 py-0.5 rounded-full text-[10px] font-black shrink-0"
                    style={{
                      background: 'rgba(16, 185, 129, 0.18)',
                      color: '#34d399',
                    }}
                  >
                    فعال · {toFaDigits(activeSurahAlarm.resolvedClock)} · {activeSurahAlarm.speed || 1}x
                  </span>
                )}
              </div>

              <p className="text-[10.5px] text-muted leading-relaxed">
                سر ساعت انتخابی، صفحه گوشی خودکار روشن می‌شود و تلاوت «{currentSurah.nameFa}» با سرعت {toFaDigits(playbackRate)}x پخش می‌گردد.
              </p>

              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { id: 'maghrib' as const, label: '🌙 بعد از اذان مغرب' },
                  { id: 'fajr' as const, label: '🌅 بعد از اذان صبح' },
                  { id: 'dhuhr' as const, label: '☀️ بعد از اذان ظهر' },
                  { id: 'custom' as const, label: '⏰ ساعت دلخواه من' },
                ].map((anc) => (
                  <button
                    key={anc.id}
                    type="button"
                    onClick={() => setSelectedAnchor(anc.id)}
                    className="py-2 px-2 rounded-xl text-[11px] font-bold border"
                    style={{
                      borderColor: selectedAnchor === anc.id ? theme.accent : theme.border,
                      background:
                        selectedAnchor === anc.id
                          ? 'color-mix(in srgb, ' + theme.accent + ' 18%, transparent)'
                          : 'transparent',
                      color: selectedAnchor === anc.id ? theme.accent : theme.textMuted,
                    }}
                  >
                    {anc.label}
                  </button>
                ))}
              </div>

              {selectedAnchor !== 'custom' ? (
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-muted">فاصله بعد از اذان:</span>
                  <div className="flex gap-1">
                    {[15, 30, 45, 60].map((min) => (
                      <button
                        key={min}
                        type="button"
                        onClick={() => setOffsetMinutes(min)}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-bold"
                        style={{
                          background:
                            offsetMinutes === min
                              ? theme.primary
                              : 'color-mix(in srgb, ' + theme.primary + ' 12%, transparent)',
                          color: offsetMinutes === min ? theme.bg : theme.textMuted,
                        }}
                      >
                        {min === 30 ? 'نیم ساعت بعد' : toFaDigits(min) + ' دقیقه بعد'}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-muted">انتخاب ساعت دقیق:</span>
                  <input
                    type="time"
                    value={customTime}
                    onChange={(e) => setCustomTime(e.target.value)}
                    dir="ltr"
                    className="px-3 py-1.5 rounded-xl text-xs font-bold text-app border outline-none"
                    style={{ borderColor: theme.border, background: theme.bg }}
                  />
                </div>
              )}

              {/* انتخابگر مستقیم سرعت پخش خودکار روی صفحه قفل */}
              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-muted flex items-center gap-1">
                  <Gauge size={13} color={theme.accent} />
                  <span>سرعت پخش خودکار روی صفحه قفل:</span>
                </span>
                <div className="flex gap-1" dir="ltr">
                  {PLAYBACK_SPEEDS.map((spd) => {
                    const active = Math.abs(playbackRate - spd) < 0.01;
                    return (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => setPlaybackRate(spd)}
                        className="px-2 py-1 rounded-lg text-[11px] font-black border transition-all"
                        style={{
                          borderColor: active ? theme.accent : theme.border,
                          background: active ? theme.accent : theme.bg,
                          color: active ? theme.bg : theme.textMuted,
                        }}
                      >
                        {spd}x
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void handleScheduleSurahReminder()}
                  className="flex-1 py-2.5 rounded-2xl text-xs font-black flex items-center justify-center gap-1.5 shadow-md"
                  style={{ background: theme.primary, color: theme.bg }}
                >
                  <BellRing size={14} />
                  <span>کوک پخش خودکار {currentSurah.shortLabel}</span>
                </button>
                {activeSurahAlarm?.enabled && (
                  <button
                    type="button"
                    onClick={() => void handleCancelSurahReminder()}
                    title="خاموش کردن یادآور این سوره"
                    className="px-3 py-2.5 rounded-2xl text-xs font-bold border flex items-center gap-1"
                    style={{
                      borderColor: 'rgba(239, 68, 68, 0.45)',
                      background: 'rgba(239, 68, 68, 0.12)',
                      color: '#fca5a5',
                    }}
                  >
                    <BellOff size={14} />
                    <span>خاموش</span>
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => void handleTestSurahAlarm10s()}
                className="w-full py-2 rounded-xl text-[11px] font-bold border flex items-center justify-center gap-1.5"
                style={{
                  borderColor: 'color-mix(in srgb, ' + theme.accent + ' 40%, ' + theme.border + ')',
                  background: 'color-mix(in srgb, ' + theme.accent + ' 10%, transparent)',
                  color: theme.accent,
                }}
              >
                <Zap size={13} />
                <span>تست فوری روی صفحه قفل (۱۰ ثانیه بعد)</span>
              </button>
            </div>
            {onCompleteForKhatm && (
              <button
                type="button"
                onClick={() => {
                  onCompleteForKhatm();
                  onClose();
                }}
                className="w-full py-3 rounded-2xl text-xs font-black flex items-center justify-center gap-1.5 shadow-lg"
                style={{ background: theme.primary, color: theme.bg }}
              >
                <Check size={16} />
                <span>{khatmCompleteLabel || 'تلاوت تمام شد · ثبت در حلقه ختم'}</span>
              </button>
            )}
          </div>
        ) : mode === 'duas' ? (
          <div className="space-y-3.5">
            {loadingDuas ? (
              <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-muted">
                <div className="w-6 h-6 rounded-full border-2 border-emerald-400/30 border-t-emerald-400 animate-spin" />
                <span>در حال بارگذاری گنجینه دعاها...</span>
              </div>
            ) : (() => {
              const activeDua = duasList.find((d) => d.id === selectedDuaId) ?? duasList[0];
              if (!activeDua) return null;
              const handleChangeDuaSpeed = (nextSpeed: number) => {
                setDuaPlaybackRate(nextSpeed);
                duaPlaybackRateRef.current = nextSpeed;
                try { localStorage.setItem('noor_dua_playback_speed_v1', String(nextSpeed)); } catch {}
                if (duaAudioRef.current) {
                  applyAudioPlaybackRate(duaAudioRef.current, nextSpeed);
                }
              };

              const startDuaWithUrls = (urls: string[], attemptIdx = 0) => {
                const url = urls[attemptIdx];
                if (!url) {
                  setIsPlayingDuaAudio(false);
                  showToast('پخش صوت ممکن نشد؛ اتصال اینترنت را بررسی کنید.');
                  return;
                }
                const audio = duaAudioRef.current ?? new Audio();
                duaAudioRef.current = audio;
                audio.onended = null;
                audio.onerror = null;
                audio.onloadedmetadata = null;
                audio.onplaying = null;
                try { audio.pause(); } catch {}
                audio.src = url;
                applyAudioPlaybackRate(audio, duaPlaybackRateRef.current);
                audio.onloadedmetadata = () => applyAudioPlaybackRate(audio, duaPlaybackRateRef.current);
                audio.onplaying = () => applyAudioPlaybackRate(audio, duaPlaybackRateRef.current);
                audio.onended = () => setIsPlayingDuaAudio(false);
                audio.onerror = () => {
                  if (attemptIdx + 1 < urls.length) {
                    startDuaWithUrls(urls, attemptIdx + 1);
                  } else {
                    setIsPlayingDuaAudio(false);
                    showToast('پخش صوت ممکن نشد؛ اتصال اینترنت را بررسی کنید.');
                  }
                };
                claimGlobalAudioChannel('quran_dua_player', () => {
                  if (duaAudioRef.current) { try { duaAudioRef.current.pause(); } catch {} }
                  setIsPlayingDuaAudio(false);
                });
                setIsPlayingDuaAudio(true);
                void audio.play().then(
                  () => applyAudioPlaybackRate(audio, duaPlaybackRateRef.current),
                  () => {
                    if (attemptIdx + 1 < urls.length) {
                      startDuaWithUrls(urls, attemptIdx + 1);
                    } else {
                      setIsPlayingDuaAudio(false);
                    }
                  }
                );
              };

              const toggleDuaAudio = () => {
                if (!activeDua.audioUrl) return;
                if (isPlayingDuaAudio && duaAudioRef.current) {
                  duaAudioRef.current.pause();
                  setIsPlayingDuaAudio(false);
                  releaseGlobalAudioChannel('quran_dua_player');
                  return;
                }
                const urls = activeDua.audioFallbackUrl
                  ? [activeDua.audioUrl, activeDua.audioFallbackUrl]
                  : [activeDua.audioUrl];
                startDuaWithUrls(urls, 0);
              };

              const playlistTrackIdForDua = DUA_ID_TO_PLAYLIST_TRACK_ID[activeDua.id];
              return (
                <>
                  <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                    {duasList.map((d) => {
                      const active = d.id === activeDua.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => {
                            if (duaAudioRef.current) {
                              duaAudioRef.current.pause();
                              setIsPlayingDuaAudio(false);
                            }
                            setSelectedDuaId(d.id);
                          }}
                          className="shrink-0 px-3 py-1.5 rounded-full text-[11px] font-black border transition-colors"
                          style={{
                            background: active ? theme.primary : theme.bg,
                            color: active ? theme.bg : theme.textMuted,
                            borderColor: active ? theme.primary : theme.border,
                          }}
                        >
                          ✨ {d.shortLabel}
                        </button>
                      );
                    })}
                  </div>

                  <div
                    className="rounded-2xl p-3.5 border space-y-2"
                    style={{ background: theme.bg, borderColor: theme.border }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span
                          className="inline-block text-[10px] font-black px-2 py-0.5 rounded-full mb-1"
                          style={{ background: theme.primaryGlow, color: theme.primary }}
                        >
                          {activeDua.categoryFa}
                        </span>
                        <h3 className="text-sm font-black text-app">{activeDua.titleFa}</h3>
                      </div>
                      {activeDua.audioUrl && (
                        <button
                          type="button"
                          onClick={toggleDuaAudio}
                          className="shrink-0 px-3 py-1.5 rounded-xl text-[11px] font-black flex items-center gap-1.5 border"
                          style={{
                            background: isPlayingDuaAudio ? theme.accent : theme.primary,
                            color: theme.bg,
                            borderColor: isPlayingDuaAudio ? theme.accent : theme.primary,
                          }}
                        >
                          {isPlayingDuaAudio ? <Square size={12} /> : <Play size={12} />}
                          <span>{isPlayingDuaAudio ? 'توقف صوت' : 'پخش صوت'}</span>
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-muted leading-relaxed">{activeDua.virtueFa}</p>
                    <p className="text-[10px] font-bold" style={{ color: theme.accent }}>
                      🕒 بهترین زمان: {activeDua.bestTimeFa}
                    </p>
                    {activeDua.audioUrl && (
                      <div className="pt-2 border-t space-y-2" style={{ borderColor: theme.border }}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10.5px] font-bold text-app">⚡ سرعت پخش صوت (بدون تغییر لحن):</span>
                          <span className="text-[10.5px] font-black text-primary" data-dua-active-speed="true">
                            {toFaDigits(duaPlaybackRate)}x
                          </span>
                        </div>
                        <div className="grid grid-cols-6 gap-1">
                          {PLAYLIST_SPEED_OPTIONS.map((sp) => {
                            const activeSp = duaPlaybackRate === sp;
                            return (
                              <button
                                key={sp}
                                type="button"
                                data-dua-speed={String(sp)}
                                aria-pressed={activeSp}
                                onClick={() => handleChangeDuaSpeed(sp)}
                                className="py-1 rounded-lg border text-[10px] font-black text-center transition-all active:scale-95"
                                style={{
                                  background: activeSp ? theme.primary : theme.card,
                                  borderColor: activeSp ? theme.primary : theme.border,
                                  color: activeSp ? theme.bg : theme.textMuted,
                                }}
                              >
                                {toFaDigits(sp)}x
                              </button>
                            );
                          })}
                        </div>
                        {playlistTrackIdForDua && (
                          <button
                            type="button"
                            data-dua-add-playlist="true"
                            onClick={() => {
                              const res = addTrackToFirstPlaylist(playlistTrackIdForDua);
                              showToast(`✨ به «${res.playlistName}» اضافه شد (${toFaDigits(res.totalCount)} مورد).`);
                            }}
                            className="w-full py-1.5 rounded-xl border text-[11px] font-black transition-all active:scale-95"
                            style={{
                              background: 'rgba(251, 191, 36, 0.14)',
                              borderColor: 'rgba(251, 191, 36, 0.45)',
                              color: '#FDE68A',
                            }}
                          >
                            ➕ افزودن این دعا به پلی‌لیست سرعتی
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2.5 max-h-[48vh] overflow-y-auto pr-0.5">
                    {activeDua.phrases.map((phrase) => (
                      <div
                        key={phrase.number}
                        className="rounded-2xl p-4 border space-y-2.5"
                        style={{ background: theme.card, borderColor: theme.border }}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className="text-[10px] font-black px-2 py-0.5 rounded-full"
                            style={{ background: theme.primaryGlow, color: theme.primary }}
                          >
                            فراز ﴿{toFaDigits(phrase.number)}﴾
                          </span>
                        </div>
                        <p
                          className="text-right text-base sm:text-lg font-bold leading-[2.25] text-app"
                          dir="rtl"
                        >
                          {phrase.arabic}
                        </p>
                        <p className="text-xs text-muted leading-relaxed border-t pt-2" style={{ borderColor: theme.border }}>
                          {phrase.translationFa}
                        </p>
                      </div>
                    ))}
                  </div>

                  {onCompleteForKhatm && (
                    <button
                      type="button"
                      onClick={() => {
                        onCompleteForKhatm();
                        onClose();
                      }}
                      className="w-full py-3 rounded-2xl text-xs font-black flex items-center justify-center gap-1.5 shadow-lg"
                      style={{ background: theme.primary, color: theme.bg }}
                    >
                      <Check size={16} />
                      <span>{khatmCompleteLabel || 'قرائت تمام شد · ثبت در حلقه ختم'}</span>
                    </button>
                  )}
                </>
              );
            })()}
          </div>
        ) : mode === 'bookmarks' ? (
          <div className="space-y-3">
            <div className="p-3 rounded-2xl border text-xs leading-relaxed" style={{ borderColor: theme.border, background: theme.bg }}>
              💡 برای ذخیره هر آیه در این بخش، هنگام مطالعه قرآن روی شماره آیه ﴿۱﴾ یا آیکون 🔖 کنار ترجمه بزنید (یا انگشت خود را روی آیه نگه دارید).
            </div>
            {qState.bookmarks.length === 0 ? (
              <div className="card-flat p-8 text-center space-y-2">
                <Bookmark size={32} color={theme.textMuted} className="mx-auto opacity-40" />
                <p className="text-xs font-bold text-app">هنوز آیه‌ای نشانک‌گذاری نکرده‌اید</p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[60vh] overflow-y-auto pr-0.5">
                {qState.bookmarks.map((bm, idx) => (
                  <div key={idx} className="card-flat p-4 space-y-2 border" style={{ borderColor: theme.primary }}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-primary">
                        🔖 {bm.surahNameFa} — آیه {toFaDigits(bm.ayahNumber)}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            const foundSurah = CURATED_SURAHS.find(
                              (s) => s.nameFa === bm.surahNameFa || s.number === bm.surahNumber
                            );
                            if (foundSurah) {
                              if (foundSurah.number === ZARRAB_SURAH_NUMBER) {
                                setSelectedDuaId('salawat_zarrab');
                                setMode('duas');
                              } else {
                                updateQuranPosition(foundSurah.number, bm.ayahNumber);
                                setMode('quran');
                              }
                            }
                          }}
                          className="px-2.5 py-1 rounded-lg text-[10px] font-bold"
                          style={{ background: theme.primary, color: theme.bg }}
                        >
                          رفتن به آیه ←
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const next = {
                              ...qState,
                              bookmarks: qState.bookmarks.filter((_, i) => i !== idx),
                            };
                            setQState(next);
                            saveQuranContinuity(next);
                          }}
                          className="px-2 py-1 rounded-lg text-[10px] font-bold text-red-400 border"
                          style={{ borderColor: theme.border }}
                        >
                          حذف
                        </button>
                      </div>
                    </div>
                    {bm.arabic && <p className="quran-mushaf-text text-xl font-bold text-app leading-loose">{bm.arabic}</p>}
                    <p className="text-xs text-muted leading-relaxed">{bm.note}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3.5">
            <div className="flex items-center gap-1.5 text-[11px] text-muted">
              <Lock size={13} color={theme.primary} />
              <span>یادداشت‌های محاسبه نفس ۱۰۰٪ خصوصی و فقط روی حافظهٔ همین گوشی ذخیره می‌شوند.</span>
            </div>
            <PrayerAndQadaJournalSection />

            <div className="grid grid-cols-4 gap-1.5">
              {([
                { id: 'peaceful' as const, label: '🌿 آرام' },
                { id: 'grateful' as const, label: '🤲 شاکر' },
                { id: 'hopeful' as const, label: '✨ امیدوار' },
                { id: 'repentant' as const, label: '💧 توبه‌کار' },
              ]).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMood(m.id)}
                  className="py-2 rounded-xl text-[11px] font-bold border"
                  style={{
                    borderColor: mood === m.id ? theme.primary : theme.border,
                    background: mood === m.id ? theme.primary : 'transparent',
                    color: mood === m.id ? theme.bg : theme.textMuted,
                  }}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <input
              value={gratitude}
              onChange={(e) => setGratitude(e.target.value)}
              placeholder="۱. امروز بابت چه نعمتی خدا را شکر می‌کنی؟"
              className="w-full px-3.5 py-2.5 rounded-2xl text-xs text-app border outline-none"
              style={{ borderColor: theme.border, background: theme.bg }}
            />
            <input
              value={reflection}
              onChange={(e) => setReflection(e.target.value)}
              placeholder="۲. محاسبه نفس امروز (قدم مثبت یا نکته‌ای که آموختم)"
              className="w-full px-3.5 py-2.5 rounded-2xl text-xs text-app border outline-none"
              style={{ borderColor: theme.border, background: theme.bg }}
            />
            <input
              value={tomorrow}
              onChange={(e) => setTomorrow(e.target.value)}
              placeholder="۳. نیت و تصمیم معنوی من برای فردا"
              className="w-full px-3.5 py-2.5 rounded-2xl text-xs text-app border outline-none"
              style={{ borderColor: theme.border, background: theme.bg }}
            />
            <button
              type="button"
              onClick={handleSaveMuhasaba}
              className="w-full py-3 rounded-2xl text-xs font-bold flex items-center justify-center gap-1.5"
              style={{ background: theme.primary, color: theme.bg }}
            >
              <Sparkles size={15} /> ثبت در دفترچه خلوت من
            </button>
            {entries.length > 0 && (
              <div className="space-y-2 pt-2 border-t max-h-40 overflow-y-auto" style={{ borderColor: theme.border }}>
                <p className="text-[11px] font-bold text-muted">مرور یادداشت‌های قبلی من:</p>
                {entries.slice(0, 5).map((ent) => (
                  <div key={ent.id} className="card-flat p-2.5 text-xs space-y-1">
                    <div className="flex justify-between text-[10px] text-primary font-bold">
                      <span>{ent.date}</span>
                      <span>ثبت محلی ✓</span>
                    </div>
                    <p className="text-app font-medium">🤲 {ent.gratitudeNote}</p>
                    <p className="text-muted text-[11px]">🌱 نیت فردا: {ent.tomorrowIntention}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            stopSurahAudio();
            onClose();
          }}
          className="w-full mt-4 py-2.5 rounded-2xl text-xs font-bold border"
          style={{ borderColor: theme.border, color: theme.text }}
        >
          <Check size={14} className="inline ml-1" /> بستن
        </button>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(node, document.body) : node;
}
