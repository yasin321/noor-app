import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { PRE_ADHAN_CHANT_OPTIONS } from '@/lib/deenIntelligenceStore';

describe('PR #33 Final Pre-Release Audit Guardrails (Portals, Local Audio, Iran Timeout & Release Notes)', () => {
  it('ensures every local /adhans/* file referenced by PRE_ADHAN_CHANT_OPTIONS exists on disk', () => {
    const pubAdhans = path.resolve('public/adhans');
    for (const opt of PRE_ADHAN_CHANT_OPTIONS) {
      if (opt.audioUrl.startsWith('/adhans/')) {
        const fname = opt.audioUrl.replace('/adhans/', '');
        const full = path.join(pubAdhans, fname);
        expect(fs.existsSync(full), `Missing local audio file for ${opt.id}: ${fname}`).toBe(true);
        expect(fs.statSync(full).size).toBeGreaterThan(10_240);
      }
    }
  });

  it('guards hydrateAndCacheAyahUrl with AbortController timeout and HTML filter-page rejection', () => {
    const src = fs.readFileSync(path.resolve('src/lib/surahOfflineVault.ts'), 'utf8');
    expect(src).toContain('25_000');
    expect(src).toContain('controller?.signal');
    expect(src).toContain("ct.includes('text/html')");
  });

  it('guarantees ZERO fixed inset-0 modals in src/components omit createPortal', () => {
    const compDir = path.resolve('src/components');
    const files = fs.readdirSync(compDir).filter((f) => f.endsWith('.tsx'));
    for (const file of files) {
      const src = fs.readFileSync(path.join(compDir, file), 'utf8');
      const fixedCount = (src.match(/fixed\s+inset-0/g) || []).length;
      if (fixedCount > 0) {
        const portalCount = (src.match(/createPortal\(/g) || []).length;
        expect(
          portalCount,
          `${file} has ${fixedCount} fixed inset-0 overlay(s) but only ${portalCount} createPortal() call(s)`
        ).toBeGreaterThanOrEqual(fixedCount);
      }
    }
  });

  it('reflects final store release highlights in WhatsNewModal', () => {
    const wn = fs.readFileSync(path.resolve('src/components/WhatsNewModal.tsx'), 'utf8');
    expect(wn).toContain('زیارت اهل قبور');
    expect(wn).toContain('فقط اعلان متنی');
    expect(wn).toContain('دماسنج زنده');
  });
});