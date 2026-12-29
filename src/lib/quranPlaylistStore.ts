import { ALL_114_SURAHS } from '@/lib/quranCatalog';

export const QURAN_PLAYLISTS_STORAGE_KEY = 'noor_quran_playlists_v1';
export const QURAN_DISMISSED_PRESETS_KEY = 'noor_dismissed_playlist_presets_v1';
export const QURAN_PLAYLISTS_CHANGED_EVENT = 'noor-quran-playlists-changed';

function getDismissedPresetIds(): Set<string> {
  try {
    const raw = localStorage.getItem(QURAN_DISMISSED_PRESETS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function markPresetDismissed(id: string): void {
  if (!id.startsWith('preset_')) return;
  try {
    const set = getDismissedPresetIds();
    set.add(id);
    localStorage.setItem(QURAN_DISMISSED_PRESETS_KEY, JSON.stringify(Array.from(set)));
  } catch {}
}
export const CURATED_PLAYLIST_SURAH_NUMBERS = [56, 36, 67, 55, 51, 37, 59, 71, 91, 92, 97] as const;
export const EXTRA_PLAYLIST_SURAH_NUMBERS = [73, 94, 93] as const;
export const RIZQ_PEACE_PLAYLIST_ID = 'preset_rizq_peace_pack';

export type QuranReciterId = 'afasy' | 'abdulbasit' | 'minshawi' | 'husary' | 'qatami';
export type PlaylistPlaybackSpeed = 0.75 | 1 | 1.25 | 1.5 | 1.75 | 2;
export type PlaylistEndBehavior = 'stop' | 'repeat_all';
export type SurahRepeatCount = 1 | 2 | 3;
export type PlaylistGapSeconds = 0 | 2 | 5;
export type PlaylistSleepMinutes = 0 | 15 | 30 | 45 | 60;
export type DailyAlarmScheduleMode = 'single_first' | 'nightly_rotate';

export interface OfflineAudioTrackItem {
  id: number;
  adhanId: string;
  titleFa: string;
  subtitleFa: string;
  audioUrl: string;
  fallbackUrl?: string;
  durationSec: number;
  kind: 'dua' | 'quran';
  isBundledOffline?: boolean;
}

export interface NativeRotationQueueItem {
  trackId: number;
  title: string;
  body: string;
  adhanId: string;
  audioUrl: string;
  fallbackUrl?: string;
}

export const OFFLINE_PLAYLIST_TRACKS: OfflineAudioTrackItem[] = [
  {
    id: 1001,
    adhanId: 'dua_rajab_mousavi',
    titleFa: 'دعای ماه رجب (یا مَنْ أَرْجُوهُ)',
    subtitleFa: 'استاد موسوی · آفلاین آماده',
    audioUrl: '/adhans/dua_rajab_mousavi.mp3',
    durationSec: 195,
    kind: 'dua',
    isBundledOffline: true,
  },
  {
    id: 1002,
    adhanId: 'dua_shaban_salawat',
    titleFa: 'صلوات شعبانیه (کامل)',
    subtitleFa: 'حاج مهدی سماواتی · آفلاین آماده',
    audioUrl: '/adhans/dua_shaban_salawat.mp3',
    durationSec: 540,
    kind: 'dua',
    isBundledOffline: true,
  },
  {
    id: 1003,
    adhanId: 'post_zarrab_esfahani',
    titleFa: 'صلوات ابوالحسن ضراب اصفهانی',
    subtitleFa: 'استاد محسن فرهمند آزاد · آفلاین آماده',
    audioUrl: '/adhans/post_zarrab_esfahani.mp3',
    durationSec: 185,
    kind: 'dua',
    isBundledOffline: true,
  },
  {
    id: 1004,
    adhanId: 'rabbana',
    titleFa: 'دعای ربنا (قرآنی)',
    subtitleFa: 'استاد شجریان · آفلاین آماده',
    audioUrl: '/adhans/rabbana.mp3',
    durationSec: 170,
    kind: 'dua',
    isBundledOffline: true,
  },
  {
    id: 1005,
    adhanId: 'nadali_alifani',
    titleFa: 'دعای نادعلی کبیر',
    subtitleFa: 'حاج مهدی علی‌فانی · آفلاین آماده',
    audioUrl: '/adhans/nadali_alifani.mp3',
    durationSec: 165,
    kind: 'dua',
    isBundledOffline: true,
  },
  {
    id: 1006,
    adhanId: 'post_kursi',
    titleFa: 'آیةالکرسی شریف',
    subtitleFa: 'تلاوت مجلسی · آفلاین آماده',
    audioUrl: '/adhans/post_kursi.mp3',
    durationSec: 45,
    kind: 'quran',
    isBundledOffline: true,
  },
  {
    id: 1007,
    adhanId: 'post_quran_duha_1_5',
    titleFa: 'سوره مبارکه ضحی (آیات ۱ تا ۵)',
    subtitleFa: 'تلاوت آرامش‌بخش · آفلاین آماده',
    audioUrl: '/adhans/post_quran_duha_1_5.mp3',
    durationSec: 52,
    kind: 'quran',
    isBundledOffline: true,
  },
  {
    id: 1008,
    adhanId: 'post_quran_sharh_1',
    titleFa: 'سوره مبارکه انشراح',
    subtitleFa: 'تلاوت آرامش‌بخش · آفلاین آماده',
    audioUrl: '/adhans/post_quran_sharh_1.mp3',
    durationSec: 42,
    kind: 'quran',
    isBundledOffline: true,
  },
  {
    id: 1009,
    adhanId: 'hadith_kisa_farahmand',
    titleFa: 'حدیث شریف کساء (کامل)',
    subtitleFa: 'استاد محسن فرهمند آزاد · صوت کم‌حجم',
    audioUrl: 'https://media.tebyan.net/old3/1400/07/hadith_360584.mp3',
    fallbackUrl: 'https://static.ahlolbait.com/files/ahlolbait/old/u12/download/hadith_kasa.mp3',
    durationSec: 435,
    kind: 'dua',
    isBundledOffline: false,
  },
  {
    id: 1010,
    adhanId: 'dua_noor_fatima',
    titleFa: 'دعای نور حضرت فاطمه زهرا (س)',
    subtitleFa: 'مفاتیح‌الجنان · شفا و آرامش قلب',
    audioUrl: 'https://fa.shafaqna.com/media/2025/11/%D9%86%D9%88%D8%B1.mp3',
    durationSec: 85,
    kind: 'dua',
    isBundledOffline: false,
  },
];

export const DUA_ID_TO_PLAYLIST_TRACK_ID: Record<string, number> = {
  dua_rajab_ya_man_arjuhu: 1001,
  dua_shaban_salawat: 1002,
  salawat_zarrab: 1003,
  hadith_kisa_khatm: 1009,
  dua_noor_fatima: 1010,
};

const OFFLINE_TRACK_BY_ID = new Map<number, OfflineAudioTrackItem>(
  OFFLINE_PLAYLIST_TRACKS.map((t) => [t.id, t])
);

export function getOfflinePlaylistTrack(trackId: number): OfflineAudioTrackItem | undefined {
  return OFFLINE_TRACK_BY_ID.get(trackId);
}

export function isOfflinePlaylistTrack(trackId: number): boolean {
  const item = OFFLINE_TRACK_BY_ID.get(trackId);
  return Boolean(item && item.isBundledOffline !== false);
}

export function getPlaylistTrackLabel(trackId: number): { titleFa: string; subtitleFa: string; isOffline: boolean } {
  const off = OFFLINE_TRACK_BY_ID.get(trackId);
  if (off) {
    return { titleFa: off.titleFa, subtitleFa: off.subtitleFa, isOffline: off.isBundledOffline !== false };
  }
  const surah = ALL_114_SURAHS.find((s) => s.number === trackId);
  if (surah) {
    return {
      titleFa: surah.nameFa,
      subtitleFa: `${surah.ayahCount} آیه · ${surah.nameAr} · آنلاین`,
      isOffline: false,
    };
  }
  return { titleFa: `سوره ${trackId}`, subtitleFa: 'آنلاین', isOffline: false };
}

export interface QuranReciterOption {
  id: QuranReciterId;
  nameFa: string;
  styleFa: string;
  buildUrls: (pad3: string) => string[];
}

export const QURAN_RECITERS: QuranReciterOption[] = [
  {
    id: 'afasy',
    nameFa: 'شیخ مشاری العفاسی',
    styleFa: 'ترتیل شفاف و پرسرعت (پیشنهادی)',
    buildUrls: (p) => {
      const n = Number(p);
      return [
        `https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy/${n}.mp3`,
        `https://download.quranicaudio.com/quran/mishaari_raashid_al_3afaasee/${p}.mp3`,
        `https://server8.mp3quran.net/afs/${p}.mp3`,
        `https://cdn.alislam.ru/quran/audio-surah/128/ar.alafasy/${n}.mp3`,
      ];
    },
  },
  {
    id: 'qatami',
    nameFa: 'شیخ ناصر القطامی',
    styleFa: 'ترتیل معاصر و پرسرعت',
    buildUrls: (p) => {
      const n = Number(p);
      return [
        `https://server6.mp3quran.net/qtm/${p}.mp3`,
        `https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy/${n}.mp3`,
        `https://download.quranicaudio.com/quran/mishaari_raashid_al_3afaasee/${p}.mp3`,
      ];
    },
  },
  {
    id: 'minshawi',
    nameFa: 'استاد محمدصدیق منشاوی',
    styleFa: 'ترتیل خاشع و آرامش‌بخش',
    buildUrls: (p) => {
      const n = Number(p);
      return [
        `https://server10.mp3quran.net/minsh/${p}.mp3`,
        `https://download.quranicaudio.com/quran/muhammad_siddeeq_al-minshaawee/${p}.mp3`,
        `https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy/${n}.mp3`,
      ];
    },
  },
  {
    id: 'abdulbasit',
    nameFa: 'استاد عبدالباسط (مرتل)',
    styleFa: 'ترتیل کلاسیک مصری',
    buildUrls: (p) => {
      const n = Number(p);
      return [
        `https://server7.mp3quran.net/basit/${p}.mp3`,
        `https://download.quranicaudio.com/quran/abdul_basit_murattal/${p}.mp3`,
        `https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy/${n}.mp3`,
      ];
    },
  },
  {
    id: 'husary',
    nameFa: 'استاد محمود خلیل الحصری',
    styleFa: 'ترتیل دقیق و آموزشی',
    buildUrls: (p) => {
      const n = Number(p);
      return [
        `https://server13.mp3quran.net/husr/${p}.mp3`,
        `https://download.quranicaudio.com/quran/mahmood_khaleel_al-husaree/${p}.mp3`,
        `https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy/${n}.mp3`,
      ];
    },
  },
];

export const PLAYLIST_SPEED_OPTIONS: PlaylistPlaybackSpeed[] = [0.75, 1, 1.25, 1.5, 1.75, 2];

export interface QuranPlaylist {
  id: string;
  name: string;
  description?: string;
  surahNumbers: number[];
  reciterId: QuranReciterId;
  speed: PlaylistPlaybackSpeed;
  repeatEachSurah: SurahRepeatCount;
  gapSeconds: PlaylistGapSeconds;
  endBehavior: PlaylistEndBehavior;
  sleepTimerMinutes: PlaylistSleepMinutes;
  dailyAlarmEnabled?: boolean;
  dailyAlarmTime?: string;
  dailyAlarmMode?: DailyAlarmScheduleMode;
  updatedAt: string;
}

export interface PlaylistStepInput {
  trackIndex: number;
  repeatIndex: number;
}

export type PlaylistStepResult =
  | { action: 'play'; trackIndex: number; repeatIndex: number }
  | { action: 'stop' };

const VALID_SPEEDS = new Set<number>(PLAYLIST_SPEED_OPTIONS);
const VALID_RECITERS = new Set<string>(QURAN_RECITERS.map((r) => r.id));

export function createDefaultQuranPlaylists(): QuranPlaylist[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'preset_morning_routine',
      name: '🌅 روتین صبحگاهی من',
      description: 'پخش پشت‌سرهم سوره‌های پررزق آغاز روز با سرعت ۲x و توقف خودکار',
      surahNumbers: [36, 56, 51, 97],
      reciterId: 'afasy',
      speed: 2,
      repeatEachSurah: 1,
      gapSeconds: 2,
      endBehavior: 'stop',
      sleepTimerMinutes: 0,
      dailyAlarmEnabled: false,
      dailyAlarmTime: '06:30',
      dailyAlarmMode: 'single_first',
      updatedAt: now,
    },
    {
      id: RIZQ_PEACE_PLAYLIST_ID,
      name: '🌟 واقعه، مزمل، انشراح و ضحی',
      description: 'پلی‌لیست آماده و قابل دانلود دائمی برای برکت رزق، آرامش قلب و گشایش امور (به ترتیب: واقعه، مزمل، انشراح، ضحی)',
      surahNumbers: [56, 73, 94, 93],
      reciterId: 'afasy',
      speed: 1,
      repeatEachSurah: 1,
      gapSeconds: 2,
      endBehavior: 'stop',
      sleepTimerMinutes: 0,
      dailyAlarmEnabled: false,
      dailyAlarmTime: '21:00',
      dailyAlarmMode: 'single_first',
      updatedAt: now,
    },
    {
      id: 'preset_offline_pack',
      name: '⚡ بسته ۱۰۰٪ آفلاین',
      description: 'دعای رجب، صلوات شعبانیه، آیةالکرسی و سوره ضحی — بدون نیاز به اینترنت',
      surahNumbers: [1001, 1006, 1007, 1008, 1002],
      reciterId: 'afasy',
      speed: 1,
      repeatEachSurah: 1,
      gapSeconds: 2,
      endBehavior: 'stop',
      sleepTimerMinutes: 0,
      dailyAlarmEnabled: false,
      dailyAlarmTime: '07:00',
      dailyAlarmMode: 'single_first',
      updatedAt: now,
    },
    {
      id: 'preset_shams_layl_waqiah',
      name: '☀️🌙 شمس، لیل و واقعه',
      description: 'زوج نورانی سوره شمس و لیل همراه با واقعه و نوح (مناسب پخش چرخشی شبانه)',
      surahNumbers: [91, 92, 56, 71, 59],
      reciterId: 'afasy',
      speed: 1.5,
      repeatEachSurah: 1,
      gapSeconds: 2,
      endBehavior: 'stop',
      sleepTimerMinutes: 0,
      dailyAlarmEnabled: false,
      dailyAlarmTime: '21:30',
      dailyAlarmMode: 'nightly_rotate',
      updatedAt: now,
    },
    {
      id: 'preset_night_peace',
      name: '🌙 آرامش شبانگاهی',
      description: 'سوره‌های ملک، الرحمن و واقعه پیش از خواب',
      surahNumbers: [67, 55, 56],
      reciterId: 'afasy',
      speed: 1.5,
      repeatEachSurah: 1,
      gapSeconds: 2,
      endBehavior: 'stop',
      sleepTimerMinutes: 30,
      dailyAlarmEnabled: false,
      dailyAlarmTime: '22:00',
      dailyAlarmMode: 'nightly_rotate',
      updatedAt: now,
    },
    {
      id: 'preset_hajat_khatm',
      name: '✨ ختم حاجت (حشر، نوح، شمس، لیل)',
      description: 'مجموعه سوره‌های مجرب برای حاجات، استغفار و گشایش امور',
      surahNumbers: [59, 71, 91, 92],
      reciterId: 'afasy',
      speed: 1.5,
      repeatEachSurah: 1,
      gapSeconds: 2,
      endBehavior: 'stop',
      sleepTimerMinutes: 0,
      dailyAlarmEnabled: false,
      dailyAlarmTime: '06:45',
      dailyAlarmMode: 'nightly_rotate',
      updatedAt: now,
    },
  ];
}

function sanitizeSurahNumbers(nums: unknown): number[] {
  if (!Array.isArray(nums)) return [];
  const out: number[] = [];
  for (const n of nums) {
    const v = Math.floor(Number(n));
    if (Number.isFinite(v) && v !== 62 && v !== 112 && ((v >= 1 && v <= 114) || OFFLINE_TRACK_BY_ID.has(v))) {
      out.push(v);
    }
  }
  return out;
}

function sanitizePlaylist(raw: Partial<QuranPlaylist>, fallbackIdx: number): QuranPlaylist {
  const speedNum = Number(raw.speed);
  const speed = (VALID_SPEEDS.has(speedNum) ? speedNum : 1) as PlaylistPlaybackSpeed;
  const reciterId = (raw.reciterId && VALID_RECITERS.has(raw.reciterId) ? raw.reciterId : 'afasy') as QuranReciterId;
  const rep = Number(raw.repeatEachSurah);
  const repeatEachSurah: SurahRepeatCount = rep === 2 ? 2 : rep === 3 ? 3 : 1;
  const gap = Number(raw.gapSeconds);
  const gapSeconds: PlaylistGapSeconds = gap === 2 ? 2 : gap === 5 ? 5 : 0;
  const sleep = Number(raw.sleepTimerMinutes);
  const sleepTimerMinutes: PlaylistSleepMinutes =
    sleep === 15 || sleep === 30 || sleep === 45 || sleep === 60 ? sleep : 0;
  const endBehavior: PlaylistEndBehavior = raw.endBehavior === 'repeat_all' ? 'repeat_all' : 'stop';
  const alarmTime =
    typeof raw.dailyAlarmTime === 'string' && /^\d{2}:\d{2}$/.test(raw.dailyAlarmTime)
      ? raw.dailyAlarmTime
      : '06:30';
  const dailyAlarmMode: DailyAlarmScheduleMode =
    raw.dailyAlarmMode === 'nightly_rotate' ? 'nightly_rotate' : 'single_first';

  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : `pl_${Date.now()}_${fallbackIdx}`,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 60) : 'پلی‌لیست جدید',
    description: typeof raw.description === 'string' ? raw.description.trim().slice(0, 140) : undefined,
    surahNumbers: sanitizeSurahNumbers(raw.surahNumbers),
    reciterId,
    speed,
    repeatEachSurah,
    gapSeconds,
    endBehavior,
    sleepTimerMinutes,
    dailyAlarmEnabled: Boolean(raw.dailyAlarmEnabled),
    dailyAlarmTime: alarmTime,
    dailyAlarmMode,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
  };
}

export function loadQuranPlaylists(): QuranPlaylist[] {
  try {
    const raw = localStorage.getItem(QURAN_PLAYLISTS_STORAGE_KEY);
    if (!raw) return createDefaultQuranPlaylists();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return createDefaultQuranPlaylists();
    const list = parsed.map((item, idx) => sanitizePlaylist(item as Partial<QuranPlaylist>, idx));
    const defaults = createDefaultQuranPlaylists();
    const dismissed = getDismissedPresetIds();
    for (const presetId of ['preset_shams_layl_waqiah', 'preset_offline_pack', RIZQ_PEACE_PLAYLIST_ID]) {
      if (!dismissed.has(presetId) && !list.some((p) => p.id === presetId)) {
        const preset = defaults.find((p) => p.id === presetId);
        if (preset) list.splice(1, 0, preset);
      }
    }
    return list;
  } catch {
    return createDefaultQuranPlaylists();
  }
}

export function saveQuranPlaylists(list: QuranPlaylist[]): QuranPlaylist[] {
  const clean = list.length > 0 ? list.map((p, idx) => sanitizePlaylist(p, idx)) : createDefaultQuranPlaylists();
  try {
    localStorage.setItem(QURAN_PLAYLISTS_STORAGE_KEY, JSON.stringify(clean));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(QURAN_PLAYLISTS_CHANGED_EVENT, { detail: clean }));
    }
  } catch {}
  return clean;
}

export function createQuranPlaylist(
  name: string,
  surahNumbers: number[] = [36, 56],
  speed: PlaylistPlaybackSpeed = 2
): QuranPlaylist {
  const current = loadQuranPlaylists();
  const next = sanitizePlaylist(
    {
      id: `pl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: name.trim() || 'پلی‌لیست تلاوت من',
      surahNumbers,
      reciterId: 'afasy',
      speed,
      repeatEachSurah: 1,
      gapSeconds: 2,
      endBehavior: 'stop',
      sleepTimerMinutes: 0,
      dailyAlarmEnabled: false,
      dailyAlarmTime: '06:30',
      dailyAlarmMode: 'single_first',
      updatedAt: new Date().toISOString(),
    },
    current.length
  );
  saveQuranPlaylists([next, ...current]);
  return next;
}

export function updateQuranPlaylist(id: string, patch: Partial<QuranPlaylist>): QuranPlaylist[] {
  const current = loadQuranPlaylists();
  const updated = current.map((pl) =>
    pl.id === id ? sanitizePlaylist({ ...pl, ...patch, id: pl.id, updatedAt: new Date().toISOString() }, 0) : pl
  );
  return saveQuranPlaylists(updated);
}

export function addTrackToFirstPlaylist(trackId: number): { playlistName: string; totalCount: number } {
  const list = loadQuranPlaylists();
  const target = list[0];
  if (!target) {
    const created = createQuranPlaylist('پلی‌لیست من', [trackId], 1);
    return { playlistName: created.name, totalCount: created.surahNumbers.length };
  }
  const nextNums = [...target.surahNumbers, trackId];
  updateQuranPlaylist(target.id, { surahNumbers: nextNums });
  return { playlistName: target.name, totalCount: nextNums.length };
}

export function deleteQuranPlaylist(id: string): QuranPlaylist[] {
  markPresetDismissed(id);
  const remaining = loadQuranPlaylists().filter((pl) => pl.id !== id);
  return saveQuranPlaylists(remaining);
}

export function moveSurahInList(surahNumbers: number[], fromIdx: number, toIdx: number): number[] {
  if (fromIdx < 0 || fromIdx >= surahNumbers.length || toIdx < 0 || toIdx >= surahNumbers.length || fromIdx === toIdx) {
    return [...surahNumbers];
  }
  const copy = [...surahNumbers];
  const [item] = copy.splice(fromIdx, 1);
  copy.splice(toIdx, 0, item);
  return copy;
}

export function getReciterSurahUrls(reciterId: QuranReciterId, surahNumber: number): string[] {
  const offlineItem = OFFLINE_TRACK_BY_ID.get(Math.floor(surahNumber));
  if (offlineItem) {
    return offlineItem.fallbackUrl ? [offlineItem.audioUrl, offlineItem.fallbackUrl] : [offlineItem.audioUrl];
  }
  const safeNum = Math.max(1, Math.min(114, Math.floor(surahNumber)));
  const pad3 = String(safeNum).padStart(3, '0');
  const reciter = QURAN_RECITERS.find((r) => r.id === reciterId) ?? QURAN_RECITERS[0];
  return reciter.buildUrls(pad3);
}

export const PLAYLIST_NATIVE_ALARM_ID_BASE = 86500;
export const PLAYLIST_NATIVE_ALARM_ID_SPAN = 100; // 86500..86599

export function getPlaylistNativeAlarmId(playlistId: string): number {
  const presets: Record<string, number> = {
    preset_morning_routine: 86500,
    preset_offline_pack: 86501,
    preset_shams_layl_waqiah: 86502,
    preset_night_peace: 86503,
    preset_short_morning: 86504,
    preset_rizq_peace_pack: 86505,
  };
  if (playlistId in presets) return presets[playlistId];
  let hash = 0;
  for (let i = 0; i < playlistId.length; i++) {
    hash = (hash * 31 + playlistId.charCodeAt(i)) >>> 0;
  }
  return PLAYLIST_NATIVE_ALARM_ID_BASE + 10 + (hash % (PLAYLIST_NATIVE_ALARM_ID_SPAN - 10));
}

export function buildNativeRotationQueue(playlist: QuranPlaylist): NativeRotationQueueItem[] {
  return playlist.surahNumbers.map((trackId, idx) => {
    const off = getOfflinePlaylistTrack(trackId);
    const info = getPlaylistTrackLabel(trackId);
    const urls = getReciterSurahUrls(playlist.reciterId, trackId);
    const adhanId = off ? off.adhanId : `full_surah_${String(trackId).padStart(3, '0')}`;
    return {
      trackId,
      title: `🌙 ${playlist.name} · نوبت ${idx + 1}`,
      body: `${info.titleFa} · سرعت ${playlist.speed}x`,
      adhanId,
      audioUrl: off ? off.audioUrl : urls[0],
      fallbackUrl: off ? off.fallbackUrl : urls[1],
    };
  });
}

export function estimatePlaylistDurationMinutes(
  surahNumbers: number[],
  speed: PlaylistPlaybackSpeed,
  repeatEachSurah: SurahRepeatCount = 1,
  gapSeconds: PlaylistGapSeconds = 0
): number {
  if (surahNumbers.length === 0) return 0;
  let baseSeconds = 0;
  for (const num of surahNumbers) {
    const off = OFFLINE_TRACK_BY_ID.get(num);
    if (off) {
      baseSeconds += off.durationSec * repeatEachSurah;
    } else {
      const meta = ALL_114_SURAHS.find((s) => s.number === num);
      const ayahs = meta ? meta.ayahCount : 20;
      baseSeconds += Math.max(22, ayahs * 7.2) * repeatEachSurah;
    }
  }
  const scaledAudioSec = baseSeconds / Math.max(0.5, speed);
  const totalGapsSec = Math.max(0, surahNumbers.length * repeatEachSurah - 1) * gapSeconds;
  return Math.max(1, Math.round((scaledAudioSec + totalGapsSec) / 60));
}

export function computeNextPlaybackStep(
  state: PlaylistStepInput,
  playlist: Pick<QuranPlaylist, 'surahNumbers' | 'repeatEachSurah' | 'endBehavior'>
): PlaylistStepResult {
  const len = playlist.surahNumbers.length;
  if (len === 0) return { action: 'stop' };
  const safeTrack = Math.max(0, Math.min(len - 1, state.trackIndex));
  const maxRepeat = Math.max(1, playlist.repeatEachSurah || 1);
  if (state.repeatIndex < maxRepeat) {
    return { action: 'play', trackIndex: safeTrack, repeatIndex: state.repeatIndex + 1 };
  }
  if (safeTrack + 1 < len) {
    return { action: 'play', trackIndex: safeTrack + 1, repeatIndex: 1 };
  }
  if (playlist.endBehavior === 'repeat_all') {
    return { action: 'play', trackIndex: 0, repeatIndex: 1 };
  }
  return { action: 'stop' };
}