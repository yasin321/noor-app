import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useTheme } from '@/hooks/useTheme';
import { useI18n } from '@/i18n';
import {
  MOOD_GUIDANCE_CATALOG,
  getRecentMoodHistory,
  type MoodId,
} from '@/data/moodGuidanceCatalog';

export function HomeMoodStrip({
  onSelectMood,
}: {
  onSelectMood: (moodId: MoodId) => void;
}) {
  const { theme } = useTheme();
  const { lang, dir } = useI18n();
  const isFa = lang === 'fa';
  const [recentMoodId, setRecentMoodId] = useState<MoodId | null>(() => {
    const h = getRecentMoodHistory();
    return h[0]?.moodId ?? null;
  });

  useEffect(() => {
    const sync = () => {
      const h = getRecentMoodHistory();
      setRecentMoodId(h[0]?.moodId ?? null);
    };
    window.addEventListener('noor-mood-updated', sync);
    return () => window.removeEventListener('noor-mood-updated', sync);
  }, []);

  return (
    <section
      dir={dir}
      className="rounded-[26px] p-3.5 border shadow-lg relative overflow-hidden"
      style={{
        background: `linear-gradient(135deg, ${theme.card} 0%, color-mix(in srgb, ${theme.card} 86%, ${theme.primary}) 100%)`,
        borderColor: theme.border,
      }}
      aria-label={isFa ? 'همراه حال الان تو' : 'Soul Companion by Mood'}
    >
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0"
            style={{
              background: `color-mix(in srgb, ${theme.accent} 18%, transparent)`,
              border: `1px solid color-mix(in srgb, ${theme.accent} 45%, transparent)`,
            }}
          >
            <Sparkles size={14} color={theme.accent} />
          </span>
          <div className="min-w-0">
            <h3 className="text-xs font-black truncate" style={{ color: theme.text }}>
              {isFa ? 'الان چه حالی داری؟' : 'How is your heart today?'}
            </h3>
            <p className="text-[10px] font-medium truncate opacity-75" style={{ color: theme.text }}>
              {isFa
                ? 'آیه، دعای آرام‌بخش، تمرین تنفس و کارت استوری متناسب با حالت'
                : 'Quranic calm, short dua, breathing reset & story card'}
            </p>
          </div>
        </div>
        <span
          className="text-[9.5px] font-black px-2 py-0.5 rounded-full shrink-0"
          style={{
            background: `color-mix(in srgb, ${theme.primary} 18%, transparent)`,
            color: theme.primary,
            border: `1px solid color-mix(in srgb, ${theme.primary} 38%, transparent)`,
          }}
        >
          {isFa ? 'همراه دل' : 'Soul'}
        </span>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        {MOOD_GUIDANCE_CATALOG.map((mood) => {
          const isRecent = recentMoodId === mood.id;
          return (
            <button
              key={mood.id}
              type="button"
              onClick={() => onSelectMood(mood.id)}
              className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl border text-[11px] font-extrabold transition-transform active:scale-95"
              style={{
                background: isRecent
                  ? mood.glowHex
                  : `color-mix(in srgb, ${theme.bg} 62%, transparent)`,
                borderColor: isRecent ? mood.accentHex : theme.border,
                color: theme.text,
              }}
            >
              <span aria-hidden="true">{mood.emoji}</span>
              <span>{isFa ? mood.labelFa : mood.labelEn}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}