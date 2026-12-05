import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Users,
  X,
  Sparkles,
  Check,
  Smartphone,
  Shield,
  ExternalLink,
  AlertCircle,
  Lock,
} from 'lucide-react';
import { useTheme } from '@/hooks/useTheme';
import { useAuth } from '@/hooks/useAuth';
import { useBackHandler } from '@/lib/backNavigation';
import { toFaDigits } from '@/lib/jalali';
import { loadKhatmSettings, saveKhatmSettings } from '@/lib/khatmSettings';
import {
  getKhatmByInviteCode,
  joinKhatmByInviteCode,
  getKhatmProgressPercent,
  REQUIRE_AUTH_FOR_KHATM_JOIN,
  type KhatmCircleSnapshot,
} from '@/lib/khatmService';
import { detectClientPlatform } from '@/lib/khatmShareService';
import { getStoreListingUrl } from '@/lib/storeChannel';
import { getSavedAvatarId } from '@/lib/khatmAvatars';
import { NoorAvatarBadge } from '@/components/NoorAvatarBadge';

export const PENDING_KHATM_SESSION_KEY = 'noor_pending_khatm_code_v1';
export const AUTO_JOIN_KHATM_SESSION_KEY = 'noor_khatm_auto_join_v1';

export function clearPendingKhatmSession(): void {
  try {
    sessionStorage.removeItem(PENDING_KHATM_SESSION_KEY);
    sessionStorage.removeItem(AUTO_JOIN_KHATM_SESSION_KEY);
  } catch {}
}

interface Props {
  inviteCode: string;
  onClose: () => void;
  onJoined: (circle: KhatmCircleSnapshot) => void;
  onOpenAuth?: (mode?: 'signin' | 'signup', banner?: string) => void;
}

export function KhatmWebJoinGate({ inviteCode, onClose, onJoined, onOpenAuth }: Props) {
  const { theme } = useTheme();
  const { user, profile } = useAuth();
  const onJoinedRef = useRef(onJoined);
  onJoinedRef.current = onJoined;
  const autoJoinAttemptedRef = useRef<string | null>(null);

  const handleManualClose = () => {
    clearPendingKhatmSession();
    onClose();
  };

  useBackHandler(true, handleManualClose);

  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [circle, setCircle] = useState<KhatmCircleSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);

  const settings = loadKhatmSettings();
  const [displayName, setDisplayName] = useState<string>(
    profile?.display_name || settings.defaultDisplayName || ''
  );
  const [hideCount, setHideCount] = useState<boolean>(settings.hideMyCountByDefault);
  const [assignedCount, setAssignedCount] = useState<number>(1);
  const activeAvatarId = profile?.avatar_id || getSavedAvatarId();

  const platform = detectClientPlatform();

  useEffect(() => {
    if (profile?.display_name && !displayName.trim()) {
      setDisplayName(profile.display_name);
    }
  }, [profile?.display_name, displayName]);

  useEffect(() => {
    const cleanCode = inviteCode.trim().toUpperCase();
    try {
      sessionStorage.setItem(PENDING_KHATM_SESSION_KEY, cleanCode);
    } catch {}

    let alive = true;
    setLoading(true);
    setError(null);
    void getKhatmByInviteCode(cleanCode, user?.id)
      .then((found) => {
        if (!alive) return;
        if (!found) {
          setError('لینک دعوت معتبر نیست یا توسط بانی ختم تغییر کرده است.');
          setCircle(null);
          return;
        }
        setCircle(found);
        if (found.participationMode === 'assigned') {
          const freePool = Math.max(0, found.targetCount - found.assignedTotal);
          setAssignedCount(Math.min(Math.max(1, Math.min(5, freePool)), Math.max(1, freePool)));
        }
        if (found.myMemberId) {
          clearPendingKhatmSession();
          onJoinedRef.current(found);
        }
      })
      .catch(() => {
        if (alive) setError('خطا در دریافت اطلاعات حلقه ختم. لطفاً اتصال اینترنت را بررسی کنید.');
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [inviteCode, user?.id]);

  // عضویت و ریدایرکت خودکار پس از بازگشت از ثبت‌نام یا ورود (برای ختم‌های آزاد)
  useEffect(() => {
    if (!user || !circle || circle.myMemberId || joining) return;
    if (circle.status !== 'active' && circle.status !== 'completed') return;
    if (circle.participationMode !== 'free') return;

    const cleanCode = circle.inviteCode.toUpperCase();
    let wantsAutoJoin = false;
    try {
      wantsAutoJoin = sessionStorage.getItem(AUTO_JOIN_KHATM_SESSION_KEY) === cleanCode;
    } catch {}
    if (!wantsAutoJoin) return;

    const attemptKey = `${user.id}:${cleanCode}`;
    if (autoJoinAttemptedRef.current === attemptKey) return;

    const resolvedName = (profile?.display_name || displayName || loadKhatmSettings().defaultDisplayName || '').trim();
    if (!resolvedName && !profile) return;

    autoJoinAttemptedRef.current = attemptKey;
    const finalName = resolvedName || 'همراه وقت سحر';
    setJoining(true);
    setError(null);

    void joinKhatmByInviteCode(circle.inviteCode, {
      displayName: finalName,
      avatarId: activeAvatarId,
      hideCount,
      assignedCount: 0,
      userId: user.id,
    })
      .then((joined) => {
        saveKhatmSettings({ defaultDisplayName: finalName });
        clearPendingKhatmSession();
        onJoinedRef.current(joined);
      })
      .catch((err) => {
        try {
          sessionStorage.removeItem(AUTO_JOIN_KHATM_SESSION_KEY);
        } catch {}
        setError(err instanceof Error ? err.message : 'امکان پیوستن خودکار فراهم نشد. دوباره تلاش کنید.');
      })
      .finally(() => {
        setJoining(false);
      });
  }, [user, profile, circle, displayName, activeAvatarId, hideCount, joining]);

  const triggerAuthFlow = (mode: 'signin' | 'signup') => {
    if (!circle) return;
    const cleanCode = circle.inviteCode.toUpperCase();
    try {
      sessionStorage.setItem(PENDING_KHATM_SESSION_KEY, cleanCode);
      sessionStorage.setItem(AUTO_JOIN_KHATM_SESSION_KEY, cleanCode);
    } catch {}
    const banner =
      mode === 'signup'
        ? `🌙 دعوت به «${circle.title}» — پس از ثبت‌نام خودکار وارد این حلقه می‌شوید.`
        : `🌙 ورود برای پیوستن خودکار به حلقه «${circle.title}»`;
    onOpenAuth?.(mode, banner);
  };

  const handleJoin = async () => {
    if (!circle) return;
    if (REQUIRE_AUTH_FOR_KHATM_JOIN && !user) {
      triggerAuthFlow('signup');
      return;
    }
    const cleanName = displayName.trim();
    if (!cleanName) {
      setError('لطفاً یک نام نمایشی کوتاه وارد کنید تا خانواده شما را بشناسند.');
      return;
    }
    setJoining(true);
    setError(null);
    try {
      saveKhatmSettings({ defaultDisplayName: cleanName });
      const joined = await joinKhatmByInviteCode(circle.inviteCode, {
        displayName: cleanName,
        avatarId: activeAvatarId,
        hideCount,
        assignedCount: circle.participationMode === 'assigned' ? assignedCount : 0,
        userId: user?.id ?? null,
      });
      clearPendingKhatmSession();
      onJoinedRef.current(joined);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'امکان عضویت در حلقه فراهم نشد.');
    } finally {
      setJoining(false);
    }
  };

  const pct = circle ? getKhatmProgressPercent(circle.currentCount, circle.targetCount) : 0;
  const freePool = circle ? Math.max(0, circle.targetCount - circle.assignedTotal) : 0;
  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference * (1 - pct / 100);

  const modal = (
    <div
      className="fixed inset-0 z-[1010] flex items-center justify-center p-4 animate-fade-in"
      style={{ background: 'rgba(2, 12, 11, 0.86)', backdropFilter: 'blur(10px)' }}
      dir="rtl"
      onClick={handleManualClose}
    >
      <div
        className="w-full max-w-md rounded-[28px] border shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
        style={{
          background: `linear-gradient(180deg, color-mix(in srgb, ${theme.primary} 14%, ${theme.surface}) 0%, ${theme.surface} 42%)`,
          borderColor: theme.border,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 pt-4 pb-2">
          <div className="flex items-center gap-2">
            <span
              className="w-8 h-8 rounded-xl flex items-center justify-center"
              style={{ background: theme.primaryGlow, border: `1px solid ${theme.primary}` }}
            >
              <Sparkles size={16} color={theme.primary} />
            </span>
            <div>
              <h2 className="text-sm font-black text-app">دعوت به حلقه ختم وقت سحر</h2>
              <p className="text-[10px] text-muted" dir="ltr">
                Code: {inviteCode.toUpperCase()}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleManualClose}
            aria-label="بستن"
            className="w-8 h-8 rounded-xl flex items-center justify-center border"
            style={{ background: theme.bg, borderColor: theme.border, color: theme.textMuted }}
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-4 pt-2 overflow-y-auto space-y-3.5">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2.5 text-xs text-muted">
              <div className="w-7 h-7 rounded-full border-2 border-emerald-400/30 border-t-emerald-400 animate-spin" />
              <span>در حال دریافت اطلاعات حلقه ختم...</span>
            </div>
          ) : !circle ? (
            <div className="py-8 text-center space-y-3">
              <AlertCircle size={34} color="#F87171" className="mx-auto" />
              <p className="text-xs font-bold text-app leading-relaxed">{error}</p>
              <button
                type="button"
                onClick={handleManualClose}
                className="px-5 py-2.5 rounded-2xl text-xs font-black"
                style={{ background: theme.primary, color: theme.bg }}
              >
                بازگشت به وقت سحر
              </button>
            </div>
          ) : (
            <>
              <div
                className="rounded-3xl p-4 border space-y-3"
                style={{ background: theme.bg, borderColor: theme.border }}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <span
                      className="inline-block text-[10px] font-black px-2.5 py-0.5 rounded-full"
                      style={{
                        background:
                          circle.status === 'completed'
                            ? 'rgba(251, 191, 36, 0.18)'
                            : 'rgba(16, 185, 129, 0.16)',
                        color: circle.status === 'completed' ? '#FCD34D' : '#6EE7B7',
                      }}
                    >
                      {circle.status === 'completed' ? '✨ تکمیل‌شده' : '🌱 در حال اجرا'}
                    </span>
                    <h3 className="text-base font-black text-app leading-snug">{circle.title}</h3>
                    {circle.intention && (
                      <p className="text-xs leading-relaxed" style={{ color: theme.accent }}>
                        🤲 به نیت: {circle.intention}
                      </p>
                    )}
                  </div>

                  <div className="relative w-[74px] h-[74px] shrink-0 flex items-center justify-center">
                    <svg className="w-full h-full -rotate-90" viewBox="0 0 76 76">
                      <circle cx="38" cy="38" r={radius} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="6" />
                      <circle
                        cx="38"
                        cy="38"
                        r={radius}
                        fill="none"
                        stroke={theme.accent}
                        strokeWidth="6"
                        strokeLinecap="round"
                        strokeDasharray={circumference}
                        strokeDashoffset={strokeOffset}
                      />
                    </svg>
                    <span className="absolute text-xs font-black text-app">{toFaDigits(pct)}٪</span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] pt-2 border-t" style={{ borderColor: theme.border }}>
                  <span className="font-bold text-app">
                    {toFaDigits(circle.currentCount.toLocaleString('en-US'))} از{' '}
                    {toFaDigits(circle.targetCount.toLocaleString('en-US'))} {circle.unitLabel}
                  </span>
                  <span className="inline-flex items-center gap-1 text-muted font-bold">
                    <Users size={13} />
                    {toFaDigits(circle.memberCount)} همراه
                  </span>
                </div>
              </div>

              {error && (
                <div
                  className="rounded-2xl px-3 py-2 text-[11px] font-bold border"
                  style={{
                    background: 'rgba(239,68,68,0.12)',
                    borderColor: 'rgba(239,68,68,0.35)',
                    color: '#FCA5A5',
                  }}
                >
                  {error}
                </div>
              )}

              {circle.status === 'active' || circle.status === 'completed' ? (
                REQUIRE_AUTH_FOR_KHATM_JOIN && !user ? (
                  <div
                    className="rounded-3xl p-4 border space-y-3 text-center"
                    style={{ background: theme.bg, borderColor: theme.primary }}
                  >
                    <div
                      className="w-11 h-11 rounded-2xl mx-auto flex items-center justify-center"
                      style={{ background: theme.primaryGlow, border: `1px solid ${theme.primary}` }}
                    >
                      <Lock size={20} color={theme.primary} />
                    </div>
                    <div className="space-y-1">
                      <h4 className="text-xs sm:text-sm font-black text-app">
                        برای پیوستن به حلقه ابتدا ثبت‌نام یا ورود کنید
                      </h4>
                      <p className="text-[11px] text-muted leading-relaxed">
                        پس از ثبت‌نام کوتاه در مرورگر (آیفون یا اندروید) یا اپلیکیشن، به‌صورت خودکار وارد همین حلقه می‌شوید و سهم شما برای همیشه ذخیره می‌ماند.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => triggerAuthFlow('signup')}
                      className="w-full py-3.5 rounded-2xl text-xs font-black flex items-center justify-center gap-2 shadow-lg"
                      style={{ background: theme.primary, color: theme.bg }}
                    >
                      <Sparkles size={15} />
                      <span>ثبت‌نام سریع و پیوستن به حلقه</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => triggerAuthFlow('signin')}
                      className="w-full py-2.5 rounded-2xl text-xs font-bold border"
                      style={{ borderColor: theme.border, color: theme.accent }}
                    >
                      قبلاً حساب وقت سحر دارم · ورود
                    </button>
                    <p className="text-[10px] text-muted flex items-center justify-center gap-1">
                      <Shield size={11} /> شماره موبایل شما هرگز برای اعضای حلقه نمایش داده نمی‌شود.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2.5 rounded-2xl p-2.5 border" style={{ background: theme.bg, borderColor: theme.border }}>
                      <NoorAvatarBadge avatarId={activeAvatarId} displayName={displayName} size="md" />
                      <div className="min-w-0 text-right">
                        <p className="text-[11px] font-black text-app truncate">{displayName || 'عضو وقت سحر'}</p>
                        <p className="text-[10px] text-muted">حساب شما متصل است · آماده پیوستن به حلقه</p>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="khatm-join-display-name" className="block text-xs font-black text-app">
                        نام نمایشی شما در حلقه
                      </label>
                      <input
                        id="khatm-join-display-name"
                        type="text"
                        maxLength={40}
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="مثلاً: مریم، مامان، رضا..."
                        className="w-full rounded-2xl px-3.5 py-3 text-xs font-bold border outline-none"
                        style={{ background: theme.bg, borderColor: theme.border, color: theme.text }}
                      />
                    </div>

                    {circle.participationMode === 'assigned' && circle.status === 'active' && freePool > 0 && (
                      <div className="rounded-2xl p-3 border space-y-2" style={{ background: theme.bg, borderColor: theme.border }}>
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span className="text-app">سهم پیشنهادی شما ({circle.unitLabel})</span>
                          <span className="text-[11px]" style={{ color: theme.accent }}>
                            باقی‌مانده آزاد: {toFaDigits(freePool)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          {[1, 2, 5, 10]
                            .filter((n) => n <= freePool)
                            .map((n) => (
                              <button
                                key={n}
                                type="button"
                                onClick={() => setAssignedCount(n)}
                                className="px-3 py-1.5 rounded-xl text-xs font-black border"
                                style={{
                                  background: assignedCount === n ? theme.primary : theme.surface,
                                  color: assignedCount === n ? theme.bg : theme.textMuted,
                                  borderColor: assignedCount === n ? theme.primary : theme.border,
                                }}
                              >
                                {toFaDigits(n)}
                              </button>
                            ))}
                          <input
                            type="number"
                            min={0}
                            max={freePool}
                            value={assignedCount}
                            onChange={(e) =>
                              setAssignedCount(Math.max(0, Math.min(freePool, Number(e.target.value) || 0)))
                            }
                            className="w-20 rounded-xl px-2.5 py-1.5 text-xs font-black border text-center outline-none"
                            style={{ background: theme.surface, borderColor: theme.border, color: theme.text }}
                          />
                        </div>
                      </div>
                    )}

                    {circle.privacyMode === 'selectable' && (
                      <button
                        type="button"
                        onClick={() => setHideCount((v) => !v)}
                        className="w-full rounded-2xl p-3 border flex items-center justify-between gap-2 text-right"
                        style={{
                          background: theme.bg,
                          borderColor: hideCount ? theme.primary : theme.border,
                        }}
                      >
                        <span className="text-[11px] font-bold text-app">
                          عدد سهم من برای بقیه اعضا مخفی بماند (فقط نام من دیده شود)
                        </span>
                        <span
                          className="w-5 h-5 rounded-lg flex items-center justify-center border shrink-0"
                          style={{
                            background: hideCount ? theme.primary : 'transparent',
                            borderColor: hideCount ? theme.primary : theme.border,
                          }}
                        >
                          {hideCount && <Check size={13} color={theme.bg} />}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={joining}
                      onClick={() => void handleJoin()}
                      className="w-full py-3.5 rounded-2xl text-xs font-black flex items-center justify-center gap-2 shadow-lg disabled:opacity-60"
                      style={{ background: theme.primary, color: theme.bg }}
                    >
                      <Users size={16} />
                      <span>{joining ? 'در حال پیوستن...' : 'پیوستن به حلقه و ثبت سهم'}</span>
                    </button>

                    <p className="text-[10px] text-muted flex items-center justify-center gap-1">
                      <Shield size={11} /> شماره موبایل و اطلاعات شخصی شما هرگز نمایش داده نمی‌شود.
                    </p>
                  </div>
                )
              ) : (
                <div className="text-center text-xs text-muted py-3">
                  این حلقه ختم در حال حاضر بسته شده است.
                </div>
              )}

              {platform === 'ios-web' && (
                <div
                  className="rounded-2xl p-3 border space-y-1"
                  style={{
                    background: 'rgba(56, 189, 248, 0.1)',
                    borderColor: 'rgba(56, 189, 248, 0.35)',
                  }}
                >
                  <p className="text-[11px] font-black text-sky-200 flex items-center gap-1.5">
                    <Smartphone size={14} /> ویژه کاربران آیفون (بدون نیاز به اپ‌استور)
                  </p>
                  <p className="text-[10.5px] text-muted leading-relaxed">
                    در سافاری روی آیکون اشتراک (Share) بزنید و گزینه «Add to Home Screen» را انتخاب کنید تا وقت سحر همیشه کنار برنامه‌های آیفون شما باشد.
                  </p>
                </div>
              )}

              {platform === 'android-web' && (
                <div
                  className="rounded-2xl p-3 border flex items-center justify-between gap-2"
                  style={{
                    background: 'rgba(16, 185, 129, 0.1)',
                    borderColor: 'rgba(52, 211, 153, 0.35)',
                  }}
                >
                  <div className="min-w-0">
                    <p className="text-[11px] font-black text-emerald-200">
                      تجربه کامل‌تر با اپلیکیشن اندروید وقت سحر
                    </p>
                    <p className="text-[10px] text-muted mt-0.5">
                      اعلان اذان، تسبیح لرزشی و آرشیو همیشگی ختم‌ها
                    </p>
                  </div>
                  <a
                    href={getStoreListingUrl()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 px-3 py-1.5 rounded-xl text-[10.5px] font-black inline-flex items-center gap-1"
                    style={{ background: theme.primary, color: theme.bg }}
                  >
                    <span>نصب</span>
                    <ExternalLink size={11} />
                  </a>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}

export default KhatmWebJoinGate;