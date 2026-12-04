import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import {
  MOOD_GUIDANCE_CATALOG,
  getMoodById,
  recordMoodCheckIn,
  getRecentMoodHistory,
  advanceCardIndexForMood,
  getSavedCardIndexForMood,
} from '@/data/moodGuidanceCatalog';
import { getBreathingPhaseState } from '@/components/MoodGuidanceModal';

describe('Noor Soul Companion (Mood-Based Guidance, Breathing & Story Card)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('provides 9 global bilingual moods with valid Surah/Ayah references and non-empty guidance', () => {
    expect(MOOD_GUIDANCE_CATALOG.length).toBe(9);
    const ids = new Set(MOOD_GUIDANCE_CATALOG.map((m) => m.id));
    expect(ids.size).toBe(9);

    for (const mood of MOOD_GUIDANCE_CATALOG) {
      expect(mood.labelFa.trim().length).toBeGreaterThan(2);
      expect(mood.labelEn.trim().length).toBeGreaterThan(2);
      expect(mood.cards.length).toBeGreaterThanOrEqual(1);
      for (const card of mood.cards) {
        expect(card.surahNumber).toBeGreaterThanOrEqual(1);
        expect(card.surahNumber).toBeLessThanOrEqual(114);
        expect(card.ayahNumber).toBeGreaterThanOrEqual(1);
        expect(card.reflectionFa.length).toBeGreaterThan(20);
        expect(card.reflectionEn.length).toBeGreaterThan(20);
        expect(card.duaFa.length).toBeGreaterThan(10);
        expect(card.dhikrArabic.length).toBeGreaterThan(5);
      }
    }
  });

  it('records private on-device mood pulse and deduplicates same-day repeated check-ins', () => {
    const day = new Date('2026-12-04T10:00:00Z');
    recordMoodCheckIn('anxious', day);
    recordMoodCheckIn('anxious', day);
    recordMoodCheckIn('grateful', day);

    const history = getRecentMoodHistory();
    expect(history.length).toBe(2);
    expect(history[0].moodId).toBe('grateful');
    expect(history[1].moodId).toBe('anxious');
  });

  it('cycles smoothly through multiple cards per mood without out-of-bounds indices', () => {
    const anxious = getMoodById('anxious');
    expect(anxious.cards.length).toBe(3);
    expect(getSavedCardIndexForMood('anxious')).toBe(0);

    const n1 = advanceCardIndexForMood('anxious', 0);
    expect(n1).toBe(1);
    expect(getSavedCardIndexForMood('anxious')).toBe(1);

    const n2 = advanceCardIndexForMood('anxious', 2);
    expect(n2).toBe(0);
  });

  it('runs accurate 4-2-6 breathing rhythm across the 30-second calm cycle', () => {
    expect(getBreathingPhaseState(0).phase).toBe('inhale');
    expect(getBreathingPhaseState(3).phase).toBe('inhale');
    expect(getBreathingPhaseState(4).phase).toBe('hold');
    expect(getBreathingPhaseState(5).phase).toBe('hold');
    expect(getBreathingPhaseState(6).phase).toBe('exhale');
    expect(getBreathingPhaseState(11).phase).toBe('exhale');
    expect(getBreathingPhaseState(12).phase).toBe('inhale');
  });

  it('wires split HomeMoodStrip, lazy MoodGuidanceModal, 90dvh constraint, story card & back handler', () => {
    const homeSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/HomeScreen.tsx'), 'utf8');
    const modalSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/MoodGuidanceModal.tsx'), 'utf8');

    expect(homeSrc).toContain("from '@/components/HomeMoodStrip'");
    expect(homeSrc).toContain('<HomeMoodStrip');
    expect(homeSrc).toContain("lazy(() => import('@/components/MoodGuidanceModal'))");
    expect(homeSrc).toContain('useBackHandler(Boolean(activeMoodId)');
    expect(modalSrc).toContain('max-h-[90dvh]');
    expect(modalSrc).toContain('renderMoodStoryCardDataUrl');
  });
});