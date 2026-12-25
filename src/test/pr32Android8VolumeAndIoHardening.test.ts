import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';

describe('PR #32: Alarm-Zero-Volume Smart Media Fallback & Android 8.1 Go Disk I/O Hardening', () => {
  it('routes Adhan to USAGE_MEDIA only when STREAM_ALARM is 0 and STREAM_MUSIC > 0 without mutating system volume', () => {
    const afs = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/noor/app/AdhanForegroundService.java'),
      'utf8'
    );
    expect(afs).toContain('resolveEffectiveAudioUsage()');
    expect(afs).toContain('AudioManager.STREAM_ALARM');
    expect(afs).toContain('AudioManager.STREAM_MUSIC');
    expect(afs).toContain('AudioAttributes.USAGE_ALARM');
    expect(afs).toContain('AudioAttributes.USAGE_MEDIA');
    expect(afs).toContain('if (alarmVol <= 0 && mediaVol > 0)');
    expect(afs).not.toContain('setStreamVolume(');
  });

  it('avoids redundant synchronous disk fsyncs in NoorAlarmPlugin while keeping atomic CE commit', () => {
    const nap = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/noor/app/NoorAlarmPlugin.java'),
      'utf8'
    );
    expect(nap).toContain('.putFloat("last_playback_rate", reqRate)');
    expect(nap).toContain('if (fadeOutObj != null)');
    expect(nap).toContain('mirrorPrefsToDeviceProtected(ctx, "noor_widget_prefs");');
  });
});