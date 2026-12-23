import { Capacitor } from '@capacitor/core';
import {
  downloadAudioToVault,
  getOfflineAudioPath,
  getOfflineAudioPathsMap,
  getOfflineAudioPlayableUrl,
  getWebCachedBlobUrl,
  syncOfflineAudioVault,
  OFFLINE_MEDIA_UPDATED_EVENT,
} from '@/lib/offlineMediaVault';
import {
  CURATED_PLAYLIST_SURAH_NUMBERS,
  getReciterSurahUrls,
  type QuranReciterId,
} from '@/lib/quranPlaylistStore';

export const SURAH_VAULT_UPDATED_EVENT = OFFLINE_MEDIA_UPDATED_EVENT;
const AYAH_CACHE_NAME = 'noor-ayah-audio-cache-v1';

// In-memory hydrated blob URLs for Web/PWA so playback starts synchronously inside click handler
const hydratedSurahWebBlobs = new Map<number, string>();
const hydratedAyahWebBlobs = new Map<string, string>();
const inFlightSurahSaves = new Map<number, Promise<{ ok: boolean; error?: string }>>();

export function getSurahVaultAssetId(surahNumber: number): string {
  const pad3 = String(Math.max(1, Math.min(114, Math.floor(surahNumber)))).padStart(3, '0');
  return `full_surah_${pad3}`;
}

export function isSurahSavedOnDevice(surahNumber: number): boolean {
  const assetId = getSurahVaultAssetId(surahNumber);
  return Boolean(getOfflineAudioPath(assetId));
}

export function getSavedCuratedSurahNumbers(): number[] {
  return CURATED_PLAYLIST_SURAH_NUMBERS.filter((n) => isSurahSavedOnDevice(n));
}

export function getAllSavedSurahNumbers(): number[] {
  const map = getOfflineAudioPathsMap();
  const saved = new Set<number>();
  for (const key of Object.keys(map)) {
    const match = /^full_surah_(\d{3})$/.exec(key);
    if (match) {
      const n = Number(match[1]);
      if (n >= 1 && n <= 114) saved.add(n);
    }
  }
  return Array.from(saved).sort((a, b) => a - b);
}

/**
 * Synchronous playable URL lookup (preserves Android WebView / iOS Safari user gesture unlock).
 * - On Native Android: returns Capacitor.convertFileSrc(<filesDir>/adhans/full_surah_XXX.mp3) -> 0ms offline play.
 * - On Web: returns hydrated blob: URL if cached in CacheStorage.
 */
export function getSavedSurahPlayableUrl(surahNumber: number): string | null {
  const assetId = getSurahVaultAssetId(surahNumber);
  if (Capacitor.isNativePlatform()) {
    return getOfflineAudioPlayableUrl(assetId);
  }
  const blobUrl = hydratedSurahWebBlobs.get(surahNumber);
  if (blobUrl) return blobUrl;
  return null;
}

export async function syncSurahOfflineVault(): Promise<number[]> {
  await syncOfflineAudioVault();
  if (!Capacitor.isNativePlatform()) {
    const allToHydrate = Array.from(
      new Set<number>([...CURATED_PLAYLIST_SURAH_NUMBERS, ...getAllSavedSurahNumbers()])
    );
    await Promise.all(
      allToHydrate.map(async (num) => {
        if (hydratedSurahWebBlobs.has(num)) return;
        const storedUrl = getOfflineAudioPath(getSurahVaultAssetId(num));
        if (!storedUrl) return;
        const blob = await getWebCachedBlobUrl(storedUrl);
        if (blob) hydratedSurahWebBlobs.set(num, blob);
      })
    );
  }
  return getSavedCuratedSurahNumbers();
}

export async function downloadSurahToDeviceVault(
  surahNumber: number,
  reciterId: QuranReciterId = 'afasy'
): Promise<{ ok: boolean; error?: string }> {
  const cleanNum = Math.max(1, Math.min(114, Math.floor(surahNumber)));
  if (isSurahSavedOnDevice(cleanNum)) {
    if (!Capacitor.isNativePlatform() && !hydratedSurahWebBlobs.has(cleanNum)) {
      const stored = getOfflineAudioPath(getSurahVaultAssetId(cleanNum));
      if (stored) {
        const blob = await getWebCachedBlobUrl(stored);
        if (blob) hydratedSurahWebBlobs.set(cleanNum, blob);
      }
    }
    return { ok: true };
  }

  const existing = inFlightSurahSaves.get(cleanNum);
  if (existing) return existing;

  const assetId = getSurahVaultAssetId(cleanNum);
  const urls = getReciterSurahUrls(reciterId, cleanNum);
  const primary = urls[0] || '';
  const fallback = urls[1] || urls[2] || '';

  const promise = (async (): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await downloadAudioToVault(assetId, primary, fallback);
      if (res.ok && !Capacitor.isNativePlatform()) {
        const blob = await getWebCachedBlobUrl(res.path || primary);
        if (blob) hydratedSurahWebBlobs.set(cleanNum, blob);
      }
      return { ok: res.ok, error: res.error };
    } catch {
      return { ok: false, error: 'ذخیره‌سازی صوت روی گوشی انجام نشد.' };
    } finally {
      inFlightSurahSaves.delete(cleanNum);
    }
  })();

  inFlightSurahSaves.set(cleanNum, promise);
  return promise;
}

export async function downloadPlaylistSurahsToVault(
  surahNumbers: number[],
  reciterId: QuranReciterId = 'afasy',
  onProgress?: (done: number, total: number, currentSurah: number) => void
): Promise<{ saved: number; failed: number; total: number }> {
  const uniqueSurahs: number[] = [];
  const seen = new Set<number>();
  for (const raw of surahNumbers) {
    const n = Math.floor(Number(raw));
    if (n >= 1 && n <= 114 && !seen.has(n)) {
      seen.add(n);
      uniqueSurahs.push(n);
    }
  }
  const total = uniqueSurahs.length;
  let saved = 0;
  let failed = 0;
  for (let i = 0; i < total; i++) {
    const num = uniqueSurahs[i];
    onProgress?.(i, total, num);
    const res = await downloadSurahToDeviceVault(num, reciterId);
    if (res.ok) saved += 1;
    else failed += 1;
    onProgress?.(i + 1, total, num);
  }
  return { saved, failed, total };
}

export async function downloadAllCuratedSurahsToVault(
  reciterId: QuranReciterId = 'afasy',
  onProgress?: (done: number, total: number, currentSurah: number) => void
): Promise<{ saved: number; failed: number; total: number }> {
  return downloadPlaylistSurahsToVault([...CURATED_PLAYLIST_SURAH_NUMBERS], reciterId, onProgress);
}

/**
 * Returns local-first playable URLs for a Playlist track or single Surah.
 * Always puts the permanently saved on-device file FIRST (0ms, 0 internet),
 * followed by the verified fast CDN fallbacks.
 */
export function resolveLocalFirstTrackUrls(reciterId: QuranReciterId, trackId: number): {
  urls: string[];
  isLocalFileFirst: boolean;
} {
  const remoteUrls = getReciterSurahUrls(reciterId, trackId);
  if (trackId >= 1 && trackId <= 114) {
    const savedUrl = getSavedSurahPlayableUrl(trackId);
    if (savedUrl) {
      return { urls: [savedUrl, ...remoteUrls], isLocalFileFirst: true };
    }
  }
  return { urls: remoteUrls, isLocalFileFirst: false };
}

/**
 * Permanent CacheStorage layer for Ayah-by-Ayah MP3s so previously heard ayahs play instantly offline.
 */
export function getHydratedAyahUrl(remoteUrl: string): string {
  return hydratedAyahWebBlobs.get(remoteUrl) || remoteUrl;
}

export async function hydrateAndCacheAyahUrl(remoteUrl: string): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window) || !/^https?:\/\//i.test(remoteUrl)) return;
  if (hydratedAyahWebBlobs.has(remoteUrl)) return;
  try {
    const cache = await window.caches.open(AYAH_CACHE_NAME);
    let match = await cache.match(remoteUrl);
    if (!match && navigator.onLine !== false) {
      const res = await fetch(remoteUrl, { mode: 'cors' });
      if (res.ok) {
        await cache.put(remoteUrl, res.clone());
        match = res;
      }
    }
    if (match) {
      const blob = await match.blob();
      if (blob && blob.size > 512) {
        hydratedAyahWebBlobs.set(remoteUrl, URL.createObjectURL(blob));
      }
    }
  } catch {
    // Silent ignore if CDN omits CORS headers
  }
}