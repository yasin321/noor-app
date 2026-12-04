import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach, vi } from 'vitest';

const pluginMocks = vi.hoisted(() => ({
  isNative: true,
  downloadAdhanAudio: vi.fn(),
  listDownloadedAdhans: vi.fn(),
  downloadOfflineAsset: vi.fn(),
  listOfflineAssets: vi.fn(),
  stopPreviewAudio: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@capacitor/core', () => ({
  Capacitor: {
    isNativePlatform: () => pluginMocks.isNative,
    getPlatform: () => (pluginMocks.isNative ? 'android' : 'web'),
    convertFileSrc: (p: string) => `https://localhost/_capacitor_file_${p}`,
  },
  registerPlugin: () => ({
    downloadAdhanAudio: (...args: any[]) => pluginMocks.downloadAdhanAudio(...args),
    listDownloadedAdhans: (...args: any[]) => pluginMocks.listDownloadedAdhans(...args),
    downloadOfflineAsset: (...args: any[]) => pluginMocks.downloadOfflineAsset(...args),
    listOfflineAssets: (...args: any[]) => pluginMocks.listOfflineAssets(...args),
    stopPreviewAudio: (...args: any[]) => pluginMocks.stopPreviewAudio(...args),
  }),
}));

import {
  downloadAndCacheAdhan,
  getDownloadedAdhanIds,
  playAdhanPreview,
  stopAdhanPreview,
  syncNativeDownloadedAdhans,
  type Adhan,
} from '@/lib/adhans';
import {
  downloadImageToVault,
  getOfflineAudioPlayableUrl,
  resolveOfflineImageUrl,
  warmUpOtaImagesOffline,
} from '@/lib/offlineMediaVault';
import {
  getCachedRemoteThemes,
  getCachedRemoteWallpapers,
} from '@/lib/globalSyncService';

const SAMPLE_AGHATI: Adhan = {
  id: 'ota_adhan_mohammad_aghati',
  name: 'اذان استاد محمد آغاتی',
  nameFa: 'اذان استاد محمد آغاتی',
  reciter: 'استاد محمد آغاتی',
  originFa: '✨ نوای جدید آنلاین',
  audioUrl: 'https://dlehchfctefjvppfusjp.supabase.co/storage/v1/object/public/ota-media/aghati.mp3',
  fallbackUrls: ['https://dlehchfctefjvppfusjp.supabase.co/storage/v1/object/public/ota-media/aghati.mp3'],
  bundledOffline: false,
  isRemoteOta: true,
};

describe('Unified OTA Offline Media Vault (Adhan, Pre/Post Adhan & Wallpapers)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    pluginMocks.isNative = true;
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
  });

  it('Scenario 1: downloads OTA adhan atomically and exposes native local file URL for offline preview', async () => {
    pluginMocks.downloadAdhanAudio.mockResolvedValue({
      downloaded: true,
      path: '/data/user/0/com.noor.app/files/adhans/ota_adhan_mohammad_aghati.mp3',
      sizeBytes: 4900000,
    });

    const res = await downloadAndCacheAdhan(SAMPLE_AGHATI);
    expect(res.ok).toBe(true);
    expect(getDownloadedAdhanIds()).toContain('ota_adhan_mohammad_aghati');
    expect(getOfflineAudioPlayableUrl('ota_adhan_mohammad_aghati')).toBe(
      'https://localhost/_capacitor_file_/data/user/0/com.noor.app/files/adhans/ota_adhan_mohammad_aghati.mp3'
    );
  });

  it('Scenario 2: NEVER marks fake downloaded state when offline or download fails', async () => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });

    const res = await downloadAndCacheAdhan(SAMPLE_AGHATI);
    expect(res.ok).toBe(false);
    expect(res.error).toContain('اینترنت');
    expect(getDownloadedAdhanIds()).not.toContain('ota_adhan_mohammad_aghati');
    expect(pluginMocks.downloadAdhanAudio).not.toHaveBeenCalled();
  });

  it('Scenario 3: syncNativeDownloadedAdhans purges stale fake localStorage IDs not present on disk', async () => {
    localStorage.setItem(
      'noor_downloaded_adhan_ids_v1',
      JSON.stringify(['ota_adhan_mohammad_aghati', 'fake_broken_id'])
    );
    pluginMocks.listDownloadedAdhans.mockResolvedValue({
      ids: ['ota_adhan_mohammad_aghati'],
      paths: {
        ota_adhan_mohammad_aghati: '/data/user/0/com.noor.app/files/adhans/ota_adhan_mohammad_aghati.mp3',
      },
    });

    const synced = await syncNativeDownloadedAdhans();
    expect(synced).toContain('ota_adhan_mohammad_aghati');
    expect(synced).toContain('ahlolbait_30'); // bundled stays
    expect(synced).not.toContain('fake_broken_id');
  });

  it('Scenario 4: plays downloaded OTA adhan 100% offline using local Capacitor file src', async () => {
    pluginMocks.downloadAdhanAudio.mockResolvedValue({
      downloaded: true,
      path: '/data/user/0/com.noor.app/files/adhans/ota_adhan_mohammad_aghati.mp3',
    });
    await downloadAndCacheAdhan(SAMPLE_AGHATI);

    // قطع کامل اینترنت
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });

    const playedSources: string[] = [];
    const OriginalAudio = globalThis.Audio;
    class MockAudio {
      src = '';
      preload = '';
      volume = 1;
      playbackRate = 1;
      defaultPlaybackRate = 1;
      onended: (() => void) | null = null;
      onerror: (() => void) | null = null;
      onplaying: (() => void) | null = null;
      pause() {}
      load() {}
      removeAttribute() {}
      play() {
        playedSources.push(this.src);
        return Promise.resolve();
      }
    }
    (globalThis as any).Audio = MockAudio;

    try {
      const errCb = vi.fn();
      await playAdhanPreview(SAMPLE_AGHATI, 0, 100, undefined, errCb);
      expect(errCb).not.toHaveBeenCalled();
      expect(playedSources[0]).toBe(
        'https://localhost/_capacitor_file_/data/user/0/com.noor.app/files/adhans/ota_adhan_mohammad_aghati.mp3'
      );
      await stopAdhanPreview();
    } finally {
      (globalThis as any).Audio = OriginalAudio;
    }
  });

  it('Scenario 5: shows clear Persian offline error when previewing un-downloaded track offline', async () => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
    pluginMocks.listDownloadedAdhans.mockResolvedValue({ ids: [], paths: {} });

    const errCb = vi.fn();
    await playAdhanPreview(SAMPLE_AGHATI, 0, 100, undefined, errCb);
    expect(errCb).toHaveBeenCalledTimes(1);
    expect(errCb.mock.calls[0][0]).toContain('ذخیره نشده');
  });

  it('Scenario 6: caches OTA wallpapers & theme images locally and resolves offline URLs transparently', async () => {
    localStorage.setItem(
      'noor_ota_wallpapers_v1',
      JSON.stringify([
        {
          id: 'razavi_night',
          title_fa: 'حرم رضوی در شب',
          subtitle_fa: 'مشهد مقدس',
          category: 'shrine',
          occasion_tag: 'general',
          image_url: 'https://example.supabase.co/storage/v1/object/public/ota-media/razavi.jpg',
          file_size_kb: 320,
          is_featured: true,
          sort_order: 1,
        },
      ])
    );
    localStorage.setItem(
      'noor_ota_themes_v1',
      JSON.stringify([
        {
          id: 'ramadan_gold',
          name_en: 'Ramadan Gold',
          name_fa: 'طلایی رمضان',
          occasion_fa: 'رمضان',
          bg_color: '#041422',
          card_color: '#072733',
          primary_color: '#10b981',
          accent_color: '#f59e0b',
          text_color: '#ffffff',
          border_color: '#1e3a4c',
          wallpaper_url: 'https://example.supabase.co/storage/v1/object/public/ota-media/ramadan.webp',
          is_featured: true,
          sort_order: 1,
        },
      ])
    );

    pluginMocks.listOfflineAssets.mockResolvedValue({ ids: [], paths: {} });
    pluginMocks.downloadOfflineAsset.mockImplementation(async ({ assetId }: { assetId: string }) => ({
      downloaded: true,
      path: `/data/user/0/com.noor.app/files/ota_images/${assetId}.jpg`,
    }));

    const count = await warmUpOtaImagesOffline([
      { id: 'wp_razavi_night', url: 'https://example.supabase.co/storage/v1/object/public/ota-media/razavi.jpg' },
      { id: 'theme_ramadan_gold', url: 'https://example.supabase.co/storage/v1/object/public/ota-media/ramadan.webp' },
    ]);
    expect(count).toBe(2);

    const wps = getCachedRemoteWallpapers();
    expect(wps[0].image_url).toBe(
      'https://localhost/_capacitor_file_/data/user/0/com.noor.app/files/ota_images/wp_razavi_night.jpg'
    );

    const themes = getCachedRemoteThemes();
    expect(themes[0].wallpaper_url).toBe(
      'https://localhost/_capacitor_file_/data/user/0/com.noor.app/files/ota_images/theme_ramadan_gold.jpg'
    );

    // تست دانلود تکی تصویر
    const single = await downloadImageToVault('wp_extra', 'https://example.com/extra.png');
    expect(single.ok).toBe(true);
    expect(resolveOfflineImageUrl('wp_extra', 'https://example.com/extra.png')).toContain('/ota_images/wp_extra');
  });

  it('Scenario 7: verifies native Java atomic .tmp download, image vault & lockscreen watchdog guarantees', () => {
    const pluginJava = fs.readFileSync(
      path.join(process.cwd(), 'android/app/src/main/java/com/noor/app/NoorAlarmPlugin.java'),
      'utf8'
    );
    const serviceJava = fs.readFileSync(
      path.join(process.cwd(), 'android/app/src/main/java/com/noor/app/AdhanForegroundService.java'),
      'utf8'
    );

    expect(pluginJava).toContain('downloadFileUrlAtomic');
    expect(pluginJava).toContain('".tmp"');
    expect(pluginJava).toContain('downloadOfflineAsset');
    expect(pluginJava).toContain('listOfflineAssets');
    expect(pluginJava).toContain('ota_images');
    expect(pluginJava).toContain('Content-Length');
    expect(pluginJava).toContain('paths.put(id, f.getAbsolutePath())');

    expect(serviceJava).toContain('fallbackToOfflineAsset');
    expect(serviceJava).toContain('10000L');
    expect(serviceJava).toContain('ahlolbait_01.mp3');
    expect(serviceJava).toContain('.m4a');
  });
});