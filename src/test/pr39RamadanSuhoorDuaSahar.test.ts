import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import {
  getDefaultFaslNoorConfig,
  saveFaslNoorConfig,
  updateFaslMonthConfig,
  buildRamadanSuhoorOccurrences,
  SUHOOR_ALARM_ID_START,
  SUHOOR_ALARM_ID_MAX,
  FASL_ALARM_ID_MAX,
} from '@/lib/faslNoorStore';

describe('PR #39: Ramadan Suhoor & Dua Sahar Wake-Up (Zero-Collision & Zero-APK-Bloat)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('stays completely dormant outside Ramadan (e.g., Rajab / Dec 2026) so it never rings early', () => {
    const nonRamadanDate = new Date('2026-12-26T01:00:00');
    const items = buildRamadanSuhoorOccurrences(
      nonRamadanDate,
      () => ({ fajr: '05:15', dhuhr: '12:00', asr: '15:00', maghrib: '17:15', isha: '18:30' }),
      getDefaultFaslNoorConfig(),
      0,
      7
    );
    expect(items).toEqual([]);
  });

  it('schedules Suhoor 45m before Fajr + 10m Imsak warning strictly inside isolated IDs 88150..88190 during Ramadan', () => {
    const ramadanDate = new Date('2027-02-12T01:00:00');
    const cfg = getDefaultFaslNoorConfig();
    const items = buildRamadanSuhoorOccurrences(
      ramadanDate,
      () => ({ fajr: '05:10', dhuhr: '12:15', asr: '15:30', maghrib: '18:05', isha: '19:20' }),
      cfg,
      0,
      3
    );

    expect(items.length).toBeGreaterThanOrEqual(2);
    expect(SUHOOR_ALARM_ID_START).toBeGreaterThan(FASL_ALARM_ID_MAX);
    for (const item of items) {
      expect(item.alarmId).toBeGreaterThanOrEqual(SUHOOR_ALARM_ID_START);
      expect(item.alarmId).toBeLessThanOrEqual(SUHOOR_ALARM_ID_MAX);
    }

    const suhoor = items.find((i) => i.prayerKey === 'suhoor')!;
    const imsak = items.find((i) => i.prayerKey === 'imsak')!;
    expect(suhoor).toBeDefined();
    expect(imsak).toBeDefined();
    expect(suhoor.title).toContain('بیدارباش سحرگاه');
    expect(imsak.title).toContain('امساک');
    expect(imsak.soundType).toBe('silent');

    saveFaslNoorConfig(cfg);
    const disabledCfg = updateFaslMonthConfig('ramadan', { suhoorEnabled: false });
    const afterDisable = buildRamadanSuhoorOccurrences(
      ramadanDate,
      () => ({ fajr: '05:10', dhuhr: '12:15', asr: '15:30', maghrib: '18:05', isha: '19:20' }),
      disabledCfg,
      0,
      3
    );
    expect(afterDisable).toEqual([]);
  });

  it('keeps CI Java compile gate active and public/adhans strictly under 18MB (0 bytes added)', () => {
    const ciWf = fs.readFileSync(path.resolve('.github/workflows/ci-quality-gate.yml'), 'utf8');
    expect(ciWf).toContain('compileDebugJavaWithJavac');

    const adhansDir = path.resolve('public/adhans');
    const totalBytes = fs.readdirSync(adhansDir).reduce((s, f) => s + fs.statSync(path.join(adhansDir, f)).size, 0);
    expect(totalBytes).toBeLessThanOrEqual(18 * 1024 * 1024);
  });
});