import { adhans, getAllAdhans, getDownloadedAdhanIds, type Adhan } from '@/lib/adhans';
import { isMourningOccasionDay } from '@/data/shiaIranCalendarData';

export const AUDIO_ROTATION_STORAGE_KEY = 'noor_audio_rotation_v1';
export const AUDIO_ROTATION_CHANGED_EVENT = 'noor-audio-rotation-changed';
export const AUTO_ROTATE_ID = 'auto_rotate';

export type RotationInterval = 'every_prayer' | 'daily' | 'every_3_days' | 'weekly';
export type RotationChannel = 'adhan' | 'pre_adhan' | 'post_adhan';

export interface ChannelRotationConfig {
  enabled: boolean;
  interval: RotationInterval;
  anchorDayEpoch: number;
  cycleSalt: number;
  lastResolvedId?: string;
  historyIds: string[];
}

export interface AudioRotationSettings {
  version: 1;
  updatedAt: number;
  adhan: ChannelRotationConfig;
  pre_adhan: ChannelRotationConfig;
  post_adhan: ChannelRotationConfig;
}

export const ROTATION_INTERVAL_OPTIONS: {
  id: RotationInterval;
  labelFa: string;
  shortFa: string;
  labelEn: string;
}[] = [
  { id: 'every_prayer', labelFa: 'هر اذان', shortFa: 'هر اذان', labelEn: 'Every Prayer' },
  { id: 'daily', labelFa: 'روزانه', shortFa: 'روزانه', labelEn: 'Daily' },
  { id: 'every_3_days', labelFa: 'هر ۳ روز', shortFa: 'هر ۳ روز', labelEn: 'Every 3 Days' },
  { id: 'weekly', labelFa: 'هفتگی', shortFa: 'هفتگی', labelEn: 'Weekly' },
];

const PRAYER_SLOT_INDEX: Record<string, number> = {
  fajr: 0,
  dhuhr: 1,
  asr: 2,
  maghrib: 3,
  isha: 4,
};

const CHANNEL_SALT: Record<RotationChannel, number> = {
  adhan: 1307,
  pre_adhan: 4919,
  post_adhan: 8171,
};

export function getLocalDayEpoch(date: Date = new Date()): number {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
}

function makeDefaultChannel(dayEpoch: number): ChannelRotationConfig {
  return {
    enabled: false,
    interval: 'every_3_days',
    anchorDayEpoch: dayEpoch,
    cycleSalt: 1,
    historyIds: [],
  };
}

export function getDefaultRotationSettings(now: Date = new Date()): AudioRotationSettings {
  const today = getLocalDayEpoch(now);
  return {
    version: 1,
    updatedAt: now.getTime(),
    adhan: makeDefaultChannel(today),
    pre_adhan: makeDefaultChannel(today),
    post_adhan: makeDefaultChannel(today),
  };
}

function sanitizeChannel(raw: unknown, fallbackDay: number): ChannelRotationConfig {
  const def = makeDefaultChannel(fallbackDay);
  if (!raw || typeof raw !== 'object') return def;
  const obj = raw as Partial<ChannelRotationConfig>;
  const validInterval: RotationInterval =
    obj.interval === 'every_prayer' ||
    obj.interval === 'daily' ||
    obj.interval === 'every_3_days' ||
    obj.interval === 'weekly'
      ? obj.interval
      : def.interval;
  return {
    enabled: Boolean(obj.enabled),
    interval: validInterval,
    anchorDayEpoch:
      typeof obj.anchorDayEpoch === 'number' && Number.isFinite(obj.anchorDayEpoch)
        ? Math.floor(obj.anchorDayEpoch)
        : def.anchorDayEpoch,
    cycleSalt:
      typeof obj.cycleSalt === 'number' && Number.isFinite(obj.cycleSalt)
        ? Math.max(1, Math.floor(obj.cycleSalt))
        : 1,
    lastResolvedId: typeof obj.lastResolvedId === 'string' ? obj.lastResolvedId : undefined,
    historyIds: Array.isArray(obj.historyIds)
      ? obj.historyIds.filter((x): x is string => typeof x === 'string').slice(-12)
      : [],
  };
}

export function loadAudioRotationSettings(): AudioRotationSettings {
  const fallback = getDefaultRotationSettings();
  try {
    const raw = localStorage.getItem(AUDIO_ROTATION_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<AudioRotationSettings>;
    if (!parsed || typeof parsed !== 'object') return fallback;
    const today = getLocalDayEpoch();
    return {
      version: 1,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
      adhan: sanitizeChannel(parsed.adhan, today),
      pre_adhan: sanitizeChannel(parsed.pre_adhan, today),
      post_adhan: sanitizeChannel(parsed.post_adhan, today),
    };
  } catch {
    return fallback;
  }
}

export function saveAudioRotationSettings(next: AudioRotationSettings): AudioRotationSettings {
  const normalized: AudioRotationSettings = {
    version: 1,
    updatedAt: Date.now(),
    adhan: sanitizeChannel(next.adhan, getLocalDayEpoch()),
    pre_adhan: sanitizeChannel(next.pre_adhan, getLocalDayEpoch()),
    post_adhan: sanitizeChannel(next.post_adhan, getLocalDayEpoch()),
  };
  try {
    localStorage.setItem(AUDIO_ROTATION_STORAGE_KEY, JSON.stringify(normalized));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(AUDIO_ROTATION_CHANGED_EVENT, { detail: normalized }));
    }
  } catch {}
  return normalized;
}

export function updateChannelRotation(
  channel: RotationChannel,
  patch: Partial<ChannelRotationConfig>
): AudioRotationSettings {
  const current = loadAudioRotationSettings();
  const prevCh = current[channel];
  const nextAnchor =
    patch.anchorDayEpoch !== undefined
      ? patch.anchorDayEpoch
      : patch.enabled === true && !prevCh.enabled
      ? getLocalDayEpoch()
      : prevCh.anchorDayEpoch;
  const updated: AudioRotationSettings = {
    ...current,
    [channel]: {
      ...prevCh,
      ...patch,
      anchorDayEpoch: nextAnchor,
    },
  };
  return saveAudioRotationSettings(updated);
}

// Mulberry32 pure deterministic PRNG for stable cross-device & multi-day schedules
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildPermutedCycle(ids: string[], seed: number): string[] {
  const arr = [...ids];
  const rand = mulberry32(seed);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function computeRotationStepIndex(
  cfg: ChannelRotationConfig,
  targetDate: Date = new Date(),
  prayerKey: string = 'dhuhr'
): number {
  const dayEpoch = getLocalDayEpoch(targetDate);
  const deltaDays = Math.max(0, dayEpoch - cfg.anchorDayEpoch);
  switch (cfg.interval) {
    case 'every_prayer': {
      const slotIdx = PRAYER_SLOT_INDEX[prayerKey] ?? 0;
      return deltaDays * 5 + slotIdx;
    }
    case 'daily':
      return deltaDays;
    case 'every_3_days':
      return Math.floor(deltaDays / 3);
    case 'weekly':
      return Math.floor(deltaDays / 7);
    default:
      return Math.floor(deltaDays / 3);
  }
}

const JOYOUS_ONLY_AUDIO_IDS = new Set<string>([
  'chant_rabbana_salli',
  'pre_madh_ali_farooq',
  'pre_madh_ali_heydar',
  'pre_madh_abbas_bavafa',
]);

export function filterPoolForReligiousOccasion<T extends { id: string }>(
  pool: T[],
  targetDate: Date = new Date()
): T[] {
  if (!pool || pool.length <= 1) return pool;
  if (!isMourningOccasionDay(targetDate)) return pool;
  const filtered = pool.filter((item) => !JOYOUS_ONLY_AUDIO_IDS.has(item.id));
  return filtered.length > 0 ? filtered : pool;
}

export function pickFromDynamicPool<T extends { id: string }>(
  channel: RotationChannel,
  pool: T[],
  cfg: ChannelRotationConfig,
  targetDate: Date = new Date(),
  prayerKey: string = 'dhuhr'
): T | null {
  if (!pool || pool.length === 0) return null;
  const activePool =
    channel === 'pre_adhan' || channel === 'post_adhan'
      ? filterPoolForReligiousOccasion(pool, targetDate)
      : pool;
  if (activePool.length === 1) return activePool[0];

  // Normalize stable base order by ID so dynamic additions/OTA syncs remain predictable
  const orderedIds = Array.from(new Set(activePool.map((item) => item.id))).sort();
  const len = orderedIds.length;
  const step = computeRotationStepIndex(cfg, targetDate, prayerKey);
  const round = Math.floor(step / len);
  const pos = step % len;

  const baseSeed = cfg.cycleSalt * 104729 + CHANNEL_SALT[channel] + cfg.anchorDayEpoch * 31;
  const currentCycle = buildPermutedCycle(orderedIds, baseSeed + round * 7919);

  // Anti-repeat guard at cycle boundary: never play the same item twice in a row
  if (round > 0 && len > 1) {
    const prevCycle = buildPermutedCycle(orderedIds, baseSeed + (round - 1) * 7919);
    const prevLast = prevCycle[len - 1];
    if (currentCycle[0] === prevLast) {
      const swap = currentCycle[0];
      currentCycle[0] = currentCycle[1];
      currentCycle[1] = swap;
    }
  }

  const chosenId = currentCycle[pos];
  return activePool.find((item) => item.id === chosenId) ?? activePool[0];
}

// Offline-safe dynamic Adhan pool: automatically includes all bundled + downloaded + OTA-downloaded adhans
export function getOfflineReadyAdhanPool(): Adhan[] {
  const downloaded = new Set(getDownloadedAdhanIds());
  const eligible = getAllAdhans().filter((a) => Boolean(a.bundledOffline) || downloaded.has(a.id));
  return eligible.length > 0 ? eligible : adhans;
}

export function resolveEffectiveAdhanForOccurrence(
  prayerKey: string = 'dhuhr',
  targetDate: Date = new Date(),
  manualFallbackId?: string
): Adhan {
  const settings = loadAudioRotationSettings();
  const all = getAllAdhans();
  if (settings.adhan.enabled) {
    const pool = getOfflineReadyAdhanPool();
    const picked = pickFromDynamicPool('adhan', pool, settings.adhan, targetDate, prayerKey);
    if (picked) return picked;
  }
  const fallbackId =
    manualFallbackId ||
    (typeof localStorage !== 'undefined' ? localStorage.getItem('noor_guest_adhan_id') : null) ||
    'ahlolbait_21';
  return all.find((a) => a.id === fallbackId) ?? adhans[0];
}

export function advanceChannelRotationNow<T extends { id: string }>(
  channel: RotationChannel,
  pool: T[],
  prayerKey: string = 'dhuhr'
): { settings: AudioRotationSettings; activeItem: T | null } {
  const now = new Date();
  const current = loadAudioRotationSettings();
  const ch = current[channel];
  const prevItem = pickFromDynamicPool(channel, pool, ch, now, prayerKey);

  let nextSalt = ch.cycleSalt + 1;
  let nextItem = prevItem;
  const todayEpoch = getLocalDayEpoch(now);

  if (pool.length > 1) {
    for (let attempt = 0; attempt < 8; attempt++) {
      const candidateCfg: ChannelRotationConfig = {
        ...ch,
        enabled: true,
        anchorDayEpoch: todayEpoch,
        cycleSalt: nextSalt + attempt,
      };
      const candidate = pickFromDynamicPool(channel, pool, candidateCfg, now, prayerKey);
      if (candidate && candidate.id !== prevItem?.id) {
        nextSalt = candidateCfg.cycleSalt;
        nextItem = candidate;
        break;
      }
    }
  }

  const nextHistory = prevItem
    ? [...ch.historyIds.filter((id) => id !== prevItem.id), prevItem.id].slice(-12)
    : ch.historyIds;

  const updated = updateChannelRotation(channel, {
    enabled: true,
    anchorDayEpoch: todayEpoch,
    cycleSalt: nextSalt,
    lastResolvedId: nextItem?.id,
    historyIds: nextHistory,
  });

  return { settings: updated, activeItem: nextItem };
}

export function getIntervalLabelFa(interval: RotationInterval): string {
  return ROTATION_INTERVAL_OPTIONS.find((o) => o.id === interval)?.labelFa ?? 'هر ۳ روز';
}

export function getNextSwapLabelFa(cfg: ChannelRotationConfig, now: Date = new Date()): string {
  if (cfg.interval === 'every_prayer') return 'تعویض خودکار در اذان بعدی';
  const periodDays = cfg.interval === 'daily' ? 1 : cfg.interval === 'weekly' ? 7 : 3;
  const delta = Math.max(0, getLocalDayEpoch(now) - cfg.anchorDayEpoch);
  const rem = periodDays - (delta % periodDays);
  if (rem <= 1) return 'تعویض بعدی: فردا';
  const faRem = String(rem).replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
  return `تعویض بعدی: ${faRem} روز دیگر`;
}