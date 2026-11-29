import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';

describe('Khatm Phase 3 UI Components (KhatmHubModal + KhatmWebJoinGate)', () => {
  it('wires KhatmHubModal to Quran catalog, Dhikr library, lazy Duas catalog, live haptic Tasbih, Undo, share release & universal messengers', () => {
    const hub = fs.readFileSync(path.join(process.cwd(), 'src/components/KhatmHubModal.tsx'), 'utf8');

    expect(hub).toContain('ALL_114_SURAHS');
    expect(hub).toContain('getAllDhikr');
    expect(hub).toContain("import('@/data/duasCatalog')");
    expect(hub).toContain('onCompleteForKhatm');
    expect(hub).toContain('NoorTasbihFeedback.vibrateTick');
    expect(hub).toContain('undoKhatmContribution');
    expect(hub).toContain('releaseRemainingShare');
    expect(hub).toContain('shareKhatmStoryPoster');
    expect(hub).toContain('shareLinks.eitaa');
    expect(hub).toContain('shareLinks.bale');
    expect(hub).toContain('shareLinks.telegram');
    expect(hub).toContain('shareLinks.sms');
    expect(hub).toContain('showGuestAuthNudge');
    expect(hub).toContain('handleRestartWithSameConfig');
  });

  it('provides open Value-First preview in KhatmWebJoinGate with iOS PWA guide and Android install prompt', () => {
    const gate = fs.readFileSync(path.join(process.cwd(), 'src/components/KhatmWebJoinGate.tsx'), 'utf8');

    expect(gate).toContain('getKhatmByInviteCode');
    expect(gate).toContain('joinKhatmByInviteCode');
    expect(gate).toContain("platform === 'ios-web'");
    expect(gate).toContain('Add to Home Screen');
    expect(gate).toContain("platform === 'android-web'");
    expect(gate).toContain('getStoreListingUrl');
  });
});