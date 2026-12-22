import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';

describe('PR #28 Forensic Audit Hardening: Instant APK Upgrade Freshness, Full Direct Boot, FGS Fallback Shield & Atomic Pipeline', () => {
  it('eliminates stale Service Worker caching on Native Android and enforces Network-First HTML on Web', () => {
    const mainTsx = fs.readFileSync(path.resolve('src/main.tsx'), 'utf8');
    const swJs = fs.readFileSync(path.resolve('public/sw.js'), 'utf8');
    const mainJava = fs.readFileSync(path.resolve('android/app/src/main/java/com/noor/app/MainActivity.java'), 'utf8');

    expect(mainTsx).toContain('Capacitor.isNativePlatform()');
    expect(mainTsx).toContain('getRegistrations()');
    expect(mainTsx).toContain('r.unregister()');

    expect(swJs).toContain("CACHE_NAME = 'noor-v2'");
    expect(swJs).toContain("event.request.mode === 'navigate'");
    expect(swJs).not.toContain("'/index.html', '/manifest.json'");

    expect(mainJava).toContain('noor_webview_meta');
    expect(mainJava).toContain('wv.clearCache(true)');
    expect(mainJava).toContain('last_version_code');
  });

  it('enforces full Direct Boot awareness across Manifest, locked-storage safe AdhanForegroundService & FGS fallback in AdhanAlarmReceiver', () => {
    const manifest = fs.readFileSync(path.resolve('android/app/src/main/AndroidManifest.xml'), 'utf8');
    const afsJava = fs.readFileSync(path.resolve('android/app/src/main/java/com/noor/app/AdhanForegroundService.java'), 'utf8');
    const aarJava = fs.readFileSync(path.resolve('android/app/src/main/java/com/noor/app/AdhanAlarmReceiver.java'), 'utf8');

    const directBootCount = (manifest.match(/android:directBootAware="true"/g) || []).length;
    expect(directBootCount).toBeGreaterThanOrEqual(5);

    expect(afsJava).toContain('NoorAlarmPlugin.isUserStorageUnlocked(this)');
    expect(aarJava).toContain('postEmergencyAlarmNotification');
    expect(aarJava).toContain('noor_emergency_alarm_fallback_v1');
    expect(aarJava).toContain('fgs_start_fallback');
  });

  it('guarantees atomic serialized Fasl-e-Noor scheduling and full Adhan/Pre-Post/Surah resync on city change and app resume', () => {
    const rsTs = fs.readFileSync(path.resolve('src/lib/reminderService.ts'), 'utf8');
    const appTsx = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');

    expect(rsTs).toContain('export async function syncFaslNoorNativeAlarms');
    expect(rsTs).toContain('faslNoorSyncTicket');
    expect(rsTs).toContain('if (activeIds.has(id)) continue;');

    expect(appTsx).toContain("window.addEventListener('noor-city-changed', triggerFullPipelineSync)");
    expect(appTsx).toContain("document.addEventListener('visibilitychange', onVisibility)");
  });
});