import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { PRE_ADHAN_CHANT_OPTIONS, POST_ADHAN_OPTIONS } from '@/lib/deenIntelligenceStore';
import { PRE_ADHAN_TRACKS, POST_ADHAN_TRACKS } from '@/lib/tawashihStore';
import { resolvePrePostAudioFile } from '@/lib/prePostAdhanAudio';

const NEW_TRACK_IDS = [
  'post_quran_nur_21',
  'post_quran_qaf_16',
  'post_quran_qasas_16',
  'post_quran_rahman_26',
  'chant_rabbana_salli',
  'post_quran_duha_1_5',
  'post_quran_sharh_1',
  'post_quran_hijr_97_99',
] as const;

describe('Pre/Post Adhan 8-Track Offline Quran & Salawat Pack', () => {
  it('bundles all 8 offline MP3 files in public/adhans with non-trivial audio size', () => {
    for (const id of NEW_TRACK_IDS) {
      const mp3Path = path.join(process.cwd(), 'public', 'adhans', `${id}.mp3`);
      expect(fs.existsSync(mp3Path), `Missing public/adhans/${id}.mp3`).toBe(true);
      expect(fs.statSync(mp3Path).size).toBeGreaterThan(50_000);
      expect(resolvePrePostAudioFile(id)).toBe(`${id}.mp3`);
    }
  });

  it('registers all 8 tracks in both Pre-Adhan and Post-Adhan libraries & Android lockscreen', () => {
    const preIds = new Set(PRE_ADHAN_TRACKS.map((t) => t.audioAdhanId));
    const postIds = new Set(POST_ADHAN_TRACKS.map((t) => t.audioAdhanId));
    const preOptIds = new Set(PRE_ADHAN_CHANT_OPTIONS.map((t) => t.audioAdhanId));
    const postOptIds = new Set(POST_ADHAN_OPTIONS.map((t) => t.audioAdhanId));
    const alarmJava = fs.readFileSync(
      path.join(process.cwd(), 'android/app/src/main/java/com/noor/app/AdhanAlarmActivity.java'),
      'utf8'
    );

    for (const id of NEW_TRACK_IDS) {
      expect(preIds.has(id), `Missing in PRE_ADHAN_TRACKS: ${id}`).toBe(true);
      expect(postIds.has(id), `Missing in POST_ADHAN_TRACKS: ${id}`).toBe(true);
      expect(preOptIds.has(id), `Missing in PRE_ADHAN_CHANT_OPTIONS: ${id}`).toBe(true);
      expect(postOptIds.has(id), `Missing in POST_ADHAN_OPTIONS: ${id}`).toBe(true);
    }

    expect(alarmJava).toContain('post_quran_nur_21');
    expect(alarmJava).toContain('post_quran_hijr_97_99');
    expect(alarmJava).toContain('rabbana_salli');
  });
});