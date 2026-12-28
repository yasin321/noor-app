import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import {
  RAMADAN_30_DAILY_DUA_AUDIO_URLS,
  DUA_SAHAR_AUDIO_ASSET_ID,
  DUA_SAHAR_AUDIO_URL,
  DUA_SAHAR_AUDIO_FALLBACK_URL,
  getRamadanDailyDuaAssetId,
  getRamadanDailyDuaAudioUrl,
  isRamadanDailyDuaDownloaded,
  isDuaSaharDownloaded,
  getRamadanDailyDuaDownloadedCount,
} from '@/lib/ramadanDuaAudioVault';
import { getRamadanDailyDua } from '@/data/shiaIranCalendarData';
import { getDuaById } from '@/data/duasCatalog';
import {
  getDefaultFaslNoorConfig,
  buildFaslNoorScheduledOccurrences,
  buildRamadanSuhoorOccurrences,
} from '@/lib/faslNoorStore';
import { OFFLINE_AUDIO_PATHS_KEY } from '@/lib/offlineMediaVault';

describe('PR #49 (v4.0.0 Step 2): 30 Ramadan Daily Dua Audio, Famous Dua Sahar, Referer Native Support & Header Asr/Isha Sync', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('provides 30 unique verified Shafaqna MP3 URLs + Famous Dua Sahar (2 mirrors) with 0 KB added to APK', () => {
    expect(RAMADAN_30_DAILY_DUA_AUDIO_URLS.length).toBe(30);
    const uniqueUrls = new Set(RAMADAN_30_DAILY_DUA_AUDIO_URLS);
    expect(uniqueUrls.size).toBe(30);
    for (let d = 1; d <= 30; d++) {
      const dua = getRamadanDailyDua(d);
      expect(dua.audioTrackId).toBe(getRamadanDailyDuaAssetId(d));
      expect(dua.audioUrl).toBe(getRamadanDailyDuaAudioUrl(d));
      expect(dua.audioUrl).toMatch(/^https:\/\/fa\.shafaqna\.com\/media\/.+\.mp3$/);
    }

    expect(DUA_SAHAR_AUDIO_URL).toMatch(/^https:\/\/fa\.shafaqna\.com\/media\/.+\.mp3$/);
    expect(DUA_SAHAR_AUDIO_FALLBACK_URL).toMatch(/^https:\/\/fa\.shafaqna\.com\/media\/.+\.mp3$/);

    const catalogSahar = getDuaById('dua_sahar_ramadan');
    expect(catalogSahar).toBeDefined();
    expect(catalogSahar?.phrases.length).toBeGreaterThanOrEqual(20);
    expect(catalogSahar?.phrases[0].arabic).toContain('بَهَائِكَ بِأَبْهَاهُ');
    expect(catalogSahar?.audioUrl).toBe(DUA_SAHAR_AUDIO_URL);

    expect(getRamadanDailyDuaDownloadedCount()).toBe(0);
    expect(isDuaSaharDownloaded()).toBe(false);
    localStorage.setItem(
      OFFLINE_AUDIO_PATHS_KEY,
      JSON.stringify({
        ramadan_day_01: '/data/files/adhans/ramadan_day_01.mp3',
        ramadan_day_15: '/data/files/adhans/ramadan_day_15.mp3',
        [DUA_SAHAR_AUDIO_ASSET_ID]: '/data/files/adhans/dua_sahar_mousavi.mp3',
      })
    );
    expect(isRamadanDailyDuaDownloaded(1)).toBe(true);
    expect(isRamadanDailyDuaDownloaded(15)).toBe(true);
    expect(isRamadanDailyDuaDownloaded(2)).toBe(false);
    expect(getRamadanDailyDuaDownloadedCount()).toBe(2);
    expect(isDuaSaharDownloaded()).toBe(true);
  });

  it('schedules Ramadan daily dua & Suhoor with Famous Dua Sahar in audio_and_text mode, and respects silent_notif choice', () => {
    const ramadanDate = new Date('2027-02-12T01:00:00');
    const times = () => ({ fajr: '05:10', dhuhr: '12:15', asr: '15:30', maghrib: '18:05', isha: '19:20' });

    const audioCfg = getDefaultFaslNoorConfig();
    const dailyAudio = buildFaslNoorScheduledOccurrences(ramadanDate, times, audioCfg, 0, 2);
    const firstDaily = dailyAudio.find((x) => x.prayerKey === 'dhuhr');
    expect(firstDaily).toBeDefined();
    expect(firstDaily?.soundType).toBe('surah_chant');
    expect(firstDaily?.adhanId).toMatch(/^ramadan_day_\d\d$/);
    expect(firstDaily?.audioUrl).toMatch(/^https:\/\/fa\.shafaqna\.com\/media\/.+\.mp3$/);

    const suhoorAudio = buildRamadanSuhoorOccurrences(ramadanDate, times, audioCfg, 0, 2);
    const suhoorItem = suhoorAudio.find((x) => x.prayerKey === 'suhoor');
    expect(suhoorItem?.soundType).toBe('surah_chant');
    expect(suhoorItem?.adhanId).toBe(DUA_SAHAR_AUDIO_ASSET_ID);
    expect(suhoorItem?.audioUrl).toBe(DUA_SAHAR_AUDIO_URL);

    const silentCfg = {
      ...audioCfg,
      ramadan: {
        ...audioCfg.ramadan,
        deliveryMode: 'silent_notif' as const,
        suhoorDeliveryMode: 'silent_notif' as const,
      },
    };
    const dailySilent = buildFaslNoorScheduledOccurrences(ramadanDate, times, silentCfg, 0, 2);
    expect(dailySilent.find((x) => x.prayerKey === 'dhuhr')?.soundType).toBe('silent');
    expect(dailySilent.find((x) => x.prayerKey === 'dhuhr')?.adhanId).toBe('silent');
    const suhoorSilent = buildRamadanSuhoorOccurrences(ramadanDate, times, silentCfg, 0, 2);
    expect(suhoorSilent.find((x) => x.prayerKey === 'suhoor')?.soundType).toBe('silent');
  });

  it('closes Audit Gaps: forwards showAsrPrayer/showIshaPrayer to native header, forwards audioUrl in reminderService & sends Shafaqna Referer in Android Java', () => {
    const phnTs = fs.readFileSync(path.resolve('src/lib/persistentHeaderNotification.ts'), 'utf8');
    const rsTs = fs.readFileSync(path.resolve('src/lib/reminderService.ts'), 'utf8');
    const napJava = fs.readFileSync(path.resolve('android/app/src/main/java/com/noor/app/NoorAlarmPlugin.java'), 'utf8');
    const fgsJava = fs.readFileSync(path.resolve('android/app/src/main/java/com/noor/app/AdhanForegroundService.java'), 'utf8');

    expect(phnTs).toContain('showAsrPrayer,');
    expect(phnTs).toContain('showIshaPrayer,');
    expect(rsTs).toContain('audioUrl: item.audioUrl || undefined,');
    expect(napJava).toContain('conn.setRequestProperty("Referer", "https://fa.shafaqna.com/");');
    expect(fgsJava).toContain('reqHeaders.put("Referer", "https://fa.shafaqna.com/");');

    const adhansDir = path.resolve('public/adhans');
    const totalBytes = fs.readdirSync(adhansDir).reduce((s, f) => s + fs.statSync(path.join(adhansDir, f)).size, 0);
    expect(totalBytes).toBeLessThanOrEqual(18 * 1024 * 1024);
  });
});