import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createDefaultQuranPlaylists } from '@/lib/quranPlaylistStore';
import { OFFLINE_AUDIO_PATHS_KEY } from '@/lib/offlineMediaVault';
import { prioritizeIranFastDownloadUrls } from '@/lib/surahOfflineVault';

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
  play: ReturnType<typeof vi.fn>;
  pause: ReturnType<typeof vi.fn>;
  load: ReturnType<typeof vi.fn>;
  removeAttribute: ReturnType<typeof vi.fn>;
}> = [];

const nativeBridge = {
  playNativePlaylistTrack: vi.fn(async (_opts: Record<string, unknown>) => ({ started: true })),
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

describe('PR #45: Zero-Silence Dual-Engine Fallback, AdhanForegroundService Parity & Verified Mirrors', () => {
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
        duration: 180,
        readyState: 4,
        paused: false,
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
    nativeBridge.stopNativePlaylist.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
    (globalThis as unknown as { Audio: unknown }).Audio = OriginalAudio;
  });

  it('AdhanForegroundService native parity: absolute path, background prepare(), CONTENT_TYPE_MUSIC, setVolume, AUDIO_FALLBACK_MODE_FAIL & reason forwarding', () => {
    const svcJava = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/noor/app/NoorMediaSessionService.java'),
      'utf8'
    );
    const pluginJava = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/noor/app/NoorAlarmPlugin.java'),
      'utf8'
    );

    expect(svcJava).toContain('mp.setDataSource(cached.getAbsolutePath());');
    expect(svcJava).toContain('prepareExecutor.execute');
    expect(svcJava).toContain('mp.prepareAsync();');
    expect(svcJava).toContain('mp.setVolume(1.0f, 1.0f);');
    expect(svcJava).toContain('AudioAttributes.CONTENT_TYPE_MUSIC');
    expect(svcJava).toContain('PlaybackParams.AUDIO_FALLBACK_MODE_FAIL');
    expect(svcJava).toContain('ev.putExtra("reason", reason);');
    expect(pluginJava).toContain('data.put("reason", reason);');
  });

  it('Zero-Silence Native Watchdog automatically switches offline vault track to WebView <audio> via convertFileSrc and routes Pause/Resume/Seek/Rate to it', async () => {
    const eng = await import('@/lib/quranPlaylistEngine');
    const rizqPl = createDefaultQuranPlaylists().find((p) => p.id === 'preset_rizq_peace_pack')!;
    localStorage.setItem(
      OFFLINE_AUDIO_PATHS_KEY,
      JSON.stringify({ full_surah_056: '/data/user/0/ir.noorcompanion.app/files/adhans/full_surah_056.mp3' })
    );

    eng.playPlaylistTrack(rizqPl, 0, 1, 0);
    expect(eng.getActivePlaybackBackendForTests()).toBe('native');
    expect(nativeBridge.playNativePlaylistTrack).toHaveBeenCalledTimes(1);

    // Native hangs without emitting 'playing' for 4s -> watchdog MUST hand over seamlessly to WebView <audio>
    await vi.advanceTimersByTimeAsync(4100);
    expect(eng.getActivePlaybackBackendForTests()).toBe('web');
    expect(nativeBridge.stopNativePlaylist).toHaveBeenCalledTimes(1);
    expect(createdAudioEls.length).toBeGreaterThanOrEqual(1);
    const webEl = createdAudioEls[createdAudioEls.length - 1];
    expect(webEl.src).toBe('https://localhost/_capacitor_file_/data/user/0/ir.noorcompanion.app/files/adhans/full_surah_056.mp3');
    expect(webEl.play).toHaveBeenCalled();

    // Pause, Speed & Seek now control webAudioEl directly (NOT dead native bridge!)
    eng.togglePlaylistPlayPause(rizqPl);
    expect(webEl.pause).toHaveBeenCalled();
    expect(nativeBridge.pauseNativePlaylist).not.toHaveBeenCalled();

    eng.setPlaylistEngineRate(1.5);
    expect(webEl.playbackRate).toBe(1.5);
    expect(nativeBridge.setNativePlaylistRate).not.toHaveBeenCalled();

    eng.seekPlaylistTo(65);
    expect(webEl.currentTime).toBe(65);
    expect(nativeBridge.seekNativePlaylist).not.toHaveBeenCalled();
  });

  it('Prioritizes live-verified Iran mirrors (quranicaudio -> mp3quran -> islamic.network) ahead of timed-out cdn.alislam.ru', () => {
    const sorted = prioritizeIranFastDownloadUrls([
      'https://cdn.alislam.ru/quran/audio-surah/128/ar.alafasy/56.mp3',
      'https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy/56.mp3',
      'https://server8.mp3quran.net/afs/056.mp3',
      'https://download.quranicaudio.com/quran/mishaari_raashid_al_3afaasee/056.mp3',
    ]);
    expect(sorted[0]).toContain('download.quranicaudio.com');
    expect(sorted[1]).toContain('mp3quran.net');
    expect(sorted[2]).toContain('cdn.islamic.network');
    expect(sorted[3]).toContain('cdn.alislam.ru');
  });
});