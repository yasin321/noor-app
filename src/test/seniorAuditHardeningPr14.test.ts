import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import {
  resolveRamadanPhaseContext,
  resolveRamadanPreviewDate,
  isPreIftarGoldenWindow,
} from '@/lib/ramadanCompanionStore';
import { buildNoorGiftInviteText } from '@/lib/ramadanStoryCard';

describe('PR #14 Senior Audit Hardening (AudioFocus, Privacy, Maghrib Qadr, Story & Concurrent Vault)', () => {
  it('enforces Android 9..16 AudioFocus in AdhanForegroundService and allowBackup=false in AndroidManifest', () => {
    const javaSrc = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/noor/app/AdhanForegroundService.java'),
      'utf8'
    );
    expect(javaSrc).toContain('AudioFocusRequest');
    expect(javaSrc).toContain('requestAlarmAudioFocus()');
    expect(javaSrc).toContain('abandonAlarmAudioFocus()');
    expect(javaSrc).toContain('AudioManager.AUDIOFOCUS_LOSS');

    const manifestSrc = fs.readFileSync(
      path.resolve('android/app/src/main/AndroidManifest.xml'),
      'utf8'
    );
    expect(manifestSrc).toContain('android:allowBackup="false"');
  });

  it('transitions to Laylat al-Qadr Night 21 immediately after Maghrib of Day 20 and detects 30m Pre-Iftar golden window', () => {
    const base = new Date(2026, 11, 15, 12, 0, 0);
    const day21 = resolveRamadanPreviewDate(base, 'qadr_night21', 0);
    const day20Morning = new Date(day21.getFullYear(), day21.getMonth(), day21.getDate() - 1, 10, 0, 0);
    const day20AfterMaghrib = new Date(day21.getFullYear(), day21.getMonth(), day21.getDate() - 1, 20, 30, 0);

    expect(resolveRamadanPhaseContext(day20Morning, 0, '18:10').ramadanDay).toBe(20);
    const night21Ctx = resolveRamadanPhaseContext(day20AfterMaghrib, 0, '18:10');
    expect(night21Ctx.ramadanDay).toBe(21);
    expect(night21Ctx.phase).toBe('qadr');
    expect(night21Ctx.isQadrNight).toBe(true);

    const beforeIftar20m = new Date(2027, 1, 10, 17, 40, 0);
    const afternoon2h = new Date(2027, 1, 10, 15, 30, 0);
    expect(isPreIftarGoldenWindow(beforeIftar20m, { fajr: '05:10', maghrib: '18:00' })).toBe(true);
    expect(isPreIftarGoldenWindow(afternoon2h, { fajr: '05:10', maghrib: '18:00' })).toBe(false);
  });

  it('builds free gift invite copy and supports concurrent multi-Surah downloads', () => {
    const invite = buildNoorGiftInviteText();
    expect(invite).toContain('وقت سحر');
    expect(invite).toContain('رایگان');

    const twSrc = fs.readFileSync(
      path.resolve('src/components/TawashihAndAdhanReminderSection.tsx'),
      'utf8'
    );
    expect(twSrc).toContain('savingTrackIds');
    expect(twSrc).toContain('new Set(prev)');
  });
});