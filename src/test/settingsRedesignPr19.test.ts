import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';

describe('PR #19 Settings 2026 Bento Redesign & Offline Audio Vault Polish', () => {
  it('uses layered Bento + Visual Appearance Deck in SettingsScreen while keeping all critical anchors', () => {
    const src = fs.readFileSync(path.resolve('src/components/SettingsScreen.tsx'), 'utf8');
    expect(src).toContain('data-settings-redesign-2026="true"');
    expect(src).toContain('data-settings-prayer-bento="true"');
    expect(src).toContain('data-settings-appearance-deck="true"');
    expect(src).toContain('data-permission-manager="true"');
    expect(src).toContain('data-about-sahar-card="true"');
    expect(src).toContain('data-about-preview-unlock="true"');
    expect(src).toContain('<KhatmSettingsCard />');
    expect(src).toContain("window.addEventListener('noor-surah-vault-updated'");
  });

  it('aligns OfflineAudioVaultSection RTL header, adds instant audio preview & prevents Mini-Player overlap', () => {
    const src = fs.readFileSync(path.resolve('src/components/OfflineAudioVaultSection.tsx'), 'utf8');
    expect(src).toContain('resolveTawashihPreviewUrls');
    expect(src).toContain('data-vault-preview-id={track.id}');
    expect(src).toContain('pb-40');
    expect(src).toContain('ArrowLeft');
  });
});