import { getReciterSurahUrls } from './quranPlaylistStore';
import {
  SURAH_VAULT_UPDATED_EVENT,
  downloadSurahToDeviceVault,
  getSavedSurahPlayableUrl,
  getSurahVaultAssetId,
  isSurahSavedOnDevice,
} from './surahOfflineVault';

export interface TawashihTrackMediaRef {
  id: string;
  audioFile: string;
  audioAdhanId: string;
  surahNumber?: number;
}

const REMOTE_TRACK_CACHE_NAME = 'noor-tawashih-remote-v1';
const REMOTE_TRACK_SAVED_KEY = 'noor_tawashih_remote_saved_v1';

const NAMED_POST_SURAH_MAP: Record<string, number> = {
  surah_waqiah: 56,
  post_waqiah: 56,
  post_surah_waqiah: 56,
  waqiah: 56,
  surah_yasin: 36,
  post_yasin: 36,
  post_surah_yasin: 36,
  yasin: 36,
  surah_rahman: 55,
  post_rahman: 55,
  post_surah_rahman: 55,
  rahman: 55,
  surah_mulk: 67,
  post_mulk: 67,
  post_surah_mulk: 67,
  mulk: 67,
  surah_dhariyat: 51,
  post_dhariyat: 51,
  post_surah_dhariyat: 51,
  dhariyat: 51,
};

const hydratedRemoteBlobs = new Map<string, string>();

export function buildFullSurahCdnUrl(surahNumber: number): string {
  return `https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy/${surahNumber}.mp3`;
}

export function getTrackSurahNumber(track: Pick<TawashihTrackMediaRef, 'id' | 'audioAdhanId' | 'surahNumber'>): number | null {
  if (typeof track.surahNumber === 'number' && track.surahNumber >= 1 && track.surahNumber <= 114) {
    return track.surahNumber;
  }
  const keys = [track.id, track.audioAdhanId]
    .filter(Boolean)
    .map((k) => String(k).trim().toLowerCase());

  for (const k of keys) {
    if (NAMED_POST_SURAH_MAP[k]) return NAMED_POST_SURAH_MAP[k];
    const m = k.match(/^(?:full_)?surah_(\d{1,3})$/);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n >= 1 && n <= 114) return n;
    }
  }
  return null;
}

export function isTrackOnDemandMedia(track: TawashihTrackMediaRef): boolean {
  if (getTrackSurahNumber(track) !== null) return true;
  const file = (track.audioFile || '').trim();
  return file.startsWith('http://') || file.startsWith('https://');
}

function loadSavedRemoteTrackMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(REMOTE_TRACK_SAVED_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function markRemoteTrackSaved(trackKey: string, url: string) {
  try {
    const current = loadSavedRemoteTrackMap();
    current[trackKey] = url;
    localStorage.setItem(REMOTE_TRACK_SAVED_KEY, JSON.stringify(current));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(SURAH_VAULT_UPDATED_EVENT));
    }
  } catch {}
}

export function isTrackSavedOffline(track: TawashihTrackMediaRef): boolean {
  const surahNum = getTrackSurahNumber(track);
  if (surahNum !== null) {
    return isSurahSavedOnDevice(surahNum);
  }
  const file = (track.audioFile || '').trim();
  if (file.startsWith('http://') || file.startsWith('https://')) {
    const saved = loadSavedRemoteTrackMap();
    return Boolean(saved[track.audioAdhanId] || saved[track.id]);
  }
  return true;
}

export function resolvePostTrackKeyNativeMedia(trackKey: string): { adhanId: string; audioUrl?: string } {
  const surahNum = getTrackSurahNumber({ id: trackKey, audioAdhanId: trackKey });
  if (surahNum !== null) {
    return {
      adhanId: getSurahVaultAssetId(surahNum),
      audioUrl: buildFullSurahCdnUrl(surahNum),
    };
  }
  return { adhanId: trackKey };
}

export function resolveTawashihNativeAlarmMedia(track: TawashihTrackMediaRef): { adhanId: string; audioUrl: string } {
  const surahNum = getTrackSurahNumber(track);
  if (surahNum !== null) {
    return {
      adhanId: getSurahVaultAssetId(surahNum),
      audioUrl: buildFullSurahCdnUrl(surahNum),
    };
  }
  return {
    adhanId: track.audioAdhanId,
    audioUrl: track.audioFile,
  };
}

export function resolveTawashihPreviewUrls(track: TawashihTrackMediaRef): string[] {
  const surahNum = getTrackSurahNumber(track);
  if (surahNum !== null) {
    const urls: string[] = [];
    const localSaved = getSavedSurahPlayableUrl(surahNum);
    if (localSaved) urls.push(localSaved);
    for (const u of getReciterSurahUrls('afasy', surahNum)) {
      if (u && !urls.includes(u)) urls.push(u);
    }
    if (track.audioFile && !urls.includes(track.audioFile)) {
      urls.push(track.audioFile);
    }
    return urls;
  }

  const file = (track.audioFile || '').trim();
  if (file.startsWith('http://') || file.startsWith('https://')) {
    const blob = hydratedRemoteBlobs.get(file);
    return blob ? [blob, file] : [file];
  }
  return [file];
}

export async function saveTrackToPermanentVault(
  track: TawashihTrackMediaRef
): Promise<{ ok: boolean; alreadyBundled?: boolean }> {
  const surahNum = getTrackSurahNumber(track);
  if (surahNum !== null) {
    const res = await downloadSurahToDeviceVault(surahNum, 'afasy');
    return { ok: Boolean(res?.ok) };
  }

  const file = (track.audioFile || '').trim();
  if (!file.startsWith('http://') && !file.startsWith('https://')) {
    return { ok: true, alreadyBundled: true };
  }

  try {
    if (typeof caches !== 'undefined') {
      const cache = await caches.open(REMOTE_TRACK_CACHE_NAME);
      const existing = await cache.match(file);
      if (!existing) {
        const resp = await fetch(file);
        if (!resp.ok) return { ok: false };
        const blob = await resp.clone().blob();
        if (blob.size < 4096) return { ok: false };
        await cache.put(file, resp);
        if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
          hydratedRemoteBlobs.set(file, URL.createObjectURL(blob));
        }
      }
      markRemoteTrackSaved(track.audioAdhanId || track.id, file);
      return { ok: true };
    }
    const resp = await fetch(file, { method: 'HEAD' });
    if (resp.ok) {
      markRemoteTrackSaved(track.audioAdhanId || track.id, file);
      return { ok: true };
    }
    return { ok: false };
  } catch {
    return { ok: false };
  }
}