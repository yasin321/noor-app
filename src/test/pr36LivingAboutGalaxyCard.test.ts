import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';

describe('PR #36: Living Milky Way, Twinkling Stars, Shooting Stars & Soft Shrine in About Card', () => {
  it('renders Milky Way nebula/dust, multi-rhythm twinkling stars, moving shooting stars, and softer shrine silhouette', () => {
    const setSrc = fs.readFileSync(path.resolve('src/components/SettingsScreen.tsx'), 'utf8');
    expect(setSrc).toContain('data-sahar-milkyway="true"');
    expect(setSrc).toContain('saharNebulaBlur');
    expect(setSrc).toContain('sahar-twinkle-a');
    expect(setSrc).toContain('sahar-twinkle-b');
    expect(setSrc).toContain('sahar-twinkle-c');
    expect(setSrc).toContain('sahar-star-glint');
    expect(setSrc).toContain('data-sahar-shooting-stars="true"');
    expect(setSrc).toContain('sahar-shooting-star-1');
    expect(setSrc).toContain('data-sahar-shrine-layer="true" opacity="0.34"');

    const cssSrc = fs.readFileSync(path.resolve('src/index.css'), 'utf8');
    expect(cssSrc).toContain('@keyframes saharStarTwinkle');
    expect(cssSrc).toContain('@keyframes saharShootingStarA');
    expect(cssSrc).toContain('@keyframes saharShootingStarB');
  });
});