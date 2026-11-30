import { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import { Users, Plus, Sparkles, ChevronLeft } from 'lucide-react';
import { useTheme } from '@/hooks/useTheme';
import { useAuth } from '@/hooks/useAuth';
import { toFaDigits } from '@/lib/jalali';
import { loadKhatmSettings } from '@/lib/khatmSettings';
import {
  listMyKhatms,
  getKhatmProgressPercent,
  type KhatmCircleSnapshot,
} from '@/lib/khatmService';

const KhatmHubModal = lazy(() =>
  import('@/components/KhatmHubModal').then((m) => ({ default: m.KhatmHubModal }))
);

function useActiveKhatmCircles() {
  const { user } = useAuth();
  const [circles, setCircles] = useState<KhatmCircleSnapshot[]>([]);
  const [showOnHome, setShowOnHome] = useState<boolean>(
    () => loadKhatmSettings().showActiveStripOnHome
  );

  const reload = useCallback(async () => {
    try {
      const list = await listMyKhatms(user?.id);
      setCircles(list);
    } catch {}
  }, [user?.id]);

  useEffect(() => {
    void reload();
    const onKhatmChange = () => void reload();
    const onSettingsChange = () => setShowOnHome(loadKhatmSettings().showActiveStripOnHome);
    window.addEventListener('noor-khatm-updated', onKhatmChange);
    window.addEventListener('noor-khatm-settings-updated', onSettingsChange);
    return () => {
      window.removeEventListener('noor-khatm-updated', onKhatmChange);
      window.removeEventListener('noor-khatm-settings-updated', onSettingsChange);
    };
  }, [reload]);

  const activeCircles = circles.filter((c) => c.status === 'active');
  const leadCircle = activeCircles[0] ?? null;

  return { circles, activeCircles, leadCircle, showOnHome, reload };
}

export function RemindersKhatmHeroCard({ onOpenAuth }: { onOpenAuth?: (mode?: 'signin' | 'signup', banner?: string) => void }) {
  const { theme } = useTheme();
  const { activeCircles, leadCircle, reload } = useActiveKhatmCircles();
  const [modalOpen, setModalOpen] = useState(false);
  const [initialView, setInitialView] = useState<'list' | 'create' | 'detail'>('list');
  const [selectedCircle, setSelectedCircle] = useState<KhatmCircleSnapshot | null>(null);

  const openHub = (view: 'list' | 'create' | 'detail', circle: KhatmCircleSnapshot | null = null) => {
    setInitialView(view);
    setSelectedCircle(circle);
    setModalOpen(true);
  };

  const pct = leadCircle ? getKhatmProgressPercent(leadCircle.currentCount, leadCircle.targetCount) : 0;
  const radius = 25;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference * (1 - pct / 100);

  return (
    <>
      <section
        className="mb-4 rounded-[26px] p-4 border shadow-lg relative overflow-hidden"
        style={{
          background: `radial-gradient(circle at top left, color-mix(in srgb, ${theme.accent} 16%, ${theme.surface}), color-mix(in srgb, ${theme.primary} 12%, ${theme.surface}) 55%, ${theme.surface} 100%)`,
          borderColor: leadCircle ? theme.accent : theme.primary,
        }}
        aria-label="حلقه ختم خانوادگی"
      >
        {/* Subtle decorative arch corner glow */}
        <div
          className="pointer-events-none absolute -top-10 -left-10 w-32 h-32 rounded-full opacity-20 blur-2xl"
          style={{ background: theme.accent }}
        />

        <div className="relative z-10 space-y-3">
          <div className="flex items-start justify-between gap-2.5">
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black"
                  style={{ background: 'rgba(251, 191, 36, 0.2)', color: '#FDE68A' }}
                >
                  <Sparkles size={11} />
                  <span>{leadCircle ? 'حلقه ختم خانوادگی' : 'ختم گروهی · جدید'}</span>
                </span>
                <span className="text-[10.5px] font-bold text-muted">
                  {activeCircles.length > 0
                    ? `${toFaDigits(activeCircles.length)} حلقه فعال`
                    : 'صلوات، سوره، ذکر و دعای گروهی'}
                </span>
              </div>

              <h2 className="text-sm sm:text-base font-black text-app">
                {leadCircle ? leadCircle.title : 'حلقه ختم خانوادگی'}
              </h2>

              <p className="text-[11px] leading-relaxed text-muted truncate">
                {leadCircle
                  ? leadCircle.intention
                    ? `🤲 به نیت: ${leadCircle.intention}`
                    : `${toFaDigits(leadCircle.memberCount)} همراه · سهم من: ${toFaDigits(leadCircle.myContributedCount)}`
                  : 'با خانواده و دوستان برای یک نیت زیبا همراه شوید و پیشرفت زنده را ببینید.'}
              </p>
            </div>

            {leadCircle ? (
              <div className="relative w-[62px] h-[62px] shrink-0 flex items-center justify-center">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 60 60">
                  <circle
                    cx="30"
                    cy="30"
                    r={radius}
                    fill="none"
                    stroke="rgba(255,255,255,0.12)"
                    strokeWidth="5"
                  />
                  <circle
                    cx="30"
                    cy="30"
                    r={radius}
                    fill="none"
                    stroke={theme.accent}
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeOffset}
                  />
                </svg>
                <span className="absolute text-[11px] font-black text-app">{toFaDigits(pct)}٪</span>
              </div>
            ) : (
              <div
                className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
                style={{ background: theme.primaryGlow, border: `1px solid ${theme.primary}` }}
              >
                <Users size={20} color={theme.primary} />
              </div>
            )}
          </div>

          {leadCircle && (
            <div
              className="rounded-2xl px-3 py-2 border flex items-center justify-between gap-2 text-[11px]"
              style={{ background: 'rgba(2, 18, 16, 0.45)', borderColor: theme.border }}
            >
              <span className="font-black text-app">
                {toFaDigits(leadCircle.currentCount.toLocaleString('en-US'))} /{' '}
                {toFaDigits(leadCircle.targetCount.toLocaleString('en-US'))} {leadCircle.unitLabel}
              </span>
              <span className="text-muted font-bold">
                👥 {toFaDigits(leadCircle.memberCount)} همراه
              </span>
            </div>
          )}

          <div className="flex items-center gap-2">
            {leadCircle ? (
              <>
                <button
                  type="button"
                  onClick={() => openHub('detail', leadCircle)}
                  className="flex-1 py-2.5 px-3 rounded-2xl text-xs font-black flex items-center justify-center gap-1.5 shadow-md"
                  style={{ background: theme.primary, color: theme.bg }}
                >
                  <span>ورود و ثبت سهم</span>
                  <ChevronLeft size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => openHub('list', null)}
                  className="py-2.5 px-3 rounded-2xl text-xs font-black border"
                  style={{ background: theme.bg, borderColor: theme.border, color: theme.text }}
                >
                  همه حلقه‌ها
                </button>
                <button
                  type="button"
                  onClick={() => openHub('create', null)}
                  aria-label="ساخت ختم جدید"
                  className="w-10 h-10 rounded-2xl border flex items-center justify-center shrink-0"
                  style={{ background: theme.bg, borderColor: theme.accent, color: theme.accent }}
                >
                  <Plus size={17} />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => openHub('create', null)}
                  className="flex-1 py-2.5 px-3 rounded-2xl text-xs font-black flex items-center justify-center gap-1.5 shadow-md"
                  style={{ background: theme.primary, color: theme.bg }}
                >
                  <Plus size={15} />
                  <span>ساخت ختم جدید</span>
                </button>
                <button
                  type="button"
                  onClick={() => openHub('list', null)}
                  className="py-2.5 px-3.5 rounded-2xl text-xs font-black border"
                  style={{ background: theme.bg, borderColor: theme.border, color: theme.text }}
                >
                  ورود با کد دعوت
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      {modalOpen && (
        <Suspense fallback={null}>
          <KhatmHubModal
            initialView={initialView}
            initialCircle={selectedCircle}
            onClose={() => setModalOpen(false)}
            onOpenAuth={(m, b) => {
              setModalOpen(false);
              onOpenAuth?.(m, b);
            }}
            onCirclesChanged={reload}
          />
        </Suspense>
      )}
    </>
  );
}

export function HomeActiveKhatmStrip({ onOpenAuth }: { onOpenAuth?: (mode?: 'signin' | 'signup', banner?: string) => void }) {
  const { theme } = useTheme();
  const { leadCircle, showOnHome, reload } = useActiveKhatmCircles();
  const [modalOpen, setModalOpen] = useState(false);

  if (!showOnHome || !leadCircle) return null;

  const pct = getKhatmProgressPercent(leadCircle.currentCount, leadCircle.targetCount);

  return (
    <>
      <button
        type="button"
        onClick={() => setModalOpen(true)}
        className="w-full rounded-2xl px-3.5 py-2.5 border flex items-center justify-between gap-2.5 text-right shadow-md transition-transform active:scale-[0.99]"
        style={{
          background: `linear-gradient(135deg, color-mix(in srgb, ${theme.primary} 15%, ${theme.card}), ${theme.card})`,
          borderColor: 'color-mix(in srgb, ' + theme.accent + ' 45%, ' + theme.border + ')',
        }}
        aria-label={`حلقه ختم فعال ${leadCircle.title}`}
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <span
            className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
            style={{ background: theme.primaryGlow, border: `1px solid ${theme.primary}` }}
          >
            <Users size={15} color={theme.primary} />
          </span>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11.5px] font-black text-app truncate">{leadCircle.title}</span>
              <span className="text-[10.5px] font-black shrink-0" style={{ color: theme.accent }}>
                {toFaDigits(pct)}٪
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full overflow-hidden bg-white/10">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${pct}%`,
                  background: `linear-gradient(90deg, ${theme.primary}, ${theme.accent})`,
                }}
              />
            </div>
          </div>
        </div>

        <span
          className="px-2.5 py-1.5 rounded-xl text-[10.5px] font-black shrink-0 flex items-center gap-0.5"
          style={{ background: theme.primary, color: theme.bg }}
        >
          <span>ثبت سهم</span>
          <ChevronLeft size={12} />
        </span>
      </button>

      {modalOpen && (
        <Suspense fallback={null}>
          <KhatmHubModal
            initialView="detail"
            initialCircle={leadCircle}
            onClose={() => setModalOpen(false)}
            onOpenAuth={(m, b) => {
              setModalOpen(false);
              onOpenAuth?.(m, b);
            }}
            onCirclesChanged={reload}
          />
        </Suspense>
      )}
    </>
  );
}