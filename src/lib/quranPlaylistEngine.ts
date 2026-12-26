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
import { getOfflineAudioPath } from '@/lib/offlineMediaVault';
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
  }) => Promise<{ started?: boolean }>;
  pauseNativePlaylist?: () => Promise<void>;
  resumeNativePlaylist?: () => Promise<void>;
  setNativePlaylistRate?: (opts: { playbackRate: number }) => Promise<void>;
  stopNativePlaylist?: () => Promise<void>;
  addListener?: (
    eventName: 'playlistMediaEvent',
    listenerFunc: (data: { event?: string; currentTime?: number; duration?: number }) => void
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
let gapTimer: ReturnType<typeof setInterval> | null = null;
let stallTimer: ReturnType<typeof setTimeout> | null = null;
let sleepTimer: ReturnType<typeof setInterval> | null = null;
let sessionToken = 0;
let activePlaylistCache: QuranPlaylist | null = null;
let nativeListenerBound = false;
let currentUrlAttempt = 0;
let currentUrlsList: string[] = [];

function emitSnapshot(patch: Partial<PlaylistEngineSnapshot>): void {
  snapshot = { ...snapshot, ...patch };
  listeners.forEach((fn) => {
    try { fn(); } catch {}
  });
}

export function getPlaylistEngineSnapshot(): PlaylistEngineSnapshot {
  return snapshot;
}

export function subscribePlaylistEngine(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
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

function clearTimers(): void {
  if (gapTimer) { clearInterval(gapTimer); gapTimer = null; }
  if (stallTimer) { clearTimeout(stallTimer); stallTimer = null; }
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
  const gap = latest.gapSeconds;
  if (gap > 0) {
    let left = gap;
    emitSnapshot({ gapCountdown: left, isBuffering: false });
    gapTimer = setInterval(() => {
      if (myToken !== sessionToken) {
        if (gapTimer) { clearInterval(gapTimer); gapTimer = null; }
        return;
      }
      left -= 1;
      if (left <= 0) {
        if (gapTimer) { clearInterval(gapTimer); gapTimer = null; }
        emitSnapshot({ gapCountdown: 0 });
        playPlaylistTrack(latest, step.trackIndex, step.repeatIndex, 0);
      } else {
        emitSnapshot({ gapCountdown: left });
      }
    }, 1000);
  } else {
    playPlaylistTrack(latest, step.trackIndex, step.repeatIndex, 0);
  }
}

function bindNativeMediaListenerOnce(): void {
  if (nativeListenerBound || !Capacitor.isNativePlatform()) return;
  nativeListenerBound = true;
  try {
    void NoorMediaNative.addListener?.('playlistMediaEvent', (data) => {
      const ev = data?.event;
      const token = sessionToken;
      if (ev === 'playing') {
        emitSnapshot({
          isPlaying: true,
          isPaused: false,
          isBuffering: false,
          currentTimeSec: Number(data.currentTime || 0),
          durationSec: Number(data.duration || snapshot.durationSec || 0),
        });
      } else if (ev === 'paused') {
        emitSnapshot({
          isPlaying: true,
          isPaused: true,
          isBuffering: false,
          currentTimeSec: Number(data.currentTime || snapshot.currentTimeSec),
          durationSec: Number(data.duration || snapshot.durationSec),
        });
      } else if (ev === 'buffering') {
        emitSnapshot({ isBuffering: true });
      } else if (ev === 'progress') {
        emitSnapshot({
          currentTimeSec: Number(data.currentTime || 0),
          durationSec: Number(data.duration || snapshot.durationSec || 0),
        });
      } else if (ev === 'ended') {
        handleTrackCompleted(token);
      } else if (ev === 'next') {
        skipNextPlaylistTrack();
      } else if (ev === 'prev') {
        skipPrevPlaylistTrack();
      } else if (ev === 'stopped') {
        stopPlaylistEngine();
      } else if (ev === 'error') {
        const latest = getLatestPlaylist();
        if (latest && currentUrlAttempt + 1 < currentUrlsList.length) {
          playPlaylistTrack(latest, snapshot.trackIndex, snapshot.repeatIndex, currentUrlAttempt + 1);
        } else if (latest) {
          const step = computeNextPlaybackStep(
            { trackIndex: snapshot.trackIndex, repeatIndex: snapshot.repeatIndex },
            latest
          );
          if (step.action === 'play') {
            playPlaylistTrack(latest, step.trackIndex, step.repeatIndex, 0);
          } else {
            stopPlaylistEngine('عدم دسترسی به اینترنت برای فایل آنلاین؛ برای پخش بدون اینترنت از «⚡ بسته ۱۰۰٪ آفلاین» استفاده کنید.');
          }
        }
      }
    });
  } catch {}
}

export function stopPlaylistEngine(msg?: string): void {
  sessionToken += 1;
  releaseGlobalAudioChannel('quran_playlist');
  clearTimers();

  if (Capacitor.isNativePlatform()) {
    try { void NoorMediaNative.stopNativePlaylist?.(); } catch {}
  }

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

  try {
    if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
      navigator.mediaSession.playbackState = 'none';
    }
  } catch {}

  emitSnapshot({
    isPlaying: false,
    isPaused: false,
    isBuffering: false,
    currentTimeSec: 0,
    durationSec: 0,
    statusMessage: msg ?? null,
  });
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
  if (Capacitor.isNativePlatform()) {
    if (snapshot.isPlaying) {
      try { void NoorMediaNative.setNativePlaylistRate?.({ playbackRate: safe }); } catch {}
    }
  } else if (webAudioEl) {
    applyWebRate(webAudioEl, safe);
  }
}

export function setPlaylistEngineStatusMessage(msg: string | null): void {
  emitSnapshot({ statusMessage: msg });
}

export function playPlaylistTrack(
  playlist: QuranPlaylist,
  trackIdx: number,
  repeatIdx = 1,
  urlAttempt = 0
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
  const remoteFastUrls = prioritizeIranFastDownloadUrls(
    rawUrls.filter((u) => /^https?:\/\//i.test(u) && !u.includes('_capacitor_file_'))
  );

  let urls: string[];
  if (Capacitor.isNativePlatform()) {
    const localFsPath = nativeAssetIdEarly ? getOfflineAudioPath(nativeAssetIdEarly) : null;
    if (localFsPath) {
      urls = [`file://${localFsPath}`, ...remoteFastUrls];
    } else if (offTrackEarly) {
      urls = [offTrackEarly.audioUrl, ...remoteFastUrls];
    } else {
      urls = remoteFastUrls.length > 0 ? remoteFastUrls : rawUrls;
    }
  } else {
    const localWebOrBlob = rawUrls.filter((u) => !/^https?:\/\//i.test(u));
    urls = [...localWebOrBlob, ...remoteFastUrls];
  }

  currentUrlsList = urls;
  currentUrlAttempt = urlAttempt;
  const targetUrl = urls[urlAttempt];

  if (!targetUrl) {
    const nextStep = computeNextPlaybackStep({ trackIndex: safeIdx, repeatIndex: repeatIdx }, playlist);
    if (nextStep.action === 'stop') {
      stopPlaylistEngine('اتصال به سرور تلاوت برقرار نشد؛ می‌توانید از بسته ۱۰۰٪ آفلاین استفاده کنید.');
    } else {
      emitSnapshot({ statusMessage: `عبور از ${trackInfo.titleFa} و رفتن به مورد بعدی...` });
      playPlaylistTrack(playlist, nextStep.trackIndex, nextStep.repeatIndex, 0);
    }
    return;
  }

  sessionToken += 1;
  const myToken = sessionToken;

  if (gapTimer) { clearInterval(gapTimer); gapTimer = null; }
  claimGlobalAudioChannel('quran_playlist', () => stopPlaylistEngine());

  const reciterName = trackInfo.isOffline
    ? trackInfo.subtitleFa
    : QURAN_RECITERS.find((r) => r.id === playlist.reciterId)?.nameFa || 'تلاوت قرآن';

  emitSnapshot({
    playlistId: playlist.id,
    playlistName: playlist.name,
    trackId,
    trackTitleFa: trackInfo.titleFa,
    trackSubtitleFa: reciterName,
    isOfflineTrack: trackInfo.isOffline,
    isPlaying: true,
    isPaused: false,
    isBuffering: true,
    trackIndex: safeIdx,
    repeatIndex: repeatIdx,
    totalTracks: playlist.surahNumbers.length,
    currentTimeSec: 0,
    durationSec: 0,
    gapCountdown: 0,
    statusMessage: null,
    speed: playlist.speed,
  });

  // Native Android Foreground MediaSession Service (keeps playing when app is minimized or screen locked!)
  if (Capacitor.isNativePlatform()) {
    bindNativeMediaListenerOnce();
    // On retry attempts (urlAttempt > 0), omit assetId so native service actually tries the next remote mirror
    // instead of reopening a potentially corrupt local file in a loop.
    const nativeAssetId = urlAttempt === 0 ? nativeAssetIdEarly : '';
    const fallbackUrl = urls[urlAttempt + 1] || '';

    if (urlAttempt === 0 && trackId >= 1 && trackId <= 114 && !isSurahSavedOnDevice(trackId, playlist.reciterId)) {
      void downloadSurahToDeviceVault(trackId, playlist.reciterId);
    }

    void NoorMediaNative.playNativePlaylistTrack?.({
      title: trackInfo.titleFa,
      subtitle: `${reciterName} · ${toFaDigits(playlist.speed)}x`,
      album: playlist.name,
      audioUrl: targetUrl,
      assetId: nativeAssetId,
      fallbackUrl,
      playbackRate: playlist.speed,
    }).catch(() => {
      if (myToken === sessionToken) {
        playViaWebAudio(playlist, safeIdx, repeatIdx, urlAttempt, targetUrl, urls, trackId, trackInfo, reciterName, myToken);
      }
    });
    return;
  }

  // Web & iOS Safari PWA persistent engine + MediaSession Lock Screen controls
  playViaWebAudio(playlist, safeIdx, repeatIdx, urlAttempt, targetUrl, urls, trackId, trackInfo, reciterName, myToken);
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
  myToken: number
): void {
  const el = ensureWebAudio();
  el.onended = null;
  el.onerror = null;
  el.ontimeupdate = null;
  el.onloadedmetadata = null;
  el.onplaying = null;
  try { el.pause(); } catch {}

  el.src = targetUrl;
  applyWebRate(el, playlist.speed);

  el.onloadedmetadata = () => {
    if (myToken !== sessionToken) return;
    const latest = getLatestPlaylist(playlist);
    applyWebRate(el, latest?.speed ?? playlist.speed);
    if (Number.isFinite(el.duration)) emitSnapshot({ durationSec: el.duration });
  };

  el.onplaying = () => {
    if (myToken !== sessionToken) return;
    if (stallTimer) { clearTimeout(stallTimer); stallTimer = null; }
    emitSnapshot({ isBuffering: false, isPaused: false, isPlaying: true });
    const latest = getLatestPlaylist(playlist);
    applyWebRate(el, latest?.speed ?? playlist.speed);
    const activeReciter = latest?.reciterId ?? playlist.reciterId;
    if (trackId >= 1 && trackId <= 114 && !isSurahSavedOnDevice(trackId, activeReciter)) {
      void downloadSurahToDeviceVault(trackId, activeReciter);
    }
  };

  el.ontimeupdate = () => {
    if (myToken !== sessionToken) return;
    emitSnapshot({
      currentTimeSec: el.currentTime || 0,
      ...(Number.isFinite(el.duration) && el.duration > 0 ? { durationSec: el.duration } : {}),
    });
  };

  el.onerror = () => {
    if (myToken !== sessionToken) return;
    emitSnapshot({ isBuffering: false });
    const latest = getLatestPlaylist(playlist) || playlist;
    if (urlAttempt + 1 < urls.length) {
      playPlaylistTrack(latest, safeIdx, repeatIdx, urlAttempt + 1);
    } else {
      const nextStep = computeNextPlaybackStep({ trackIndex: safeIdx, repeatIndex: repeatIdx }, latest);
      if (nextStep.action === 'stop') {
        stopPlaylistEngine('عدم دسترسی به اینترنت برای فایل آنلاین؛ برای پخش بدون اینترنت از «⚡ بسته ۱۰۰٪ آفلاین» استفاده کنید.');
      } else {
        playPlaylistTrack(latest, nextStep.trackIndex, nextStep.repeatIndex, 0);
      }
    }
  };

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

  if (stallTimer) { clearTimeout(stallTimer); stallTimer = null; }
  stallTimer = setTimeout(() => {
    if (myToken !== sessionToken) return;
    if (el.readyState < 2 || el.paused) {
      if (urlAttempt + 1 < urls.length) {
        const latest = getLatestPlaylist(playlist) || playlist;
        emitSnapshot({ statusMessage: 'تعویض خودکار به سرور سریع‌تر...' });
        playPlaylistTrack(latest, safeIdx, repeatIdx, urlAttempt + 1);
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
      if (stallTimer) { clearTimeout(stallTimer); stallTimer = null; }
      const errName = (err as { name?: string } | null)?.name || '';
      if (errName === 'NotAllowedError') {
        emitSnapshot({
          isBuffering: false,
          isPaused: true,
          statusMessage: 'برای شروع پخش یک‌بار دیگر روی دکمه پخش بزنید.',
        });
        return;
      }
      const latest = getLatestPlaylist(playlist) || playlist;
      if (urlAttempt + 1 < urls.length) {
        playPlaylistTrack(latest, safeIdx, repeatIdx, urlAttempt + 1);
      } else {
        const nextStep = computeNextPlaybackStep({ trackIndex: safeIdx, repeatIndex: repeatIdx }, latest);
        if (nextStep.action === 'play') {
          playPlaylistTrack(latest, nextStep.trackIndex, nextStep.repeatIndex, 0);
        } else {
          stopPlaylistEngine('اتصال به سرور تلاوت برقرار نشد؛ اینترنت را چک کنید یا از بسته ۱۰۰٪ آفلاین استفاده نمایید.');
        }
      }
    }
  );
}

export function togglePlaylistPlayPause(fallbackPlaylist?: QuranPlaylist): void {
  if (snapshot.isPlaying && !snapshot.isPaused) {
    if (Capacitor.isNativePlatform()) {
      try { void NoorMediaNative.pauseNativePlaylist?.(); } catch {}
    } else if (webAudioEl) {
      try { webAudioEl.pause(); } catch {}
    }
    try {
      if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
        navigator.mediaSession.playbackState = 'paused';
      }
    } catch {}
    emitSnapshot({ isPaused: true });
    return;
  }

  if (snapshot.isPlaying && snapshot.isPaused) {
    const latest = getLatestPlaylist(fallbackPlaylist);
    if (Capacitor.isNativePlatform()) {
      try { void NoorMediaNative.resumeNativePlaylist?.(); } catch {}
    } else if (webAudioEl) {
      applyWebRate(webAudioEl, latest?.speed ?? snapshot.speed);
      void webAudioEl.play().catch(() => {});
    }
    try {
      if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
        navigator.mediaSession.playbackState = 'playing';
      }
    } catch {}
    emitSnapshot({ isPaused: false });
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