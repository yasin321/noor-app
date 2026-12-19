import { Capacitor } from '@capacitor/core';
import { downloadAudioToVault, getOfflineAudioPath, getOfflineAudioPlayableUrl, getWebCachedBlobUrl } from './offlineMediaVault';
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
  surah_jumuah: 62,
  post_jumuah: 62,
  post_surah_jumuah: 62,
  jumuah: 62,
  surah_saffat: 37,
  post_saffat: 37,
  post_surah_saffat: 37,
  saffat: 37,
  surah_nuh: 71,
  post_surah_nuh: 71,
  nuh: 71,
  surah_hashr: 59,
  post_surah_hashr: 59,
  hashr: 59,
  surah_shams: 91,
  post_surah_shams: 91,
  shams: 91,
  surah_layl: 92,
  post_surah_layl: 92,
  layl: 92,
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
    return Boolean(
      saved[track.audioAdhanId] ||
        saved[track.id] ||
        getOfflineAudioPath(track.audioAdhanId) ||
        getOfflineAudioPath(track.id)
    );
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
    const urls: string[] = [];
    const nativePlayable =
      getOfflineAudioPlayableUrl(track.audioAdhanId) || getOfflineAudioPlayableUrl(track.id);
    if (nativePlayable) urls.push(nativePlayable);
    const blob = hydratedRemoteBlobs.get(file);
    if (blob && !urls.includes(blob)) urls.push(blob);
    if (!urls.includes(file)) urls.push(file);
    return urls;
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

  const trackKey = track.audioAdhanId || track.id;
  try {
    const res = await downloadAudioToVault(trackKey, file, '');
    if (!res.ok) {
      return { ok: false };
    }
    if (!Capacitor.isNativePlatform()) {
      try {
        const blobUrl = await getWebCachedBlobUrl(res.path || file);
        if (blobUrl) hydratedRemoteBlobs.set(file, blobUrl);
      } catch {}
    }
    markRemoteTrackSaved(trackKey, file);
    return { ok: true };
  } catch {
    return { ok: false };
  }
}