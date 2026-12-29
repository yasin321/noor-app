import { describe, it, expect } from 'vitest';
import {
  PRE_ADHAN_TRACKS,
  DEFAULT_CONFIG,
  normalizeTrackId,
} from '@/lib/tawashihStore';
import { isTrackOnDemandMedia } from '@/lib/tawashihMediaPolicy';
import { filterPoolForReligiousOccasion } from '@/lib/audioRotationEngine';

describe('PR #51: Remove 3 Deprecated Pre-Adhan Tracks & Add 5 On-Demand Downloadable Pre-Adhan Tracks (0 KB APK Bloat)', () => {
  it('completely removes munajat_sahar, salawat_reza and tasbihat_pre from PRE_ADHAN_TRACKS & defaults and migrates legacy IDs cleanly', () => {
    const ids = new Set(PRE_ADHAN_TRACKS.map((t) => t.id));
    expect(ids.has('munajat_sahar')).toBe(false);
    expect(ids.has('salawat_reza')).toBe(false);
    expect(ids.has('tasbihat_pre')).toBe(false);

    for (const prayer of Object.values(DEFAULT_CONFIG)) {
      expect(ids.has(prayer.before.trackId)).toBe(true);
    }

    expect(normalizeTrackId('munajat_sahar', false)).toBe('rabbana_shajarian');
    expect(normalizeTrackId('salawat_reza', false)).toBe('rabbana_shajarian');
    expect(normalizeTrackId('tasbihat_pre', false)).toBe('rabbana_shajarian');
  });

  it('registers all 5 new Pre-Adhan tracks as downloadable on-demand Release assets (0 KB APK bloat)', () => {
    const expectedIds = [
      'pre_madh_ali_farooq',
      'pre_madh_ali_heydar',
      'pre_madh_abbas_bavafa',
      'pre_quran_ali_imran_1_2',
      'pre_quran_qiyamah_36_38',
    ];
    for (const id of expectedIds) {
      const track = PRE_ADHAN_TRACKS.find((t) => t.id === id);
      expect(track, `Missing track: ${id}`).toBeDefined();
      expect(track?.audioFile).toMatch(/^https:\/\/github\.com\/yasin321\/noor-app\/releases\/download\/media-vault-v4\/.+\.mp3$/);
      expect(isTrackOnDemandMedia(track!)).toBe(true);
      expect(normalizeTrackId(id, false)).toBe(id);
    }
  });

  it('filters the 3 celebratory Madh tracks on Ashura/mourning days while keeping the 2 Quran recitations active year-round', () => {
    // Ashura 1448 AH (~2026-06-26)
    const ashuraDate = new Date('2026-06-26T10:00:00Z');
    const pool = [
      { id: 'pre_madh_ali_farooq' },
      { id: 'pre_madh_ali_heydar' },
      { id: 'pre_madh_abbas_bavafa' },
      { id: 'pre_quran_ali_imran_1_2' },
      { id: 'pre_quran_qiyamah_36_38' },
    ];
    const filtered = filterPoolForReligiousOccasion(pool, ashuraDate);
    const outIds = new Set(filtered.map((x) => x.id));
    expect(outIds.has('pre_madh_ali_farooq')).toBe(false);
    expect(outIds.has('pre_madh_ali_heydar')).toBe(false);
    expect(outIds.has('pre_madh_abbas_bavafa')).toBe(false);
    expect(outIds.has('pre_quran_ali_imran_1_2')).toBe(true);
    expect(outIds.has('pre_quran_qiyamah_36_38')).toBe(true);
  });
});