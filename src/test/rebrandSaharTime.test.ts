import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';

describe('Rebrand Verification: وقت سحر (Sahar Time) by Yasin Studio', () => {
  const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), 'utf8');

  it('updates Android, Capacitor, Web & PWA brand titles while keeping ir.noorcompanion.app intact', () => {
    const cap = read('capacitor.config.ts');
    const stringsXml = read('android/app/src/main/res/values/strings.xml');
    const html = read('index.html');
    const manifest = read('public/manifest.json');
    const privacy = read('public/privacy.html');

    expect(cap).toContain("appId: 'ir.noorcompanion.app'");
    expect(cap).toContain("appName: 'وقت سحر'");
    expect(stringsXml).toContain('<string name="app_name">وقت سحر</string>');
    expect(stringsXml).toContain('<string name="package_name">ir.noorcompanion.app</string>');
    expect(html).toContain('<title>وقت سحر | Sahar Time</title>');
    expect(html).toContain('استودیو یاسین');
    expect(manifest).toContain('"short_name": "وقت سحر"');
    expect(privacy).toContain('وقت سحر');
    expect(privacy).toContain('Sahar Time');
  });

  it('includes Hafez couplet & Yasin Studio card in Settings About section and updates trilingual brand', () => {
    const settings = read('src/components/SettingsScreen.tsx');
    const i18n = read('src/i18n/translations.ts');
    const mainAct = read('android/app/src/main/java/com/noor/app/MainActivity.java');

    expect(settings).toContain('data-about-sahar-card="true"');
    expect(settings).toContain('دوش وقتِ سحر از غصه نجاتم دادند');
    expect(settings).toContain('واندر آن ظلمتِ شب آبِ حیاتم دادند');
    expect(settings).toContain('استودیو یاسین');
    expect(settings).toContain('Yasin Studio');

    expect(i18n).toContain('Sahar Time');
    expect(i18n).toContain('وقت سحر');
    expect(i18n).toContain('پر از نور');

    const nativeStrings = read('android/app/src/main/java/com/noor/app/NoorNativeStrings.java');
    expect(mainAct).toContain('NoorNativeStrings.appTitle(this)');
    expect(mainAct).toContain('NoorNativeStrings.splashStudio(this)');
    expect(nativeStrings).toContain('وقت سحر');
    expect(nativeStrings).toContain('Sahar Time');
    expect(nativeStrings).toContain('Yasin Studio');
  });
});