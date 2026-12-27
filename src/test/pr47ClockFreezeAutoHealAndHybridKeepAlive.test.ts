import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createDefaultQuranPlaylists } from '@/lib/quranPlaylistStore';
import { OFFLINE_AUDIO_PATHS_KEY } from '@/lib/offlineMediaVault';

type MediaListener = (data: {
  event?: string;
  token?: number;
  currentTime?: number;
  duration?: number;
  assetId?: string;
  reason?: string;
}) => void;

let registeredMediaListener: MediaListener | null = null;
const createdAudioEls: Array<{
  src: string;
  playbackRate: number;
  currentTime: number;
  duration: number;
  paused: boolean;
  onloadedmetadata: (() => void) | null;
  play: ReturnType<typeof vi.fn>;
  pause: ReturnType<typeof vi.fn>;
  load: ReturnType<typeof vi.fn>;
  removeAttribute: ReturnType<typeof vi.fn>;
}> = [];

const nativeBridge = {
  playNativePlaylistTrack: vi.fn(async (_opts: Record<string, unknown>) => ({ started: true })),
  startNativeWebKeepAlive: vi.fn(async (_opts: Record<string, unknown>) => {}),
  pauseNativePlaylist: vi.fn(async () => {}),
  resumeNativePlaylist: vi.fn(async () => ({ resumed: true })),
  seekNativePlaylist: vi.fn(async (_opts: { positionSec: number }) => {}),
  setNativePlaylistRate: vi.fn(async (_opts: { playbackRate: number }) => {}),
  stopNativePlaylist: vi.fn(async () => {}),
};

vi.mock('@capacitor/core', () => ({
  Capacitor: {
    isNativePlatform: () => true,
    getPlatform: () => 'android',
    convertFileSrc: (p: string) => `https://localhost/_capacitor_file_${p}`,
  },
  registerPlugin: () => ({
    playNativePlaylistTrack: (opts: Record<string, unknown>) => nativeBridge.playNativePlaylistTrack(opts),
    startNativeWebKeepAlive: (opts: Record<string, unknown>) => nativeBridge.startNativeWebKeepAlive(opts),
    pauseNativePlaylist: () => nativeBridge.pauseNativePlaylist(),
    resumeNativePlaylist: () => nativeBridge.resumeNativePlaylist(),
    seekNativePlaylist: (opts: { positionSec: number }) => nativeBridge.seekNativePlaylist(opts),
    setNativePlaylistRate: (opts: { playbackRate: number }) => nativeBridge.setNativePlaylistRate(opts),
    stopNativePlaylist: () => nativeBridge.stopNativePlaylist(),
    addListener: async (name: string, fn: MediaListener) => {
      if (name === 'playlistMediaEvent') registeredMediaListener = fn;
      return { remove: async () => {} };
    },
  }),
}));

describe('PR #47: Huawei EMUI 9 00:00 Clock-Freeze Auto-Heal, Hybrid KeepAlive Notification & Session Fast-Path', () => {
  const OriginalAudio = globalThis.Audio;

  beforeEach(async () => {
    vi.useFakeTimers();
    localStorage.clear();
    registeredMediaListener = null;
    createdAudioEls.length = 0;
    Object.values(nativeBridge).forEach((fn) => fn.mockClear());

    (globalThis as unknown as { Audio: unknown }).Audio = vi.fn().mockImplementation(() => {
      const el = {
        src: '',
        preload: 'auto',
        playbackRate: 1,
        defaultPlaybackRate: 1,
        currentTime: 0,
        duration: 626,
        readyState: 4,
        paused: false,
        onloadedmetadata: null as (() => void) | null,
        play: vi.fn(async () => {
          el.paused = false;
        }),
        pause: vi.fn(() => {
          el.paused = true;
        }),
        load: vi.fn(),
        removeAttribute: vi.fn(),
      };
      createdAudioEls.push(el);
      return el;
    });

    const eng = await import('@/lib/quranPlaylistEngine');
    eng.resetPlaylistEngineForTests();
    Object.values(nativeBridge).forEach((fn) => fn.mockClear());
  });

  afterEach(() => {
    vi.useRealTimers();
    (globalThis as unknown as { Audio: unknown }).Audio = OriginalAudio;
  });

  it('Native Android Contracts: clockCheckRunnable, clock_stalled, ACTION_WEB_KEEPALIVE, AudioFocus release & CONTENT_TYPE_SPEECH for !=1x', () => {
    const svcJava = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/noor/app/NoorMediaSessionService.java'),
      'utf8'
    );
    const pluginJava = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/noor/app/NoorAlarmPlugin.java'),
      'utf8'
    );
    const uiTsx = fs.readFileSync(path.resolve('src/components/QuranPlaylistSection.tsx'), 'utf8');

    expect(svcJava).toContain('ACTION_WEB_KEEPALIVE');
    expect(svcJava).toContain('enterWebKeepAliveImmediately');
    expect(svcJava).toContain('clockCheckRunnable');
    expect(svcJava).toContain('emitEvent("clock_stalled"');
    expect(svcJava).toContain('AudioAttributes.CONTENT_TYPE_SPEECH');
    expect(svcJava).toContain('AudioAttributes.CONTENT_TYPE_MUSIC');
    expect(pluginJava).toContain('public void startNativeWebKeepAlive(PluginCall call)');
    expect(uiTsx).toContain('className="flex items-center justify-between text-[10px]" dir="ltr"');
  });

  it('Reproduces exact Huawei EMUI 9 bug (playing at 00:00 / 10:26 at 2x) -> auto-heals to WebView <audio> with Hybrid KeepAlive & 0ms next-track fast path', async () => {
    const eng = await import('@/lib/quranPlaylistEngine');
    const morningPl = createDefaultQuranPlaylists().find((p) => p.id === 'preset_morning_routine')!;
    localStorage.setItem(
      OFFLINE_AUDIO_PATHS_KEY,
      JSON.stringify({
        full_surah_036: '/data/user/0/ir.noorcompanion.app/files/adhans/full_surah_036.mp3',
        full_surah_056: '/data/user/0/ir.noorcompanion.app/files/adhans/full_surah_056.mp3',
      })
    );

    eng.playPlaylistTrack(morningPl, 0, 1, 0);
    const tok1 = Number(nativeBridge.playNativePlaylistTrack.mock.calls[0][0].playToken);
    expect(eng.getActivePlaybackBackendForTests()).toBe('native');

    // Exact reproduction of screenshot: native emits 'playing' at 00:00 with duration 626s (10:26), then clock freezes at 00:00!
    registeredMediaListener?.({ event: 'playing', token: tok1, currentTime: 0, duration: 626 });
    registeredMediaListener?.({ event: 'progress', token: tok1, currentTime: 0, duration: 626 });
    registeredMediaListener?.({ event: 'progress', token: tok1, currentTime: 0, duration: 626 });

    await vi.advanceTimersByTimeAsync(2900);

    // Must automatically heal to WebView <audio> at 2x AND activate Hybrid KeepAlive notification!
    expect(eng.getActivePlaybackBackendForTests()).toBe('web');
    expect(nativeBridge.startNativeWebKeepAlive).toHaveBeenCalledWith(
      expect.objectContaining({ playing: true })
    );
    const webEl = createdAudioEls[createdAudioEls.length - 1];
    expect(webEl.src).toContain('/_capacitor_file_/data/user/0/ir.noorcompanion.app/files/adhans/full_surah_036.mp3');
    expect(webEl.playbackRate).toBe(morningPl.speed);
    expect(webEl.play).toHaveBeenCalled();

    // Notification lock-screen Pause & Resume work seamlessly in Hybrid KeepAlive mode
    registeredMediaListener?.({ event: 'web_pause', token: tok1 });
    expect(eng.getPlaylistEngineSnapshot().isPaused).toBe(true);
    expect(webEl.pause).toHaveBeenCalled();

    registeredMediaListener?.({ event: 'web_resume', token: tok1 });
    expect(eng.getPlaylistEngineSnapshot().isPaused).toBe(false);

    // Next track skips broken native MediaPlayer in 0ms (session memory fast-path)
    nativeBridge.playNativePlaylistTrack.mockClear();
    eng.skipNextPlaylistTrack(morningPl);
    expect(nativeBridge.playNativePlaylistTrack).not.toHaveBeenCalled();
    expect(eng.getActivePlaybackBackendForTests()).toBe('web');
    expect(webEl.src).toContain('full_surah_056.mp3');

    // Notification Stop shuts down WebView <audio> cleanly
    registeredMediaListener?.({ event: 'stopped', token: tok1 });
    expect(eng.getPlaylistEngineSnapshot().isPlaying).toBe(false);
  });

  it('Native clock_stalled mid-track (e.g. after switching 1x -> 2x at 00:45) hands off to WebView <audio> at exact 45s timestamp', async () => {
    const eng = await import('@/lib/quranPlaylistEngine');
    const morningPl = createDefaultQuranPlaylists().find((p) => p.id === 'preset_morning_routine')!;
    localStorage.setItem(
      OFFLINE_AUDIO_PATHS_KEY,
      JSON.stringify({ full_surah_036: '/data/user/0/ir.noorcompanion.app/files/adhans/full_surah_036.mp3' })
    );

    eng.playPlaylistTrack(morningPl, 0, 1, 0);
    const tok1 = Number(nativeBridge.playNativePlaylistTrack.mock.calls[0][0].playToken);
    registeredMediaListener?.({ event: 'playing', token: tok1, currentTime: 0, duration: 626 });
    registeredMediaListener?.({ event: 'progress', token: tok1, currentTime: 45, duration: 626 });

    // Java's 1.4s clockCheckRunnable fires clock_stalled at 45s
    registeredMediaListener?.({
      event: 'clock_stalled',
      token: tok1,
      currentTime: 45,
      duration: 626,
      reason: 'NATIVE_RATE_CLOCK_FROZEN_2.0',
    });

    expect(eng.getActivePlaybackBackendForTests()).toBe('web');
    const webEl = createdAudioEls[createdAudioEls.length - 1];
    webEl.onloadedmetadata?.();
    expect(webEl.currentTime).toBe(45);
  });
});