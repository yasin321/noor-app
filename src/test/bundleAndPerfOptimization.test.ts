import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import {
  loadTawashihConfig,
  POST_ADHAN_TRACKS,
  PRE_ADHAN_TRACKS,
} from '@/lib/tawashihStore';

describe('Package B: Bundle Splitting & Lazy Tawashih Architecture', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('provides full Tawashih store logic & tracks from lightweight @/lib/tawashihStore', () => {
    const cfg = loadTawashihConfig();
    expect(Object.keys(cfg)).toEqual(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']);
    expect(PRE_ADHAN_TRACKS.length).toBeGreaterThanOrEqual(4);
    expect(POST_ADHAN_TRACKS.length).toBeGreaterThanOrEqual(4);
  });

  it('eliminates Vite dynamic/static import conflict & lazy-loads Tawashih UI in HomeScreen', () => {
    const appSrc = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
    const cloudSrc = fs.readFileSync(path.join(process.cwd(), 'src/lib/cloudSyncService.ts'), 'utf8');
    const studioSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/AdhanStudioAndTravelModal.tsx'), 'utf8');
    const homeSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/HomeScreen.tsx'), 'utf8');

    expect(appSrc).toContain("from '@/lib/tawashihStore'");
    expect(appSrc).not.toContain("import('@/components/TawashihAndAdhanReminderSection')");
    expect(cloudSrc).toContain("from '@/lib/tawashihStore'");
    expect(studioSrc).toContain("from '@/lib/tawashihStore'");
    expect(homeSrc).toContain("lazy(() => import('@/components/TawashihAndAdhanReminderSection')");
    expect(homeSrc).toContain('<Suspense fallback={null}><TawashihAndAdhanReminderSection');
  });

  it('configures Vite manualChunks to split vendor-react, vendor-supabase & i18n-locales', () => {
    const viteSrc = fs.readFileSync(path.join(process.cwd(), 'vite.config.ts'), 'utf8');
    expect(viteSrc).toContain('manualChunks');
    expect(viteSrc).toContain("'vendor-react'");
    expect(viteSrc).toContain("'vendor-supabase'");
    expect(viteSrc).toContain("'i18n-locales'");
  });
});