import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { dhikrLibrary } from '@/lib/dhikrLibrary';
import { PRAYER_ADHKAR_GROUPS } from '@/data/prayerAdhkarAndChilleh';
import { MOOD_GUIDANCE_CATALOG } from '@/data/moodGuidanceCatalog';

describe('PR #12 Database RLS Security & 100% Dhikr -> Tasbih Counter Integrity', () => {
  it('enforces Row Level Security on every table in supabase/schema.sql and revokes client access on admin_playbook', () => {
    const schemaSql = fs.readFileSync(path.resolve('supabase/schema.sql'), 'utf8');
    const tables = Array.from(schemaSql.matchAll(/create table if not exists\s+public\.([a-z0-9_]+)/gi)).map((m) => m[1]);
    expect(tables.length).toBeGreaterThanOrEqual(8);

    for (const tbl of tables) {
      expect(
        schemaSql.toLowerCase().includes(`alter table public.${tbl.toLowerCase()} enable row level security`),
        `Table public.${tbl} is missing ENABLE ROW LEVEL SECURITY in supabase/schema.sql`
      ).toBe(true);
    }

    expect(schemaSql.toLowerCase()).toContain('revoke all on table public.admin_playbook from anon, authenticated');
    expect(schemaSql.toLowerCase()).toContain('tasbih_logs_select_own');
  });

  it('resolves every single MoodGuidance card preferredDhikrId and PrayerAdhkar dhikrId to a real Tasbih entry', () => {
    const libraryIds = new Set<string>(dhikrLibrary.map((d) => d.id));
    const validIds = new Set<string>(libraryIds);
    for (const grp of PRAYER_ADHKAR_GROUPS) {
      for (const item of grp.items) {
        validIds.add(item.id);
        if (item.dhikrId) {
          expect(libraryIds.has(item.dhikrId), `Broken prayer adhkar dhikrId: ${item.dhikrId}`).toBe(true);
        }
      }
    }

    for (const mood of MOOD_GUIDANCE_CATALOG) {
      for (const card of mood.cards) {
        expect(
          validIds.has(card.preferredDhikrId),
          `Mood "${mood.id}" card "${card.id}" has broken preferredDhikrId "${card.preferredDhikrId}"`
        ).toBe(true);
      }
    }
  });
});