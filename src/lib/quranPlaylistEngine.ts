import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { claimGlobalAudioChannel, releaseGlobalAudioChannel } from '@/lib/globalAudioBus';
import { toFaDigits } from '@/lib/jalali';
import {
  QURAN_RECITERS,
  loadQuranPlaylists,
  getPlaylistTrackLabel,
  getOfflinePlaylistTrack,
  computeNextPlaybackStep,
  type QuranPlaylist,
  type PlaylistSleepMinutes,
} from '@/lib/quranPlaylistStore';
import { getOfflineAudioPath, evictOfflineAudioPath } from '@/lib/offlineMediaVault';
import {
  getSurahVaultAssetId,
  isSurahSavedOnDevice,
  downloadSurahToDeviceVault,
  resolveLocalFirstTrackUrls,
  prioritizeIranFastDownloadUrls,
} from '@/lib/surahOfflineVault';

interface NativeMediaPlugin {
  playNativePlaylistTrack?: (opts: {
    title: string;
    subtitle: string;
    album: string;
    audioUrl: string;
    assetId: string;
    fallbackUrl: string;
    playbackRate: number;
    playToken?: number;
    startPositionMs?: number;
    queueJson?: string;
    gapSeconds?: number;
  }) => Promise<{ started?: boolean }>;
  startNativeWebKeepAlive?: (opts: {
    title: string;
    subtitle: string;
    album: string;
    playing: boolean;
  }) => Promise<void>;
  pauseNativePlaylist?: () => Promise<void>;
  resumeNativePlaylist?: () => Promise<{ resumed?: boolean } | void>;
  seekNativePlaylist?: (opts: { positionSec: number }) => Promise<void>;
  setNativePlaylistRate?: (opts: { playbackRate: number }) => Promise<void>;
  stopNativePlaylist?: () => Promise<void>;
  addListener?: (
    eventName: 'playlistMediaEvent',
    listenerFunc: (data: {
      event?: string;
      token?: number;
      currentTime?: number;
      duration?: number;
      assetId?: string;
      reason?: string;
    }) => void
  ) => Promise<PluginListenerHandle>;
}

const NoorMediaNative = registerPlugin<NativeMediaPlugin>('NoorAlarm');

export interface PlaylistEngineSnapshot {
  playlistId: string | null;
  playlistName: string;
  trackId: number | null;
  trackTitleFa: string;
  trackSubtitleFa: string;
  isOfflineTrack: boolean;
  isPlaying: boolean;
  isPaused: boolean;
  isBuffering: boolean;
  trackIndex: number;
  repeatIndex: number;
  totalTracks: number;
  currentTimeSec: number;
  durationSec: number;
  gapCountdown: number;
  sleepRemainingSec: number;
  statusMessage: string | null;
  speed: number;
}

const INITIAL_SNAPSHOT: PlaylistEngineSnapshot = {
  playlistId: null,
  playlistName: '',
  trackId: null,
  trackTitleFa: '',
  trackSubtitleFa: '',
  isOfflineTrack: false,
  isPlaying: false,
  isPaused: false,
  isBuffering: false,
  trackIndex: 0,
  repeatIndex: 1,
  totalTracks: 0,
  currentTimeSec: 0,
  durationSec: 0,
  gapCountdown: 0,
  sleepRemainingSec: 0,
  statusMessage: null,
  speed: 1,
};

let snapshot: PlaylistEngineSnapshot = { ...INITIAL_SNAPSHOT };
const listeners = new Set<() => void>();

let webAudioEl: HTMLAudioElement | null = null;
const isHttpUrl = (u: string): boolean => u.startsWith('http://') || u.startsWith('https://');
let gapTimer: ReturnType<typeof setInterval> | null = null;
let gapDeadlineTimer: ReturnType<typeof setTimeout> | null = null;
let pendingGapWakeup: { token: number; deadlineMs: number; trackIndex: number; repeatIndex: number } | null = null;
let visibilityCatchupBound = false;
let stallTimer: ReturnType<typeof setTimeout> | null = null;
let webClockTimer: ReturnType<typeof setTimeout> | null = null;
let nativeWatchdogTimer: ReturnType<typeof setTimeout> | null = null;
let nativeClockWatchdogTimer: ReturnType<typeof setTimeout> | null = null;
let nativeClockBaselineSec = 0;
let sleepTimer: ReturnType<typeof setInterval> | null = null;
let sessionToken = 0;
let activePlaylistCache: QuranPlaylist | null = null;
let nativeListenerBound = false;
let currentUrlAttempt = 0;
let currentNativeAttemptSpan = 1;
let currentUrlsList: string[] = [];
let currentWebFallbackUrls: string[] = [];
let currentStartPositionMs = 0;
let consecutiveFailedTracks = 0;
let isInternalFailureSkip = false;
let activeBackend: 'native' | 'web' = 'web';
let nativeStalledOnDevice = false;

function emitSnapshot(patch: Partial<PlaylistEngineSnapshot>): void {
  snapshot = { ...snapshot, ...patch };
  listeners.forEach((fn) => {
    try { fn(); } catch {}
  });
}

export function getPlaylistEngineSnapshot(): PlaylistEngineSnapshot {
  return snapshot;
}

export function getActivePlaybackBackendForTests(): 'native' | 'web' {
  return activeBackend;
}

export function subscribePlaylistEngine(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function resetPlaylistEngineForTests(): void {
  stopPlaylistEngine();
  webAudioEl = null;
  nativeListenerBound = false;
  activePlaylistCache = null;
  currentUrlsList = [];
  currentWebFallbackUrls = [];
  currentUrlAttempt = 0;
  currentNativeAttemptSpan = 1;
  currentStartPositionMs = 0;
  consecutiveFailedTracks = 0;
  isInternalFailureSkip = false;
  activeBackend = 'web';
  nativeStalledOnDevice = false;
  snapshot = { ...INITIAL_SNAPSHOT };
}

function applyWebRate(el: HTMLAudioElement, rate: number): void {
  const safe = Number.isFinite(rate) && rate >= 0.5 && rate <= 2.5 ? rate : 1;
  try {
    el.defaultPlaybackRate = safe;
    el.playbackRate = safe;
    const ext = el as HTMLAudioElement & { preservesPitch?: boolean; webkitPreservesPitch?: boolean };
    if ('preservesPitch' in ext) ext.preservesPitch = true;
    if ('webkitPreservesPitch' in ext) ext.webkitPreservesPitch = true;
  } catch {}
}

function ensureWebAudio(): HTMLAudioElement {
  if (!webAudioEl) {
    const el = new Audio();
    el.preload = 'auto';
    webAudioEl = el;
  }
  return webAudioEl;
}

function clearNativeWatchdogs(): void {
  if (nativeWatchdogTimer) {
    clearTimeout(nativeWatchdogTimer);
    nativeWatchdogTimer = null;
  }
  if (nativeClockWatchdogTimer) {
    clearTimeout(nativeClockWatchdogTimer);
    nativeClockWatchdogTimer = null;
  }
}

function clearWebTimers(): void {
  if (stallTimer) { clearTimeout(stallTimer); stallTimer = null; }
  if (webClockTimer) { clearTimeout(webClockTimer); webClockTimer = null; }
}

function clearGapTimers(): void {
  if (gapTimer) { clearInterval(gapTimer); gapTimer = null; }
  if (gapDeadlineTimer) { clearTimeout(gapDeadlineTimer); gapDeadlineTimer = null; }
  pendingGapWakeup = null;
}

function clearTimers(): void {
  clearGapTimers();
  clearWebTimers();
  clearNativeWatchdogs();
  if (sleepTimer) { clearInterval(sleepTimer); sleepTimer = null; }
  emitSnapshot({ gapCountdown: 0, sleepRemainingSec: 0 });
}

function getLatestPlaylist(fallback?: QuranPlaylist | null): QuranPlaylist | null {
  const targetId = fallback?.id || activePlaylistCache?.id || snapshot.playlistId;
  if (!targetId) return fallback || activePlaylistCache;
  const fresh = loadQuranPlaylists().find((p) => p.id === targetId);
  if (fresh) {
    activePlaylistCache = fresh;
    return fresh;
  }
  return fallback || activePlaylistCache;
}

function normalizeFileUrl(localFsPath: string): string {
  const clean = localFsPath.trim().replace(/^(?:file:\/\/)+/i, '');
  return `file://${clean}`;
}

function buildWebViewPlayableUrls(
  localFsPath: string | null,
  offTrack: ReturnType<typeof getOfflinePlaylistTrack>,
  rawUrls: string[],
  remoteFastUrls: string[],
  isDeviceOffline: boolean
): string[] {
  const out: string[] = [];
  if (localFsPath) {
    const cleanFs = localFsPath.trim().replace(/^(?:file:\/\/)+/i, '');
    if (Capacitor.isNativePlatform()) {
      try {
        const converted = Capacitor.convertFileSrc(cleanFs);
        if (converted) out.push(converted);
      } catch {}
    } else {
      out.push(localFsPath);
    }
  }
  if (offTrack && offTrack.audioUrl && !/^https?:\/\//i.test(offTrack.audioUrl)) {
    out.push(offTrack.audioUrl);
  }
  for (const u of rawUrls) {
    if (!/^https?:\/\//i.test(u) && !out.includes(u)) out.push(u);
  }
  if (!isDeviceOffline) {
    for (const r of remoteFastUrls) {
      if (!out.includes(r)) out.push(r);
    }
  }
  return out;
}

function syncHybridKeepAliveNotification(playing: boolean): void {
  if (!Capacitor.isNativePlatform() || activeBackend !== 'web') return;
  if (typeof NoorMediaNative.startNativeWebKeepAlive === 'function') {
    try {
      void NoorMediaNative.startNativeWebKeepAlive({
        title: snapshot.trackTitleFa || 'تلاوت قرآن کریم',
        subtitle: `${snapshot.trackSubtitleFa || 'وقت سحر'} · ${toFaDigits(snapshot.speed)}x`,
        album: snapshot.playlistName || 'پلی‌لیست قرآن',
        playing,
      });
    } catch {}
  }
}

function stopWebAudioSilently(): void {
  clearWebTimers();
  if (webAudioEl) {
    try {
      webAudioEl.onended = null;
      webAudioEl.onerror = null;
      webAudioEl.ontimeupdate = null;
      webAudioEl.onloadedmetadata = null;
      webAudioEl.onplaying = null;
      webAudioEl.pause();
      webAudioEl.removeAttribute('src');
      webAudioEl.load();
    } catch {}
  }
}

function resetLocalStoppedState(msg?: string): void {
  sessionToken += 1;
  releaseGlobalAudioChannel('quran_playlist');
  clearTimers();
  stopWebAudioSilently();

  try {
    if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
      navigator.mediaSession.playbackState = 'none';
    }
  } catch {}

  consecutiveFailedTracks = 0;
  currentNativeAttemptSpan = 1;
  activeBackend = 'web';
  emitSnapshot({
    isPlaying: false,
    isPaused: false,
    isBuffering: false,
    currentTimeSec: 0,
    durationSec: 0,
    statusMessage: msg ?? null,
  });
}

function handleTrackCompleted(myToken: number): void {
  if (myToken !== sessionToken) return;
  const latest = getLatestPlaylist();
  if (!latest) {
    stopPlaylistEngine();
    return;
  }
  const step = computeNextPlaybackStep(
    { trackIndex: snapshot.trackIndex, repeatIndex: snapshot.repeatIndex },
    latest
  );
  if (step.action === 'stop') {
    stopPlaylistEngine('✨ پخش کل پلی‌لیست با موفقیت تمام شد و خودکار قطع گردید.');
    return;
  }
  const gap = Math.max(0, Number(latest.gapSeconds) || 0);
  if (gap > 0) {
    clearGapTimers();
    const deadlineMs = Date.now() + gap * 1000;
    pendingGapWakeup = { token: myToken, deadlineMs, trackIndex: step.trackIndex, repeatIndex: step.repeatIndex };
    emitSnapshot({ gapCountdown: gap, isBuffering: false });

    const fireGapNow = () => {
      if (myToken !== sessionToken) {
        clearGapTimers();
        return;
      }
      const nextLatest = getLatestPlaylist(latest) || latest;
      clearGapTimers();
      emitSnapshot({ gapCountdown: 0 });
      playPlaylistTrack(nextLatest, step.trackIndex, step.repeatIndex, 0);
    };

    gapDeadlineTimer = setTimeout(fireGapNow, gap * 1000);
    gapTimer = setInterval(() => {
      if (myToken !== sessionToken) {
        clearGapTimers();
        return;
      }
      const remSec = Math.ceil((deadlineMs - Date.now()) / 1000);
      if (remSec <= 0) {
        fireGapNow();
      } else {
        emitSnapshot({ gapCountdown: remSec });
      }
    }, 500);

    if (!visibilityCatchupBound && typeof document !== 'undefined') {
      visibilityCatchupBound = true;
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && pendingGapWakeup) {
          const p = pendingGapWakeup;
          if (p.token === sessionToken && Date.now() >= p.deadlineMs) {
            const cur = getLatestPlaylist();
            clearGapTimers();
            emitSnapshot({ gapCountdown: 0 });
            if (cur) playPlaylistTrack(cur, p.trackIndex, p.repeatIndex, 0);
          }
        }
      });
    }
  } else {
    playPlaylistTrack(latest, step.trackIndex, step.repeatIndex, 0);
  }
}

function reloadCurrentTrackFromTimestamp(fallbackPlaylist?: QuranPlaylist): void {
  const latest = getLatestPlaylist(fallbackPlaylist);
  if (!latest || latest.surahNumbers.length === 0) return;
  const safeIdx = Math.max(0, Math.min(latest.surahNumbers.length - 1, snapshot.trackIndex));
  const resumeMs = Math.max(0, Math.round(snapshot.currentTimeSec * 1000));
  playPlaylistTrack(latest, safeIdx, snapshot.repeatIndex || 1, 0, resumeMs);
}

function armNativeClockAdvanceWatchdog(myToken: number, baselineSec: number): void {
  if (nativeClockWatchdogTimer) {
    clearTimeout(nativeClockWatchdogTimer);
    nativeClockWatchdogTimer = null;
  }
  nativeClockBaselineSec = Math.max(0, baselineSec);
  nativeClockWatchdogTimer = setTimeout(() => {
    nativeClockWatchdogTimer = null;
    if (myToken !== sessionToken || activeBackend !== 'native' || !snapshot.isPlaying || snapshot.isPaused) return;
    if (snapshot.currentTimeSec < nativeClockBaselineSec + 0.25) {
      nativeStalledOnDevice = true;
      const resumeMs = Math.max(currentStartPositionMs, Math.round(snapshot.currentTimeSec * 1000));
      engageWebAudioBackup(myToken, 'JS_NATIVE_CLOCK_FROZEN', resumeMs);
    }
  }, 2800);
}

function engageWebAudioBackup(myToken: number, reason?: string, overrideStartMs?: number): boolean {
  if (myToken !== sessionToken || !snapshot.isPlaying) return false;
  const latest = getLatestPlaylist();
  if (!latest || currentWebFallbackUrls.length === 0) return false;
  const safeIdx = Math.max(0, Math.min(latest.surahNumbers.length - 1, snapshot.trackIndex));
  const trackId = latest.surahNumbers[safeIdx];
  const trackInfo = getPlaylistTrackLabel(trackId);
  const reciterName = trackInfo.isOffline
    ? trackInfo.subtitleFa
    : QURAN_RECITERS.find((r) => r.id === latest.reciterId)?.nameFa || 'تلاوت قرآن';

  clearNativeWatchdogs();
  activeBackend = 'web';
  if (Capacitor.isNativePlatform()) {
    if (typeof NoorMediaNative.startNativeWebKeepAlive === 'function') {
      try {
        void NoorMediaNative.startNativeWebKeepAlive({
          title: trackInfo.titleFa,
          subtitle: `${reciterName} · ${toFaDigits(latest.speed)}x`,
          album: latest.name,
          playing: true,
        });
      } catch {}
    } else {
      try { void NoorMediaNative.stopNativePlaylist?.(); } catch {}
    }
  }
  if (reason && typeof console !== 'undefined') {
    try { console.warn('[NoorPlaylist] Switching to Chromium WebView <audio>:', reason); } catch {}
  }
  const startMs = overrideStartMs !== undefined ? Math.max(0, overrideStartMs) : currentStartPositionMs;
  playViaWebAudio(
    latest,
    safeIdx,
    snapshot.repeatIndex || 1,
    0,
    currentWebFallbackUrls[0],
    currentWebFallbackUrls,
    trackId,
    trackInfo,
    reciterName,
    myToken,
    startMs
  );
  return true;
}

function bindNativeMediaListenerOnce(): void {
  if (nativeListenerBound || !Capacitor.isNativePlatform()) return;
  nativeListenerBound = true;
  try {
    void NoorMediaNative.addListener?.('playlistMediaEvent', (data) => {
      const ev = data?.event;
      const evToken = typeof data?.token === 'number' ? data.token : 0;

      if (ev === 'corrupt_local') {
        if (typeof data?.assetId === 'string' && data.assetId.trim()) {
          evictOfflineAudioPath(data.assetId.trim());
        }
        return;
      }

      // Lock-screen & notification controls work across BOTH native and hybrid WebView keep-alive backends
      if (ev === 'next') {
        if (snapshot.isPlaying) skipNextPlaylistTrack();
        return;
      }
      if (ev === 'prev') {
        if (snapshot.isPlaying) skipPrevPlaylistTrack();
        return;
      }
      if (ev === 'web_toggle') {
        if (snapshot.isPlaying && activeBackend === 'web') togglePlaylistPlayPause();
        return;
      }
      if (ev === 'web_pause') {
        if (snapshot.isPlaying && !snapshot.isPaused && activeBackend === 'web') togglePlaylistPlayPause();
        return;
      }
      if (ev === 'web_resume') {
        if (snapshot.isPlaying && snapshot.isPaused && activeBackend === 'web') togglePlaylistPlayPause();
        return;
      }
      if (ev === 'stopped') {
        if (snapshot.isPlaying && (activeBackend === 'web' || evToken === 0 || evToken === sessionToken)) {
          resetLocalStoppedState();
        }
        return;
      }

      if (evToken > 0 && evToken !== sessionToken) {
        return;
      }
      if (activeBackend !== 'native') {
        return;
      }

      if (ev === 'clock_stalled') {
        if (!snapshot.isPlaying || snapshot.isPaused) return;
        nativeStalledOnDevice = true;
        const posMs = Math.max(
          currentStartPositionMs,
          Math.round((Number(data.currentTime || snapshot.currentTimeSec) || 0) * 1000)
        );
        engageWebAudioBackup(sessionToken, data?.reason || 'NATIVE_CLOCK_STALLED', posMs);
        return;
      }

      if (ev === 'playing') {
        if (!snapshot.isPlaying) return;
        if (nativeWatchdogTimer) { clearTimeout(nativeWatchdogTimer); nativeWatchdogTimer = null; }
        consecutiveFailedTracks = 0;
        const curSec = Number(data.currentTime || 0);
        emitSnapshot({
          isPlaying: true,
          isPaused: false,
          isBuffering: false,
          currentTimeSec: curSec,
          durationSec: Number(data.duration || snapshot.durationSec || 0),
        });
        // Verify the audio clock actually advances (catches EMUI 9 / Kirin silent 00:00 freeze)
        armNativeClockAdvanceWatchdog(sessionToken, curSec);

        const latestPlaying = getLatestPlaylist();
        const tid = snapshot.trackId;
        const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
        if (
          isOnline &&
          latestPlaying &&
          tid !== null &&
          tid >= 1 &&
          tid <= 114 &&
          !isSurahSavedOnDevice(tid, latestPlaying.reciterId)
        ) {
          void downloadSurahToDeviceVault(tid, latestPlaying.reciterId);
        }
      } else if (ev === 'paused') {
        if (!snapshot.isPlaying) return;
        clearNativeWatchdogs();
        emitSnapshot({
          isPlaying: true,
          isPaused: true,
          isBuffering: false,
          currentTimeSec: Number(data.currentTime || snapshot.currentTimeSec),
          durationSec: Number(data.duration || snapshot.durationSec),
        });
      } else if (ev === 'buffering') {
        if (!snapshot.isPlaying) return;
        emitSnapshot({ isBuffering: true });
      } else if (ev === 'progress') {
        if (!snapshot.isPlaying) return;
        if (nativeWatchdogTimer) { clearTimeout(nativeWatchdogTimer); nativeWatchdogTimer = null; }
        const curSec = Number(data.currentTime || 0);
        if (curSec >= nativeClockBaselineSec + 0.25 && nativeClockWatchdogTimer) {
          clearTimeout(nativeClockWatchdogTimer);
          nativeClockWatchdogTimer = null;
        }
        emitSnapshot({
          currentTimeSec: curSec,
          durationSec: Number(data.duration || snapshot.durationSec || 0),
        });
      } else if (ev === 'ended') {
        if (!snapshot.isPlaying) return;
        clearNativeWatchdogs();
        handleTrackCompleted(sessionToken);
      } else if (ev === 'queue_advanced') {
        if (!snapshot.isPlaying) return;
        clearNativeWatchdogs();
        const parts = String(data?.reason || '').split(':');
        const nextIdx = Number.parseInt(parts[0] || '0', 10);
        const nextRep = Math.max(1, Number.parseInt(parts[1] || '1', 10) || 1);
        const latest = getLatestPlaylist();
        if (latest && latest.surahNumbers.length > 0) {
          const safeNextIdx = Math.max(0, Math.min(latest.surahNumbers.length - 1, Number.isFinite(nextIdx) ? nextIdx : 0));
          const nextTrackId = latest.surahNumbers[safeNextIdx];
          const nextInfo = getPlaylistTrackLabel(nextTrackId);
          const nextReciter = nextInfo.isOffline
            ? nextInfo.subtitleFa
            : QURAN_RECITERS.find((r) => r.id === latest.reciterId)?.nameFa || 'تلاوت قرآن';
          const { urls: nextRaw } = resolveLocalFirstTrackUrls(latest.reciterId, nextTrackId);
          const nextOff = getOfflinePlaylistTrack(nextTrackId);
          const nextAssetId = nextOff
            ? nextOff.adhanId
            : nextTrackId >= 1 && nextTrackId <= 114
            ? getSurahVaultAssetId(nextTrackId, latest.reciterId)
            : '';
          const nextExtra = nextOff
            ? [nextOff.audioUrl, nextOff.fallbackUrl || ''].filter((u) => isHttpUrl(u))
            : [];
          const nextRemote = prioritizeIranFastDownloadUrls(
            [...nextRaw, ...nextExtra].filter((u) => isHttpUrl(u) && !u.includes('_capacitor_file_'))
          );
          const nextLocalFs = nextAssetId ? getOfflineAudioPath(nextAssetId) : null;
          const isDevOff = typeof navigator !== 'undefined' && navigator.onLine === false;
          currentUrlsList = nextLocalFs
            ? [normalizeFileUrl(nextLocalFs), ...nextRemote]
            : nextOff && nextOff.audioUrl && !isHttpUrl(nextOff.audioUrl)
            ? [nextOff.audioUrl, ...nextRemote]
            : nextRemote.length > 0
            ? nextRemote
            : nextRaw;
          currentWebFallbackUrls = buildWebViewPlayableUrls(nextLocalFs, nextOff, nextRaw, nextRemote, isDevOff);
          currentUrlAttempt = 0;
          currentStartPositionMs = 0;
          consecutiveFailedTracks = 0;
          emitSnapshot({
            trackIndex: safeNextIdx,
            repeatIndex: nextRep,
            trackId: nextTrackId,
            trackTitleFa: nextInfo.titleFa,
            trackSubtitleFa: nextReciter,
            currentTimeSec: 0,
            durationSec: 0,
            isPlaying: true,
            isPaused: false,
            isBuffering: true,
            gapCountdown: 0,
            statusMessage: null,
          });
        }
      } else if (ev === 'queue_finished') {
        if (!snapshot.isPlaying) return;
        clearNativeWatchdogs();
        stopPlaylistEngine('✨ پخش کل پلی‌لیست با موفقیت تمام شد و خودکار قطع گردید.');
      } else if (ev === 'need_reload') {
        reloadCurrentTrackFromTimestamp();
      } else if (ev === 'error') {
        if (!snapshot.isPlaying) return;
        clearNativeWatchdogs();
        const latest = getLatestPlaylist();
        const nextUrlIdx = currentUrlAttempt + currentNativeAttemptSpan;
        if (latest && nextUrlIdx < currentUrlsList.length) {
          playPlaylistTrack(latest, snapshot.trackIndex, snapshot.repeatIndex, nextUrlIdx);
          return;
        }
        if (engageWebAudioBackup(sessionToken, data?.reason || 'NATIVE_ERROR')) {
          return;
        }
        if (latest) {
          consecutiveFailedTracks += 1;
          const step =
            consecutiveFailedTracks < latest.surahNumbers.length
              ? computeNextPlaybackStep(
                  { trackIndex: snapshot.trackIndex, repeatIndex: snapshot.repeatIndex },
                  latest
                )
              : ({ action: 'stop' } as const);
          if (step.action === 'play') {
            isInternalFailureSkip = true;
            try {
              playPlaylistTrack(latest, step.trackIndex, step.repeatIndex, 0);
            } finally {
              isInternalFailureSkip = false;
            }
          } else {
            stopPlaylistEngine('عدم دسترسی به اینترنت برای فایل آنلاین؛ برای پخش بدون اینترنت از «⚡ بسته ۱۰۰٪ آفلاین» یا دانلود مجدد سوره استفاده کنید.');
          }
        }
      }
    });
  } catch {
    nativeListenerBound = false;
  }
}

export function stopPlaylistEngine(msg?: string): void {
  resetLocalStoppedState(msg);
  if (Capacitor.isNativePlatform()) {
    try { void NoorMediaNative.stopNativePlaylist?.(); } catch {}
  }
}

export function armPlaylistSleepTimer(minutes: PlaylistSleepMinutes): void {
  if (sleepTimer) { clearInterval(sleepTimer); sleepTimer = null; }
  if (!minutes || minutes <= 0) {
    emitSnapshot({ sleepRemainingSec: 0 });
    return;
  }
  let left = minutes * 60;
  emitSnapshot({ sleepRemainingSec: left });
  sleepTimer = setInterval(() => {
    left -= 1;
    if (left <= 0) {
      stopPlaylistEngine('🌙 تایمر خواب به پایان رسید و پخش خودکار قطع شد.');
    } else {
      emitSnapshot({ sleepRemainingSec: left });
    }
  }, 1000);
}

export function setPlaylistEngineRate(rate: number): void {
  const safe = Number.isFinite(rate) && rate >= 0.5 && rate <= 2.5 ? rate : 1;
  if (activePlaylistCache) {
    activePlaylistCache = { ...activePlaylistCache, speed: safe as QuranPlaylist['speed'] };
  }
  emitSnapshot({ speed: safe });
  if (activeBackend === 'native' && Capacitor.isNativePlatform()) {
    if (snapshot.isPlaying) {
      try { void NoorMediaNative.setNativePlaylistRate?.({ playbackRate: safe }); } catch {}
      if (!snapshot.isPaused && Math.abs(safe - 1) > 0.01) {
        armNativeClockAdvanceWatchdog(sessionToken, snapshot.currentTimeSec);
      }
    }
  } else if (webAudioEl) {
    applyWebRate(webAudioEl, safe);
    syncHybridKeepAliveNotification(snapshot.isPlaying && !snapshot.isPaused);
  }
}

export function seekPlaylistTo(positionSec: number): void {
  if (!snapshot.isPlaying) return;
  const maxDur = snapshot.durationSec > 0 ? snapshot.durationSec : Number.MAX_SAFE_INTEGER;
  const clamped = Math.max(0, Math.min(maxDur, Number(positionSec) || 0));
  emitSnapshot({ currentTimeSec: clamped });
  if (activeBackend === 'native' && Capacitor.isNativePlatform()) {
    try { void NoorMediaNative.seekNativePlaylist?.({ positionSec: clamped }); } catch {}
  } else if (webAudioEl && Number.isFinite(clamped)) {
    try { webAudioEl.currentTime = clamped; } catch {}
  }
}

export function setPlaylistEngineStatusMessage(msg: string | null): void {
  emitSnapshot({ statusMessage: msg });
}

export function playPlaylistTrack(
  playlist: QuranPlaylist,
  trackIdx: number,
  repeatIdx = 1,
  urlAttempt = 0,
  startPositionMs = 0
): void {
  activePlaylistCache = playlist;
  if (!playlist || playlist.surahNumbers.length === 0) {
    stopPlaylistEngine('ابتدا حداقل یک سوره یا دعا به پلی‌لیست اضافه کنید.');
    return;
  }

  const safeIdx = Math.max(0, Math.min(playlist.surahNumbers.length - 1, trackIdx));
  const trackId = playlist.surahNumbers[safeIdx];
  const trackInfo = getPlaylistTrackLabel(trackId);
  const { urls: rawUrls } = resolveLocalFirstTrackUrls(playlist.reciterId, trackId);
  const offTrackEarly = getOfflinePlaylistTrack(trackId);
  const nativeAssetIdEarly = offTrackEarly
    ? offTrackEarly.adhanId
    : trackId >= 1 && trackId <= 114
    ? getSurahVaultAssetId(trackId, playlist.reciterId)
    : '';

  const extraOffRemotes = offTrackEarly
    ? [offTrackEarly.audioUrl, offTrackEarly.fallbackUrl || ''].filter((u) => /^https?:\/\//i.test(u))
    : [];
  const remoteFastUrls = prioritizeIranFastDownloadUrls(
    [...rawUrls, ...extraOffRemotes].filter((u) => /^https?:\/\//i.test(u) && !u.includes('_capacitor_file_'))
  );

  if (!isInternalFailureSkip && urlAttempt === 0) {
    consecutiveFailedTracks = 0;
  }

  let urls: string[];
  const localFsPath = nativeAssetIdEarly ? getOfflineAudioPath(nativeAssetIdEarly) : null;
  if (Capacitor.isNativePlatform()) {
    if (localFsPath) {
      urls = [normalizeFileUrl(localFsPath), ...remoteFastUrls];
    } else if (offTrackEarly && offTrackEarly.audioUrl && !/^https?:\/\//i.test(offTrackEarly.audioUrl)) {
      urls = [offTrackEarly.audioUrl, ...remoteFastUrls];
    } else {
      urls = remoteFastUrls.length > 0 ? remoteFastUrls : rawUrls;
    }
  } else {
    const localWebOrBlob = rawUrls.filter((u) => !/^https?:\/\//i.test(u));
    urls = [...localWebOrBlob, ...remoteFastUrls];
  }

  const isDeviceOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  if (isDeviceOffline) {
    urls = urls.filter((u) => !/^https?:\/\//i.test(u));
  }

  currentUrlsList = urls;
  currentWebFallbackUrls = buildWebViewPlayableUrls(localFsPath, offTrackEarly, rawUrls, remoteFastUrls, isDeviceOffline);
  currentUrlAttempt = urlAttempt;
  currentStartPositionMs = Math.max(0, Math.round(startPositionMs));
  const targetUrl = urls[urlAttempt];

  if (!targetUrl) {
    consecutiveFailedTracks += 1;
    const nextStep =
      consecutiveFailedTracks < playlist.surahNumbers.length
        ? computeNextPlaybackStep({ trackIndex: safeIdx, repeatIndex: repeatIdx }, playlist)
        : ({ action: 'stop' } as const);
    if (nextStep.action === 'stop') {
      stopPlaylistEngine(
        isDeviceOffline
          ? 'اینترنت گوشی قطع است و این سوره هنوز روی گوشی ذخیره نشده؛ از «⚡ بسته ۱۰۰٪ آفلاین» استفاده کنید یا هنگام آنلاین بودن دانلود نمایید.'
          : 'اتصال به سرور تلاوت برقرار نشد؛ می‌توانید از بسته ۱۰۰٪ آفلاین استفاده کنید.'
      );
    } else {
      emitSnapshot({ statusMessage: `عبور از ${trackInfo.titleFa} و رفتن به مورد بعدی...` });
      isInternalFailureSkip = true;
      try {
        playPlaylistTrack(playlist, nextStep.trackIndex, nextStep.repeatIndex, 0);
      } finally {
        isInternalFailureSkip = false;
      }
    }
    return;
  }

  sessionToken += 1;
  const myToken = sessionToken;

  clearGapTimers();
  clearNativeWatchdogs();
  stopWebAudioSilently();
  claimGlobalAudioChannel('quran_playlist', () => stopPlaylistEngine());

  const reciterName = trackInfo.isOffline
    ? trackInfo.subtitleFa
    : QURAN_RECITERS.find((r) => r.id === playlist.reciterId)?.nameFa || 'تلاوت قرآن';
  const isOfflineNow = trackInfo.isOffline || Boolean(localFsPath);

  emitSnapshot({
    playlistId: playlist.id,
    playlistName: playlist.name,
    trackId,
    trackTitleFa: trackInfo.titleFa,
    trackSubtitleFa: reciterName,
    isOfflineTrack: isOfflineNow,
    isPlaying: true,
    isPaused: false,
    isBuffering: true,
    trackIndex: safeIdx,
    repeatIndex: repeatIdx,
    totalTracks: playlist.surahNumbers.length,
    currentTimeSec: Math.max(0, startPositionMs / 1000),
    durationSec: 0,
    gapCountdown: 0,
    statusMessage: null,
    speed: playlist.speed,
  });

  if (Capacitor.isNativePlatform()) {
    bindNativeMediaListenerOnce();

    // If native MediaPlayer already froze on this device during this session, start immediately on WebView <audio> (0ms)
    if (nativeStalledOnDevice && currentWebFallbackUrls.length > 0) {
      engageWebAudioBackup(myToken, 'SESSION_FAST_PATH_WEBVIEW', currentStartPositionMs);
      return;
    }

    activeBackend = 'native';
    const nativeAssetId = urlAttempt === 0 ? nativeAssetIdEarly : '';
    const fallbackUrl = urls[urlAttempt + 1] || '';
    const nativeHandlesFallback =
      Boolean(fallbackUrl) && /^https?:\/\//i.test(fallbackUrl) && !fallbackUrl.includes('_capacitor_file_');
    currentNativeAttemptSpan = nativeHandlesFallback ? 2 : 1;

    const watchdogMs = isOfflineNow && urlAttempt === 0 ? 4000 : 9000;
    nativeWatchdogTimer = setTimeout(() => {
      if (myToken !== sessionToken || activeBackend !== 'native' || !snapshot.isPlaying || snapshot.isPaused) return;
      if (snapshot.isBuffering) {
        nativeStalledOnDevice = true;
        engageWebAudioBackup(myToken, 'NATIVE_WATCHDOG_TIMEOUT');
      }
    }, watchdogMs);

    const nativeQueueItems: Array<{
      trackIndex: number;
      repeatIndex: number;
      trackId: number;
      title: string;
      subtitle: string;
      audioUrl: string;
      assetId: string;
      fallbackUrl: string;
    }> = [];
    if (urlAttempt === 0) {
      let curStepIdx = safeIdx;
      let curStepRep = repeatIdx;
      for (let qStep = 0; qStep < 64; qStep++) {
        const qTrackId = playlist.surahNumbers[curStepIdx];
        const qInfo = getPlaylistTrackLabel(qTrackId);
        const qReciter = qInfo.isOffline
          ? qInfo.subtitleFa
          : QURAN_RECITERS.find((r) => r.id === playlist.reciterId)?.nameFa || 'تلاوت قرآن';
        const { urls: qRaw } = resolveLocalFirstTrackUrls(playlist.reciterId, qTrackId);
        const qOff = getOfflinePlaylistTrack(qTrackId);
        const qAsset = qOff
          ? qOff.adhanId
          : qTrackId >= 1 && qTrackId <= 114
          ? getSurahVaultAssetId(qTrackId, playlist.reciterId)
          : '';
        const qExtra = qOff
          ? [qOff.audioUrl, qOff.fallbackUrl || ''].filter((u) => isHttpUrl(u))
          : [];
        const qRemotes = prioritizeIranFastDownloadUrls(
          [...qRaw, ...qExtra].filter((u) => isHttpUrl(u) && !u.includes('_capacitor_file_'))
        );
        const qLocal = qAsset ? getOfflineAudioPath(qAsset) : null;
        const qUrls = qLocal
          ? [normalizeFileUrl(qLocal), ...qRemotes]
          : qOff && qOff.audioUrl && !isHttpUrl(qOff.audioUrl)
          ? [qOff.audioUrl, ...qRemotes]
          : qRemotes.length > 0
          ? qRemotes
          : qRaw;
        const qPrimary = qUrls[0] || '';
        const qFallback = qUrls[1] && isHttpUrl(qUrls[1]) ? qUrls[1] : '';
        nativeQueueItems.push({
          trackIndex: curStepIdx,
          repeatIndex: curStepRep,
          trackId: qTrackId,
          title: qInfo.titleFa,
          subtitle: `${qReciter} · ${toFaDigits(playlist.speed)}x`,
          audioUrl: qPrimary,
          assetId: qAsset,
          fallbackUrl: qFallback,
        });
        const nextStep = computeNextPlaybackStep({ trackIndex: curStepIdx, repeatIndex: curStepRep }, playlist);
        if (nextStep.action === 'stop') break;
        curStepIdx = nextStep.trackIndex;
        curStepRep = nextStep.repeatIndex;
      }
    }

    void NoorMediaNative.playNativePlaylistTrack?.({
      title: trackInfo.titleFa,
      subtitle: `${reciterName} · ${toFaDigits(playlist.speed)}x`,
      album: playlist.name,
      audioUrl: targetUrl,
      assetId: nativeAssetId,
      fallbackUrl,
      queueJson: nativeQueueItems.length > 1 ? JSON.stringify(nativeQueueItems) : '',
      gapSeconds: Math.max(0, Number(playlist.gapSeconds) || 0),
      playbackRate: playlist.speed,
      playToken: myToken,
      startPositionMs: currentStartPositionMs,
    }).catch(() => {
      if (myToken === sessionToken) {
        nativeStalledOnDevice = true;
        engageWebAudioBackup(myToken, 'NATIVE_BRIDGE_REJECTED');
      }
    });
    return;
  }

  activeBackend = 'web';
  playViaWebAudio(
    playlist,
    safeIdx,
    repeatIdx,
    urlAttempt,
    targetUrl,
    urls,
    trackId,
    trackInfo,
    reciterName,
    myToken,
    startPositionMs
  );
}

function playViaWebAudio(
  playlist: QuranPlaylist,
  safeIdx: number,
  repeatIdx: number,
  urlAttempt: number,
  targetUrl: string,
  urls: string[],
  trackId: number,
  trackInfo: ReturnType<typeof getPlaylistTrackLabel>,
  reciterName: string,
  myToken: number,
  startPositionMs = 0
): void {
  activeBackend = 'web';
  clearWebTimers();
  const el = ensureWebAudio();
  el.onended = null;
  el.onerror = null;
  el.ontimeupdate = null;
  el.onloadedmetadata = null;
  el.onplaying = null;
  try { el.pause(); } catch {}

  el.src = targetUrl;
  applyWebRate(el, playlist.speed);

  const advanceWebFailure = () => {
    if (myToken !== sessionToken) return;
    clearWebTimers();
    emitSnapshot({ isBuffering: false });
    const latest = getLatestPlaylist(playlist) || playlist;
    if (urlAttempt + 1 < urls.length) {
      playViaWebAudio(
        latest,
        safeIdx,
        repeatIdx,
        urlAttempt + 1,
        urls[urlAttempt + 1],
        urls,
        trackId,
        trackInfo,
        reciterName,
        myToken,
        startPositionMs
      );
    } else {
      consecutiveFailedTracks += 1;
      const nextStep =
        consecutiveFailedTracks < latest.surahNumbers.length
          ? computeNextPlaybackStep({ trackIndex: safeIdx, repeatIndex: repeatIdx }, latest)
          : ({ action: 'stop' } as const);
      if (nextStep.action === 'stop') {
        stopPlaylistEngine('عدم دسترسی به اینترنت برای فایل آنلاین؛ برای پخش بدون اینترنت از «⚡ بسته ۱۰۰٪ آفلاین» استفاده کنید.');
      } else {
        isInternalFailureSkip = true;
        try {
          playPlaylistTrack(latest, nextStep.trackIndex, nextStep.repeatIndex, 0);
        } finally {
          isInternalFailureSkip = false;
        }
      }
    }
  };

  el.onloadedmetadata = () => {
    if (myToken !== sessionToken) return;
    const latest = getLatestPlaylist(playlist);
    applyWebRate(el, latest?.speed ?? playlist.speed);
    if (startPositionMs > 0 && Number.isFinite(el.duration) && startPositionMs / 1000 < el.duration) {
      try { el.currentTime = startPositionMs / 1000; } catch {}
    }
    if (Number.isFinite(el.duration)) emitSnapshot({ durationSec: el.duration });
  };

  el.onplaying = () => {
    if (myToken !== sessionToken) return;
    consecutiveFailedTracks = 0;
    clearWebTimers();
    emitSnapshot({ isBuffering: false, isPaused: false, isPlaying: true });
    const latest = getLatestPlaylist(playlist);
    applyWebRate(el, latest?.speed ?? playlist.speed);
    const activeReciter = latest?.reciterId ?? playlist.reciterId;
    if (trackId >= 1 && trackId <= 114 && !isSurahSavedOnDevice(trackId, activeReciter)) {
      void downloadSurahToDeviceVault(trackId, activeReciter);
    }
    // WebView clock-advance guard: if a specific URL stays stuck at 0s while playing, move to next mirror
    const baseline = el.currentTime || 0;
    webClockTimer = setTimeout(() => {
      webClockTimer = null;
      if (myToken !== sessionToken || activeBackend !== 'web' || snapshot.isPaused) return;
      if (!el.paused && (el.currentTime || 0) <= baseline + 0.15 && urlAttempt + 1 < urls.length) {
        advanceWebFailure();
      }
    }, 3500);
  };

  el.ontimeupdate = () => {
    if (myToken !== sessionToken) return;
    if (webClockTimer && (el.currentTime || 0) > 0.2) {
      clearTimeout(webClockTimer);
      webClockTimer = null;
    }
    emitSnapshot({
      currentTimeSec: el.currentTime || 0,
      ...(Number.isFinite(el.duration) && el.duration > 0 ? { durationSec: el.duration } : {}),
    });
  };

  el.onerror = advanceWebFailure;
  el.onended = () => handleTrackCompleted(myToken);

  try {
    if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: trackInfo.titleFa,
        artist: `${reciterName} · ${toFaDigits(playlist.speed)}x`,
        album: playlist.name,
      });
      navigator.mediaSession.playbackState = 'playing';
      navigator.mediaSession.setActionHandler('play', () => togglePlaylistPlayPause());
      navigator.mediaSession.setActionHandler('pause', () => togglePlaylistPlayPause());
      navigator.mediaSession.setActionHandler('stop', () => stopPlaylistEngine());
      navigator.mediaSession.setActionHandler('nexttrack', () => skipNextPlaylistTrack());
      navigator.mediaSession.setActionHandler('previoustrack', () => skipPrevPlaylistTrack());
    }
  } catch {}

  stallTimer = setTimeout(() => {
    if (myToken !== sessionToken) return;
    if (el.readyState < 2 || el.paused) {
      if (urlAttempt + 1 < urls.length) {
        emitSnapshot({ statusMessage: 'تعویض خودکار به سرور سریع‌تر...' });
        advanceWebFailure();
      }
    }
  }, 7500);

  void el.play().then(
    () => {
      if (myToken === sessionToken) {
        if (stallTimer) { clearTimeout(stallTimer); stallTimer = null; }
        const latest = getLatestPlaylist(playlist);
        emitSnapshot({ isBuffering: false });
        applyWebRate(el, latest?.speed ?? playlist.speed);
      }
    },
    (err: unknown) => {
      if (myToken !== sessionToken) return;
      clearWebTimers();
      const errName = (err as { name?: string } | null)?.name || '';
      if (errName === 'NotAllowedError') {
        emitSnapshot({
          isBuffering: false,
          isPaused: true,
          statusMessage: 'برای شروع پخش یک‌بار دیگر روی دکمه پخش بزنید.',
        });
        return;
      }
      advanceWebFailure();
    }
  );
}

export function togglePlaylistPlayPause(fallbackPlaylist?: QuranPlaylist): void {
  if (snapshot.isPlaying && !snapshot.isPaused) {
    clearNativeWatchdogs();
    clearWebTimers();
    if (activeBackend === 'native' && Capacitor.isNativePlatform()) {
      try { void NoorMediaNative.pauseNativePlaylist?.(); } catch {}
    } else if (webAudioEl) {
      try { webAudioEl.pause(); } catch {}
      syncHybridKeepAliveNotification(false);
    }
    try {
      if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
        navigator.mediaSession.playbackState = 'paused';
      }
    } catch {}
    emitSnapshot({ isPaused: true, isBuffering: false });
    return;
  }

  if (snapshot.isPlaying && snapshot.isPaused) {
    const latest = getLatestPlaylist(fallbackPlaylist);
    const myToken = sessionToken;
    emitSnapshot({ isPaused: false });
    if (activeBackend === 'native' && Capacitor.isNativePlatform()) {
      try {
        const resPromise = NoorMediaNative.resumeNativePlaylist?.();
        if (resPromise && typeof resPromise.then === 'function') {
          void resPromise
            .then((res) => {
              if (myToken !== sessionToken) return;
              if (res && typeof res === 'object' && res.resumed === false) {
                reloadCurrentTrackFromTimestamp(latest || undefined);
              } else {
                armNativeClockAdvanceWatchdog(myToken, snapshot.currentTimeSec);
              }
            })
            .catch(() => {
              if (myToken === sessionToken) reloadCurrentTrackFromTimestamp(latest || undefined);
            });
        }
      } catch {
        reloadCurrentTrackFromTimestamp(latest || undefined);
      }
    } else if (webAudioEl) {
      applyWebRate(webAudioEl, latest?.speed ?? snapshot.speed);
      syncHybridKeepAliveNotification(true);
      void webAudioEl.play().catch(() => {
        reloadCurrentTrackFromTimestamp(latest || undefined);
      });
    } else {
      reloadCurrentTrackFromTimestamp(latest || undefined);
    }
    try {
      if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
        navigator.mediaSession.playbackState = 'playing';
      }
    } catch {}
    return;
  }

  const target = fallbackPlaylist || getLatestPlaylist();
  if (!target || target.surahNumbers.length === 0) {
    emitSnapshot({ statusMessage: 'ابتدا از بخش «افزودن سوره / دعا»، موارد دلخواه را اضافه کنید.' });
    return;
  }
  armPlaylistSleepTimer(target.sleepTimerMinutes);
  playPlaylistTrack(target, 0, 1, 0);
}

export function skipNextPlaylistTrack(fallbackPlaylist?: QuranPlaylist): void {
  const latest = getLatestPlaylist(fallbackPlaylist);
  if (!latest || latest.surahNumbers.length === 0) return;
  const step = computeNextPlaybackStep(
    { trackIndex: snapshot.trackIndex, repeatIndex: latest.repeatEachSurah },
    latest
  );
  if (step.action === 'play') {
    playPlaylistTrack(latest, step.trackIndex, 1, 0);
  } else {
    stopPlaylistEngine('✨ به پایان لیست رسیدید.');
  }
}

export function skipPrevPlaylistTrack(fallbackPlaylist?: QuranPlaylist): void {
  const latest = getLatestPlaylist(fallbackPlaylist);
  if (!latest || latest.surahNumbers.length === 0) return;
  playPlaylistTrack(latest, Math.max(0, snapshot.trackIndex - 1), 1, 0);
}

export function syncPlaylistQueueMutation(
  playlistId: string,
  newSurahNumbers: number[],
  op: { type: 'move'; from: number; to: number } | { type: 'remove'; index: number }
): void {
  if (!snapshot.isPlaying || snapshot.playlistId !== playlistId) return;
  const latest = getLatestPlaylist();
  if (latest && latest.id === playlistId) {
    activePlaylistCache = { ...latest, surahNumbers: [...newSurahNumbers] };
  }

  if (op.type === 'move') {
    const { from, to } = op;
    let nextIdx = snapshot.trackIndex;
    if (nextIdx === from) {
      nextIdx = to;
    } else if (from < nextIdx && nextIdx <= to) {
      nextIdx -= 1;
    } else if (to <= nextIdx && nextIdx < from) {
      nextIdx += 1;
    }
    emitSnapshot({
      trackIndex: Math.max(0, Math.min(Math.max(0, newSurahNumbers.length - 1), nextIdx)),
      totalTracks: newSurahNumbers.length,
    });
    return;
  }

  if (newSurahNumbers.length === 0) {
    stopPlaylistEngine('لیست پخش خالی شد.');
    return;
  }
  if (op.index < snapshot.trackIndex) {
    emitSnapshot({
      trackIndex: Math.max(0, snapshot.trackIndex - 1),
      totalTracks: newSurahNumbers.length,
    });
    return;
  }
  if (op.index === snapshot.trackIndex) {
    const nextIdx = Math.min(op.index, newSurahNumbers.length - 1);
    if (!snapshot.isPaused && activePlaylistCache) {
      playPlaylistTrack({ ...activePlaylistCache, surahNumbers: [...newSurahNumbers] }, nextIdx, 1, 0);
    } else {
      stopPlaylistEngine('مورد در حال پخش از لیست حذف شد.');
    }
    return;
  }
  emitSnapshot({ totalTracks: newSurahNumbers.length });
}