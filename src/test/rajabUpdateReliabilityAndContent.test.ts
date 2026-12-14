import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fetchSurahAyahs } from '@/lib/quranCatalog';
import { CURATED_SURAHS } from '@/components/QuranAndMuhasabaModal';
import { SURAH_NATIVE_AUDIO_MAP } from '@/lib/surahAlarmService';
import { DUAS_CATALOG, getDuaById } from '@/data/duasCatalog';
import { dhikrLibrary } from '@/lib/dhikrLibrary';
import {
  OFFLINE_PLAYLIST_TRACKS,
  DUA_ID_TO_PLAYLIST_TRACK_ID,
  addTrackToFirstPlaylist,
  buildNativeRotationQueue,
  getReciterSurahUrls,
  loadQuranPlaylists,
} from '@/lib/quranPlaylistStore';

describe('Rajab Update: Native Reliability, 4 Offline Surahs, Hadith Kisa, Rotation & Verified Dhikrs', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('bundles complete Arabic & Persian offline text for Surahs 59 (24), 71 (28), 91 (15), and 92 (21)', async () => {
    const targets = [
      { num: 59, count: 24 },
      { num: 71, count: 28 },
      { num: 91, count: 15 },
      { num: 92, count: 21 },
    ];
    for (const t of targets) {
      const ayahs = await fetchSurahAyahs(t.num, undefined, 'fa');
      expect(ayahs.length).toBe(t.count);
      expect(ayahs[0].arabic.length).toBeGreaterThan(5);
      expect(ayahs[0].translationFa.length).toBeGreaterThan(5);
      expect(ayahs[t.count - 1].number).toBe(t.count);
      expect(CURATED_SURAHS.some((s) => s.number === t.num)).toBe(true);
      expect(SURAH_NATIVE_AUDIO_MAP[t.num]?.remoteUrl).toContain('cdn.islamic.network');
    }
  });

  it('includes complete 12-phrase Hadith al-Kisa (Farahmand Azad) + Playlist 1009 + Shams/Layl Rotation Preset', () => {
    const kisa = getDuaById('hadith_kisa_khatm');
    expect(kisa).toBeDefined();
    expect(kisa!.phrases.length).toBe(12);
    expect(kisa!.audioUrl).toContain('hadith_360584.mp3');
    expect(kisa!.audioFallbackUrl).toContain('hadith_kasa.mp3');
    expect(DUAS_CATALOG.length).toBeGreaterThanOrEqual(10);

    expect(DUA_ID_TO_PLAYLIST_TRACK_ID.hadith_kisa_khatm).toBe(1009);
    expect(OFFLINE_PLAYLIST_TRACKS.some((t) => t.id === 1009)).toBe(true);
    expect(getReciterSurahUrls('afasy', 1009).length).toBe(2);

    const lists = loadQuranPlaylists();
    const shamsLayl = lists.find((p) => p.id === 'preset_shams_layl_waqiah');
    expect(shamsLayl).toBeDefined();
    expect(shamsLayl!.surahNumbers.slice(0, 3)).toEqual([91, 92, 56]);
    expect(shamsLayl!.dailyAlarmMode).toBe('nightly_rotate');

    const rotQueue = buildNativeRotationQueue(shamsLayl!);
    expect(rotQueue.length).toBe(shamsLayl!.surahNumbers.length);
    expect(rotQueue[0].adhanId).toBe('full_surah_091');
    expect(rotQueue[1].adhanId).toBe('full_surah_092');

    const res = addTrackToFirstPlaylist(1009);
    expect(res.totalCount).toBeGreaterThanOrEqual(5);
    expect(loadQuranPlaylists()[0].surahNumbers).toContain(1009);
  });

  it('contains verified & corrected Arabic texts in dhikrLibrary', () => {
    const shield = dhikrLibrary.find((d) => d.id === 'dua_makhzun_shield_morning_night');
    const aghni = dhikrLibrary.find((d) => d.id === 'aghni_bihalalika_40');
    const hawqalah = dhikrLibrary.find((d) => d.id === 'hawqalah_7_morning_night');
    const qadi = dhikrLibrary.find((d) => d.id === 'ya_qadi_al_hajat_40');
    expect(shield?.arabic).toContain('دِرْعِكَ الْحَصِينَةِ');
    expect(shield?.count).toBe(3);
    expect(aghni?.arabic).toContain('أَغْنِنِي بِحَلَالِكَ');
    expect(aghni?.count).toBe(40);
    expect(hawqalah?.count).toBe(7);
    expect(qadi?.count).toBe(40);
  });

  it('enforces native Android reboot survival, rotation engine, Screen-Off guard & BootReceiver dedup', () => {
    const plugin = fs.readFileSync(path.resolve('android/app/src/main/java/com/noor/app/NoorAlarmPlugin.java'), 'utf8');
    const receiver = fs.readFileSync(path.resolve('android/app/src/main/java/com/noor/app/AdhanAlarmReceiver.java'), 'utf8');
    const service = fs.readFileSync(path.resolve('android/app/src/main/java/com/noor/app/AdhanForegroundService.java'), 'utf8');
    const manifest = fs.readFileSync(path.resolve('android/app/src/main/AndroidManifest.xml'), 'utf8');

    expect(plugin).toContain('isDailyRepeatingAlarm');
    expect(plugin).toContain('rotationQueueJson');
    expect(plugin).toContain('getPersistedNativeAlarms');
    expect(plugin).toContain('while (triggerAt <= now + 60_000L)');
    expect(receiver).toContain('isDailyRepeatingAlarm(context, alarmId)');
    expect(service).toContain('registerHardwareStopReceiver(isLongSurah)');
    expect(service).toContain('unregisterHardwareStopReceiver();');
    expect(service).toContain('dua_rajab_mousavi');
    expect(service).toContain('dua_shaban_salawat');
    // BOOT_COMPLETED must appear only once (on BootReceiver, not duplicated on AdhanAlarmReceiver)
    expect((manifest.match(/android\.intent\.action\.BOOT_COMPLETED/g) || []).length).toBe(1);
    expect((manifest.match(/android\.intent\.action\.LOCKED_BOOT_COMPLETED/g) || []).length).toBe(1);
  });
});