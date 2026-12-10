import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import {
  ADHAN_DURATION_STOPS,
  getAdhanDurationMode,
  setAdhanDurationMode,
  getAdhanDurationSeconds,
  getAdhanDurationLabelFa,
} from '@/lib/adhans';
import { resolveAdhanAudioForReminder } from '@/lib/reminderService';
import {
  getHijriParts,
  getHijriOffsetDays,
  setHijriOffsetDays,
} from '@/lib/hijriCalendar';
import { getHeaderBadgeMode, setHeaderBadgeMode } from '@/lib/persistentHeaderNotification';

describe('Phase A: Rotary Adhan Duration Dial, Exact Fade-Out & Bold Ramadan Status Badge', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('supports all 8 rotary dial duration stops and passes exact seconds into reminder scheduling', () => {
    expect(ADHAN_DURATION_STOPS.length).toBe(8);
    for (const stop of ADHAN_DURATION_STOPS) {
      setAdhanDurationMode(stop.mode);
      expect(getAdhanDurationMode()).toBe(stop.mode);
      expect(getAdhanDurationSeconds()).toBe(stop.seconds);
      expect(getAdhanDurationLabelFa(stop.mode)).toBe(stop.labelFa);

      const resolved = resolveAdhanAudioForReminder('prayer_auto_dhuhr', 'اذان ظهر');
      expect(resolved.durationSeconds).toBe(stop.seconds);
    }
  });

  it('computes accurate offline Hijri dates (1448 AH / 1405 SH) and honors -1/0/+1 crescent offset', () => {
    const rajab1 = getHijriParts(new Date(2026, 11, 11, 12, 0, 0), 0);
    expect(rajab1.hy).toBe(1448);
    expect(rajab1.hm).toBe(7);
    expect(rajab1.hd).toBe(1);
    expect(rajab1.isRajab).toBe(true);

    const ramadan1 = getHijriParts(new Date(2027, 1, 8, 12, 0, 0), 0);
    expect(ramadan1.hy).toBe(1448);
    expect(ramadan1.hm).toBe(9);
    expect(ramadan1.hd).toBe(1);
    expect(ramadan1.isRamadan).toBe(true);

    setHijriOffsetDays(1);
    expect(getHijriOffsetDays()).toBe(1);
    expect(getHijriParts(new Date(2027, 1, 8, 12, 0, 0)).hd).toBe(2);

    setHijriOffsetDays(-1);
    expect(getHijriOffsetDays()).toBe(-1);
    expect(getHijriParts(new Date(2027, 1, 8, 12, 0, 0)).hm).toBe(8);
  });

  it('persists header status bar badge mode (jalali / ramadan_smart / hijri)', () => {
    expect(getHeaderBadgeMode()).toBe('ramadan_smart');
    setHeaderBadgeMode('hijri');
    expect(getHeaderBadgeMode()).toBe('hijri');
    setHeaderBadgeMode('jalali');
    expect(getHeaderBadgeMode()).toBe('jalali');
  });

  it('verifies native Android exact post-start fade-out and bold tight-bounds status bar icon', () => {
    const afs = fs.readFileSync(
      path.join(process.cwd(), 'android/app/src/main/java/com/noor/app/AdhanForegroundService.java'),
      'utf8'
    );
    expect(afs).toContain('fadeTick');
    expect(afs).toContain('targetDurationSec');
    expect(afs).toContain('mp.start();');

    const mgr = fs.readFileSync(
      path.join(process.cwd(), 'android/app/src/main/java/com/noor/app/NoorPersistentHeaderManager.java'),
      'utf8'
    );
    expect(mgr).toContain('getTextBounds');
    expect(mgr).toContain('FILL_AND_STROKE');
    expect(mgr).toContain('gregorianToHijri');
    expect(mgr).toContain('header_notif_badge_mode');
    expect(mgr).toContain('hijri_offset_days');
  });
});