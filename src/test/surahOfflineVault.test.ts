import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  getSurahVaultAssetId,
  isSurahSavedOnDevice,
  getSavedCuratedSurahNumbers,
  resolveLocalFirstTrackUrls,
} from '@/lib/surahOfflineVault';
import { OFFLINE_AUDIO_PATHS_KEY } from '@/lib/offlineMediaVault';

describe('PR #8 Permanent On-Device Surah Offline Vault (Zero APK Bloat)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('uses shared full_surah_XXX keys matching AdhanForegroundService.java and detects saved Surahs', () => {
    expect(getSurahVaultAssetId(56)).toBe('full_surah_056');
    expect(getSurahVaultAssetId(71)).toBe('full_surah_071');
    expect(isSurahSavedOnDevice(56)).toBe(false);

    localStorage.setItem(
      OFFLINE_AUDIO_PATHS_KEY,
      JSON.stringify({
        full_surah_056: '/data/user/0/ir.noorcompanion.app/files/adhans/full_surah_056.mp3',
        full_surah_091: '/data/user/0/ir.noorcompanion.app/files/adhans/full_surah_091.mp3',
      })
    );

    expect(isSurahSavedOnDevice(56)).toBe(true);
    expect(isSurahSavedOnDevice(91)).toBe(true);
    expect(isSurahSavedOnDevice(36)).toBe(false);
    expect(getSavedCuratedSurahNumbers()).toEqual([56, 91]);
  });

  it('always returns verified fast remote fallbacks when not yet saved locally', () => {
    const { urls, isLocalFileFirst } = resolveLocalFirstTrackUrls('afasy', 71);
    expect(isLocalFileFirst).toBe(false);
    expect(urls.length).toBeGreaterThanOrEqual(4);
    expect(urls[0]).toContain('cdn.islamic.network');
  });

  it('wires both QuranPlaylistSection and QuranAndMuhasabaModal to the permanent on-device vault', () => {
    const plSrc = fs.readFileSync(path.resolve('src/components/QuranPlaylistSection.tsx'), 'utf8');
    const engSrc = fs.readFileSync(path.resolve('src/lib/quranPlaylistEngine.ts'), 'utf8');
    const qmSrc = fs.readFileSync(path.resolve('src/components/QuranAndMuhasabaModal.tsx'), 'utf8');

    expect(engSrc).toContain('resolveLocalFirstTrackUrls');
    expect(plSrc).toContain('downloadAllCuratedSurahsToVault');
    expect(plSrc).toContain('data-surah-vault-bar="true"');
    expect(qmSrc).toContain('getSavedSurahPlayableUrl');
    expect(qmSrc).toContain('downloadSurahToDeviceVault');
    expect(qmSrc).toContain('hydrateAndCacheAyahUrl');
    expect(qmSrc).toContain('data-save-single-surah="true"');
  });
});