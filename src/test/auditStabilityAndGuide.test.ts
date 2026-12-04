import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import { pruneLegacyLocalStorageCaches } from '@/lib/cloudSyncService';

describe('Full-Stack Audit Package A (Privacy, Stability, Native Share & Vector Guide)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('prunes obsolete v1/v2 localStorage caches without touching active user data', () => {
    localStorage.setItem('noor_mosque_discovery_cache_v2', 'old');
    localStorage.setItem('noor_reverse_geocode_cache_v2', 'old');
    localStorage.setItem('noor_surah_cache_v1_1', 'old');
    localStorage.setItem('noor_prayer_qada_journal_v1', '{"keep":true}');

    const removed = pruneLegacyLocalStorageCaches();
    expect(removed).toBe(3);
    expect(localStorage.getItem('noor_mosque_discovery_cache_v2')).toBeNull();
    expect(localStorage.getItem('noor_surah_cache_v1_1')).toBeNull();
    expect(localStorage.getItem('noor_prayer_qada_journal_v1')).toBe('{"keep":true}');
  });

  it('excludes device-local offline paths, mosque cache & private mood pulse from cloud sync', () => {
    const cs = fs.readFileSync(path.join(process.cwd(), 'src/lib/cloudSyncService.ts'), 'utf8');
    expect(cs).toContain("k.includes('offline_audio_paths')");
    expect(cs).toContain("k.includes('offline_image_paths')");
    expect(cs).toContain("k.includes('mosque_discovery_cache')");
    expect(cs).toContain("k.includes('mood_pulse')");
    expect(cs).toContain("k.includes('mood_card_cursor')");
  });

  it('removes duplicate VipAndAnalyticsModal & lazy-loads VipAnalyticsModal cleanly', () => {
    expect(fs.existsSync(path.join(process.cwd(), 'src/components/VipAndAnalyticsModal.tsx'))).toBe(false);
    expect(fs.existsSync(path.join(process.cwd(), 'ota-media'))).toBe(false);
    const settingsSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/SettingsScreen.tsx'), 'utf8');
    const homeSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/HomeScreen.tsx'), 'utf8');
    expect(settingsSrc).not.toContain('VipAndAnalyticsModal');
    expect(settingsSrc).toContain("lazy(() => import('@/components/VipAnalyticsModal')");
    expect(homeSrc).not.toContain('VipAndAnalyticsModal');
  });

  it('fixes QiblaCompass iOS listener leak, wires offline events, AbortController & drops upmusics', () => {
    const qc = fs.readFileSync(path.join(process.cwd(), 'src/components/QiblaCompass.tsx'), 'utf8');
    const studio = fs.readFileSync(path.join(process.cwd(), 'src/components/AdhanStudioAndTravelModal.tsx'), 'utf8');
    const settings = fs.readFileSync(path.join(process.cwd(), 'src/components/SettingsScreen.tsx'), 'utf8');
    const vault = fs.readFileSync(path.join(process.cwd(), 'src/lib/offlineMediaVault.ts'), 'utf8');
    const deen = fs.readFileSync(path.join(process.cwd(), 'src/lib/deenIntelligenceStore.ts'), 'utf8');

    expect(qc).toContain('iosOrientationHandlerRef');
    expect(qc).toContain("removeEventListener('deviceorientation', iosOrientationHandlerRef.current");
    expect(studio).toContain('noor-adhan-preview-error');
    expect(settings).toContain('noor-offline-media-updated');
    expect(vault).toContain('AbortController');
    expect(deen).not.toContain('irsv.upmusics.com');
  });

  it('connects MoodGuidanceModal story card to native FileProvider shareContent & refreshes vector tutorial', () => {
    const moodSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/MoodGuidanceModal.tsx'), 'utf8');
    const tutSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/AppTutorialModal.tsx'), 'utf8');

    expect(moodSrc).toContain('shareContent');
    expect(moodSrc).toContain('fonts?.ready');
    expect(tutSrc).toContain('همراه حال الان تو');
    expect(tutSrc).toContain('حالت عذر شرعی');
    expect(tutSrc).toContain('حلقه ختم خانوادگی');
    expect(tutSrc).toContain('const TOTAL_SLIDES = 6;');
    expect(tutSrc).not.toContain('color-mix(');
  });
});