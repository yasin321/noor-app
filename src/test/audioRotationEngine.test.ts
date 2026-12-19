import { describe, it, expect, beforeEach } from 'vitest';
import {
  AUTO_ROTATE_ID,
  loadAudioRotationSettings,
  updateChannelRotation,
  pickFromDynamicPool,
  advanceChannelRotationNow,
  getOfflineReadyAdhanPool,
  resolveEffectiveAdhanForOccurrence,
  getLocalDayEpoch,
} from '@/lib/audioRotationEngine';
import { normalizeTrackId, PRE_ADHAN_TRACKS, POST_ADHAN_TRACKS } from '@/lib/tawashihStore';

describe('Audio Auto-Rotate Engine (No Repeats, Multi-Day Persistence & Dynamic Pool)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('persists rotation config, swaps every 3 days deterministically, and never repeats back-to-back across cycles', () => {
    const baseDate = new Date(2026, 11, 8, 10, 0, 0);
    const anchor = getLocalDayEpoch(baseDate);
    updateChannelRotation('adhan', {
      enabled: true,
      interval: 'every_3_days',
      anchorDayEpoch: anchor,
      cycleSalt: 1,
    });

    const pool = [
      { id: 'track_a' },
      { id: 'track_b' },
      { id: 'track_c' },
    ];
    const cfg = loadAudioRotationSettings().adhan;

    const d0 = pickFromDynamicPool('adhan', pool, cfg, new Date(2026, 11, 8));
    const d1 = pickFromDynamicPool('adhan', pool, cfg, new Date(2026, 11, 9));
    const d2 = pickFromDynamicPool('adhan', pool, cfg, new Date(2026, 11, 10));
    const d3 = pickFromDynamicPool('adhan', pool, cfg, new Date(2026, 11, 11));

    expect(d0?.id).toBe(d1?.id);
    expect(d1?.id).toBe(d2?.id);
    expect(d3?.id).not.toBe(d0?.id);

    let prevId: string | null = null;
    for (let period = 0; period < 12; period++) {
      const dt = new Date(2026, 11, 8 + period * 3);
      const picked = pickFromDynamicPool('adhan', pool, cfg, dt);
      expect(picked).not.toBeNull();
      if (prevId) {
        expect(picked!.id).not.toBe(prevId);
      }
      prevId = picked!.id;
    }
  });

  it('rotates on every prayer when interval is every_prayer & manual swap picks a different item and records history', () => {
    const today = new Date(2026, 11, 8);
    updateChannelRotation('pre_adhan', {
      enabled: true,
      interval: 'every_prayer',
      anchorDayEpoch: getLocalDayEpoch(today),
    });

    const cfg = loadAudioRotationSettings().pre_adhan;
    const fajrPick = pickFromDynamicPool('pre_adhan', PRE_ADHAN_TRACKS, cfg, today, 'fajr');
    const dhuhrPick = pickFromDynamicPool('pre_adhan', PRE_ADHAN_TRACKS, cfg, today, 'dhuhr');
    expect(fajrPick?.id).not.toBe(dhuhrPick?.id);

    const beforeSwap = pickFromDynamicPool('post_adhan', POST_ADHAN_TRACKS, loadAudioRotationSettings().post_adhan, new Date(), 'dhuhr');
    const { settings, activeItem } = advanceChannelRotationNow('post_adhan', POST_ADHAN_TRACKS, 'dhuhr');
    expect(activeItem?.id).not.toBe(beforeSwap?.id);
    expect(settings.post_adhan.historyIds.length).toBeGreaterThan(0);
  });

  it('uses only offline-ready adhans & preserves exact new track IDs and auto_rotate in normalizeTrackId', () => {
    const offlinePool = getOfflineReadyAdhanPool();
    expect(offlinePool.length).toBeGreaterThanOrEqual(5);
    for (const item of offlinePool) {
      expect(item.bundledOffline).toBe(true);
    }

    updateChannelRotation('adhan', { enabled: true, interval: 'daily' });
    const resolved = resolveEffectiveAdhanForOccurrence('maghrib', new Date());
    expect(offlinePool.some((a) => a.id === resolved.id)).toBe(true);

    expect(normalizeTrackId(AUTO_ROTATE_ID, false)).toBe(AUTO_ROTATE_ID);
    expect(normalizeTrackId(AUTO_ROTATE_ID, true)).toBe(AUTO_ROTATE_ID);
    expect(normalizeTrackId('post_quran_rahman_26', false)).toBe('post_quran_rahman_26');
    expect(normalizeTrackId('surah_jumuah', true)).toBe('surah_jumuah');
    expect(normalizeTrackId('chant_rabbana_salli', false)).toBe('chant_rabbana_salli');
  });
});