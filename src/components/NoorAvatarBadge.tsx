import { Check } from 'lucide-react';
import {
  NOOR_AVATAR_CATALOG,
  getAvatarSpec,
  type NoorAvatarSpec,
} from '@/lib/khatmAvatars';

export function NoorAvatarBadge({
  avatarId,
  displayName,
  size = 'md',
}: {
  avatarId?: string | null;
  displayName?: string | null;
  size?: 'sm' | 'md' | 'lg';
}) {
  const spec = getAvatarSpec(avatarId);
  const initial = (displayName || 'ن').trim().slice(0, 1) || 'ن';
  const dim =
    size === 'sm'
      ? 'w-8 h-8 text-xs'
      : size === 'lg'
      ? 'w-12 h-12 text-lg'
      : 'w-9 h-9 text-sm';

  return (
    <span
      className={`${dim} rounded-full flex items-center justify-center font-black shrink-0 shadow-sm select-none`}
      style={{
        background: spec.gradient,
        border: `1.5px solid ${spec.border}`,
        color: spec.textColor,
      }}
      aria-hidden="true"
    >
      {spec.kind === 'icon' ? spec.glyph : initial}
    </span>
  );
}

export function NoorAvatarPicker({
  selectedId,
  displayName,
  onSelect,
}: {
  selectedId: string;
  displayName?: string | null;
  onSelect: (avatarId: string) => void;
}) {
  const renderOption = (spec: NoorAvatarSpec) => {
    const active = selectedId === spec.id;
    return (
      <button
        key={spec.id}
        type="button"
        onClick={() => onSelect(spec.id)}
        title={spec.labelFa}
        className="relative flex flex-col items-center gap-1.5 py-2 px-1.5 rounded-2xl border transition-transform active:scale-95"
        style={{
          borderColor: active ? '#FBBF24' : 'rgba(255,255,255,0.09)',
          background: active ? 'rgba(251, 191, 36, 0.14)' : 'rgba(255,255,255,0.03)',
        }}
      >
        <NoorAvatarBadge avatarId={spec.id} displayName={displayName} size="md" />
        <span className="text-[10px] font-bold text-app whitespace-nowrap leading-tight">
          {spec.labelFa}
        </span>
        {active && (
          <span
            className="absolute -top-1 -left-1 w-4 h-4 rounded-full flex items-center justify-center shadow"
            style={{ background: '#FBBF24', color: '#041311' }}
          >
            <Check size={10} />
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="grid grid-cols-4 gap-2">
      {NOOR_AVATAR_CATALOG.map(renderOption)}
    </div>
  );
}