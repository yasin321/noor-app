import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { POST_ADHAN_TRACKS } from '@/lib/tawashihStore';
import { OFFLINE_AUDIO_PATHS_KEY } from '@/lib/offlineMediaVault';
import {
  getTrackSurahNumber,
  isTrackOnDemandMedia,
  isTrackSavedOffline,
  resolvePostTrackKeyNativeMedia,
  resolveTawashihNativeAlarmMedia,
  resolveTawashihPreviewUrls,
} from '@/lib/tawashihMediaPolicy';

describe('PR #11 Unified Post-Adhan Full-Surah & Future OTA Permanent Vault Standard', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('maps all 5 post-adhan full Surahs and any future surah_XXX track to shared full_surah_XXX vault + full CDN URL', () => {
    const waqiah = POST_ADHAN_TRACKS.find((t) => t.id === 'surah_waqiah')!;
    const yasin = POST_ADHAN_TRACKS.find((t) => t.id === 'surah_yasin')!;
    const mulk = POST_ADHAN_TRACKS.find((t) => t.id === 'surah_mulk')!;
    const rahman = POST_ADHAN_TRACKS.find((t) => t.id === 'surah_rahman')!;

    expect(getTrackSurahNumber(waqiah)).toBe(56);
    expect(resolveTawashihNativeAlarmMedia(waqiah)).toEqual({
      adhanId: 'full_surah_056',
      audioUrl: 'https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy/56.mp3',
    });
    expect(resolveTawashihNativeAlarmMedia(yasin).adhanId).toBe('full_surah_036');
    expect(resolveTawashihNativeAlarmMedia(mulk).adhanId).toBe('full_surah_067');
    expect(resolveTawashihNativeAlarmMedia(rahman).adhanId).toBe('full_surah_055');
    expect(resolvePostTrackKeyNativeMedia('post_dhariyat')).toEqual({
      adhanId: 'full_surah_051',
      audioUrl: 'https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy/51.mp3',
    });

    // Future arbitrary Surah added later works automatically with zero code change
    const futureNuh = { id: 'surah_71', audioAdhanId: 'full_surah_071', audioFile: '/adhans/post_waqiah.mp3' };
    expect(getTrackSurahNumber(futureNuh)).toBe(71);
    expect(resolveTawashihNativeAlarmMedia(futureNuh).adhanId).toBe('full_surah_071');
  });

  it('distinguishes bundled complete offline tracks from on-demand Surahs & future HTTPS OTA Duas', () => {
    const kursi = POST_ADHAN_TRACKS.find((t) => t.id === 'ayat_kursi')!;
    const zarrab = POST_ADHAN_TRACKS.find((t) => t.id === 'salawat_zarrab_esfahani')!;
    const waqiah = POST_ADHAN_TRACKS.find((t) => t.id === 'surah_waqiah')!;
    const futureOtaDua = {
      id: 'ota_dua_kumayl',
      audioAdhanId: 'ota_dua_kumayl',
      audioFile: 'https://cdn.example.com/duas/kumayl.mp3',
    };

    expect(isTrackOnDemandMedia(kursi)).toBe(false);
    expect(isTrackSavedOffline(kursi)).toBe(true);
    expect(isTrackOnDemandMedia(zarrab)).toBe(false);
    expect(resolveTawashihNativeAlarmMedia(zarrab).audioUrl).toBe('/adhans/post_zarrab_esfahani.mp3');

    expect(isTrackOnDemandMedia(waqiah)).toBe(true);
    expect(isTrackSavedOffline(waqiah)).toBe(false);
    expect(isTrackOnDemandMedia(futureOtaDua)).toBe(true);
    expect(isTrackSavedOffline(futureOtaDua)).toBe(false);

    // Once saved in shared Quran/Playlist vault, Post-Adhan detects it immediately without re-download
    localStorage.setItem(
      OFFLINE_AUDIO_PATHS_KEY,
      JSON.stringify({ full_surah_056: '/data/user/0/ir.noorcompanion.app/files/adhans/full_surah_056.mp3' })
    );
    expect(isTrackSavedOffline(waqiah)).toBe(true);
    const previewUrls = resolveTawashihPreviewUrls(waqiah);
    expect(previewUrls[0]).toContain('cdn.islamic.network');
    expect(previewUrls[previewUrls.length - 1]).toBe('/adhans/post_waqiah.mp3');
  });

  it('wires native AdhanForegroundService.java to vault-first full Surahs, background auto-caching & short-clip fallback', () => {
    const javaSrc = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/noor/app/AdhanForegroundService.java'),
      'utf8'
    );
    expect(javaSrc).toContain('adhanId = "full_surah_056"');
    expect(javaSrc).toContain('adhanId = "full_surah_036"');
    expect(javaSrc).toContain('adhanId = "full_surah_067"');
    expect(javaSrc).toContain('adhanId = "full_surah_051"');
    expect(javaSrc).toContain('adhanId = "full_surah_055"');
    expect(javaSrc).toContain('cacheRemoteAudioInBackground(adhanId, remoteUrl)');
    expect(javaSrc).toContain('finalBundledShortFallback');

    const uiSrc = fs.readFileSync(
      path.resolve('src/components/TawashihAndAdhanReminderSection.tsx'),
      'utf8'
    );
    expect(uiSrc).toContain('data-tawashih-track-save="true"');
    expect(uiSrc).toContain('data-tawashih-track-saved="true"');
    expect(uiSrc).toContain('resolveTawashihNativeAlarmMedia');
  });
});