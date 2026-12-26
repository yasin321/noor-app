import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { adhans } from '@/lib/adhans';

describe('PR #9 APK Size Optimization (<35MB Target) Without Losing Any Feature or Reciter', () => {
  it('keeps total public/adhans audio payload strictly under 20 MB', () => {
    const dir = path.resolve('public/adhans');
    const files = fs.readdirSync(dir).map((name) => path.join(dir, name));
    const totalBytes = files.reduce((sum, fp) => sum + fs.statSync(fp).size, 0);
    const totalMb = totalBytes / (1024 * 1024);

    expect(totalMb).toBeLessThan(20);
    // Salawat Shaban & Dua Rajab stay 100% offline, compressed cleanly from 16MB -> <4.5MB
    expect(fs.statSync(path.join(dir, 'dua_shaban_salawat.mp3')).size).toBeLessThan(4.5 * 1024 * 1024);
    expect(fs.statSync(path.join(dir, 'dua_rajab_mousavi.mp3')).size).toBeLessThan(1.2 * 1024 * 1024);
  });

  it('retains all 30+ reciters while keeping exactly 5 iconic offline adhans bundled', () => {
    expect(adhans.length).toBeGreaterThanOrEqual(30);
    const bundled = adhans.filter((a) => a.bundledOffline);
    expect(bundled.map((a) => a.id).sort()).toEqual([
      'ahlolbait_2',
      'ahlolbait_21',
      'ahlolbait_24',
      'ahlolbait_30',
      'ahlolbait_7',
      'moazenzadeh_ardabili',
    ]);

    for (const movedId of ['ahlolbait_3', 'ahlolbait_4', 'ahlolbait_5', 'ahlolbait_6', 'ahlolbait_31']) {
      const item = adhans.find((a) => a.id === movedId);
      expect(item).toBeDefined();
      expect(item?.bundledOffline).toBe(false);
      expect(item?.audioUrl).toMatch(/^https:\/\//);
    }
  });

  it('removes duplicate 2.2MB res/raw/adhan_mahur.ogg & blocks CI full-Surah APK bloat', () => {
    expect(fs.existsSync(path.resolve('android/app/src/main/res/raw/adhan_mahur.ogg'))).toBe(false);

    const wf = fs.readFileSync(path.resolve('.github/workflows/build-apk.yml'), 'utf8');
    expect(wf).not.toContain('server8.mp3quran.net/afs/056.mp3');
    expect(wf).not.toContain('server8.mp3quran.net/afs/036.mp3');
    const budgetMatch = wf.match(/total_kb"\s*-gt\s*(\d+)/);
    expect(budgetMatch).not.toBeNull();
    expect(Number(budgetMatch?.[1])).toBeGreaterThan(0);
    expect(Number(budgetMatch?.[1])).toBeLessThanOrEqual(20480);

    const rs = fs.readFileSync(path.resolve('src/lib/reminderService.ts'), 'utf8');
    expect(rs).toContain("const selectedAdhanAudioUrl = (matchedAdhanObj?.audioUrl || '');");
  });
});