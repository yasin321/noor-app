import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { PRE_ADHAN_CHANT_OPTIONS, POST_ADHAN_OPTIONS } from '@/lib/deenIntelligenceStore';
import { PRE_ADHAN_TRACKS, POST_ADHAN_TRACKS } from '@/lib/tawashihStore';
import { resolvePrePostAudioFile } from '@/lib/prePostAdhanAudio';

const SHORT_PRE_ONLY_TRACK_IDS = [
  'post_quran_nur_21',
  'post_quran_qaf_16',
  'post_quran_qasas_16',
  'post_quran_rahman_26',
  'chant_rabbana_salli',
  'post_quran_duha_1_5',
  'post_quran_sharh_1',
  'post_quran_hijr_97_99',
] as const;

describe('Pre/Post Adhan Clean Split: Short Clips (Pre-Only) vs Full Surahs & Full Duas (Post-Only)', () => {
  it('bundles all 8 short offline MP3 files in public/adhans with non-trivial audio size', () => {
    for (const id of SHORT_PRE_ONLY_TRACK_IDS) {
      const mp3Path = path.join(process.cwd(), 'public', 'adhans', `${id}.mp3`);
      expect(fs.existsSync(mp3Path), `Missing public/adhans/${id}.mp3`).toBe(true);
      expect(fs.statSync(mp3Path).size).toBeGreaterThan(50_000);
      expect(resolvePrePostAudioFile(id)).toBe(`${id}.mp3`);
    }
  });

  it('places all 8 short clips strictly in Pre-Adhan and keeps Post-Adhan exclusively for full Surahs & full Duas', () => {
    const preIds = new Set(PRE_ADHAN_TRACKS.map((t) => t.audioAdhanId));
    const postIds = new Set(POST_ADHAN_TRACKS.map((t) => t.audioAdhanId));
    const preOptIds = new Set(PRE_ADHAN_CHANT_OPTIONS.map((t) => t.audioAdhanId));
    const postOptIds = new Set(POST_ADHAN_OPTIONS.map((t) => t.audioAdhanId));
    const alarmJava = fs.readFileSync(
      path.join(process.cwd(), 'android/app/src/main/java/com/noor/app/AdhanAlarmActivity.java'),
      'utf8'
    );

    for (const id of SHORT_PRE_ONLY_TRACK_IDS) {
      expect(preIds.has(id), `Missing in PRE_ADHAN_TRACKS: ${id}`).toBe(true);
      expect(preOptIds.has(id), `Missing in PRE_ADHAN_CHANT_OPTIONS: ${id}`).toBe(true);
      expect(postIds.has(id), `Short clip must NOT be in POST_ADHAN_TRACKS: ${id}`).toBe(false);
      expect(postOptIds.has(id), `Short clip must NOT be in POST_ADHAN_OPTIONS: ${id}`).toBe(false);
    }

    const postTrackIds = new Set(POST_ADHAN_TRACKS.map((t) => t.id));
    for (const fullId of [
      'surah_waqiah',
      'surah_jumuah',
      'surah_yasin',
      'surah_mulk',
      'surah_rahman',
      'surah_dhariyat',
      'surah_saffat',
      'salawat_zarrab_esfahani',
      'dua_rajab_mousavi',
      'dua_shaban_salawat',
    ]) {
      expect(postTrackIds.has(fullId), `Missing full Surah/Dua in POST_ADHAN_TRACKS: ${fullId}`).toBe(true);
    }

    expect(alarmJava).toContain('post_quran_nur_21');
    expect(alarmJava).toContain('post_quran_hijr_97_99');
    expect(alarmJava).toContain('rabbana_salli');
  });
});