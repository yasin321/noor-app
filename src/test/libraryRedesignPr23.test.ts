import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';

describe('PR #23 Library Screen 2026 2-Layer Redesign & Custom Dhikr Modal Polish', () => {
  it('uses compact 2-layer navigation (2 featured cards + horizontal filter chips), Chilleh progress bar & pure Persian modal', () => {
    const src = fs.readFileSync(path.resolve('src/components/LibraryScreen.tsx'), 'utf8');
    expect(src).toContain('data-library-redesign-2026="true"');
    expect(src).toContain('data-library-filter-chips="true"');
    expect(src).toContain('data-chilleh-progress-bar={prog.id}');
    expect(src).toContain('data-library-category="prayers"');
    expect(src).toContain('data-library-category="chilleh"');
    expect(src).toContain('data-prayer-adhkar-panel="true"');
    expect(src).toContain('data-chilleh-programs-panel="true"');
    expect(src).toContain('pb-36');
    expect(src).not.toContain('(کتگوری)');
  });
});