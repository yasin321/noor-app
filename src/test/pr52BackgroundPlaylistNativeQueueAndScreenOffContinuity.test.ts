import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Capacitor } from '@capacitor/core';
import {
  playPlaylistTrack,
  stopPlaylistEngine,
  getPlaylistEngineSnapshot,
} from '@/lib/quranPlaylistEngine';
import { saveQuranPlaylists, type QuranPlaylist } from '@/lib/quranPlaylistStore';

describe('PR #52: Screen-Off Continuous Playlist Playback (Native Queue Auto-Advance, WifiLock, MainActivity WebView Keep-Alive & Wall-Clock Gap)', () => {
  beforeEach(() => {
    localStorage.clear();
    if (typeof window !== 'undefined' && window.HTMLMediaElement) {
      vi.spyOn(window.HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
      vi.spyOn(window.HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
      vi.spyOn(window.HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
    }
    stopPlaylistEngine();
  });

  afterEach(() => {
    stopPlaylistEngine();
    vi.restoreAllMocks();
  });

  it('wires native queue auto-advance, WifiLock, mp.setWakeMode & active-only MainActivity WebView keep-alive in Android Java', () => {
    const svcJava = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/noor/app/NoorMediaSessionService.java'),
      'utf8'
    );
    const pluginJava = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/noor/app/NoorAlarmPlugin.java'),
      'utf8'
    );
    const mainJava = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/noor/app/MainActivity.java'),
      'utf8'
    );

    expect(svcJava).toContain('private static final class NativeQueueItem');
    expect(svcJava).toContain('loadNativeQueueFromJson(queueJson, gapSec)');
    expect(svcJava).toContain('startNativeQueueStep(nextItem)');
    expect(svcJava).toContain('emitEvent("queue_advanced"');
    expect(svcJava).toContain('emitEvent("queue_finished"');
    expect(svcJava).toContain('mp.setWakeMode(getApplicationContext(), PowerManager.PARTIAL_WAKE_LOCK)');
    expect(svcJava).toContain('WifiManager.WifiLock wifiLock');
    expect(svcJava).toContain('public static boolean isActivelyPlaying()');

    expect(pluginJava).toContain('svc.putExtra("queueJson", queueJson)');
    expect(pluginJava).toContain('svc.putExtra("gapSeconds"');

    expect(mainJava).toContain('NoorMediaSessionService.isActivelyPlaying()');
    expect(mainJava).toContain('wv.resumeTimers()');
  });

  it('uses wall-clock Date.now() deadline (immune to background setInterval throttling) and handles native queue_advanced/queue_finished events', () => {
    const engineTs = fs.readFileSync(path.resolve('src/lib/quranPlaylistEngine.ts'), 'utf8');
    expect(engineTs).toContain('const deadlineMs = Date.now() + gap * 1000');
    expect(engineTs).toContain('visibilitychange');
    expect(engineTs).toContain("ev === 'queue_advanced'");
    expect(engineTs).toContain("ev === 'queue_finished'");
    expect(engineTs).toContain("queueJson: nativeQueueItems.length > 1 ? JSON.stringify(nativeQueueItems) : ''");
  });

  it('builds deterministic multi-track queue on web/native and exposes clean snapshot state', () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(false);
    const pl: QuranPlaylist = {
      id: 'pl_screen_off_test',
      name: 'تست صفحه خاموش',
      surahNumbers: [56, 36, 67],
      reciterId: 'afasy',
      speed: 1.5,
      repeatEachSurah: 1,
      gapSeconds: 2,
      endBehavior: 'stop',
      sleepTimerMinutes: 0,
      updatedAt: '',
    };
    saveQuranPlaylists([pl]);

    playPlaylistTrack(pl, 0, 1, 0);
    const snap = getPlaylistEngineSnapshot();
    expect(snap.isPlaying).toBe(true);
    expect(snap.trackId).toBe(56);
    expect(snap.trackIndex).toBe(0);
    stopPlaylistEngine();
    expect(getPlaylistEngineSnapshot().isPlaying).toBe(false);
  });
});
