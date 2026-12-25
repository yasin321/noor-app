import { Capacitor } from '@capacitor/core';
import {
  downloadAudioToVault,
  getOfflineAudioPath,
  getOfflineAudioPathsMap,
  getOfflineAudioPlayableUrl,
  getWebCachedBlobUrl,
  syncOfflineAudioVault,
  subscribeDownloadProgress,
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
const hydratedSurahWebBlobs = new Map<string, string>();
const hydratedAyahWebBlobs = new Map<string, string>();
const inFlightSurahSaves = new Map<string, Promise<{ ok: boolean; error?: string }>>();

export function getSurahVaultAssetId(surahNumber: number, reciterId: QuranReciterId = 'afasy'): string {
  const pad3 = String(Math.max(1, Math.min(114, Math.floor(surahNumber)))).padStart(3, '0');
  return reciterId === 'afasy' ? `full_surah_${pad3}` : `full_surah_${pad3}_${reciterId}`;
}

export function isSurahSavedOnDevice(surahNumber: number, reciterId: QuranReciterId = 'afasy'): boolean {
  const assetId = getSurahVaultAssetId(surahNumber, reciterId);
  return Boolean(getOfflineAudioPath(assetId));
}

export function getSavedCuratedSurahNumbers(reciterId: QuranReciterId = 'afasy'): number[] {
  return CURATED_PLAYLIST_SURAH_NUMBERS.filter((n) => isSurahSavedOnDevice(n, reciterId));
}

export function getAllSavedSurahNumbers(reciterId: QuranReciterId = 'afasy'): number[] {
  const map = getOfflineAudioPathsMap();
  const saved = new Set<number>();
  const re =
    reciterId === 'afasy'
      ? /^full_surah_(\d{3})$/
      : new RegExp(`^full_surah_(\\d{3})_${reciterId}$`);
  for (const key of Object.keys(map)) {
    const match = re.exec(key);
    if (match) {
      const n = Number(match[1]);
      if (n >= 1 && n <= 114) saved.add(n);
    }
  }
  return Array.from(saved).sort((a, b) => a - b);
}

/**
 * Synchronous playable URL lookup (preserves Android WebView / iOS Safari user gesture unlock).
 * - On Native Android: returns Capacitor.convertFileSrc(<filesDir>/adhans/full_surah_XXX[_reciter].mp3) -> 0ms offline play.
 * - On Web: returns hydrated blob: URL if cached in CacheStorage.
 */
export function getSavedSurahPlayableUrl(surahNumber: number, reciterId: QuranReciterId = 'afasy'): string | null {
  const assetId = getSurahVaultAssetId(surahNumber, reciterId);
  if (Capacitor.isNativePlatform()) {
    return getOfflineAudioPlayableUrl(assetId);
  }
  const blobUrl = hydratedSurahWebBlobs.get(assetId);
  if (blobUrl) return blobUrl;
  return null;
}

export async function syncSurahOfflineVault(): Promise<number[]> {
  await syncOfflineAudioVault();
  if (!Capacitor.isNativePlatform()) {
    const map = getOfflineAudioPathsMap();
    const keys = Object.keys(map).filter((k) => /^full_surah_\d{3}(_[a-z]+)?$/.test(k));
    await Promise.all(
      keys.map(async (assetId) => {
        if (hydratedSurahWebBlobs.has(assetId)) return;
        const storedUrl = map[assetId];
        if (!storedUrl) return;
        const blob = await getWebCachedBlobUrl(storedUrl);
        if (blob) hydratedSurahWebBlobs.set(assetId, blob);
      })
    );
  }
  return getSavedCuratedSurahNumbers();
}

/**
 * Iran-verified mirror priority for direct vault downloads:
 * download.quranicaudio.com (~493ms, CORS=*) & mp3quran.net (~757ms, CORS=*) first,
 * followed by cdn.alislam.ru (~537ms, native) and cdn.islamic.network (~2149ms, no-CORS).
 */
export function prioritizeIranFastDownloadUrls(urls: string[]): string[] {
  const rank = (u: string): number => {
    if (u.includes('download.quranicaudio.com')) return 0;
    if (u.includes('mp3quran.net')) return 1;
    if (u.includes('cdn.alislam.ru')) return Capacitor.isNativePlatform() ? 2 : 3;
    if (u.includes('cdn.islamic.network')) return 4;
    return 2;
  };
  return Array.from(new Set(urls.filter(Boolean))).sort((a, b) => rank(a) - rank(b));
}

export async function downloadSurahToDeviceVault(
  surahNumber: number,
  reciterId: QuranReciterId = 'afasy',
  onPercent?: (percent: number) => void
): Promise<{ ok: boolean; error?: string }> {
  const cleanNum = Math.max(1, Math.min(114, Math.floor(surahNumber)));
  const assetId = getSurahVaultAssetId(cleanNum, reciterId);
  if (isSurahSavedOnDevice(cleanNum, reciterId)) {
    if (!Capacitor.isNativePlatform() && !hydratedSurahWebBlobs.has(assetId)) {
      const stored = getOfflineAudioPath(assetId);
      if (stored) {
        const blob = await getWebCachedBlobUrl(stored);
        if (blob) hydratedSurahWebBlobs.set(assetId, blob);
      }
    }
    onPercent?.(100);
    return { ok: true };
  }

  const unsub = onPercent ? subscribeDownloadProgress(assetId, (info) => onPercent(info.percent)) : null;
  const existing = inFlightSurahSaves.get(assetId);
  if (existing) {
    try {
      return await existing;
    } finally {
      unsub?.();
    }
  }

  const urls = prioritizeIranFastDownloadUrls(getReciterSurahUrls(reciterId, cleanNum));

  const promise = (async (): Promise<{ ok: boolean; error?: string }> => {
    try {
      let lastErr: string | undefined;
      for (let i = 0; i < urls.length; i += 2) {
        const primary = urls[i] || '';
        const fallback = urls[i + 1] || '';
        if (!primary) continue;
        const res = await downloadAudioToVault(assetId, primary, fallback);
        if (res.ok) {
          if (!Capacitor.isNativePlatform()) {
            const blob = await getWebCachedBlobUrl(res.path || primary);
            if (blob) hydratedSurahWebBlobs.set(assetId, blob);
          }
          onPercent?.(100);
          return { ok: true };
        }
        lastErr = res.error;
      }
      return { ok: false, error: lastErr || 'ذخیره‌سازی صوت روی گوشی انجام نشد.' };
    } catch {
      return { ok: false, error: 'ذخیره‌سازی صوت روی گوشی انجام نشد.' };
    } finally {
      inFlightSurahSaves.delete(assetId);
      unsub?.();
    }
  })();

  inFlightSurahSaves.set(assetId, promise);
  return promise;
}

export async function downloadPlaylistSurahsToVault(
  surahNumbers: number[],
  reciterId: QuranReciterId = 'afasy',
  onProgress?: (
    done: number,
    total: number,
    currentSurah: number,
    overallPercent?: number,
    currentFilePercent?: number
  ) => void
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
    const basePct = total > 0 ? Math.round((i / total) * 100) : 0;
    onProgress?.(i, total, num, basePct, 0);
    const res = await downloadSurahToDeviceVault(num, reciterId, (filePct) => {
      const clampedFile = Math.max(0, Math.min(100, Math.round(filePct)));
      const overall = total > 0 ? Math.min(100, Math.round(((i + clampedFile / 100) / total) * 100)) : clampedFile;
      onProgress?.(i, total, num, overall, clampedFile);
    });
    if (res.ok) saved += 1;
    else failed += 1;
    const afterPct = total > 0 ? Math.min(100, Math.round(((i + 1) / total) * 100)) : 100;
    onProgress?.(i + 1, total, num, afterPct, 100);
  }
  return { saved, failed, total };
}

export async function downloadAllCuratedSurahsToVault(
  reciterId: QuranReciterId = 'afasy',
  onProgress?: (
    done: number,
    total: number,
    currentSurah: number,
    overallPercent?: number,
    currentFilePercent?: number
  ) => void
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
    const savedUrl = getSavedSurahPlayableUrl(trackId, reciterId);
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
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? window.setTimeout(() => controller.abort(), 25_000) : null;
      try {
        const res = await fetch(remoteUrl, { mode: 'cors', signal: controller?.signal });
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        if (res.ok && !ct.includes('text/html') && !ct.includes('application/xhtml')) {
          await cache.put(remoteUrl, res.clone());
          match = res;
        }
      } finally {
        if (timer !== null) window.clearTimeout(timer);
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