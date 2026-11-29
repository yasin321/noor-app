export interface NoorAvatarSpec {
  id: string;
  labelFa: string;
  kind: 'monogram' | 'icon';
  glyph?: string;
  gradient: string;
  border: string;
  textColor: string;
}

export const AVATAR_STORAGE_KEY = 'noor_profile_avatar_id_v1';
export const DEFAULT_AVATAR_ID = 'monogram_emerald';

export const NOOR_AVATAR_CATALOG: readonly NoorAvatarSpec[] = [
  { id: 'monogram_emerald', labelFa: 'زمردی', kind: 'monogram', gradient: 'linear-gradient(135deg, #065F46 0%, #10B981 100%)', border: 'rgba(52, 211, 153, 0.7)', textColor: '#ECFDF5' },
  { id: 'monogram_gold', labelFa: 'طلایی', kind: 'monogram', gradient: 'linear-gradient(135deg, #92400E 0%, #F59E0B 100%)', border: 'rgba(251, 191, 36, 0.75)', textColor: '#FFFBEB' },
  { id: 'monogram_teal', labelFa: 'فیروزه‌ای', kind: 'monogram', gradient: 'linear-gradient(135deg, #115E59 0%, #14B8A6 100%)', border: 'rgba(45, 212, 191, 0.7)', textColor: '#F0FDFA' },
  { id: 'monogram_indigo', labelFa: 'لاجوردی', kind: 'monogram', gradient: 'linear-gradient(135deg, #1E3A8A 0%, #6366F1 100%)', border: 'rgba(129, 140, 248, 0.7)', textColor: '#EEF2FF' },
  { id: 'monogram_rose', labelFa: 'گلاب', kind: 'monogram', gradient: 'linear-gradient(135deg, #881337 0%, #F43F5E 100%)', border: 'rgba(251, 113, 133, 0.7)', textColor: '#FFF1F2' },
  { id: 'monogram_plum', labelFa: 'ارغوانی', kind: 'monogram', gradient: 'linear-gradient(135deg, #581C87 0%, #A855F7 100%)', border: 'rgba(192, 132, 252, 0.7)', textColor: '#FAF5FF' },
  { id: 'avatar_crescent', labelFa: 'هلال نور', kind: 'icon', glyph: '🌙', gradient: 'linear-gradient(135deg, #0F172A 0%, #1E3A5F 100%)', border: 'rgba(253, 224, 71, 0.65)', textColor: '#FEF08A' },
  { id: 'avatar_dome', labelFa: 'گنبد سبز', kind: 'icon', glyph: '🕌', gradient: 'linear-gradient(135deg, #064E3B 0%, #047857 100%)', border: 'rgba(251, 191, 36, 0.7)', textColor: '#FDE68A' },
  { id: 'avatar_tasbih', labelFa: 'تسبیح', kind: 'icon', glyph: '📿', gradient: 'linear-gradient(135deg, #134E4A 0%, #0F766E 100%)', border: 'rgba(94, 234, 212, 0.65)', textColor: '#CCFBF1' },
  { id: 'avatar_quran', labelFa: 'قرآن کریم', kind: 'icon', glyph: '📖', gradient: 'linear-gradient(135deg, #14532D 0%, #166534 100%)', border: 'rgba(251, 191, 36, 0.65)', textColor: '#FEF3C7' },
  { id: 'avatar_lantern', labelFa: 'فانوس سحر', kind: 'icon', glyph: '🏮', gradient: 'linear-gradient(135deg, #78350F 0%, #B45309 100%)', border: 'rgba(252, 211, 77, 0.7)', textColor: '#FEF3C7' },
  { id: 'avatar_narges', labelFa: 'گل نرگس', kind: 'icon', glyph: '🌼', gradient: 'linear-gradient(135deg, #365314 0%, #4D7C0F 100%)', border: 'rgba(253, 224, 71, 0.65)', textColor: '#FEF9C3' },
  { id: 'avatar_dove', labelFa: 'کبوتر حرم', kind: 'icon', glyph: '🕊️', gradient: 'linear-gradient(135deg, #0C4A6E 0%, #0284C7 100%)', border: 'rgba(186, 230, 253, 0.7)', textColor: '#F0F9FF' },
  { id: 'avatar_star', labelFa: 'نجم ثاقب', kind: 'icon', glyph: '✨', gradient: 'linear-gradient(135deg, #312E81 0%, #4338CA 100%)', border: 'rgba(251, 191, 36, 0.7)', textColor: '#FEF08A' },
] as const;

export function sanitizeAvatarId(raw: unknown): string {
  if (typeof raw !== 'string') return DEFAULT_AVATAR_ID;
  const clean = raw.trim();
  return NOOR_AVATAR_CATALOG.some((a) => a.id === clean) ? clean : DEFAULT_AVATAR_ID;
}

export function getAvatarSpec(avatarId?: string | null): NoorAvatarSpec {
  const clean = sanitizeAvatarId(avatarId);
  return NOOR_AVATAR_CATALOG.find((a) => a.id === clean) ?? NOOR_AVATAR_CATALOG[0];
}

export function getSavedAvatarId(): string {
  try {
    return sanitizeAvatarId(localStorage.getItem(AVATAR_STORAGE_KEY));
  } catch {
    return DEFAULT_AVATAR_ID;
  }
}

export function saveAvatarId(avatarId: string): string {
  const clean = sanitizeAvatarId(avatarId);
  try {
    localStorage.setItem(AVATAR_STORAGE_KEY, clean);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('noor-avatar-updated', { detail: clean }));
    }
  } catch {}
  return clean;
}