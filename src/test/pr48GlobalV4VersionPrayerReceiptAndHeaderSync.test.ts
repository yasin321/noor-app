import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { describe, it, expect } from 'vitest';
import { APP_WHATS_NEW_VERSION } from '@/components/WhatsNewModal';

describe('PR #48 (v4.0.0 Step 1): Unified SemVer 4.0.0, All-Prayer Lock-Screen Receipts & Header Asr/Isha Sync', () => {
  it('enforces Single Source of Truth version 4.0.0 across package.json, build.gradle, build-apk.yml, vite.config & WhatsNewModal', () => {
    const pkg = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8'));
    const gradle = fs.readFileSync(path.resolve('android/app/build.gradle'), 'utf8');
    const wf = fs.readFileSync(path.resolve('.github/workflows/build-apk.yml'), 'utf8');
    const viteCfg = fs.readFileSync(path.resolve('vite.config.ts'), 'utf8');

    expect(pkg.version).toBe('4.0.0');
    expect(pkg.scripts['version:smart']).toContain('scripts/smart-version.mjs');
    expect(APP_WHATS_NEW_VERSION).toBe('4.0.0');
    expect(gradle).toContain('JsonSlurper');
    expect(gradle).toContain('40000');
    expect(wf).toContain("require('./package.json').version");
    expect(wf).toContain('40000 + ${{ github.run_number }}');
    expect(viteCfg).toContain('VITE_APP_VERSION_NAME');
  });

  it('Smart SemVer engine accurately bumps patch (fix), minor (feat) and major (BREAKING CHANGE / feat!)', () => {
    const evalScript = [
      "import { classifyCommitsBump, computeNextVersion } from './scripts/smart-version.mjs';",
      "console.log(JSON.stringify({",
      "  patchBump: classifyCommitsBump(['fix(audio): prevent clock stall']),",
      "  patchVer: computeNextVersion('4.0.0', 'patch'),",
      "  minorBump: classifyCommitsBump(['fix(ui): polish', 'feat(ramadan): add 30 daily dua audio']),",
      "  minorVer: computeNextVersion('4.0.0', 'minor'),",
      "  majorBump: classifyCommitsBump(['feat!: redesign sync engine']),",
      "  majorVer: computeNextVersion('4.0.0', 'major')",
      "}));",
    ].join('\n');

    const raw = execFileSync(process.execPath, ['--input-type=module', '-e', evalScript], {
      cwd: process.cwd(),
      encoding: 'utf8',
    });
    const res = JSON.parse(raw.trim());

    expect(res.patchBump).toBe('patch');
    expect(res.patchVer).toBe('4.0.1');
    expect(res.minorBump).toBe('minor');
    expect(res.minorVer).toBe('4.1.0');
    expect(res.majorBump).toBe('major');
    expect(res.majorVer).toBe('5.0.0');
  });

  it('posts Lock-Screen Prayer Arrival Receipt for ALL prayers even after manual Adhan stop + displays localized brand subText', () => {
    const fgsJava = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/noor/app/AdhanForegroundService.java'),
      'utf8'
    );
    const rcvJava = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/noor/app/AdhanAlarmReceiver.java'),
      'utf8'
    );

    expect(fgsJava).toContain('if (!arrivalReceiptPosted && isPrayerAdhanAlarm() && alarmArrivalEpochMs > 0L)');
    expect(fgsJava).not.toContain('if (!arrivalReceiptPosted && !explicitStopRequested && isPrayerAdhanAlarm()');
    expect(rcvJava).toContain('.setSubText(NoorNativeStrings.appTitle(context))');
    expect(rcvJava).toContain('PRAYER_RECEIPT_TIMEOUT_MS = 3L * 60L * 60L * 1000L');
  });

  it('syncs Persistent Header Notification countdown with Home Screen by including Asr & Isha in 7-slot timeline', () => {
    const hdrJava = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/noor/app/NoorPersistentHeaderManager.java'),
      'utf8'
    );
    const napJava = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/noor/app/NoorAlarmPlugin.java'),
      'utf8'
    );

    expect(hdrJava).toContain('prefs.getBoolean("show_asr_prayer", true)');
    expect(hdrJava).toContain('prefs.getBoolean("show_isha_prayer", true)');
    expect(hdrJava).toContain('"اذان عصر"');
    expect(hdrJava).toContain('"اذان عشاء"');
    expect(napJava).toContain('show_asr_prayer');
    expect(napJava).toContain('show_isha_prayer');
  });
});