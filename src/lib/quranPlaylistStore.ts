import { ALL_114_SURAHS } from '@/lib/quranCatalog';

export const QURAN_PLAYLISTS_STORAGE_KEY = 'noor_quran_playlists_v1';
export const QURAN_PLAYLISTS_CHANGED_EVENT = 'noor-quran-playlists-changed';

export type QuranReciterId = 'parhizgar' | 'afasy' | 'abdulbasit' | 'minshawi' | 'husary';
export type PlaylistPlaybackSpeed = 0.75 | 1 | 1.25 | 1.5 | 1.75 | 2;
export type PlaylistEndBehavior = 'stop' | 'repeat_all';
export type SurahRepeatCount = 1 | 2 | 3;
export type PlaylistGapSeconds = 0 | 2 | 5;
export type PlaylistSleepMinutes = 0 | 15 | 30 | 45 | 60;

export interface QuranReciterOption {
  id: QuranReciterId;
  nameFa: string;
  styleFa: string;
  buildUrls: (pad3: string) => string[];
}

export const QURAN_RECITERS: QuranReciterOption[] = [
  {
    id: 'parhizgar',
    nameFa: 'استاد شهریار پرهیزگار',
    styleFa: 'ترتیل دلنشین ایرانی',
    buildUrls: (p) => [
      `https://download.quranicaudio.com/quran/shahriar_parhizgar/${p}.mp3`,
      `https://server8.mp3quran.net/afs/${p}.mp3`,
    ],
  },
  {
    id: 'afasy',
    nameFa: 'شیخ مشاری العفاسی',
    styleFa: 'ترتیل شفاف و پرطنین',
    buildUrls: (p) => [
      `https://server8.mp3quran.net/afs/${p}.mp3`,
      `https://download.quranicaudio.com/quran/mishaari_raashid_al_3afaasee/${p}.mp3`,
    ],
  },
  {
    id: 'abdulbasit',
    nameFa: 'استاد عبدالباسط (مرتل)',
    styleFa: 'ترتیل کلاسیک مصری',
    buildUrls: (p) => [
      `https://server7.mp3quran.net/basit/${p}.mp3`,
      `https://server8.mp3quran.net/afs/${p}.mp3`,
    ],
  },
  {
    id: 'minshawi',
    nameFa: 'استاد محمدصدیق منشاوی',
    styleFa: 'ترتیل خاشع و آرامش‌بخش',
    buildUrls: (p) => [
      `https://server10.mp3quran.net/minsh/${p}.mp3`,
      `https://server8.mp3quran.net/afs/${p}.mp3`,
    ],
  },
  {
    id: 'husary',
    nameFa: 'استاد محمود خلیل الحصری',
    styleFa: 'ترتیل دقیق و آموزشی',
    buildUrls: (p) => [
      `https://server13.mp3quran.net/husr/${p}.mp3`,
      `https://server8.mp3quran.net/afs/${p}.mp3`,
    ],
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
  updatedAt: string;
}

export interface PlaylistStepInput {
  trackIndex: number;
  repeatIndex: number; // 1-based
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
      surahNumbers: [36, 56, 51, 97, 112],
      reciterId: 'parhizgar',
      speed: 2,
      repeatEachSurah: 1,
      gapSeconds: 2,
      endBehavior: 'stop',
      sleepTimerMinutes: 0,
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
      updatedAt: now,
    },
    {
      id: 'preset_short_morning',
      name: '✨ سوره‌های کوتاه صبح',
      description: 'تلاوت سریع و مختصر برای مسیر کار یا بعد از نماز صبح',
      surahNumbers: [1, 94, 97, 112, 113, 114],
      reciterId: 'parhizgar',
      speed: 1.25,
      repeatEachSurah: 1,
      gapSeconds: 0,
      endBehavior: 'stop',
      sleepTimerMinutes: 0,
      updatedAt: now,
    },
  ];
}

function sanitizeSurahNumbers(nums: unknown): number[] {
  if (!Array.isArray(nums)) return [];
  const out: number[] = [];
  for (const n of nums) {
    const v = Math.floor(Number(n));
    if (Number.isFinite(v) && v >= 1 && v <= 114) {
      out.push(v);
    }
  }
  return out;
}

function sanitizePlaylist(raw: Partial<QuranPlaylist>, fallbackIdx: number): QuranPlaylist {
  const speedNum = Number(raw.speed);
  const speed = (VALID_SPEEDS.has(speedNum) ? speedNum : 1) as PlaylistPlaybackSpeed;
  const reciterId = (raw.reciterId && VALID_RECITERS.has(raw.reciterId) ? raw.reciterId : 'parhizgar') as QuranReciterId;
  const rep = Number(raw.repeatEachSurah);
  const repeatEachSurah: SurahRepeatCount = rep === 2 ? 2 : rep === 3 ? 3 : 1;
  const gap = Number(raw.gapSeconds);
  const gapSeconds: PlaylistGapSeconds = gap === 2 ? 2 : gap === 5 ? 5 : 0;
  const sleep = Number(raw.sleepTimerMinutes);
  const sleepTimerMinutes: PlaylistSleepMinutes =
    sleep === 15 || sleep === 30 || sleep === 45 || sleep === 60 ? sleep : 0;
  const endBehavior: PlaylistEndBehavior = raw.endBehavior === 'repeat_all' ? 'repeat_all' : 'stop';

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
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
  };
}

export function loadQuranPlaylists(): QuranPlaylist[] {
  try {
    const raw = localStorage.getItem(QURAN_PLAYLISTS_STORAGE_KEY);
    if (!raw) return createDefaultQuranPlaylists();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return createDefaultQuranPlaylists();
    return parsed.map((item, idx) => sanitizePlaylist(item as Partial<QuranPlaylist>, idx));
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
      reciterId: 'parhizgar',
      speed,
      repeatEachSurah: 1,
      gapSeconds: 2,
      endBehavior: 'stop',
      sleepTimerMinutes: 0,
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

export function deleteQuranPlaylist(id: string): QuranPlaylist[] {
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
  const safeNum = Math.max(1, Math.min(114, Math.floor(surahNumber)));
  const pad3 = String(safeNum).padStart(3, '0');
  const reciter = QURAN_RECITERS.find((r) => r.id === reciterId) ?? QURAN_RECITERS[0];
  return reciter.buildUrls(pad3);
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
    const meta = ALL_114_SURAHS.find((s) => s.number === num);
    const ayahs = meta ? meta.ayahCount : 20;
    // Average tartil pace ~7.2 sec per ayah at 1x
    baseSeconds += Math.max(22, ayahs * 7.2) * repeatEachSurah;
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