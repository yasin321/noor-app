import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import {
  getAdhanFadeOutEnabled,
  setAdhanFadeOutEnabled,
  setAdhanDurationMode,
} from '@/lib/adhans';
import { resolveAdhanAudioForReminder } from '@/lib/reminderService';
import {
  QURAN_RECITERS,
  PLAYLIST_SPEED_OPTIONS,
  loadQuranPlaylists,
  createQuranPlaylist,
  updateQuranPlaylist,
  deleteQuranPlaylist,
  moveSurahInList,
  getReciterSurahUrls,
  estimatePlaylistDurationMinutes,
  computeNextPlaybackStep,
  OFFLINE_PLAYLIST_TRACKS,
  getOfflinePlaylistTrack,
} from '@/lib/quranPlaylistStore';

describe('Patch 1: User-Controlled Adhan Fade-Out & Personal Quran Playlist Engine', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('respects both ON and OFF user choices for Adhan fade-out across all duration stops', () => {
    expect(getAdhanFadeOutEnabled()).toBe(true);
    setAdhanDurationMode('30s');
    expect(resolveAdhanAudioForReminder('prayer_auto_dhuhr', 'اذان ظهر').fadeOutEnabled).toBe(true);

    setAdhanFadeOutEnabled(false);
    expect(getAdhanFadeOutEnabled()).toBe(false);
    expect(resolveAdhanAudioForReminder('prayer_auto_dhuhr', 'اذان ظهر').fadeOutEnabled).toBe(false);
    setAdhanDurationMode('10s');
    expect(resolveAdhanAudioForReminder('prayer_auto_maghrib', 'اذان مغرب').fadeOutEnabled).toBe(false);

    setAdhanFadeOutEnabled(true);
    expect(getAdhanFadeOutEnabled()).toBe(true);
    expect(resolveAdhanAudioForReminder('prayer_auto_maghrib', 'اذان مغرب').fadeOutEnabled).toBe(true);
  });

  it('verifies native Android honors user fadeOutEnabled preference in both plugin & foreground service', () => {
    const afs = fs.readFileSync(
      path.join(process.cwd(), 'android/app/src/main/java/com/noor/app/AdhanForegroundService.java'),
      'utf8'
    );
    expect(afs).toContain('activeFadeOutEnabled');
    expect(afs).toContain('adhan_fadeout_enabled');

    const nap = fs.readFileSync(
      path.join(process.cwd(), 'android/app/src/main/java/com/noor/app/NoorAlarmPlugin.java'),
      'utf8'
    );
    expect(nap).toContain('adhan_fadeout_enabled');
    expect(nap).toContain('fadeOutEnabled');
  });

  it('loads morning 2x auto-stop preset and supports full CRUD + reordering + speed duration scaling', () => {
    const initial = loadQuranPlaylists();
    expect(initial.length).toBeGreaterThanOrEqual(4);
    expect(initial[0].speed).toBe(2);
    expect(initial[0].endBehavior).toBe('stop');
    expect(initial.some((p) => p.id === 'preset_offline_pack')).toBe(true);
    expect(OFFLINE_PLAYLIST_TRACKS.length).toBeGreaterThanOrEqual(6);
    expect(getOfflinePlaylistTrack(1001)?.audioUrl).toBe('/adhans/dua_rajab_mousavi.mp3');
    expect(getOfflinePlaylistTrack(1002)?.audioUrl).toBe('/adhans/dua_shaban_salawat.mp3');
    expect(getReciterSurahUrls('afasy', 1001)).toEqual(['/adhans/dua_rajab_mousavi.mp3']);

    const custom = createQuranPlaylist('صبحگاهی اختصاصی من', [36, 56, 67], 2);
    expect(custom.surahNumbers).toEqual([36, 56, 67]);
    expect(loadQuranPlaylists().some((p) => p.id === custom.id)).toBe(true);

    const reordered = moveSurahInList(custom.surahNumbers, 2, 0);
    expect(reordered).toEqual([67, 36, 56]);
    updateQuranPlaylist(custom.id, { surahNumbers: reordered, speed: 1.5, reciterId: 'afasy' });

    const reloaded = loadQuranPlaylists().find((p) => p.id === custom.id);
    expect(reloaded?.surahNumbers).toEqual([67, 36, 56]);
    expect(reloaded?.speed).toBe(1.5);
    expect(reloaded?.reciterId).toBe('afasy');

    const dur1x = estimatePlaylistDurationMinutes([36, 56, 67], 1, 1, 0);
    const dur2x = estimatePlaylistDurationMinutes([36, 56, 67], 2, 1, 0);
    expect(dur2x).toBeLessThan(dur1x);

    const afterDelete = deleteQuranPlaylist(custom.id);
    expect(afterDelete.some((p) => p.id === custom.id)).toBe(false);
  });

  it('runs sequential playlist state-machine accurately for stop, repeat_all, per-surah repeat & empty queue', () => {
    // 1. Auto-stop at end of playlist
    const stopPl = { surahNumbers: [36, 56], repeatEachSurah: 1 as const, endBehavior: 'stop' as const };
    expect(computeNextPlaybackStep({ trackIndex: 0, repeatIndex: 1 }, stopPl)).toEqual({
      action: 'play',
      trackIndex: 1,
      repeatIndex: 1,
    });
    expect(computeNextPlaybackStep({ trackIndex: 1, repeatIndex: 1 }, stopPl)).toEqual({ action: 'stop' });

    // 2. Per-surah repeat (2x) before advancing
    const repEachPl = { surahNumbers: [36, 56], repeatEachSurah: 2 as const, endBehavior: 'stop' as const };
    expect(computeNextPlaybackStep({ trackIndex: 0, repeatIndex: 1 }, repEachPl)).toEqual({
      action: 'play',
      trackIndex: 0,
      repeatIndex: 2,
    });
    expect(computeNextPlaybackStep({ trackIndex: 0, repeatIndex: 2 }, repEachPl)).toEqual({
      action: 'play',
      trackIndex: 1,
      repeatIndex: 1,
    });

    // 3. Repeat full playlist when explicitly selected by user
    const loopPl = { surahNumbers: [36, 56], repeatEachSurah: 1 as const, endBehavior: 'repeat_all' as const };
    expect(computeNextPlaybackStep({ trackIndex: 1, repeatIndex: 1 }, loopPl)).toEqual({
      action: 'play',
      trackIndex: 0,
      repeatIndex: 1,
    });

    // 4. Empty queue safety + all reciter fallback URLs
    expect(computeNextPlaybackStep({ trackIndex: 0, repeatIndex: 1 }, { ...stopPl, surahNumbers: [] })).toEqual({
      action: 'stop',
    });
    expect(PLAYLIST_SPEED_OPTIONS).toContain(2);
    for (const r of QURAN_RECITERS) {
      const urls = getReciterSurahUrls(r.id, 36);
      expect(urls.length).toBeGreaterThanOrEqual(2);
      expect(urls.some((u) => u.includes('/36.mp3') || u.includes('036.mp3'))).toBe(true);
    }
  });
});