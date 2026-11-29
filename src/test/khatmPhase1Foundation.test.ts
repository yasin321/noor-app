import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import { DUAS_CATALOG, getDuaById, getDuaByLegacySurahNumber } from '@/data/duasCatalog';
import { ZARRAB_SURAH_NUMBER, ZARRAB_ESFAHANI_PHRASES } from '@/lib/zarrabEsfahaniData';
import {
  DEFAULT_KHATM_SETTINGS,
  KHATM_SETTINGS_STORAGE_KEY,
  loadKhatmSettings,
  saveKhatmSettings,
} from '@/lib/khatmSettings';

describe('Khatm Phase 1 Foundation (Duas Catalog + Global Settings + Modal Routing)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('provides 7 family khatm duas with Arabic + Persian phrases and links Salawat Zarrab cleanly', () => {
    expect(DUAS_CATALOG.length).toBeGreaterThanOrEqual(7);
    const zarrab = getDuaById('salawat_zarrab');
    expect(zarrab).toBeDefined();
    expect(zarrab?.phrases.length).toBe(ZARRAB_ESFAHANI_PHRASES.length);
    expect(zarrab?.audioUrl).toBe('/adhans/post_zarrab_esfahani.mp3');
    expect(getDuaByLegacySurahNumber(ZARRAB_SURAH_NUMBER)?.id).toBe('salawat_zarrab');

    for (const dua of DUAS_CATALOG) {
      expect(dua.phrases.length).toBeGreaterThanOrEqual(3);
      for (const ph of dua.phrases) {
        expect(ph.arabic.trim().length).toBeGreaterThan(5);
        expect(ph.translationFa.trim().length).toBeGreaterThan(5);
      }
    }
  });

  it('persists, sanitizes, and reloads global khatm settings safely', () => {
    expect(loadKhatmSettings()).toEqual(DEFAULT_KHATM_SETTINGS);
    const saved = saveKhatmSettings({
      defaultDisplayName: '  مریم رضایی  ',
      hideMyCountByDefault: true,
      showActiveStripOnHome: false,
    });
    expect(saved.defaultDisplayName).toBe('مریم رضایی');
    expect(saved.hideMyCountByDefault).toBe(true);
    expect(saved.showActiveStripOnHome).toBe(false);
    expect(saved.milestoneNotifications).toBe(true);
    expect(loadKhatmSettings()).toEqual(saved);

    localStorage.setItem(KHATM_SETTINGS_STORAGE_KEY, '{corrupt');
    expect(loadKhatmSettings()).toEqual(DEFAULT_KHATM_SETTINGS);
  });

  it('separates Salawat Zarrab into the lazy Duas tab and wires SettingsScreen + CloudSync', () => {
    const qModal = fs.readFileSync(path.join(process.cwd(), 'src/components/QuranAndMuhasabaModal.tsx'), 'utf8');
    const settings = fs.readFileSync(path.join(process.cwd(), 'src/components/SettingsScreen.tsx'), 'utf8');
    const sync = fs.readFileSync(path.join(process.cwd(), 'src/lib/cloudSyncService.ts'), 'utf8');

    expect(qModal).toContain("import('@/data/duasCatalog')");
    expect(qModal).toContain("CURATED_SURAHS.filter((s) => s.number !== ZARRAB_SURAH_NUMBER)");
    expect(qModal).toContain('onCompleteForKhatm');
    expect(settings).toContain('<KhatmSettingsCard />');
    expect(sync).toContain('khatmSettings: loadKhatmSettings()');
  });
});