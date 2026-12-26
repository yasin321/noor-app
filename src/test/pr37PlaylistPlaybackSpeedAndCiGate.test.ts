import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mockNativeCalls = {
  play: vi.fn(async (_opts: Record<string, unknown>) => ({ started: true })),
  pause: vi.fn(async () => {}),
  resume: vi.fn(async () => {}),
  setRate: vi.fn(async (_opts: { playbackRate: number }) => {}),
  stop: vi.fn(async () => {}),
  listeners: [] as Array<(data: { event?: string; currentTime?: number; duration?: number }) => void>,
};

let mockIsNative = false;

vi.mock('@capacitor/core', () => ({
  Capacitor: {
    isNativePlatform: () => mockIsNative,
    convertFileSrc: (p: string) => `https://localhost/_capacitor_file_${p}`,
  },
  registerPlugin: () => ({
    playNativePlaylistTrack: (opts: Record<string, unknown>) => mockNativeCalls.play(opts),
    pauseNativePlaylist: () => mockNativeCalls.pause(),
    resumeNativePlaylist: () => mockNativeCalls.resume(),
    setNativePlaylistRate: (opts: { playbackRate: number }) => mockNativeCalls.setRate(opts),
    stopNativePlaylist: () => mockNativeCalls.stop(),
    addListener: async (_name: string, fn: (data: { event?: string; currentTime?: number; duration?: number }) => void) => {
      mockNativeCalls.listeners.push(fn);
      return { remove: async () => {} };
    },
  }),
}));

describe('PR #37: Bulletproof Playlist Playback, Live 0.75x-2x Speed Switching & Mandatory CI Regression Gate', () => {
  beforeEach(() => {
    localStorage.clear();
    mockIsNative = false;
    mockNativeCalls.play.mockClear();
    mockNativeCalls.pause.mockClear();
    mockNativeCalls.resume.mockClear();
    mockNativeCalls.setRate.mockClear();
    mockNativeCalls.stop.mockClear();
  });

  afterEach(async () => {
    const eng = await import('@/lib/quranPlaylistEngine');
    eng.stopPlaylistEngine();
  });

  it('plays downloaded surahs on Native Android at 2x via real file:// path (never _capacitor_file_), switches speeds live without stopping, and retries remote mirrors on error', async () => {
    mockIsNative = true;
    localStorage.setItem(
      'noor_offline_audio_paths_v1',
      JSON.stringify({ full_surah_036: '/data/user/0/ir.noorcompanion.app/files/adhans/full_surah_036.mp3' })
    );

    const eng = await import('@/lib/quranPlaylistEngine');
    const playlist = {
      id: 'preset_morning_routine',
      name: 'روتین صبحگاهی',
      surahNumbers: [36, 56],
      reciterId: 'afasy' as const,
      speed: 2 as const,
      repeatEachSurah: 1 as const,
      gapSeconds: 0 as const,
      endBehavior: 'stop' as const,
      sleepTimerMinutes: 0 as const,
      updatedAt: new Date().toISOString(),
    };

    eng.playPlaylistTrack(playlist, 0, 1, 0);
    expect(mockNativeCalls.play).toHaveBeenCalledTimes(1);
    const firstArg = mockNativeCalls.play.mock.calls[0][0];
    expect(firstArg.audioUrl).toBe('file:///data/user/0/ir.noorcompanion.app/files/adhans/full_surah_036.mp3');
    expect(String(firstArg.audioUrl)).not.toContain('_capacitor_file_');
    expect(String(firstArg.fallbackUrl)).toContain('download.quranicaudio.com');
    expect(firstArg.assetId).toBe('full_surah_036');
    expect(firstArg.playbackRate).toBe(2);
    // No racing setNativePlaylistRate fired during start
    expect(mockNativeCalls.setRate).not.toHaveBeenCalled();

    // Live mid-playback speed switches across the full range
    for (const rate of [1.5, 0.75, 1, 1.75, 2]) {
      eng.setPlaylistEngineRate(rate);
      expect(eng.getPlaylistEngineSnapshot().speed).toBe(rate);
      expect(eng.getPlaylistEngineSnapshot().isPlaying).toBe(true);
    }
    expect(mockNativeCalls.setRate).toHaveBeenCalledTimes(5);
    expect(mockNativeCalls.setRate).toHaveBeenLastCalledWith({ playbackRate: 2 });

    // Pause -> change speed while paused -> resume without breaking state
    eng.togglePlaylistPlayPause(playlist);
    expect(eng.getPlaylistEngineSnapshot().isPaused).toBe(true);
    eng.setPlaylistEngineRate(1.25);
    expect(eng.getPlaylistEngineSnapshot().speed).toBe(1.25);
    eng.togglePlaylistPlayPause(playlist);
    expect(eng.getPlaylistEngineSnapshot().isPaused).toBe(false);
    expect(mockNativeCalls.resume).toHaveBeenCalledTimes(1);

    // Retry attempt (urlAttempt=1) must clear assetId so it truly falls back to remote CDN
    eng.playPlaylistTrack(playlist, 0, 1, 1);
    const retryArg = mockNativeCalls.play.mock.calls[1][0];
    expect(retryArg.assetId).toBe('');
    expect(String(retryArg.audioUrl)).toContain('download.quranicaudio.com');
  });

  it('plays Web audio at 2x and updates playbackRate live across 0.75x..2x without pausing', async () => {
    mockIsNative = false;
    const fakeAudioInstances: Array<{
      src: string;
      playbackRate: number;
      defaultPlaybackRate: number;
      paused: boolean;
      readyState: number;
      duration: number;
      currentTime: number;
      preload: string;
      play: ReturnType<typeof vi.fn>;
      pause: ReturnType<typeof vi.fn>;
      load: ReturnType<typeof vi.fn>;
      removeAttribute: ReturnType<typeof vi.fn>;
    }> = [];

    const OriginalAudio = globalThis.Audio;
    globalThis.Audio = vi.fn().mockImplementation(() => {
      const inst = {
        src: '',
        playbackRate: 1,
        defaultPlaybackRate: 1,
        paused: true,
        readyState: 4,
        duration: 120,
        currentTime: 0,
        preload: 'auto',
        play: vi.fn(async function (this: { paused: boolean }) {
          this.paused = false;
        }),
        pause: vi.fn(function (this: { paused: boolean }) {
          this.paused = true;
        }),
        load: vi.fn(),
        removeAttribute: vi.fn(),
      };
      fakeAudioInstances.push(inst);
      return inst;
    });

    try {
      const eng = await import('@/lib/quranPlaylistEngine');
      const playlist = {
        id: 'web_test_list',
        name: 'تست وب',
        surahNumbers: [94],
        reciterId: 'afasy' as const,
        speed: 2 as const,
        repeatEachSurah: 1 as const,
        gapSeconds: 0 as const,
        endBehavior: 'stop' as const,
        sleepTimerMinutes: 0 as const,
        updatedAt: new Date().toISOString(),
      };

      eng.playPlaylistTrack(playlist, 0, 1, 0);
      await Promise.resolve();
      const el = fakeAudioInstances[fakeAudioInstances.length - 1];
      expect(el).toBeDefined();
      expect(el.src).toContain('download.quranicaudio.com');
      expect(el.playbackRate).toBe(2);

      eng.setPlaylistEngineRate(0.75);
      expect(el.playbackRate).toBe(0.75);
      expect(el.paused).toBe(false);

      eng.setPlaylistEngineRate(2);
      expect(el.playbackRate).toBe(2);
      expect(el.paused).toBe(false);
    } finally {
      globalThis.Audio = OriginalAudio;
    }
  });

  it('enforces Android NoorMediaSessionService single-prepareAsync, safe PlaybackParams, FD loading & CI Playwright gate', () => {
    const svcJava = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/noor/app/NoorMediaSessionService.java'),
      'utf8'
    );
    expect(svcJava).not.toContain('mp.prepare();');
    expect(svcJava).toContain('mp.prepareAsync();');
    expect(svcJava).toContain('private boolean isPrepared = false;');
    expect(svcJava).toContain('AUDIO_FALLBACK_MODE_DEFAULT');
    expect(svcJava).toContain('params.setPitch(1.0f);');
    expect(svcJava).toContain('decodeCapacitorLocalPath');
    expect(svcJava).toContain('FileInputStream');
    expect(svcJava).not.toContain('16384L');

    const qplSrc = fs.readFileSync(path.resolve('src/components/QuranPlaylistSection.tsx'), 'utf8');
    expect(qplSrc).toContain('setPlaylistEngineRate(sp)');

    const wfSrc = fs.readFileSync(path.resolve('.github/workflows/build-apk.yml'), 'utf8');
    expect(wfSrc).toContain('Mandatory Pre-Build E2E Regression Gate');
    expect(wfSrc).toContain('npx playwright test');
  });
});