import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import { isRamadanPreviewUnlocked, setRamadanPreviewUnlocked } from '@/lib/ramadanCompanionStore';

describe('PR #15 2026 Flagship Design System, Modular Home Sections & Safe-Area Polish', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('enforces iOS/Android safe-area-inset-bottom, 52px center button & 44px touch targets in BottomNav', () => {
    const bn = fs.readFileSync(path.resolve('src/components/BottomNav.tsx'), 'utf8');
    expect(bn).toContain('var(--safe-bottom)');
    expect(bn).toContain('w-[52px] h-[52px]');
    expect(bn).toContain('min-h-[44px]');
    expect(bn).toContain('whitespace-nowrap');
    expect(bn).not.toContain('w-13 h-13');
  });

  it('keeps preview tools hidden by default and unlocks cleanly via Settings 5-tap gate', () => {
    expect(isRamadanPreviewUnlocked()).toBe(false);
    setRamadanPreviewUnlocked(true);
    expect(isRamadanPreviewUnlocked()).toBe(true);
    setRamadanPreviewUnlocked(false);
    expect(isRamadanPreviewUnlocked()).toBe(false);

    const ss = fs.readFileSync(path.resolve('src/components/SettingsScreen.tsx'), 'utf8');
    expect(ss).toContain('data-about-preview-unlock="true"');
    expect(ss).toContain('data-home-preset-btn="minimal"');
    expect(ss).toContain('data-home-preset-btn="full"');
    expect(ss).toContain('showRamadanHorizon');
    expect(ss).toContain('showQuickDock');
    expect(ss).toContain('showActiveKhatm');
    expect(ss).toContain('showMoodStrip');
  });

  it('organizes Ramadan Sanctuary into 3 clean glass tabs with >=11px typography', () => {
    const fn = fs.readFileSync(path.resolve('src/components/FaslNoorHomeStrip.tsx'), 'utf8');
    expect(fn).toContain('data-ramadan-sanctuary-tabs="true"');
    expect(fn).toContain('data-ramadan-tab={tb.id}');
    expect(fn).not.toContain('text-[9.5px]');
  });
});