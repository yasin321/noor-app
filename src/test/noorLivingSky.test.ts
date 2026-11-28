import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import {
  getLivingSkyPhase,
  getSolarArcProgress,
  getPrayerWindowProgress,
  getArchOrbPoint,
  formatCountdownHMSFa,
} from '@/components/NoorLivingSkyCard';
import type { PrayerTimes } from '@/lib/prayerTimes';

const SAMPLE_TIMES: PrayerTimes = {
  fajr: '04:51',
  sunrise: '06:21',
  dhuhr: '11:19',
  asr: '14:25',
  maghrib: '16:38',
  isha: '17:58',
  midnight: '22:35',
  date: '2026-11-27',
  hijri: '1448-06-17',
  hijriDate: '۱۷ جمادی‌الثانی ۱۴۴۸',
  location: 'مشهد',
};

describe('Noor Living Sky v2 Animated Prayer Card', () => {
  it('switches accurately across all 6 prayer-time atmospheric scenes', () => {
    expect(getLivingSkyPhase(2 * 60, SAMPLE_TIMES)).toBe('night');
    expect(getLivingSkyPhase(5 * 60 + 10, SAMPLE_TIMES)).toBe('dawn');
    expect(getLivingSkyPhase(8 * 60, SAMPLE_TIMES)).toBe('morning');
    expect(getLivingSkyPhase(12 * 60, SAMPLE_TIMES)).toBe('noon');
    expect(getLivingSkyPhase(15 * 60, SAMPLE_TIMES)).toBe('afternoon');
    expect(getLivingSkyPhase(17 * 60, SAMPLE_TIMES)).toBe('sunset');
    expect(getLivingSkyPhase(21 * 60, SAMPLE_TIMES)).toBe('night');
  });

  it('tracks solar arc cleanly from 0 before sunrise to 1 after maghrib', () => {
    expect(getSolarArcProgress(5 * 60, SAMPLE_TIMES)).toBe(0);
    const noonArc = getSolarArcProgress(11 * 60 + 30, SAMPLE_TIMES);
    expect(noonArc).toBeGreaterThan(0.45);
    expect(noonArc).toBeLessThan(0.55);
    expect(getSolarArcProgress(18 * 60, SAMPLE_TIMES)).toBe(1);
  });

  it('calculates prayer window progress across midnight without negative values', () => {
    const preMidnight = getPrayerWindowProgress(23 * 3600, SAMPLE_TIMES, 'fajr');
    const postMidnight = getPrayerWindowProgress(2 * 3600, SAMPLE_TIMES, 'fajr');
    expect(preMidnight).toBeGreaterThan(0.3);
    expect(postMidnight).toBeGreaterThan(preMidnight);
    expect(postMidnight).toBeLessThan(1);
  });

  it('locks the glowing orb strictly onto the symmetric Cubic Bezier Islamic ogee arch', () => {
    const start = getArchOrbPoint(0);
    const quarter = getArchOrbPoint(0.25);
    const apex = getArchOrbPoint(0.5);
    const threeQuarter = getArchOrbPoint(0.75);
    const end = getArchOrbPoint(1);

    expect(start).toEqual({ x: 16, y: 212 });
    expect(apex).toEqual({ x: 180, y: 8 });
    expect(end).toEqual({ x: 344, y: 212 });
    // تقارن کامل چپ و راست محراب
    expect(quarter.x + threeQuarter.x).toBeCloseTo(360, 1);
    expect(quarter.y).toBeCloseTo(threeQuarter.y, 1);
  });

  it('includes v2 ribbed dome mosque, 6-layer opacity cross-fade sky, circular orb & no duplicate date', () => {
    expect(formatCountdownHMSFa(8 * 3600 + 33 * 60 + 12)).toBe('۰۸:۳۳:۱۲');

    const cardSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/NoorLivingSkyCard.tsx'), 'utf8');
    const cssSrc = fs.readFileSync(path.join(process.cwd(), 'src/styles/noor-living-sky.css'), 'utf8');
    const homeSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/HomeScreen.tsx'), 'utf8');

    expect(cardSrc).not.toContain('toJalaliShort');
    expect(cardSrc).not.toContain('نماز {nextPrayer.nameLabel}');
    expect(cardSrc).toContain('OGEE_ARCH_SEGMENTS');
    expect(cardSrc).toContain('nls-ribbed-dome');
    expect(cardSrc).toContain('nls-minaret-twin');
    expect(cardSrc).toContain('nls-orb-anchor');
    expect(cardSrc).toContain('visibilitychange');
    expect(cssSrc).toContain('noor-sky-layer--sunset');
    expect(cssSrc).toContain('--sky-readability-alpha: 0.58');
    expect(homeSrc).toContain('<NoorLivingSkyCard');
  });
});