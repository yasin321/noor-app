import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { extractKhatmCodeFromUrl } from '@/lib/khatmShareService';

describe('Khatm Phase 4 Full App Integration & Native Deep Linking', () => {
  it('parses invite codes across web query, hash, /join/ path, and custom noor://khatm scheme', () => {
    expect(extractKhatmCodeFromUrl('https://yasin321.github.io/noor-app/?khatm=ab12cd34')).toBe('AB12CD34');
    expect(extractKhatmCodeFromUrl('https://yasin321.github.io/noor-app/#/khatm/XY98ZT12')).toBe('XY98ZT12');
    expect(extractKhatmCodeFromUrl('https://noor.app/join/MN45PQ67')).toBe('MN45PQ67');
    expect(extractKhatmCodeFromUrl('noor://khatm/QR77ST88')).toBe('QR77ST88');
    expect(extractKhatmCodeFromUrl('https://yasin321.github.io/noor-app/')).toBeNull();
  });

  it('mounts prominent Khatm card in RemindersScreen and conditional slim strip in HomeScreen', () => {
    const reminders = fs.readFileSync(path.join(process.cwd(), 'src/components/RemindersScreen.tsx'), 'utf8');
    const home = fs.readFileSync(path.join(process.cwd(), 'src/components/HomeScreen.tsx'), 'utf8');
    const cards = fs.readFileSync(path.join(process.cwd(), 'src/components/KhatmEntryCards.tsx'), 'utf8');

    expect(reminders).toContain('<RemindersKhatmHeroCard');
    expect(home).toContain('<HomeActiveKhatmStrip');
    expect(cards).toContain('showActiveStripOnHome');
    expect(cards).toContain('if (!showOnHome || !leadCircle) return null;');
  });

  it('wires App.tsx deep-link gate, guest-to-user claim, AndroidManifest intent filters & MainActivity onNewIntent', () => {
    const app = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
    const manifest = fs.readFileSync(path.join(process.cwd(), 'android/app/src/main/AndroidManifest.xml'), 'utf8');
    const mainAct = fs.readFileSync(path.join(process.cwd(), 'android/app/src/main/java/com/noor/app/MainActivity.java'), 'utf8');

    expect(app).toContain('claimGuestKhatmsForUser(user.id)');
    expect(app).toContain('noor-khatm-deeplink');
    expect(app).toContain('<KhatmWebJoinGate');
    expect(app).toContain('<KhatmHubModal');

    expect(manifest).toContain('android:scheme="noor"');
    expect(manifest).toContain('android:host="yasin321.github.io"');

    expect(mainAct).toContain('protected void onNewIntent(Intent intent)');
    expect(mainAct).toContain('extractKhatmCodeFromUri');
    expect(mainAct).toContain('noor-khatm-deeplink');
  });
});