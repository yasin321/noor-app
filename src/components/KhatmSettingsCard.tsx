import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Users, Check, X, ChevronLeft } from 'lucide-react';
import { useTheme } from '@/hooks/useTheme';
import { useAuth } from '@/hooks/useAuth';
import { useBackHandler } from '@/lib/backNavigation';
import {
  loadKhatmSettings,
  saveKhatmSettings,
  type KhatmGlobalSettings,
} from '@/lib/khatmSettings';
import { getSavedAvatarId, saveAvatarId } from '@/lib/khatmAvatars';
import { syncMyAvatarAcrossKhatms } from '@/lib/khatmService';
import { NoorAvatarBadge, NoorAvatarPicker } from '@/components/NoorAvatarBadge';

export function KhatmSettingsCard() {
  const { theme } = useTheme();
  const { user, profile } = useAuth();
  const [settings, setSettings] = useState<KhatmGlobalSettings>(() => loadKhatmSettings());
  const [avatarId, setAvatarId] = useState<string>(() => getSavedAvatarId() || profile?.avatar_id || 'monogram_emerald');
  const [open, setOpen] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useBackHandler(open, () => setOpen(false));

  useEffect(() => {
    const onAvatar = (ev: Event) => {
      const detail = (ev as CustomEvent<string>).detail;
      if (typeof detail === 'string') setAvatarId(detail);
    };
    window.addEventListener('noor-avatar-updated', onAvatar);
    return () => window.removeEventListener('noor-avatar-updated', onAvatar);
  }, []);

  const flashSaved = () => {
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1600);
  };

  const update = (patch: Partial<KhatmGlobalSettings>) => {
    const next = saveKhatmSettings(patch);
    setSettings(next);
    flashSaved();
    if (typeof patch.defaultDisplayName === 'string' && patch.defaultDisplayName.trim()) {
      void syncMyAvatarAcrossKhatms(avatarId, user?.id ?? null, patch.defaultDisplayName.trim());
    }
  };

  const handlePickAvatar = (nextId: string) => {
    const clean = saveAvatarId(nextId);
    setAvatarId(clean);
    flashSaved();
    void syncMyAvatarAcrossKhatms(
      clean,
      user?.id ?? null,
      (settings.defaultDisplayName || profile?.display_name || '').trim() || undefined
    );
  };

  const shownName = settings.defaultDisplayName || profile?.display_name || 'نام نمایشی تنظیم نشده';

  const rows: Array<{
    key: keyof Pick<
      KhatmGlobalSettings,
      'showActiveStripOnHome' | 'hideMyCountByDefault' | 'milestoneNotifications' | 'tasbihHapticInKhatm'
    >;
    title: string;
    desc: string;
  }> = [
    {
      key: 'showActiveStripOnHome',
      title: 'نمایش نوار ختم فعال در صفحه خانه',
      desc: 'وقتی در یک ختم خانوادگی عضو هستید، میانبر سریع ثبت سهم در صفحه اصلی دیده شود.',
    },
    {
      key: 'hideMyCountByDefault',
      title: 'مخفی‌سازی پیش‌فرض عدد سهم من',
      desc: 'در حلقه‌های انتخابی فقط نام شما به عنوان همراه دیده شود و عددتان محفوظ بماند.',
    },
    {
      key: 'milestoneNotifications',
      title: 'اعلان نقاط عطف ختم (۲۵٪، ۵۰٪، ۷۵٪ و پایان)',
      desc: 'فقط برای رویدادهای مهم حلقه پیام بگیرید؛ بدون مزاحمت برای هر صلوات.',
    },
    {
      key: 'tasbihHapticInKhatm',
      title: 'بازخورد لرزشی تسبیح داخل حلقه',
      desc: 'لرزش ملایم هنگام شمارش مستقیم ذکر در حلقه‌های ختم خانوادگی.',
    },
  ];

  const modal = open ? (
    <div
      className="fixed inset-0 z-[1015] flex items-center justify-center p-3 sm:p-4 animate-fade-in"
      style={{ background: 'rgba(2, 12, 11, 0.88)', backdropFilter: 'blur(10px)' }}
      dir="rtl"
      onClick={() => setOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="تنظیمات حلقه ختم خانوادگی"
        className="w-full max-w-md rounded-[28px] border shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
        style={{ background: theme.surface, borderColor: theme.border }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-4 py-3.5 border-b flex items-center justify-between gap-2 shrink-0"
          style={{ borderColor: theme.border }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <NoorAvatarBadge avatarId={avatarId} displayName={shownName} size="md" />
            <div className="min-w-0">
              <h3 className="text-sm font-black text-app truncate">تنظیمات حلقه ختم خانوادگی</h3>
              <p className="text-[10.5px] text-muted truncate">پروفایل، آواتار، حریم خصوصی و اعلان‌ها</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {savedNotice && (
              <span
                className="text-[10px] font-black px-2 py-1 rounded-full flex items-center gap-1"
                style={{ background: theme.primaryGlow, color: theme.primary }}
              >
                <Check size={11} /> ذخیره شد
              </span>
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="بستن"
              className="w-8 h-8 rounded-xl border flex items-center justify-center"
              style={{ background: theme.bg, borderColor: theme.border, color: theme.textMuted }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="p-4 overflow-y-auto space-y-4">
          {/* نام نمایشی */}
          <div className="space-y-1.5">
            <label htmlFor="khatm-default-display-name" className="block text-xs font-black text-app">
              نام نمایشی پیش‌فرض در حلقه‌های ختم
            </label>
            <input
              id="khatm-default-display-name"
              type="text"
              maxLength={40}
              value={settings.defaultDisplayName}
              onChange={(e) => update({ defaultDisplayName: e.target.value })}
              placeholder={profile?.display_name || 'مثلاً: مریم، رضا، مامان...'}
              className="w-full rounded-2xl px-3.5 py-2.5 text-xs font-bold border outline-none"
              style={{
                background: theme.bg,
                borderColor: theme.border,
                color: theme.text,
              }}
            />
          </div>

          {/* انتخابگر آواتار (۴ ستونه خوانا) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-app">آواتار پروفایل شما در حلقه‌ها</span>
              <span className="text-[10px] text-muted">تغییر آنی در همه ختم‌ها</span>
            </div>
            <NoorAvatarPicker
              selectedId={avatarId}
              displayName={shownName}
              onSelect={handlePickAvatar}
            />
          </div>

          {/* سوییچ‌های حریم خصوصی و اعلان */}
          <div className="space-y-2.5">
            <span className="block text-xs font-black text-app">حریم خصوصی و نمایش</span>
            {rows.map((row) => {
              const checked = settings[row.key];
              return (
                <button
                  key={row.key}
                  type="button"
                  onClick={() => update({ [row.key]: !checked } as Partial<KhatmGlobalSettings>)}
                  className="w-full rounded-2xl p-3 border flex items-center justify-between gap-3 text-right transition-colors"
                  style={{
                    background: theme.bg,
                    borderColor: checked ? theme.primary : theme.border,
                  }}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-black text-app">{row.title}</p>
                    <p className="text-[10.5px] text-muted leading-relaxed mt-0.5">{row.desc}</p>
                  </div>
                  <div
                    className="w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 flex items-center"
                    style={{
                      background: checked ? theme.primary : 'rgba(255,255,255,0.12)',
                      justifyContent: checked ? 'flex-end' : 'flex-start',
                    }}
                  >
                    <div className="w-5 h-5 rounded-full bg-white shadow-sm" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="تنظیمات حلقه ختم خانوادگی"
        className="w-full rounded-3xl p-4 border flex items-center justify-between gap-3 text-right transition-transform active:scale-[0.99]"
        style={{ background: theme.surface, borderColor: theme.border }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <NoorAvatarBadge avatarId={avatarId} displayName={shownName} size="md" />
          <div className="min-w-0">
            <h3 className="text-sm font-black text-app flex items-center gap-1.5">
              <span>حلقه ختم خانوادگی</span>
              <Users size={13} color={theme.primary} />
            </h3>
            <p className="text-[11px] text-muted truncate mt-0.5">
              {shownName} · آواتار، حریم خصوصی و اعلان‌ها
            </p>
          </div>
        </div>

        <span
          className="px-3 py-1.5 rounded-xl text-[11px] font-black shrink-0 inline-flex items-center gap-1"
          style={{ background: theme.primaryGlow, color: theme.primary, border: `1px solid ${theme.primary}` }}
        >
          <span>تنظیمات</span>
          <ChevronLeft size={13} />
        </span>
      </button>

      {modal && (typeof document !== 'undefined' ? createPortal(modal, document.body) : modal)}
    </>
  );
}