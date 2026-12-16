import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import {
  buildFaslNoorScheduledOccurrences,
  setQuietRamadanDailyDuaNotif,
  loadFaslNoorConfig,
} from '@/lib/faslNoorStore';
import { resolveRamadanPreviewDate } from '@/lib/ramadanCompanionStore';

describe('PR #16 Persistent Background Playlist Media Service & Quiet Full-Text Ramadan Daily Dua Notification', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('wires native Android NoorMediaSessionService (MediaStyle, AudioFocus, BecomingNoisy) & BigTextStyle quiet notifications', () => {
    const svcJava = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/noor/app/NoorMediaSessionService.java'),
      'utf8'
    );
    expect(svcJava).toContain('Notification.MediaStyle');
    expect(svcJava).toContain('MediaSession');
    expect(svcJava).toContain('ACTION_AUDIO_BECOMING_NOISY');
    expect(svcJava).toContain('AUDIOFOCUS_LOSS_TRANSIENT');

    const manifest = fs.readFileSync(
      path.resolve('android/app/src/main/AndroidManifest.xml'),
      'utf8'
    );
    expect(manifest).toContain('android:name=".NoorMediaSessionService"');

    const recJava = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/noor/app/AdhanAlarmReceiver.java'),
      'utf8'
    );
    expect(recJava).toContain('BigTextStyle');
    expect(recJava).toContain('postQuietBigTextDuaNotification');

    const fgJava = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/noor/app/AdhanForegroundService.java'),
      'utf8'
    );
    expect(fgJava).toContain('NoorMediaSessionService.pauseIfPlaying');
  });

  it('generates full Arabic + Persian quiet notification text for Ramadan daily Dua after Dhuhr/Fajr', () => {
    setQuietRamadanDailyDuaNotif(true, 'dhuhr', 15);
    const cfg = loadFaslNoorConfig();
    expect(cfg.masterEnabled).toBe(true);
    expect(cfg.ramadan.enabled).toBe(true);
    expect(cfg.ramadan.deliveryMode).toBe('silent_notif');
    expect(cfg.ramadan.prayers).toEqual(['dhuhr']);

    const day1Morning = resolveRamadanPreviewDate(new Date(2026, 11, 15, 8, 0, 0), 'ramadan_day1', 0);
    const occurrences = buildFaslNoorScheduledOccurrences(
      day1Morning,
      () => ({ fajr: '05:10', dhuhr: '12:15', asr: '15:30', maghrib: '18:00', isha: '19:15' }),
      cfg,
      0,
      2
    );
    const day1Dhuhr = occurrences.find((o) => o.month === 'ramadan' && o.hijriDay === 1 && o.prayerKey === 'dhuhr');
    expect(day1Dhuhr).toBeDefined();
    expect(day1Dhuhr?.soundType).toBe('silent');
    expect(day1Dhuhr?.body).toContain('صِيَامَ الصَّائِمِينَ');
    expect(day1Dhuhr?.body).toContain('روزه‌داران حقیقی');
  });
});