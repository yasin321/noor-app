import { Capacitor, registerPlugin } from '@capacitor/core';

export type OfflineAssetCategory = 'audio' | 'image';

export interface DownloadProgressInfo {
  assetId: string;
  percent: number;
  receivedBytes: number;
  totalBytes: number;
}

export interface NativeOfflineAssetBridge {
  downloadAdhanAudio(opts: {
    adhanId: string;
    audioUrl: string;
    fallbackUrl?: string;
  }): Promise<{ downloaded: boolean; path?: string; sizeBytes?: number; error?: string }>;
  listDownloadedAdhans(): Promise<{ ids: string[]; paths?: Record<string, string> }>;
  downloadOfflineAsset(opts: {
    assetId: string;
    url: string;
    fallbackUrl?: string;
    category?: OfflineAssetCategory;
  }): Promise<{ downloaded: boolean; path?: string; sizeBytes?: number; error?: string }>;
  listOfflineAssets(opts?: {
    category?: OfflineAssetCategory;
  }): Promise<{ ids: string[]; paths?: Record<string, string> }>;
  addListener?(
    eventName: 'downloadProgress',
    listenerFunc: (event: DownloadProgressInfo) => void
  ): Promise<{ remove: () => Promise<void> }>;
}

const NativeOfflinePlugin = registerPlugin<NativeOfflineAssetBridge>('NoorAlarm');

export const OFFLINE_AUDIO_PATHS_KEY = 'noor_offline_audio_paths_v1';
export const OFFLINE_IMAGE_PATHS_KEY = 'noor_offline_image_paths_v1';
export const OFFLINE_MEDIA_UPDATED_EVENT = 'noor-offline-media-updated';
const WEB_OFFLINE_CACHE_NAME = 'noor-ota-offline-v1';

const inFlightDownloads = new Map<string, Promise<{ ok: boolean; path?: string; error?: string }>>();
const progressSubscribers = new Map<string, Set<(info: DownloadProgressInfo) => void>>();
let nativeProgressBridgeAttached = false;

function dispatchProgress(info: DownloadProgressInfo): void {
  const cleanId = sanitizeOfflineAssetId(info.assetId);
  const clamped: DownloadProgressInfo = {
    assetId: cleanId,
    percent: Math.max(0, Math.min(100, Math.round(Number(info.percent) || 0))),
    receivedBytes: Number(info.receivedBytes) || 0,
    totalBytes: Number(info.totalBytes) || -1,
  };
  const set = progressSubscribers.get(cleanId);
  if (set) {
    set.forEach((cb) => {
      try { cb(clamped); } catch {}
    });
  }
}

function ensureNativeProgressBridge(): void {
  if (nativeProgressBridgeAttached || !Capacitor.isNativePlatform()) return;
  nativeProgressBridgeAttached = true;
  try {
    void NativeOfflinePlugin.addListener?.('downloadProgress', (ev) => {
      if (ev && typeof ev.assetId === 'string') {
        dispatchProgress(ev);
      }
    });
  } catch {
    nativeProgressBridgeAttached = false;
  }
}

export function subscribeDownloadProgress(
  assetId: string,
  callback: (info: DownloadProgressInfo) => void
): () => void {
  const cleanId = sanitizeOfflineAssetId(assetId);
  ensureNativeProgressBridge();
  let set = progressSubscribers.get(cleanId);
  if (!set) {
    set = new Set();
    progressSubscribers.set(cleanId, set);
  }
  set.add(callback);
  return () => {
    const cur = progressSubscribers.get(cleanId);
    if (!cur) return;
    cur.delete(callback);
    if (cur.size === 0) progressSubscribers.delete(cleanId);
  };
}

export function sanitizeOfflineAssetId(rawId: string): string {
  return String(rawId || '')
    .trim()
    .replace(/[^A-Za-z0-9_-]/g, '_');
}

function readPathMap(storageKey: string): Record<string, string> {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof k === 'string' && typeof v === 'string' && v.trim().length > 0) {
        out[k] = v;
      }
    }
    return out;
  } catch {
    return {};
  }
}

function writePathMap(storageKey: string, map: Record<string, string>): void {
  try {
    localStorage.setItem(storageKey, JSON.stringify(map));
  } catch {
    // ignore storage quota
  }
}

function emitOfflineVaultUpdated(category: OfflineAssetCategory, assetId?: string): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(OFFLINE_MEDIA_UPDATED_EVENT, { detail: { category, assetId } })
  );
  if (category === 'image') {
    window.dispatchEvent(new Event('noor-hero-config-changed'));
  }
}

export function getOfflineAudioPathsMap(): Record<string, string> {
  return readPathMap(OFFLINE_AUDIO_PATHS_KEY);
}

export function getOfflineImagePathsMap(): Record<string, string> {
  return readPathMap(OFFLINE_IMAGE_PATHS_KEY);
}

export function getOfflineAudioPath(assetId: string): string | null {
  const map = readPathMap(OFFLINE_AUDIO_PATHS_KEY);
  const clean = sanitizeOfflineAssetId(assetId);
  return map[assetId] || map[clean] || null;
}

export function evictOfflineAudioPath(assetId: string): void {
  const clean = sanitizeOfflineAssetId(assetId);
  if (!clean) return;
  const map = readPathMap(OFFLINE_AUDIO_PATHS_KEY);
  let changed = false;
  if (assetId in map) {
    delete map[assetId];
    changed = true;
  }
  if (clean in map) {
    delete map[clean];
    changed = true;
  }
  if (changed) {
    writePathMap(OFFLINE_AUDIO_PATHS_KEY, map);
    emitOfflineVaultUpdated('audio', clean);
  }
}

export function getOfflineImagePath(assetId: string): string | null {
  const map = readPathMap(OFFLINE_IMAGE_PATHS_KEY);
  const clean = sanitizeOfflineAssetId(assetId);
  return map[assetId] || map[clean] || null;
}

export function getOfflineAudioPlayableUrl(assetId: string): string | null {
  const localPath = getOfflineAudioPath(assetId);
  if (!localPath) return null;
  if (Capacitor.isNativePlatform()) {
    return Capacitor.convertFileSrc(localPath);
  }
  return localPath;
}

export function resolveOfflineImageUrl(assetId: string, remoteUrl: string): string {
  if (!remoteUrl) return '';
  if (!Capacitor.isNativePlatform()) return remoteUrl;
  const localPath = getOfflineImagePath(assetId);
  if (!localPath) return remoteUrl;
  return Capacitor.convertFileSrc(localPath);
}

async function cacheUrlInWebStorage(
  url: string,
  assetIdForProgress?: string,
  onProgress?: (info: DownloadProgressInfo) => void
): Promise<boolean> {
  if (typeof window === 'undefined' || !url || !/^https?:\/\//i.test(url)) return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    if ('caches' in window) {
      try {
        const cache = await window.caches.open(WEB_OFFLINE_CACHE_NAME);
        const matched = await cache.match(url);
        if (matched) {
          const info: DownloadProgressInfo = { assetId: assetIdForProgress || '', percent: 100, receivedBytes: 0, totalBytes: 0 };
          onProgress?.(info);
          if (assetIdForProgress) dispatchProgress(info);
        }
        return Boolean(matched);
      } catch {
        return false;
      }
    }
    return false;
  }
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  let stallTimer: number | null = null;
  const resetStallTimer = () => {
    if (!controller) return;
    if (stallTimer !== null) window.clearTimeout(stallTimer);
    stallTimer = window.setTimeout(() => controller.abort(), 25_000);
  };
  resetStallTimer();
  try {
    const res = await fetch(url, { mode: 'cors', signal: controller?.signal });
    if (!res.ok) return false;
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (ct.includes('text/html') || ct.includes('application/xhtml')) return false;

    const clHeader = res.headers.get('content-length');
    const totalBytes = clHeader ? Number(clHeader) || -1 : -1;
    const reader = res.body && typeof res.body.getReader === 'function' ? res.body.getReader() : null;

    if (reader) {
      const chunks: Uint8Array[] = [];
      let receivedBytes = 0;
      let lastPct = 1;
      const emit = (pct: number) => {
        const info: DownloadProgressInfo = {
          assetId: assetIdForProgress || '',
          percent: pct,
          receivedBytes,
          totalBytes,
        };
        onProgress?.(info);
        if (assetIdForProgress) dispatchProgress(info);
      };
      emit(1);
      while (true) {
        resetStallTimer();
        const { done, value } = await reader.read();
        if (done) break;
        if (value && value.byteLength > 0) {
          chunks.push(value);
          receivedBytes += value.byteLength;
          const pct =
            totalBytes > 0
              ? Math.min(99, Math.max(1, Math.round((receivedBytes / totalBytes) * 100)))
              : Math.min(92, Math.max(2, Math.round(10 + receivedBytes / 32768)));
          if (pct >= lastPct + 2) {
            lastPct = pct;
            emit(pct);
          }
        }
      }
      if (receivedBytes <= 512) return false;
      const blob = new Blob(chunks as BlobPart[], { type: ct || 'audio/mpeg' });
      if ('caches' in window) {
        const cache = await window.caches.open(WEB_OFFLINE_CACHE_NAME);
        await cache.put(
          url,
          new Response(blob, {
            status: 200,
            headers: { 'Content-Type': ct || 'audio/mpeg', 'Content-Length': String(blob.size) },
          })
        );
      }
      emit(100);
      return true;
    }

    if ('caches' in window) {
      const cache = await window.caches.open(WEB_OFFLINE_CACHE_NAME);
      await cache.put(url, res.clone());
    }
    const doneInfo: DownloadProgressInfo = {
      assetId: assetIdForProgress || '',
      percent: 100,
      receivedBytes: totalBytes > 0 ? totalBytes : 0,
      totalBytes,
    };
    onProgress?.(doneInfo);
    if (assetIdForProgress) dispatchProgress(doneInfo);
    return true;
  } catch {
    return false;
  } finally {
    if (stallTimer !== null) window.clearTimeout(stallTimer);
  }
}

export async function getWebCachedBlobUrl(remoteUrl: string): Promise<string | null> {
  if (typeof window === 'undefined' || !('caches' in window) || !remoteUrl) return null;
  try {
    const cache = await window.caches.open(WEB_OFFLINE_CACHE_NAME);
    const match = await cache.match(remoteUrl);
    if (!match) return null;
    const blob = await match.blob();
    if (!blob || blob.size < 512) return null;
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

export async function syncOfflineAudioVault(): Promise<{
  ids: string[];
  paths: Record<string, string>;
}> {
  if (!Capacitor.isNativePlatform()) {
    const map = readPathMap(OFFLINE_AUDIO_PATHS_KEY);
    return { ids: Object.keys(map), paths: map };
  }
  try {
    const res = await NativeOfflinePlugin.listDownloadedAdhans();
    const ids = Array.isArray(res?.ids) ? Array.from(new Set(res.ids.filter(Boolean))) : [];
    const nextPaths: Record<string, string> = {};
    if (res?.paths && typeof res.paths === 'object') {
      for (const [k, v] of Object.entries(res.paths)) {
        if (typeof v === 'string' && v.trim().length > 0) {
          nextPaths[k] = v;
        }
      }
    }
    writePathMap(OFFLINE_AUDIO_PATHS_KEY, nextPaths);
    return { ids, paths: nextPaths };
  } catch {
    const map = readPathMap(OFFLINE_AUDIO_PATHS_KEY);
    return { ids: Object.keys(map), paths: map };
  }
}

export async function syncOfflineImageVault(): Promise<{
  ids: string[];
  paths: Record<string, string>;
}> {
  if (!Capacitor.isNativePlatform()) {
    const map = readPathMap(OFFLINE_IMAGE_PATHS_KEY);
    return { ids: Object.keys(map), paths: map };
  }
  try {
    const res = await NativeOfflinePlugin.listOfflineAssets({ category: 'image' });
    const ids = Array.isArray(res?.ids) ? Array.from(new Set(res.ids.filter(Boolean))) : [];
    const nextPaths: Record<string, string> = {};
    if (res?.paths && typeof res.paths === 'object') {
      for (const [k, v] of Object.entries(res.paths)) {
        if (typeof v === 'string' && v.trim().length > 0) {
          nextPaths[k] = v;
        }
      }
    }
    writePathMap(OFFLINE_IMAGE_PATHS_KEY, nextPaths);
    return { ids, paths: nextPaths };
  } catch {
    const map = readPathMap(OFFLINE_IMAGE_PATHS_KEY);
    return { ids: Object.keys(map), paths: map };
  }
}

export async function downloadAudioToVault(
  assetId: string,
  audioUrl: string,
  fallbackUrl = '',
  onProgress?: (info: DownloadProgressInfo) => void
): Promise<{ ok: boolean; path?: string; error?: string }> {
  const cleanId = sanitizeOfflineAssetId(assetId);
  if (!cleanId || !audioUrl) {
    return { ok: false, error: 'نشانی فایل صوتی معتبر نیست.' };
  }

  const unsub = onProgress ? subscribeDownloadProgress(cleanId, onProgress) : null;
  const dedupeKey = `audio:${cleanId}`;
  const existingTask = inFlightDownloads.get(dedupeKey);
  if (existingTask) {
    try {
      return await existingTask;
    } finally {
      unsub?.();
    }
  }

  const task = (async (): Promise<{ ok: boolean; path?: string; error?: string }> => {
    if (Capacitor.isNativePlatform()) {
      ensureNativeProgressBridge();
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        const existingPath = getOfflineAudioPath(cleanId);
        if (existingPath) {
          dispatchProgress({ assetId: cleanId, percent: 100, receivedBytes: 0, totalBytes: 0 });
          return { ok: true, path: existingPath };
        }
        return {
          ok: false,
          error: 'اینترنت گوشی قطع است؛ برای دانلود و ذخیره آفلاین این نوا یک‌بار آنلاین شوید.',
        };
      }
      try {
        const res = await NativeOfflinePlugin.downloadAdhanAudio({
          adhanId: cleanId,
          audioUrl,
          fallbackUrl,
        });
        if (res?.downloaded && res.path) {
          dispatchProgress({
            assetId: cleanId,
            percent: 100,
            receivedBytes: res.sizeBytes || 0,
            totalBytes: res.sizeBytes || 0,
          });
          const map = readPathMap(OFFLINE_AUDIO_PATHS_KEY);
          map[cleanId] = res.path;
          if (assetId !== cleanId) map[assetId] = res.path;
          writePathMap(OFFLINE_AUDIO_PATHS_KEY, map);
          emitOfflineVaultUpdated('audio', cleanId);
          return { ok: true, path: res.path };
        }
        return {
          ok: false,
          error: res?.error || 'دانلود کامل نشد؛ اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.',
        };
      } catch (err: any) {
        return {
          ok: false,
          error: err?.message || 'خطا در ذخیره فایل صوتی روی گوشی.',
        };
      }
    }

    // محیط وب / PWA
    const cached = await cacheUrlInWebStorage(audioUrl, cleanId);
    if (!cached && fallbackUrl) {
      const fbCached = await cacheUrlInWebStorage(fallbackUrl, cleanId);
      if (fbCached) {
        const map = readPathMap(OFFLINE_AUDIO_PATHS_KEY);
        map[cleanId] = fallbackUrl;
        writePathMap(OFFLINE_AUDIO_PATHS_KEY, map);
        emitOfflineVaultUpdated('audio', cleanId);
        return { ok: true, path: fallbackUrl };
      }
    }
    if (cached) {
      const map = readPathMap(OFFLINE_AUDIO_PATHS_KEY);
      map[cleanId] = audioUrl;
      writePathMap(OFFLINE_AUDIO_PATHS_KEY, map);
      emitOfflineVaultUpdated('audio', cleanId);
      return { ok: true, path: audioUrl };
    }
    return {
      ok: false,
      error: 'اتصال اینترنت برای دریافت این صوت برقرار نیست.',
    };
  })();

  inFlightDownloads.set(dedupeKey, task);
  try {
    return await task;
  } finally {
    inFlightDownloads.delete(dedupeKey);
    unsub?.();
  }
}

export async function downloadImageToVault(
  assetId: string,
  imageUrl: string
): Promise<{ ok: boolean; path?: string; error?: string }> {
  const cleanId = sanitizeOfflineAssetId(assetId);
  if (!cleanId || !imageUrl || !/^https?:\/\//i.test(imageUrl)) {
    return { ok: false, error: 'نشانی تصویر معتبر نیست.' };
  }

  const dedupeKey = `image:${cleanId}`;
  const existingTask = inFlightDownloads.get(dedupeKey);
  if (existingTask) return existingTask;

  const task = (async (): Promise<{ ok: boolean; path?: string; error?: string }> => {
    if (Capacitor.isNativePlatform()) {
      const existingPath = getOfflineImagePath(cleanId);
      if (existingPath) return { ok: true, path: existingPath };
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return { ok: false, error: 'اینترنت قطع است.' };
      }
      try {
        const res = await NativeOfflinePlugin.downloadOfflineAsset({
          assetId: cleanId,
          url: imageUrl,
          category: 'image',
        });
        if (res?.downloaded && res.path) {
          const map = readPathMap(OFFLINE_IMAGE_PATHS_KEY);
          map[cleanId] = res.path;
          if (assetId !== cleanId) map[assetId] = res.path;
          writePathMap(OFFLINE_IMAGE_PATHS_KEY, map);
          emitOfflineVaultUpdated('image', cleanId);
          return { ok: true, path: res.path };
        }
        return { ok: false, error: res?.error || 'ذخیره تصویر ناموفق بود.' };
      } catch (err: any) {
        return { ok: false, error: err?.message || 'خطا در ذخیره تصویر.' };
      }
    }

    const ok = await cacheUrlInWebStorage(imageUrl);
    if (ok) {
      const map = readPathMap(OFFLINE_IMAGE_PATHS_KEY);
      map[cleanId] = imageUrl;
      writePathMap(OFFLINE_IMAGE_PATHS_KEY, map);
      emitOfflineVaultUpdated('image', cleanId);
      return { ok: true, path: imageUrl };
    }
    return { ok: false, error: 'ذخیره تصویر در مرورگر انجام نشد.' };
  })();

  inFlightDownloads.set(dedupeKey, task);
  try {
    return await task;
  } finally {
    inFlightDownloads.delete(dedupeKey);
  }
}

export async function warmUpOtaImagesOffline(
  items: Array<{ id: string; url: string }>
): Promise<number> {
  if (!Array.isArray(items) || items.length === 0) return 0;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 0;

  const current = await syncOfflineImageVault();
  const cachedSet = new Set(current.ids);
  let newlyCached = 0;

  for (const item of items) {
    const cleanId = sanitizeOfflineAssetId(item.id);
    if (!cleanId || !item.url || !/^https?:\/\//i.test(item.url)) continue;
    if (cachedSet.has(cleanId) || getOfflineImagePath(cleanId)) continue;
    const res = await downloadImageToVault(cleanId, item.url);
    if (res.ok) {
      newlyCached += 1;
      cachedSet.add(cleanId);
    }
  }
  return newlyCached;
}