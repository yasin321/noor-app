import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import { adhans } from '@/lib/adhans';
import { buildFaslNoorScheduledOccurrences, getDefaultFaslNoorConfig } from '@/lib/faslNoorStore';

describe('PR #22 Default Ustad Omran Adhan, Rajab Maghrib +15m & Settings Polish', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('bundles Ustad Mohammad Omran (ahlolbait_21) offline and sets it as default Adhan across core modules', () => {
    const mp3Path = path.resolve('public/adhans/ahlolbait_21.mp3');
    expect(fs.existsSync(mp3Path)).toBe(true);
    const sizeBytes = fs.statSync(mp3Path).size;
    expect(sizeBytes).toBeGreaterThan(50 * 1024);
    expect(sizeBytes).toBeLessThan(2.5 * 1024 * 1024);

    const omran = adhans.find((a) => a.id === 'ahlolbait_21');
    expect(omran).toBeDefined();
    expect(omran?.bundledOffline).toBe(true);
    expect(omran?.audioUrl).toBe('/adhans/ahlolbait_21.mp3');

    for (const rel of [
      'src/components/SettingsScreen.tsx',
      'src/components/HomeScreen.tsx',
      'src/lib/reminderService.ts',
      'src/lib/audioRotationEngine.ts',
      'src/hooks/useAuth.tsx',
    ]) {
      const src = fs.readFileSync(path.resolve(rel), 'utf8');
      expect(src).toContain("'ahlolbait_21'");
      expect(src).not.toContain("'ahlolbait_30'");
    }
  });

  it('defaults Dua Rajab to +15 minutes after Maghrib ONLY during Rajab', () => {
    const def = getDefaultFaslNoorConfig();
    expect(def.masterEnabled).toBe(true);
    expect(def.rajab.enabled).toBe(true);
    expect(def.rajab.prayers).toEqual(['maghrib']);
    expect(def.rajab.delayMinutes).toBe(15);

    const times = () => ({ fajr: '05:00', dhuhr: '12:00', asr: '15:00', maghrib: '17:20', isha: '18:40' });
    // 1 Rajab 1448 (11 Dec 2026)
    const rajabOccs = buildFaslNoorScheduledOccurrences(new Date(2026, 11, 11, 4, 0, 0), times, def, 0, 1);
    expect(rajabOccs).toHaveLength(1);
    expect(rajabOccs[0].month).toBe('rajab');
    expect(rajabOccs[0].prayerKey).toBe('maghrib');
    expect(rajabOccs[0].adhanId).toBe('dua_rajab_mousavi');
    expect(new Date(rajabOccs[0].triggerAtMillis).getHours()).toBe(17);
    expect(new Date(rajabOccs[0].triggerAtMillis).getMinutes()).toBe(35);
  });

  it('uses compact empty-state hint for 0-dhikr guests in SettingsScreen', () => {
    const settingsSrc = fs.readFileSync(path.resolve('src/components/SettingsScreen.tsx'), 'utf8');
    expect(settingsSrc).toContain('data-settings-guest-empty-hint="true"');
  });
});