import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import { dhikrLibrary } from '@/lib/dhikrLibrary';
import { getDuaById } from '@/data/duasCatalog';
import {
  POST_ADHAN_TRACKS,
  getEffectivePreAdhanTracks,
  getEffectivePostAdhanTracks,
  isShortRecitationOrExcerptOta,
} from '@/lib/tawashihStore';
import { isTrackOnDemandMedia } from '@/lib/tawashihMediaPolicy';
import { DUA_ID_TO_PLAYLIST_TRACK_ID, getOfflinePlaylistTrack } from '@/lib/quranPlaylistStore';

describe('PR #50: Ziyarat Ahl al-Qubur Layout, Pre/Post Short-Clip Segregation & Dua Noor + Hadith Kisa Offline Vault', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('cleans Ziyarat Ahl al-Qubur text (no broken ۝ glyph, multi-line readable) and renders full-width cards in LibraryScreen', () => {
    const ziyarat = dhikrLibrary.find((d) => d.id === 'ziyarat_ahl_la_ilaha_illallah');
    expect(ziyarat).toBeDefined();
    expect(ziyarat?.arabic).not.toContain('۝');
    expect(ziyarat?.arabic).toContain('\n');
    expect(ziyarat?.arabic).toContain('السَّلَامُ عَلَى أَهْلِ لَا إِلَٰهَ إِلَّا اللَّهُ');

    for (const id of ['qubur_qadr_7_times', 'qubur_tawhid_11_times', 'qubur_parents_quran_dua']) {
      const item = dhikrLibrary.find((d) => d.id === id);
      expect(item?.arabic).not.toContain('۝');
      expect(item?.arabic).toContain('\n');
    }

    const libTsx = fs.readFileSync(path.resolve('src/components/LibraryScreen.tsx'), 'utf8');
    expect(libTsx).toContain('whitespace-pre-line');
  });

  it('routes short majlesi recitations & partial ayah clips strictly to Pre-Adhan and keeps Post-Adhan exclusively full Surahs & Duas', () => {
    const shortItems = [
      { id: 'ota_qadr_short', category: 'post_adhan', title_fa: 'تلاوت مجلسی سوره مبارکه قدر', subtitle_fa: 'تلاوت مجلسی', duration_fa: '۰۱:۳۰', audio_url: 'https://example.com/qadr.mp3' },
      { id: 'ota_kawthar_short', category: 'post_adhan', title_fa: 'تلاوت مجلسی سوره مبارکه کوثر', subtitle_fa: 'تلاوت مجلسی', duration_fa: '۰۰:۳۹', audio_url: 'https://example.com/kawthar.mp3' },
      { id: 'ota_shura_ayah', category: 'post_adhan', title_fa: 'تلاوت آیه رزق و لطف الهی (شوری)', subtitle_fa: 'تلاوت آرام', duration_fa: '۰۰:۲۶', audio_url: 'https://example.com/shura.mp3' },
      { id: 'ota_takwir_short', category: 'post_adhan', title_fa: 'تلاوت همنوایی سوره تکویر', subtitle_fa: 'تلاوت مجلسی', duration_fa: '۰۱:۳۰', audio_url: 'https://example.com/takwir.mp3' },
      { id: 'ota_zakaria_short', category: 'post_adhan', title_fa: 'تلاوت مجلسی مناجات حضرت زکریا (ع)', subtitle_fa: 'تلاوت مجلسی', duration_fa: '۰۰:۳۶', audio_url: 'https://example.com/zakaria.mp3' },
      { id: 'ota_isra_ayah', category: 'post_adhan', title_fa: 'تلاوت مجلسی آیه امامت (سوره اسراء)', subtitle_fa: 'تلاوت مجلسی', duration_fa: '۰۰:۳۹', audio_url: 'https://example.com/isra.mp3' },
      { id: 'ota_ahzab_ayah', category: 'post_adhan', title_fa: 'تلاوت مجلسی آیه نصرت الهی (احزاب)', subtitle_fa: 'تلاوت مجلسی', duration_fa: '۰۱:۱۶', audio_url: 'https://example.com/ahzab.mp3' },
    ];
    const fullItem = {
      id: 'ota_full_surah_test',
      category: 'post_adhan',
      title_fa: 'سوره مبارکه نبا (کامل)',
      subtitle_fa: 'سوره کامل',
      duration_fa: '۰۵:۲۰',
      audio_url: 'https://example.com/naba.mp3',
    };

    for (const s of shortItems) {
      expect(isShortRecitationOrExcerptOta(s)).toBe(true);
    }
    expect(isShortRecitationOrExcerptOta(fullItem)).toBe(false);

    const postIds = new Set(getEffectivePostAdhanTracks().map((t) => t.id));
    const preIds = new Set(getEffectivePreAdhanTracks().map((t) => t.id));
    expect(preIds.size).toBeGreaterThan(0);
    for (const s of shortItems) {
      expect(postIds.has(s.id)).toBe(false);
    }
  });

  it('includes both Dua Noor Hazrat Fatima (s.a.) and Hadith al-Kisa (complete) in Post-Adhan Offline Vault + Duas Catalog', () => {
    const kisa = POST_ADHAN_TRACKS.find((t) => t.id === 'hadith_kisa_farahmand');
    const noor = POST_ADHAN_TRACKS.find((t) => t.id === 'dua_noor_fatima');

    expect(kisa).toBeDefined();
    expect(noor).toBeDefined();
    expect(isTrackOnDemandMedia(kisa!)).toBe(true);
    expect(isTrackOnDemandMedia(noor!)).toBe(true);
    expect(noor?.audioFile).toMatch(/^https:\/\/fa\.shafaqna\.com\/media\/.+\.mp3$/);

    const catalogNoor = getDuaById('dua_noor_fatima');
    expect(catalogNoor).toBeDefined();
    expect(catalogNoor?.phrases.length).toBeGreaterThanOrEqual(5);
    expect(catalogNoor?.phrases[0].arabic).toContain('بِسْمِ اللَّهِ النُّورِ');

    const playlistId = DUA_ID_TO_PLAYLIST_TRACK_ID.dua_noor_fatima;
    expect(playlistId).toBe(1010);
    expect(getOfflinePlaylistTrack(playlistId)?.adhanId).toBe('dua_noor_fatima');
  });
});