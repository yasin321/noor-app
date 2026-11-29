import { useState, useEffect } from 'react';
import { Users, Check } from 'lucide-react';
import { useTheme } from '@/hooks/useTheme';
import { useAuth } from '@/hooks/useAuth';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { getSavedAvatarId, saveAvatarId } from '@/lib/khatmAvatars';
import { NoorAvatarBadge, NoorAvatarPicker } from '@/components/NoorAvatarBadge';
import {
  loadKhatmSettings,
  saveKhatmSettings,
  type KhatmGlobalSettings,
} from '@/lib/khatmSettings';

export function KhatmSettingsCard() {
  const { theme } = useTheme();
  const { user, profile } = useAuth();
  const [avatarId, setAvatarId] = useState<string>(() => profile?.avatar_id || getSavedAvatarId());
  const [settings, setSettings] = useState<KhatmGlobalSettings>(() => loadKhatmSettings());
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (!settings.defaultDisplayName && profile?.display_name) {
      setSettings((prev) => ({ ...prev, defaultDisplayName: profile.display_name || '' }));
    }
  }, [profile?.display_name, settings.defaultDisplayName]);

  const handlePickAvatar = (nextId: string) => {
    const clean = saveAvatarId(nextId);
    setAvatarId(clean);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1600);
    if (user?.id && isSupabaseConfigured && !user.id.startsWith('local_')) {
      void supabase.from('profiles').update({ avatar_id: clean }).eq('id', user.id);
    }
  };

  const update = (patch: Partial<KhatmGlobalSettings>) => {
    const updated = saveKhatmSettings(patch);
    setSettings(updated);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1600);
  };

  const toggles: Array<{
    key: keyof Omit<KhatmGlobalSettings, 'defaultDisplayName'>;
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

  return (
    <section
      className="rounded-3xl p-4 border space-y-3.5 mt-4"
      style={{ background: theme.card, borderColor: theme.border }}
      aria-label="تنظیمات حلقه ختم خانوادگی"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
            style={{ background: theme.primaryGlow, border: `1px solid ${theme.primary}` }}
          >
            <Users color={theme.primary} size={18} />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-black text-app">حلقه ختم خانوادگی</h2>
            <p className="text-[11px] text-muted mt-0.5">
              تنظیمات حریم خصوصی، اعلان‌های هوشمند و نام نمایشی شما در ختم‌ها
            </p>
          </div>
        </div>
        {savedNotice && (
          <span
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black shrink-0"
            style={{ background: 'rgba(16,185,129,0.18)', color: '#6EE7B7' }}
          >
            <Check size={12} /> ذخیره شد
          </span>
        )}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="noor-khatm-default-name"
          className="block text-[11px] font-bold text-muted"
        >
          نام نمایشی پیش‌فرض در حلقه‌های ختم
        </label>
        <input
          id="noor-khatm-default-name"
          type="text"
          maxLength={40}
          value={settings.defaultDisplayName}
          placeholder={profile?.display_name || 'مثلاً: مریم، مامان، علی...'}
          onChange={(e) => setSettings((prev) => ({ ...prev, defaultDisplayName: e.target.value }))}
          onBlur={() => update({ defaultDisplayName: settings.defaultDisplayName })}
          className="w-full rounded-2xl px-3.5 py-2.5 text-xs font-bold border outline-none"
          style={{
            background: theme.bg,
            borderColor: theme.border,
            color: theme.text,
          }}
        />
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-muted">
            آواتار پروفایل شما در حلقه‌های ختم (حرف اول اسم یا نماد معنوی)
          </span>
          <NoorAvatarBadge
            avatarId={avatarId}
            displayName={settings.defaultDisplayName || profile?.display_name}
            size="sm"
          />
        </div>
        <NoorAvatarPicker
          selectedId={avatarId}
          displayName={settings.defaultDisplayName || profile?.display_name}
          onSelect={handlePickAvatar}
        />
      </div>

      <div className="space-y-2.5">
        {toggles.map((item) => {
          const active = settings[item.key];
          return (
            <button
              key={item.key}
              type="button"
              role="switch"
              aria-checked={active}
              onClick={() => update({ [item.key]: !active })}
              className="w-full rounded-2xl p-3 border flex items-center justify-between gap-3 text-right transition-colors"
              style={{
                background: theme.bg,
                borderColor: active ? theme.primary : theme.border,
              }}
            >
              <div className="min-w-0">
                <p className="text-xs font-black text-app">{item.title}</p>
                <p className="text-[10.5px] text-muted mt-0.5 leading-relaxed">{item.desc}</p>
              </div>
              <span
                className="w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 flex items-center"
                style={{
                  background: active ? theme.primary : 'rgba(148,163,184,0.28)',
                  justifyContent: active ? 'flex-start' : 'flex-end',
                }}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow-sm block" />
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}