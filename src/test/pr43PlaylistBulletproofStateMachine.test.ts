import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  createDefaultQuranPlaylists,
  OFFLINE_PLAYLIST_TRACKS,
  PLAYLIST_SPEED_OPTIONS,
} from '@/lib/quranPlaylistStore';
import { getOfflineAudioPath, OFFLINE_AUDIO_PATHS_KEY } from '@/lib/offlineMediaVault';

type MediaListener = (data: {
  event?: string;
  token?: number;
  currentTime?: number;
  duration?: number;
  assetId?: string;
}) => void;

let registeredMediaListener: MediaListener | null = null;
let mockResumeResult: { resumed: boolean } = { resumed: true };

const nativeBridge = {
  playNativePlaylistTrack: vi.fn(async (_opts: Record<string, unknown>) => ({ started: true })),
  pauseNativePlaylist: vi.fn(async () => {}),
  resumeNativePlaylist: vi.fn(async () => mockResumeResult),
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
      if (name === 'playlistMediaEvent') {
        registeredMediaListener = fn;
      }
      return { remove: async () => {} };
    },
  }),
}));

describe('PR #43: Bulletproof Playlist Engine (Stop -> Play, Pause/Resume Self-Healing, Offline Vault, Multi-Playlist, Speed & Seek)', () => {
  beforeEach(async () => {
    localStorage.clear();
    registeredMediaListener = null;
    mockResumeResult = { resumed: true };
    nativeBridge.playNativePlaylistTrack.mockClear();
    nativeBridge.pauseNativePlaylist.mockClear();
    nativeBridge.resumeNativePlaylist.mockClear();
    nativeBridge.seekNativePlaylist.mockClear();
    nativeBridge.setNativePlaylistRate.mockClear();
    nativeBridge.stopNativePlaylist.mockClear();
    const eng = await import('@/lib/quranPlaylistEngine');
    eng.resetPlaylistEngineForTests();
    nativeBridge.stopNativePlaylist.mockClear();
  });

  it('Scenario 1: Play -> Stop -> Play again works cleanly with ZERO stop-echo loop and ignores stale native stopped events', async () => {
    const eng = await import('@/lib/quranPlaylistEngine');
    const playlists = createDefaultQuranPlaylists();
    const offlinePl = playlists.find((p) => p.id === 'preset_offline_pack')!;
    const morningPl = playlists.find((p) => p.id === 'preset_morning_routine')!;

    // 1. Start playing offline pack
    eng.playPlaylistTrack(offlinePl, 0, 1, 0);
    expect(eng.getPlaylistEngineSnapshot().isPlaying).toBe(true);
    const firstToken = Number(nativeBridge.playNativePlaylistTrack.mock.calls[0][0].playToken);
    expect(firstToken).toBeGreaterThan(0);

    // 2. Press Stop
    eng.stopPlaylistEngine('پخش متوقف شد.');
    expect(eng.getPlaylistEngineSnapshot().isPlaying).toBe(false);
    expect(nativeBridge.stopNativePlaylist).toHaveBeenCalledTimes(1);

    // 3. Immediately start playing another playlist (Morning Routine at 2x)
    eng.playPlaylistTrack(morningPl, 0, 1, 0);
    const secondCall = nativeBridge.playNativePlaylistTrack.mock.calls[1][0];
    const secondToken = Number(secondCall.playToken);
    expect(secondToken).toBeGreaterThan(firstToken);
    expect(secondCall.playbackRate).toBe(2);
    expect(eng.getPlaylistEngineSnapshot().isPlaying).toBe(true);
    expect(eng.getPlaylistEngineSnapshot().playlistId).toBe(morningPl.id);

    // 4. Simulate a delayed stale "stopped" or "error" broadcast from the OLD track token -> MUST be ignored!
    registeredMediaListener?.({ event: 'stopped', token: firstToken });
    registeredMediaListener?.({ event: 'error', token: firstToken });
    expect(eng.getPlaylistEngineSnapshot().isPlaying).toBe(true);
    expect(eng.getPlaylistEngineSnapshot().playlistId).toBe(morningPl.id);
    expect(nativeBridge.stopNativePlaylist).toHaveBeenCalledTimes(1);

    // 5. Notification-initiated stop for the CURRENT token resets JS state WITHOUT echoing stopNativePlaylist back
    registeredMediaListener?.({ event: 'stopped', token: secondToken });
    expect(eng.getPlaylistEngineSnapshot().isPlaying).toBe(false);
    expect(nativeBridge.stopNativePlaylist).toHaveBeenCalledTimes(1);
  });

  it('Scenario 2: Pause -> Resume works normally AND self-heals from saved timestamp when Android reclaimed background service', async () => {
    const eng = await import('@/lib/quranPlaylistEngine');
    const playlists = createDefaultQuranPlaylists();
    const rizqPl = playlists.find((p) => p.id === 'preset_rizq_peace_pack')!;

    eng.playPlaylistTrack(rizqPl, 1, 1, 0);
    const token1 = Number(nativeBridge.playNativePlaylistTrack.mock.calls[0][0].playToken);

    // Native reports playback progress at 42s / 300s
    registeredMediaListener?.({ event: 'playing', token: token1, currentTime: 42, duration: 300 });
    expect(eng.getPlaylistEngineSnapshot().currentTimeSec).toBe(42);
    expect(eng.getPlaylistEngineSnapshot().durationSec).toBe(300);

    // Pause
    eng.togglePlaylistPlayPause(rizqPl);
    expect(eng.getPlaylistEngineSnapshot().isPaused).toBe(true);
    expect(nativeBridge.pauseNativePlaylist).toHaveBeenCalledTimes(1);

    // Normal resume while service is alive
    mockResumeResult = { resumed: true };
    eng.togglePlaylistPlayPause(rizqPl);
    await Promise.resolve();
    expect(eng.getPlaylistEngineSnapshot().isPaused).toBe(false);
    expect(nativeBridge.resumeNativePlaylist).toHaveBeenCalledTimes(1);
    expect(nativeBridge.playNativePlaylistTrack).toHaveBeenCalledTimes(1);

    // Pause again, then simulate Android killing background service (resumed: false) -> MUST auto-reload at 42000ms!
    eng.togglePlaylistPlayPause(rizqPl);
    mockResumeResult = { resumed: false };
    eng.togglePlaylistPlayPause(rizqPl);
    await Promise.resolve();
    await Promise.resolve();
    expect(nativeBridge.playNativePlaylistTrack).toHaveBeenCalledTimes(2);
    expect(nativeBridge.playNativePlaylistTrack.mock.calls[1][0].startPositionMs).toBe(42000);
  });

  it('Scenario 3: Corrupt local offline file auto-evicts from vault & every bundled offline track physically exists in public/adhans', async () => {
    const eng = await import('@/lib/quranPlaylistEngine');
    const playlists = createDefaultQuranPlaylists();
    const morningPl = playlists.find((p) => p.id === 'preset_morning_routine')!;

    // Verify ALL bundled offline tracks exist on disk (> 10 KB)
    for (const track of OFFLINE_PLAYLIST_TRACKS) {
      if (track.isBundledOffline !== false) {
        const rel = track.audioUrl.replace(/^\//, '');
        const abs = path.resolve('public', rel);
        expect(fs.existsSync(abs)).toBe(true);
        expect(fs.statSync(abs).size).toBeGreaterThan(10_000);
      }
    }

    // Verify duplicate file:// prefix is normalized cleanly
    localStorage.setItem(
      OFFLINE_AUDIO_PATHS_KEY,
      JSON.stringify({ full_surah_036: 'file:///data/user/0/ir.noorcompanion.app/files/adhans/full_surah_036.mp3' })
    );
    eng.playPlaylistTrack(morningPl, 0, 1, 0);
    const urlSent = String(nativeBridge.playNativePlaylistTrack.mock.calls[0][0].audioUrl);
    expect(urlSent).toBe('file:///data/user/0/ir.noorcompanion.app/files/adhans/full_surah_036.mp3');

    // Simulate native detecting corrupt cached file -> must evict from localStorage vault
    registeredMediaListener?.({ event: 'corrupt_local', assetId: 'full_surah_036' });
    expect(getOfflineAudioPath('full_surah_036')).toBeNull();
  });

  it('Scenario 4: Seamless switching across all 6 default playlists, all speed presets (0.75x..2x) & interactive Seek', async () => {
    const eng = await import('@/lib/quranPlaylistEngine');
    const playlists = createDefaultQuranPlaylists();
    expect(playlists.length).toBeGreaterThanOrEqual(6);

    for (const pl of playlists) {
      eng.playPlaylistTrack(pl, 0, 1, 0);
      expect(eng.getPlaylistEngineSnapshot().playlistId).toBe(pl.id);
      expect(eng.getPlaylistEngineSnapshot().isPlaying).toBe(true);
    }

    // All speed presets including returning to 1x
    for (const rate of PLAYLIST_SPEED_OPTIONS) {
      eng.setPlaylistEngineRate(rate);
      expect(eng.getPlaylistEngineSnapshot().speed).toBe(rate);
    }
    eng.setPlaylistEngineRate(1);
    expect(eng.getPlaylistEngineSnapshot().speed).toBe(1);

    // Seek updates snapshot and native bridge
    const lastToken = Number(
      nativeBridge.playNativePlaylistTrack.mock.calls[nativeBridge.playNativePlaylistTrack.mock.calls.length - 1][0]
        .playToken
    );
    registeredMediaListener?.({ event: 'playing', token: lastToken, currentTime: 5, duration: 240 });
    eng.seekPlaylistTo(120);
    expect(eng.getPlaylistEngineSnapshot().currentTimeSec).toBe(120);
    expect(nativeBridge.seekNativePlaylist).toHaveBeenCalledWith({ positionSec: 120 });

    // Android native contract checks
    const svcJava = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/noor/app/NoorMediaSessionService.java'),
      'utf8'
    );
    const gradle = fs.readFileSync(path.resolve('android/app/build.gradle'), 'utf8');
    expect(svcJava).toContain('notifyJs');
    expect(svcJava).toContain('ACTION_SEEK');
    expect(svcJava).toContain('corrupt_local');
    expect(gradle).toContain("noCompress 'mp3', 'ogg', 'm4a'");
  });
});