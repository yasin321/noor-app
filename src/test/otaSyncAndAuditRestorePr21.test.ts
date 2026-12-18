import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import { OFFLINE_AUDIO_PATHS_KEY } from '@/lib/offlineMediaVault';
import { isTrackSavedOffline, resolveTawashihPreviewUrls } from '@/lib/tawashihMediaPolicy';
import { getDownloadedAdhanIds } from '@/lib/adhans';

describe('PR #21 Complete 14-Track OTA Sync Unification & Settings Audit Restoration', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('recognizes OTA pre/post tracks downloaded via GlobalSyncHubModal (offlineMediaVault) as saved offline', () => {
    const otaPre = {
      id: 'ota_pre_abuhamzah',
      audioAdhanId: 'ota_pre_abuhamzah',
      audioFile: 'https://cdn.jsdelivr.net/gh/yasin321/noor-media@pack-2026-12-18-v2/tracks/ota_pre_abuhamzah.mp3',
    };
    expect(isTrackSavedOffline(otaPre)).toBe(false);

    // Simulate download via GlobalSyncHubModal -> offlineMediaVault storage
    localStorage.setItem(
      OFFLINE_AUDIO_PATHS_KEY,
      JSON.stringify({
        ota_pre_abuhamzah: 'https://cdn.jsdelivr.net/gh/yasin321/noor-media@pack-2026-12-18-v2/tracks/ota_pre_abuhamzah.mp3',
      })
    );
    expect(isTrackSavedOffline(otaPre)).toBe(true);
    expect(resolveTawashihPreviewUrls(otaPre).length).toBeGreaterThan(0);
  });

  it('recognizes OTA Adhan (#14 Mohammad Aghati) saved in offlineMediaVault inside getDownloadedAdhanIds', () => {
    localStorage.setItem(
      'noor_ota_media_catalog_v1',
      JSON.stringify([
        {
          id: 'ota_adhan_mohammad_aghati',
          category: 'adhan',
          title_fa: 'اذان استاد محمد آغاتی',
          subtitle_fa: 'اذان جدید',
          reciter_fa: 'استاد محمد آغاتی',
          audio_url: 'https://example.com/aghati.mp3',
          duration_fa: '۰۳:۱۰',
          file_size_kb: 4791,
          is_featured: true,
          catalog_version: 2,
        },
      ])
    );
    localStorage.setItem(
      OFFLINE_AUDIO_PATHS_KEY,
      JSON.stringify({ ota_adhan_mohammad_aghati: 'https://example.com/aghati.mp3' })
    );

    expect(getDownloadedAdhanIds()).toContain('ota_adhan_mohammad_aghati');
  });

  it('exposes all 3 tabs (post, pre, adhan) + refresh button in OfflineAudioVault and restores all 5 Settings audit items', () => {
    const vaultSrc = fs.readFileSync(path.resolve('src/components/OfflineAudioVaultSection.tsx'), 'utf8');
    expect(vaultSrc).toContain("id: 'adhan'");
    expect(vaultSrc).toContain('data-vault-refresh-ota="true"');
    expect(vaultSrc).toContain('GLOBAL_SYNC_UPDATED_EVENT');

    const settingsSrc = fs.readFileSync(path.resolve('src/components/SettingsScreen.tsx'), 'utf8');
    expect(settingsSrc).toContain('GLOBAL_SYNC_UPDATED_EVENT');
    expect(settingsSrc).toContain('data-settings-top-dhikr="true"');
    expect(settingsSrc).toContain('data-permission-recheck-btn="true"');
    expect(settingsSrc).toContain("t('settings.rowGlobalSync')");
    expect(settingsSrc).toContain("t('settings.supportSubtitle')");
    expect(settingsSrc).toContain('fixed top-4 left-1/2');
    expect(settingsSrc).toContain('با فشردن هر دکمه ولوم صدا یا دکمه قفل گوشی');

    const tawSrc = fs.readFileSync(path.resolve('src/components/TawashihAndAdhanReminderSection.tsx'), 'utf8');
    expect(tawSrc).toContain('GLOBAL_SYNC_UPDATED_EVENT');
    expect(tawSrc).toContain('getOfflineReadyPostAdhanTracks()');
  });
});