import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';

describe('PR #20 Settings Subpages 2026 Polish (Adhan, Theme, Customize)', () => {
  it('polishes customize, theme & adhan subpages while keeping all critical E2E/QA hooks', () => {
    const src = fs.readFileSync(path.resolve('src/components/SettingsScreen.tsx'), 'utf8');
    expect(src).toContain('data-settings-customize-polished="true"');
    expect(src).toContain('data-settings-theme-polished="true"');
    expect(src).toContain('data-settings-adhan-polished="true"');
    expect(src).toContain('data-adhan-floating-toast="true"');
    expect(src).toContain('data-adhan-lockscreen-test="true"');
    expect(src).toContain('data-home-layout-presets="true"');
    expect(src).toContain('data-home-module-toggle={item.key}');
    expect(src).toContain('data-adhan-auto-rotate="true"');
    expect(src).toContain('cleanAdhanLabel');
  });
});