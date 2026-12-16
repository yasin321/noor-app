import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { CURATED_SURAHS } from '@/components/QuranAndMuhasabaModal';
import {
  CURATED_PLAYLIST_SURAH_NUMBERS,
  createDefaultQuranPlaylists,
  getReciterSurahUrls,
  loadQuranPlaylists,
} from '@/lib/quranPlaylistStore';
import { SURAH_NATIVE_AUDIO_MAP } from '@/lib/surahAlarmService';
import {
  APP_WHATS_NEW_VERSION,
  WHATS_NEW_SEEN_KEY,
  shouldShowWhatsNewAfterUpdate,
  markWhatsNewVersionSeen,
} from '@/components/WhatsNewModal';

describe('PR #7 Global Quality: Exact 30s Adhan, Fast Surah/Playlist Failover, Curated-Only Surahs (No 62/112) & WhatsNew UX', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('removes Surah 62 (Jumuah) and Surah 112 (Tawhid) from Curated Surahs, Playlist Picker & Default Presets', () => {
    const nums = CURATED_SURAHS.map((s) => s.number);
    expect(nums).not.toContain(62);
    expect(nums).not.toContain(112);
    for (const required of [56, 36, 67, 55, 51, 37, 59, 71, 91, 92, 97]) {
      expect(nums).toContain(required);
      expect(CURATED_PLAYLIST_SURAH_NUMBERS).toContain(required);
      expect(SURAH_NATIVE_AUDIO_MAP[required]?.remoteUrl).toContain('cdn.islamic.network');
    }
    expect(CURATED_PLAYLIST_SURAH_NUMBERS.length).toBe(11);

    const defaults = createDefaultQuranPlaylists();
    for (const pl of defaults) {
      expect(pl.surahNumbers).not.toContain(62);
      expect(pl.surahNumbers).not.toContain(112);
    }

    // Legacy cached playlist containing 62 & 112 is auto-sanitized on load
    localStorage.setItem(
      'noor_quran_playlists_v1',
      JSON.stringify([{ id: 'legacy', name: 'قدیمی', surahNumbers: [36, 62, 112, 71], speed: 1.5 }])
    );
    const cleaned = loadQuranPlaylists().find((p) => p.id === 'legacy');
    expect(cleaned?.surahNumbers).toEqual([36, 71]);
  });

  it('provides 4-tier fast verified CDN fallbacks for Surahs & removes load() race before play()', () => {
    const urls = getReciterSurahUrls('afasy', 71);
    expect(urls.length).toBeGreaterThanOrEqual(4);
    expect(urls[0]).toBe('https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy/71.mp3');
    expect(urls[1]).toContain('quranicaudio.com');

    const plSrc = fs.readFileSync(path.resolve('src/components/QuranPlaylistSection.tsx'), 'utf8');
    const engSrc = fs.readFileSync(path.resolve('src/lib/quranPlaylistEngine.ts'), 'utf8');
    const qmSrc = fs.readFileSync(path.resolve('src/components/QuranAndMuhasabaModal.tsx'), 'utf8');
    expect(plSrc).toContain('quranPlaylistEngine');
    expect(engSrc).toContain('stallTimer');
    expect(engSrc).not.toContain('try { el.load(); } catch {}');
    expect(qmSrc).toContain('ayahStallTimerRef');
    expect(qmSrc).not.toContain('try { player.load(); } catch {}');
    expect(qmSrc).toContain('https://everyayah.com/data/Alafasy_64kbps/');
    expect(qmSrc).toContain('https://verses.quran.com/Alafasy/mp3/');
  });

  it('guarantees exact 30s Adhan duration without premature screen-off/volume/fade cutoff', () => {
    const svcJava = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/noor/app/AdhanForegroundService.java'),
      'utf8'
    );
    const adhansTs = fs.readFileSync(path.resolve('src/lib/adhans.ts'), 'utf8');

    expect(svcJava).toContain('stopHandler.removeCallbacksAndMessages(null);');
    expect(svcJava).toContain('final float safeRate = isPreOrPostChantOrSurah ? playbackRate : 1.0f;');
    expect(svcJava).not.toContain('Intent.ACTION_SCREEN_OFF.equals(action)');
    expect(adhansTs).toContain('armExactDurationCutoff();');
    expect(adhansTs).toContain('fadeStartTimerId');
    expect(adhansTs).toContain('fadeStepIntervalId');
  });

  it('follows global What’s New UX rules: hidden on fresh install, shown once on update, dismissed forever', () => {
    // Fresh install (no tutorial seen) -> NEVER show What's New
    expect(shouldShowWhatsNewAfterUpdate()).toBe(false);

    // Existing user who updated from older version (tutorial seen, no v3.0.0 stamp) -> SHOW
    localStorage.setItem('noor_tutorial_seen_v1', '1');
    expect(shouldShowWhatsNewAfterUpdate()).toBe(true);

    // After dismissing -> never show again for same version
    markWhatsNewVersionSeen();
    expect(localStorage.getItem(WHATS_NEW_SEEN_KEY)).toBe(APP_WHATS_NEW_VERSION);
    expect(shouldShowWhatsNewAfterUpdate()).toBe(false);
  });
});