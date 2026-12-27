import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createDefaultQuranPlaylists, type QuranPlaylist } from '@/lib/quranPlaylistStore';

type MediaListener = (data: {
  event?: string;
  token?: number;
  currentTime?: number;
  duration?: number;
  assetId?: string;
}) => void;

let registeredMediaListener: MediaListener | null = null;
let mockOnline = true;

Object.defineProperty(globalThis.navigator, 'onLine', {
  configurable: true,
  get: () => mockOnline,
});

const nativeBridge = {
  playNativePlaylistTrack: vi.fn(async (_opts: Record<string, unknown>) => ({ started: true })),
  pauseNativePlaylist: vi.fn(async () => {}),
  resumeNativePlaylist: vi.fn(async () => ({ resumed: true })),
  seekNativePlaylist: vi.fn(async (_opts: { positionSec: number }) => {}),
  setNativePlaylistRate: vi.fn(async (_opts: { playbackRate: number }) => {}),
  stopNativePlaylist: vi.fn(async () => {}),
  downloadAdhanAudio: vi.fn(async (_opts: Record<string, unknown>) => ({
    downloaded: true,
    path: '/data/user/0/ir.noorcompanion.app/files/adhans/full_surah_036.mp3',
    sizeBytes: 120_000,
  })),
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
    downloadAdhanAudio: (opts: Record<string, unknown>) => nativeBridge.downloadAdhanAudio(opts),
    addListener: async (name: string, fn: MediaListener) => {
      if (name === 'playlistMediaEvent') {
        registeredMediaListener = fn;
      }
      return { remove: async () => {} };
    },
  }),
}));

describe('PR #44: 6 Audited Native, Engine & UI Playlist Fixes', () => {
  beforeEach(async () => {
    localStorage.clear();
    mockOnline = true;
    registeredMediaListener = null;
    nativeBridge.playNativePlaylistTrack.mockClear();
    nativeBridge.pauseNativePlaylist.mockClear();
    nativeBridge.resumeNativePlaylist.mockClear();
    nativeBridge.seekNativePlaylist.mockClear();
    nativeBridge.setNativePlaylistRate.mockClear();
    nativeBridge.stopNativePlaylist.mockClear();
    nativeBridge.downloadAdhanAudio.mockClear();
    const eng = await import('@/lib/quranPlaylistEngine');
    eng.resetPlaylistEngineForTests();
    nativeBridge.stopNativePlaylist.mockClear();
  });

  it('Fix #1-#4 (Android Native Contracts): rapid Stop->Play startId, Android 12-16 background startService, startup corrupt sweep & appliedRate', () => {
    const svcJava = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/noor/app/NoorMediaSessionService.java'),
      'utf8'
    );
    const pluginJava = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/noor/app/NoorAlarmPlugin.java'),
      'utf8'
    );
    const uiTsx = fs.readFileSync(path.resolve('src/components/QuranPlaylistSection.tsx'), 'utf8');

    // Fix #1: ACTION_PLAY_TRACK restores serviceRunning=true and stopAndRelease uses stopSelf(stopStartId)
    expect(svcJava).toContain('serviceRunning = true;');
    expect(svcJava).toContain('lastStartId = startId;');
    expect(svcJava).toContain('stopSelf(stopStartId);');

    // Fix #2: playNativePlaylistTrack uses startService when service is already running (Android 12-16 safe)
    expect(pluginJava).toContain('if (NoorMediaSessionService.isServiceRunning()) {');
    expect(pluginJava).toContain('ctx.startService(svc);');

    // Fix #3: resolveOfflineVaultListing validates & auto-deletes corrupt/HTML audio files on startup
    expect(pluginJava).toContain('private boolean isValidOfflineAudioFile(File file)');
    expect(pluginJava).toContain('if (isAudioExt && !isValidOfflineAudioFile(f))');

    // Fix #4: appliedRate avoids redundant setPlaybackParams(1.0f) on Android 8/9 while keeping 2x -> 1x intact
    expect(svcJava).toContain('private float appliedRate = 1.0f;');
    expect(svcJava).toContain('if (Math.abs(currentRate - appliedRate) > 0.01f)');
    expect(svcJava).toContain('appliedRate = rateTry;');

    // Fix #6 UI: smooth dragSeekSec commits seek on release instead of spamming native intents
    expect(uiTsx).toContain('const [dragSeekSec, setDragSeekSec] = useState<number | null>(null);');
    expect(uiTsx).toContain('onPointerUp={commitDragSeek}');
    expect(uiTsx).toContain('onTouchEnd={commitDragSeek}');
    expect(uiTsx).toContain('syncPlaylistQueueMutation(');
  });

  it('Fix #5A: Defers background vault download until native playing event fires (zero bandwidth competition during buffering)', async () => {
    const eng = await import('@/lib/quranPlaylistEngine');
    const morningPl = createDefaultQuranPlaylists().find((p) => p.id === 'preset_morning_routine')!;

    eng.playPlaylistTrack(morningPl, 0, 1, 0);
    await Promise.resolve();
    // Must NOT download while still buffering
    expect(nativeBridge.downloadAdhanAudio).not.toHaveBeenCalled();

    const token = Number(nativeBridge.playNativePlaylistTrack.mock.calls[0][0].playToken);
    registeredMediaListener?.({ event: 'playing', token, currentTime: 0.5, duration: 320 });
    await Promise.resolve();
    expect(nativeBridge.downloadAdhanAudio).toHaveBeenCalledTimes(1);
  });

  it('Fix #5B: Skips already-tried native fallbackUrl on error (jumps from urls[0]+urls[1] straight to urls[2])', async () => {
    const eng = await import('@/lib/quranPlaylistEngine');
    const morningPl = createDefaultQuranPlaylists().find((p) => p.id === 'preset_morning_routine')!;

    eng.playPlaylistTrack(morningPl, 0, 1, 0);
    const call1 = nativeBridge.playNativePlaylistTrack.mock.calls[0][0];
    const url0 = String(call1.audioUrl);
    const url1 = String(call1.fallbackUrl);
    const token1 = Number(call1.playToken);
    expect(url0).toMatch(/^https?:\/\//);
    expect(url1).toMatch(/^https?:\/\//);
    expect(url1).not.toBe(url0);

    // Native already tried url0 AND fallbackUrl (url1) before emitting 'error'
    registeredMediaListener?.({ event: 'error', token: token1 });
    expect(nativeBridge.playNativePlaylistTrack).toHaveBeenCalledTimes(2);
    const call2 = nativeBridge.playNativePlaylistTrack.mock.calls[1][0];
    const url2 = String(call2.audioUrl);
    expect(url2).not.toBe(url0);
    expect(url2).not.toBe(url1);
  });

  it('Fix #5C: Airplane mode fast-fails uncached online tracks cleanly & never infinite-loops on repeat_all', async () => {
    const eng = await import('@/lib/quranPlaylistEngine');
    mockOnline = false;

    const repeatAllOnlinePl: QuranPlaylist = {
      ...createDefaultQuranPlaylists().find((p) => p.id === 'preset_morning_routine')!,
      endBehavior: 'repeat_all',
    };

    eng.playPlaylistTrack(repeatAllOnlinePl, 0, 1, 0);
    expect(nativeBridge.playNativePlaylistTrack).not.toHaveBeenCalled();
    expect(eng.getPlaylistEngineSnapshot().isPlaying).toBe(false);
    expect(eng.getPlaylistEngineSnapshot().statusMessage).toContain('اینترنت گوشی قطع است');

    // Bundled offline pack STILL plays immediately in airplane mode!
    const offlinePl = createDefaultQuranPlaylists().find((p) => p.id === 'preset_offline_pack')!;
    eng.playPlaylistTrack(offlinePl, 0, 1, 0);
    expect(nativeBridge.playNativePlaylistTrack).toHaveBeenCalledTimes(1);
    expect(eng.getPlaylistEngineSnapshot().isPlaying).toBe(true);
  });

  it('Fix #6: syncPlaylistQueueMutation keeps trackIndex & totalTracks accurate on reorder and delete', async () => {
    const eng = await import('@/lib/quranPlaylistEngine');
    const morningPl = createDefaultQuranPlaylists().find((p) => p.id === 'preset_morning_routine')!;
    // surahNumbers: [36, 56, 51, 97] -> play index 2 (surah 51)
    eng.playPlaylistTrack(morningPl, 2, 1, 0);
    expect(eng.getPlaylistEngineSnapshot().trackIndex).toBe(2);
    expect(eng.getPlaylistEngineSnapshot().totalTracks).toBe(4);

    // Move index 2 up to index 1 -> active trackIndex must follow to 1
    eng.syncPlaylistQueueMutation(morningPl.id, [36, 51, 56, 97], { type: 'move', from: 2, to: 1 });
    expect(eng.getPlaylistEngineSnapshot().trackIndex).toBe(1);

    // Remove index 0 (before active track 1) -> active trackIndex must shift to 0
    eng.syncPlaylistQueueMutation(morningPl.id, [51, 56, 97], { type: 'remove', index: 0 });
    expect(eng.getPlaylistEngineSnapshot().trackIndex).toBe(0);
    expect(eng.getPlaylistEngineSnapshot().totalTracks).toBe(3);

    // Remove currently playing index 0 while playing -> advances cleanly to next track (surah 56)
    eng.syncPlaylistQueueMutation(morningPl.id, [56, 97], { type: 'remove', index: 0 });
    expect(eng.getPlaylistEngineSnapshot().isPlaying).toBe(true);
    expect(eng.getPlaylistEngineSnapshot().trackId).toBe(56);
    expect(eng.getPlaylistEngineSnapshot().trackIndex).toBe(0);
  });
});