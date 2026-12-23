import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import {
  RIZQ_PEACE_PLAYLIST_ID,
  createDefaultQuranPlaylists,
  loadQuranPlaylists,
  getReciterSurahUrls,
  getPlaylistNativeAlarmId,
} from '@/lib/quranPlaylistStore';
import {
  getAllSavedSurahNumbers,
  isSurahSavedOnDevice,
  getSurahVaultAssetId,
} from '@/lib/surahOfflineVault';
import { OFFLINE_AUDIO_PATHS_KEY } from '@/lib/offlineMediaVault';
import { SURAH_NATIVE_AUDIO_MAP } from '@/lib/surahAlarmService';
import { resolveRamadanPhaseContext } from '@/lib/ramadanCompanionStore';
import { getFaslNoorJourneyStatus } from '@/data/shiaIranCalendarData';

describe('Ready Playlist (Waqiah -> Muzzammil -> Inshirah -> Duha) & Exact Ramadan Countdown Sync', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('ships ready-made Waqiah -> Muzzammil -> Inshirah -> Duha playlist in exact order and auto-injects for existing users', () => {
    const defaults = createDefaultQuranPlaylists();
    const pl = defaults.find((p) => p.id === RIZQ_PEACE_PLAYLIST_ID);
    expect(pl).toBeDefined();
    expect(pl?.surahNumbers).toEqual([56, 73, 94, 93]);
    expect(getPlaylistNativeAlarmId(RIZQ_PEACE_PLAYLIST_ID)).toBe(86505);

    // Every Surah in [56, 73, 94, 93] has verified CDN fallbacks & native alarm descriptors
    for (const num of [56, 73, 94, 93]) {
      const urls = getReciterSurahUrls('afasy', num);
      expect(urls.length).toBeGreaterThanOrEqual(4);
      expect(urls[0]).toContain(`/${num}.mp3`);
      expect(SURAH_NATIVE_AUDIO_MAP[num]?.adhanId).toBe(getSurahVaultAssetId(num));
      expect(SURAH_NATIVE_AUDIO_MAP[num]?.remoteUrl).toContain('cdn.islamic.network');
    }

    // Upgrading users who already have saved playlists automatically receive the new preset
    localStorage.setItem(
      'noor_quran_playlists_v1',
      JSON.stringify([{ id: 'my_custom', name: 'لیست شخصی من', surahNumbers: [36, 67], speed: 1.5 }])
    );
    const loaded = loadQuranPlaylists();
    const injected = loaded.find((p) => p.id === RIZQ_PEACE_PLAYLIST_ID);
    expect(injected?.surahNumbers).toEqual([56, 73, 94, 93]);
    expect(loaded.some((p) => p.id === 'my_custom')).toBe(true);
  });

  it('tracks permanent offline vault saves for ALL Surahs including 56, 73, 94, 93', () => {
    localStorage.setItem(
      OFFLINE_AUDIO_PATHS_KEY,
      JSON.stringify({
        full_surah_056: '/files/adhans/full_surah_056.mp3',
        full_surah_073: '/files/adhans/full_surah_073.mp3',
        full_surah_094: '/files/adhans/full_surah_094.mp3',
        full_surah_093: '/files/adhans/full_surah_093.mp3',
      })
    );
    expect(isSurahSavedOnDevice(56)).toBe(true);
    expect(isSurahSavedOnDevice(73)).toBe(true);
    expect(isSurahSavedOnDevice(94)).toBe(true);
    expect(isSurahSavedOnDevice(93)).toBe(true);
    expect(getAllSavedSurahNumbers()).toEqual([56, 73, 93, 94]);

    const qps = fs.readFileSync(path.resolve('src/components/QuranPlaylistSection.tsx'), 'utf8');
    expect(qps).toContain('data-active-playlist-download-bar="true"');
    expect(qps).toContain('data-active-playlist-download-btn="true"');
    expect(qps).toContain('downloadPlaylistSurahsToVault');
  });

  it('eliminates the 48 vs 47 days-until-Ramadan discrepancy after Maghrib in Rajab/Shaban while preserving Qadr night shift', () => {
    // 12 Rajab 1448 at 18:51 (after 16:41 Maghrib) -> BOTH phaseCtx and journey must agree on 48 days!
    const rajabEvening = new Date(2026, 11, 22, 18, 51, 0);
    const phaseCtx = resolveRamadanPhaseContext(rajabEvening, 0, '16:41');
    const journey = getFaslNoorJourneyStatus(rajabEvening, 0);
    expect(phaseCtx.daysUntilRamadan).toBe(48);
    expect(journey.daysUntilRamadan).toBe(48);
    expect(phaseCtx.daysUntilRamadan).toBe(journey.daysUntilRamadan);

    // 20 Ramadan after Maghrib -> still properly transitions to Qadr Night 21
    const ramadan20Evening = new Date(2027, 1, 27, 19, 0, 0);
    const qadrCtx = resolveRamadanPhaseContext(ramadan20Evening, 0, '18:00');
    expect(qadrCtx.phase).toBe('qadr');
    expect(qadrCtx.ramadanDay).toBe(21);

    // FaslNoorHomeStrip renders unified horizonBadgeLabel instead of unaligned journey.badgeFa
    const stripSrc = fs.readFileSync(path.resolve('src/components/FaslNoorHomeStrip.tsx'), 'utf8');
    expect(stripSrc).toContain('const horizonBadgeLabel =');
    expect(stripSrc).toContain('<span>{horizonBadgeLabel}</span>');
  });
});