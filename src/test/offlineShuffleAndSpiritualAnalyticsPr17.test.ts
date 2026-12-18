import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import * as globalSyncService from '@/lib/globalSyncService';
import {
  getOfflineReadyPreAdhanTracks,
  getOfflineReadyPostAdhanTracks,
  resolveTawashihTrackForOccurrence,
} from '@/lib/tawashihStore';
import { AUTO_ROTATE_ID, updateChannelRotation } from '@/lib/audioRotationEngine';
import {
  computeSpiritualDashboard,
  saveTodayPrayers,
  addBulkQazaDays,
  saveQazaLedger,
  loadQazaLedger,
  recordKhushuSession,
} from '@/lib/spiritualAnalyticsEngine';

describe('PR #17 Offline-Only Pre/Post Shuffle Pool & Real Spiritual Analytics 2026', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('strictly excludes undownloaded remote/OTA tracks from pre/post-Adhan Auto-Rotate shuffle pool until saved offline', () => {
    vi.spyOn(globalSyncService, 'getCachedOtaMediaCatalog').mockReturnValue([
      {
        id: 'ota_undownloaded_pre_77',
        category: 'pre_adhan',
        title_fa: 'تواشیح آنلاین دانلودنشده',
        subtitle_fa: 'آنلاین',
        reciter_fa: 'گروه تواشیح',
        audio_url: 'https://cdn.example.com/ota_undownloaded_pre_77.mp3',
        duration_fa: '۰۲:۰۰',
        file_size_kb: 400,
        is_featured: false,
        sort_order: 1,
        catalog_version: 10,
      },
      {
        id: 'ota_undownloaded_post_77',
        category: 'post_adhan',
        title_fa: 'سوره آنلاین دانلودنشده',
        subtitle_fa: 'آنلاین',
        reciter_fa: 'قاری',
        audio_url: 'https://cdn.example.com/ota_undownloaded_post_77.mp3',
        duration_fa: '۰۵:۰۰',
        file_size_kb: 900,
        is_featured: false,
        sort_order: 2,
        catalog_version: 10,
      },
    ]);

    expect(getOfflineReadyPreAdhanTracks().some((t) => t.id === 'ota_undownloaded_pre_77')).toBe(false);
    expect(getOfflineReadyPostAdhanTracks().some((t) => t.id === 'ota_undownloaded_post_77')).toBe(false);

    updateChannelRotation('pre_adhan', { enabled: true, interval: 'every_prayer' });
    updateChannelRotation('post_adhan', { enabled: true, interval: 'every_prayer' });
    for (let d = 1; d <= 15; d++) {
      const prePicked = resolveTawashihTrackForOccurrence(AUTO_ROTATE_ID, false, 'fajr', new Date(2026, 11, d));
      const postPicked = resolveTawashihTrackForOccurrence(AUTO_ROTATE_ID, true, 'maghrib', new Date(2026, 11, d));
      expect(prePicked.id).not.toBe('ota_undownloaded_pre_77');
      expect(postPicked.id).not.toBe('ota_undownloaded_post_77');
    }

    // Once saved to permanent remote cache map, it automatically enters the offline shuffle pool
    localStorage.setItem(
      'noor_tawashih_remote_saved_v1',
      JSON.stringify({
        ota_undownloaded_pre_77: 'https://cdn.example.com/ota_undownloaded_pre_77.mp3',
        ota_undownloaded_post_77: 'https://cdn.example.com/ota_undownloaded_post_77.mp3',
      })
    );
    expect(getOfflineReadyPreAdhanTracks().some((t) => t.id === 'ota_undownloaded_pre_77')).toBe(true);
    expect(getOfflineReadyPostAdhanTracks().some((t) => t.id === 'ota_undownloaded_post_77')).toBe(true);
  });

  it('computes honest real-data dashboard (0 defaults, all 7 weekdays including چ, bulk Qaza & Khushu logging)', () => {
    const fixedDate = new Date(2026, 11, 18, 12, 0, 0);
    const initial = computeSpiritualDashboard(fixedDate);
    expect(initial.prayedTodayCount).toBe(0);
    expect(initial.currentStreak).toBe(0);
    expect(initial.weekdayStats.map((w) => w.shortFa)).toEqual(['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج']);

    saveTodayPrayers({ fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true }, fixedDate);
    const bulk = addBulkQazaDays(30, loadQazaLedger());
    expect(bulk.fajr).toBe(30);
    expect(bulk.isha).toBe(30);
    saveQazaLedger({ ...bulk, fajr: 25 }, 5, fixedDate);
    recordKhushuSession(10, 'نماز با حضور قلب', fixedDate);

    const updated = computeSpiritualDashboard(fixedDate);
    expect(updated.prayedTodayCount).toBe(5);
    expect(updated.currentStreak).toBe(1);
    expect(updated.qazaCompletedTotal).toBe(5);
    expect(updated.totalKhushuMinutes).toBe(10);
    expect(updated.badges.find((b) => b.id === 'five_prayers')?.unlocked).toBe(true);
    expect(updated.badges.find((b) => b.id === 'qaza_keeper')?.unlocked).toBe(true);
  });

  it('removes Power BI / stray English / old Noor brand from VipAnalyticsModal', () => {
    const src = fs.readFileSync(path.resolve('src/components/VipAnalyticsModal.tsx'), 'utf8');
    const eng = fs.readFileSync(path.resolve('src/lib/spiritualAnalyticsEngine.ts'), 'utf8');
    expect(src).not.toContain('Power BI');
    expect(src).not.toContain('Current Streak');
    expect(src).not.toContain('Most Frequent Day');
    expect(src).not.toContain('اپلیکیشن نور');
    expect(src + eng).toContain('وقت سحر');
  });
});