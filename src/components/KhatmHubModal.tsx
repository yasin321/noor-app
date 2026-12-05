import { useState, useEffect, useMemo, useCallback, useRef, lazy, Suspense } from 'react';
import { createPortal } from 'react-dom';
import { Capacitor, registerPlugin } from '@capacitor/core';
import {
  Users,
  Plus,
  X,
  Check,
  Sparkles,
  BookOpen,
  Share2,
  Copy,
  ChevronRight,
  ChevronLeft,
  Search,
  Send,
  Shield,
  Award,
  Pause,
  Play,
  RefreshCw,
  Image,
  Undo2,
  Lock,
  Clock,
  ExternalLink,
  MessageSquare,
  Crown,
} from 'lucide-react';
import { useTheme } from '@/hooks/useTheme';
import { useAuth } from '@/hooks/useAuth';
import { useBackHandler } from '@/lib/backNavigation';
import { toFaDigits } from '@/lib/jalali';
import { ALL_114_SURAHS } from '@/lib/quranCatalog';
import { getAllDhikr } from '@/lib/dhikrLibrary';
import type { DuaCatalogEntry } from '@/data/duasCatalog';
import { loadKhatmSettings } from '@/lib/khatmSettings';
import {
  listMyKhatms,
  getMyKhatmQuota,
  isProfileVip,
  createKhatmCircle,
  type KhatmQuotaStatus,
  getKhatmByInviteCode,
  recordKhatmContribution,
  undoKhatmContribution,
  releaseRemainingShare,
  postKhatmNote,
  rotateKhatmInviteCode,
  updateKhatmStatus,
  subscribeKhatmLiveUpdates,
  getKhatmProgressPercent,
  getDefaultUnitLabel,
  QUICK_ENCOURAGEMENT_MESSAGES,
  type KhatmCircleSnapshot,
  type KhatmType,
  type KhatmParticipationMode,
  type KhatmPrivacyMode,
} from '@/lib/khatmService';
import {
  buildKhatmInviteUrl,
  copyToClipboardSafe,
  getQuickMessengerShareUrls,
  shareKhatmText,
  shareKhatmStoryPoster,
} from '@/lib/khatmShareService';
import { KhatmWebJoinGate } from '@/components/KhatmWebJoinGate';
import { KhatmPlusPaywallModal } from '@/components/KhatmPlusPaywallModal';
import { NoorAvatarBadge } from '@/components/NoorAvatarBadge';
import { getSavedAvatarId } from '@/lib/khatmAvatars';

const QuranAndMuhasabaModal = lazy(() =>
  import('@/components/QuranAndMuhasabaModal').then((m) => ({ default: m.QuranAndMuhasabaModal }))
);

interface TasbihNativeFeedback {
  vibrateTick(opts: { kind: 'bead' | 'milestone' | 'complete' }): Promise<void>;
}
const NoorTasbihFeedback = registerPlugin<TasbihNativeFeedback>('NoorAlarm');

const QUICK_INTENTIONS = [
  'سلامتی و عاقبت‌به‌خیری خانواده',
  'شفای عاجل بیماران',
  'شادی روح درگذشتگان',
  'تعجیل در فرج و گشایش امور',
  'رفع گرفتاری و آرامش دل‌ها',
] as const;

interface Props {
  initialView?: 'list' | 'create' | 'detail';
  initialCircle?: KhatmCircleSnapshot | null;
  onClose: () => void;
  onOpenAuth?: (mode?: 'signin' | 'signup', banner?: string) => void;
  onCirclesChanged?: () => void;
}

export function KhatmHubModal({
  initialView = 'list',
  initialCircle = null,
  onClose,
  onOpenAuth,
  onCirclesChanged,
}: Props) {
  const { theme } = useTheme();
  const { user, profile } = useAuth();

  const [view, setView] = useState<'list' | 'create' | 'detail'>(
    initialCircle ? 'detail' : initialView
  );
  const [circles, setCircles] = useState<KhatmCircleSnapshot[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [activeCircle, setActiveCircle] = useState<KhatmCircleSnapshot | null>(initialCircle);
  const [listFilter, setListFilter] = useState<'active' | 'archive'>('active');
  const [detailTab, setDetailTab] = useState<'overview' | 'members' | 'notes' | 'share'>('overview');

  // Join by manual code
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [pendingJoinCode, setPendingJoinCode] = useState<string | null>(null);

  // Toast & 3-second Undo snackbar
  const [toast, setToast] = useState<string | null>(null);
  const [undoEntry, setUndoEntry] = useState<{
    khatmId: string;
    contributionId: string;
    amount: number;
    unitLabel: string;
  } | null>(null);
  const [showGuestAuthNudge, setShowGuestAuthNudge] = useState(false);

  // Create wizard (3 steps)
  const [createStep, setCreateStep] = useState<1 | 2 | 3>(1);
  const [cType, setCType] = useState<KhatmType>('salawat');
  const [cRefId, setCRefId] = useState<string | null>(null);
  const [cRefLabel, setCRefLabel] = useState<string>('صلوات بر محمد و آل محمد (ص)');
  const [cTitle, setCTitle] = useState<string>('ختم ۱۴ هزار صلوات خانوادگی');
  const [cIntention, setCIntention] = useState<string>(QUICK_INTENTIONS[0]);
  const [cTarget, setCTarget] = useState<number>(14000);
  const [cMode, setCMode] = useState<KhatmParticipationMode>('free');
  const [cPrivacy, setCPrivacy] = useState<KhatmPrivacyMode>('selectable');
  const [cDeadlineDays, setCDeadlineDays] = useState<number>(0);
  const [cOwnerName, setCOwnerName] = useState<string>(
    profile?.display_name || loadKhatmSettings().defaultDisplayName || ''
  );
  const [cOwnerShare, setCOwnerShare] = useState<number>(5);
  const [cSearch, setCSearch] = useState<string>('');
  const [creating, setCreating] = useState(false);
  const [quota, setQuota] = useState<KhatmQuotaStatus | null>(null);
  const [showPaywall, setShowPaywall] = useState(false);

  // Lazy Duas catalog for create wizard
  const [duasCatalog, setDuasCatalog] = useState<DuaCatalogEntry[]>([]);
  const [loadingDuas, setLoadingDuas] = useState(false);

  // Detail interactive states
  const [customAmount, setCustomAmount] = useState<string>('');
  const [submittingContrib, setSubmittingContrib] = useState(false);
  const [showTasbihDrawer, setShowTasbihDrawer] = useState(false);
  const [tasbihSessionCount, setTasbihSessionCount] = useState(0);
  const [noteInput, setNoteInput] = useState('');
  const [noteAsOwnerPin, setNoteAsOwnerPin] = useState(false);
  const [memorialInput, setMemorialInput] = useState('');
  const [busyAction, setBusyAction] = useState(false);
  const [showReaderModal, setShowReaderModal] = useState(false);

  const allDhikrs = useMemo(() => getAllDhikr(), []);

  const flashToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2800);
  }, []);

  const triggerHaptic = useCallback((kind: 'bead' | 'milestone' | 'complete') => {
    const cfg = loadKhatmSettings();
    if (!cfg.tasbihHapticInKhatm) return;
    if (Capacitor.isNativePlatform()) {
      void NoorTasbihFeedback.vibrateTick({ kind }).catch(() => {});
    } else if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(kind === 'complete' ? [25, 40, 35] : kind === 'milestone' ? 22 : 12);
    }
  }, []);

  const onCirclesChangedRef = useRef(onCirclesChanged);
  onCirclesChangedRef.current = onCirclesChanged;
  const profileRef = useRef(profile);
  profileRef.current = profile;

  const refreshCircles = useCallback(async () => {
    setLoadingList(true);
    try {
      const [list, q] = await Promise.all([
        listMyKhatms(user?.id),
        getMyKhatmQuota(user?.id, profileRef.current),
      ]);
      setCircles(list);
      setQuota(q);
      setActiveCircle((prev) => {
        if (!prev) return prev;
        return list.find((c) => c.id === prev.id) ?? prev;
      });
    } finally {
      setLoadingList(false);
    }
  }, [user?.id, profile?.subscription_tier, profile?.subscription_expires_at]);

  useEffect(() => {
    void refreshCircles();
  }, [refreshCircles]);

  useEffect(() => {
    if (view === 'create' && user && quota && !quota.canCreate) {
      setShowPaywall(true);
      setView('list');
    }
  }, [view, user, quota]);

  // Lazy load Duas only when user picks Dua type in wizard
  useEffect(() => {
    if (cType !== 'dua' || duasCatalog.length > 0) return;
    let alive = true;
    setLoadingDuas(true);
    void import('@/data/duasCatalog')
      .then((m) => {
        if (!alive) return;
        setDuasCatalog(m.DUAS_CATALOG);
        if (!cRefId && m.DUAS_CATALOG[0]) {
          const first = m.DUAS_CATALOG[0];
          setCRefId(first.id);
          setCRefLabel(first.titleFa);
          setCTitle(`ختم ${first.shortLabel}`);
          setCTarget(first.recommendedKhatmTarget);
        }
      })
      .finally(() => {
        if (alive) setLoadingDuas(false);
      });
    return () => {
      alive = false;
    };
  }, [cType, duasCatalog.length, cRefId]);

  // Live Realtime subscription when viewing a circle
  useEffect(() => {
    if (!activeCircle) return;
    return subscribeKhatmLiveUpdates(activeCircle.id, activeCircle.inviteCode, () => {
      void getKhatmByInviteCode(activeCircle.inviteCode, user?.id).then((fresh) => {
        if (fresh) {
          setActiveCircle(fresh);
          setCircles((prev) => prev.map((c) => (c.id === fresh.id ? fresh : c)));
        }
      });
    });
  }, [activeCircle?.id, activeCircle?.inviteCode, user?.id]);

  // Back button hierarchy
  useBackHandler(true, () => {
    if (showReaderModal) {
      setShowReaderModal(false);
    } else if (showTasbihDrawer) {
      setShowTasbihDrawer(false);
    } else if (view !== 'list') {
      setView('list');
    } else {
      onClose();
    }
  });

  // Auto-hide Undo bar after 4.5s
  useEffect(() => {
    if (!undoEntry) return;
    const t = window.setTimeout(() => setUndoEntry(null), 4500);
    return () => window.clearTimeout(t);
  }, [undoEntry]);

  const handleSelectType = (nextType: KhatmType) => {
    setCType(nextType);
    setCSearch('');
    if (nextType === 'salawat') {
      setCRefId(null);
      setCRefLabel('صلوات بر محمد و آل محمد (ص)');
      setCTitle('ختم ۱۴ هزار صلوات خانوادگی');
      setCTarget(14000);
      setCMode('free');
    } else if (nextType === 'surah') {
      const yasin = ALL_114_SURAHS.find((s) => s.number === 36) ?? ALL_114_SURAHS[0];
      setCRefId(String(yasin.number));
      setCRefLabel(yasin.nameFa);
      setCTitle(`ختم ۴۰ مرتبه ${yasin.nameFa}`);
      setCTarget(40);
      setCMode('assigned');
    } else if (nextType === 'dhikr') {
      const first = allDhikrs[0];
      setCRefId(first?.id ?? null);
      setCRefLabel(first?.arabic ?? 'أَسْتَغْفِرُ اللَّهَ رَبِّي وَأَتُوبُ إِلَيْهِ');
      setCTitle('ختم ذکر خانوادگی');
      setCTarget(1000);
      setCMode('free');
    } else {
      setCRefId(null);
      setCRefLabel('دعای گروهی');
      setCTitle('ختم دعای خانوادگی');
      setCTarget(14);
      setCMode('assigned');
    }
  };

  const handleCreateSubmit = async () => {
    if (!user) {
      onOpenAuth?.();
      return;
    }
    setCreating(true);
    try {
      const endsAt =
        cDeadlineDays > 0
          ? new Date(Date.now() + cDeadlineDays * 86_400_000).toISOString()
          : null;
      const created = await createKhatmCircle(
        {
          title: cTitle,
          intention: cIntention,
          khatmType: cType,
          referenceId: cRefId,
          referenceLabel: cRefLabel,
          targetCount: cTarget,
          unitLabel: getDefaultUnitLabel(cType),
          participationMode: cMode,
          privacyMode: cPrivacy,
          endsAt,
          ownerDisplayName: cOwnerName || profile?.display_name || 'بانی ختم',
          ownerAvatarId: profile?.avatar_id || getSavedAvatarId(),
          ownerAssignedCount: cMode === 'assigned' ? cOwnerShare : 0,
          ownerIsVip: isProfileVip(profile),
        },
        user.id
      );
      setActiveCircle(created);
      setView('detail');
      setDetailTab('share');
      setCreateStep(1);
      flashToast('حلقه ختم ساخته شد! حالا لینک دعوت را با خانواده به اشتراک بگذارید 🌱');
      onCirclesChangedRef.current?.();
      void refreshCircles();
    } catch (err) {
      if (err instanceof Error && err.message === 'KHATM_QUOTA_EXCEEDED') {
        void getMyKhatmQuota(user?.id, profile).then((q) => {
          setQuota(q);
          setShowPaywall(true);
        });
      } else {
        flashToast(err instanceof Error ? err.message : 'خطا در ساخت حلقه ختم');
      }
    } finally {
      setCreating(false);
    }
  };

  const handleRecordContribution = async (amount: number) => {
    if (!activeCircle || submittingContrib || amount <= 0) return;
    setSubmittingContrib(true);
    try {
      const res = await recordKhatmContribution(activeCircle.id, amount, {
        userId: user?.id ?? null,
        syncMode: activeCircle.syncMode,
      });
      setActiveCircle(res.khatm);
      setCircles((prev) => prev.map((c) => (c.id === res.khatm.id ? res.khatm : c)));
      onCirclesChangedRef.current?.();
      triggerHaptic(res.milestoneReached === 100 ? 'complete' : res.milestoneReached ? 'milestone' : 'bead');

      if (!res.duplicate) {
        setUndoEntry({
          khatmId: res.khatm.id,
          contributionId: res.contributionId,
          amount,
          unitLabel: res.khatm.unitLabel,
        });
        if (res.milestoneReached === 100) {
          flashToast('الحمدلله! حلقه ختم به ۱۰۰٪ رسید و تکمیل شد ✨');
        } else if (res.milestoneReached) {
          flashToast(`قبول حق! حلقه به ${toFaDigits(res.milestoneReached)}٪ رسید 🌟`);
        } else {
          flashToast(`${toFaDigits(amount)} ${res.khatm.unitLabel} با موفقیت ثبت شد 🤲`);
        }
        // قلاب هوشمند ثبت‌نام برای مهمان پس از اولین مشارکت (Value First, Auth Second)
        if (!user && onOpenAuth) {
          setShowGuestAuthNudge(true);
        }
      }
    } catch (err) {
      flashToast(err instanceof Error ? err.message : 'ثبت مشارکت انجام نشد');
    } finally {
      setSubmittingContrib(false);
    }
  };

  const handleUndo = async () => {
    if (!undoEntry) return;
    const target = undoEntry;
    setUndoEntry(null);
    try {
      const updated = await undoKhatmContribution(target.khatmId, target.contributionId, {
        userId: user?.id ?? null,
        syncMode: activeCircle?.syncMode,
      });
      setActiveCircle(updated);
      setCircles((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      onCirclesChangedRef.current?.();
      flashToast('ثبت قبلی با موفقیت بازگردانی شد.');
    } catch (err) {
      flashToast(err instanceof Error ? err.message : 'مهلت بازگشت فوری گذشته است.');
    }
  };

  const handleReleaseShare = async () => {
    if (!activeCircle || busyAction) return;
    setBusyAction(true);
    try {
      const updated = await releaseRemainingShare(activeCircle.id, {
        userId: user?.id ?? null,
        syncMode: activeCircle.syncMode,
      });
      setActiveCircle(updated);
      flashToast('باقی‌مانده سهم با احترام به حلقه سپرده شد تا دیگر عزیزان همراهی کنند 🌿');
    } catch (err) {
      flashToast(err instanceof Error ? err.message : 'خطا در واگذاری سهم');
    } finally {
      setBusyAction(false);
    }
  };

  const handleSendNote = async (text: string, type: 'quick' | 'memorial' | 'owner') => {
    if (!activeCircle || !text.trim() || busyAction) return;
    setBusyAction(true);
    try {
      const updated = await postKhatmNote(activeCircle.id, text, type, {
        userId: user?.id ?? null,
        syncMode: activeCircle.syncMode,
      });
      setActiveCircle(updated);
      if (type === 'memorial') setMemorialInput('');
      else setNoteInput('');
      setNoteAsOwnerPin(false);
      flashToast(type === 'memorial' ? 'یادگاری شما در آرشیو ختم ثبت شد ✨' : 'پیام شما در حلقه ثبت شد 🌱');
    } catch (err) {
      flashToast(err instanceof Error ? err.message : 'ارسال پیام انجام نشد');
    } finally {
      setBusyAction(false);
    }
  };

  const handleRestartWithSameConfig = () => {
    if (!activeCircle) return;
    setCType(activeCircle.khatmType);
    setCRefId(activeCircle.referenceId);
    setCRefLabel(activeCircle.referenceLabel);
    setCTitle(activeCircle.title);
    setCIntention(activeCircle.intention);
    setCTarget(activeCircle.targetCount);
    setCMode(activeCircle.participationMode);
    setCPrivacy(activeCircle.privacyMode);
    setCreateStep(2);
    setView('create');
  };

  const filteredSurahs = useMemo(() => {
    const q = cSearch.trim();
    if (!q) return ALL_114_SURAHS.slice(0, 24);
    return ALL_114_SURAHS.filter(
      (s) => s.nameFa.includes(q) || s.nameAr.includes(q) || String(s.number) === q
    ).slice(0, 30);
  }, [cSearch]);

  const filteredDhikrs = useMemo(() => {
    const q = cSearch.trim();
    if (!q) return allDhikrs.slice(0, 20);
    return allDhikrs
      .filter((d) => d.arabic.includes(q) || d.translation.includes(q))
      .slice(0, 25);
  }, [allDhikrs, cSearch]);

  const visibleCircles = useMemo(
    () =>
      circles.filter((c) =>
        listFilter === 'active'
          ? c.status === 'active' || c.status === 'paused'
          : c.status === 'completed' || c.status === 'expired' || c.status === 'cancelled'
      ),
    [circles, listFilter]
  );

  const modalNode = (
    <div
      className="fixed inset-0 z-[1005] flex items-center justify-center p-2.5 sm:p-4 animate-fade-in"
      style={{ background: 'rgba(2, 12, 11, 0.88)', backdropFilter: 'blur(10px)' }}
      dir="rtl"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="حلقه‌های ختم خانوادگی"
        className="w-full max-w-lg rounded-[28px] border shadow-2xl overflow-hidden max-h-[92vh] flex flex-col relative"
        style={{ background: theme.surface, borderColor: theme.border }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div
          className="px-4 py-3.5 border-b flex items-center justify-between gap-2 shrink-0"
          style={{
            borderColor: theme.border,
            background: `linear-gradient(135deg, color-mix(in srgb, ${theme.primary} 14%, ${theme.surface}) 0%, ${theme.surface} 100%)`,
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            {view !== 'list' && (
              <button
                type="button"
                onClick={() => setView('list')}
                className="w-8 h-8 rounded-xl border flex items-center justify-center shrink-0"
                style={{ background: theme.bg, borderColor: theme.border, color: theme.text }}
                aria-label="بازگشت"
              >
                <ChevronRight size={17} />
              </button>
            )}
            <div className="min-w-0">
              <h2 className="text-sm font-black text-app truncate">
                {view === 'list'
                  ? 'حلقه‌های ختم خانوادگی'
                  : view === 'create'
                  ? 'ساخت حلقه ختم جدید'
                  : activeCircle?.title || 'جزئیات حلقه ختم'}
              </h2>
              <p className="text-[10.5px] text-muted truncate">
                {view === 'list'
                  ? 'با هم آغاز می‌کنیم، با هم به پایان می‌رسانیم'
                  : view === 'create'
                  ? `مرحله ${toFaDigits(createStep)} از ۳`
                  : activeCircle?.intention || 'نیت مشترک خانواده و دوستان'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="w-8 h-8 rounded-xl border flex items-center justify-center shrink-0"
            style={{ background: theme.bg, borderColor: theme.border, color: theme.textMuted }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Toast feedback */}
        {toast && (
          <div
            className="mx-4 mt-2.5 rounded-2xl px-3.5 py-2 text-[11px] font-black text-center shadow-md shrink-0"
            style={{ background: theme.primary, color: theme.bg }}
          >
            {toast}
          </div>
        )}

        {/* Main Scrollable Body */}
        <div className="p-4 overflow-y-auto flex-1 space-y-3.5">
          {/* ===================== VIEW 1: LIST ===================== */}
          {view === 'list' && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (user && quota && !quota.canCreate) {
                      setShowPaywall(true);
                      return;
                    }
                    setCreateStep(1);
                    setView('create');
                  }}
                  className="py-3 px-3 rounded-2xl text-xs font-black flex items-center justify-center gap-1.5 shadow-md"
                  style={{ background: theme.primary, color: theme.bg }}
                >
                  <Plus size={16} />
                  <span>ساخت ختم جدید</span>
                </button>
                <div
                  className="rounded-2xl border flex items-center gap-1 px-2"
                  style={{ background: theme.bg, borderColor: theme.border }}
                >
                  <input
                    type="text"
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                    placeholder="کد دعوت..."
                    maxLength={12}
                    dir="ltr"
                    className="w-full bg-transparent text-[11px] font-black outline-none text-center"
                    style={{ color: theme.text }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const code = joinCodeInput.trim().toUpperCase();
                      if (code.length < 4) {
                        flashToast('کد دعوت ۸ کاراکتری را وارد کنید.');
                        return;
                      }
                      setPendingJoinCode(code);
                    }}
                    className="px-2.5 py-1.5 rounded-xl text-[10.5px] font-black shrink-0"
                    style={{ background: theme.accent, color: theme.bg }}
                  >
                    ورود
                  </button>
                </div>
              </div>

              {user && quota && (
                <div
                  className="rounded-2xl px-3.5 py-2 border flex items-center justify-between gap-2 text-[11px]"
                  style={{
                    background: quota.isVip ? 'rgba(251, 191, 36, 0.12)' : theme.bg,
                    borderColor: quota.isVip ? 'rgba(251, 191, 36, 0.45)' : theme.border,
                  }}
                >
                  <span className="font-bold text-app flex items-center gap-1.5">
                    <Crown size={13} color={quota.isVip ? '#FBBF24' : theme.accent} />
                    {quota.isVip
                      ? 'وقت سحر پلاس فعال · ساخت ختم نامحدود (تا ۲۰۰ عضو)'
                      : `سهمیه ساخت ماهانه: ${toFaDigits(quota.monthlyUsed)} از ${toFaDigits(quota.monthlyLimit)} ختم رایگان`}
                  </span>
                  {!quota.isVip && (
                    <button
                      type="button"
                      onClick={() => setShowPaywall(true)}
                      className="px-2.5 py-1 rounded-xl text-[10px] font-black shrink-0"
                      style={{ background: 'rgba(251, 191, 36, 0.2)', color: '#FDE68A' }}
                    >
                      ارتقا
                    </button>
                  )}
                </div>
              )}

              <div
                className="grid grid-cols-2 gap-1 p-1 rounded-2xl border"
                style={{ background: theme.bg, borderColor: theme.border }}
              >
                {[
                  { id: 'active' as const, label: 'فعال‌ها' },
                  { id: 'archive' as const, label: 'آرشیو و پایان‌یافته' },
                ].map((tb) => {
                  const active = listFilter === tb.id;
                  return (
                    <button
                      key={tb.id}
                      type="button"
                      onClick={() => setListFilter(tb.id)}
                      className="py-2 rounded-xl text-xs font-black transition-colors"
                      style={{
                        background: active ? theme.primary : 'transparent',
                        color: active ? theme.bg : theme.textMuted,
                      }}
                    >
                      {tb.label}
                    </button>
                  );
                })}
              </div>

              {loadingList ? (
                <div className="py-10 flex justify-center">
                  <div className="w-6 h-6 rounded-full border-2 border-emerald-400/30 border-t-emerald-400 animate-spin" />
                </div>
              ) : visibleCircles.length === 0 ? (
                <div
                  className="rounded-3xl p-6 border text-center space-y-2.5"
                  style={{ background: theme.bg, borderColor: theme.border }}
                >
                  <Users size={30} color={theme.primary} className="mx-auto opacity-75" />
                  <p className="text-xs font-black text-app">
                    {listFilter === 'active'
                      ? 'هنوز در حلقه ختم فعالی عضو نیستید'
                      : 'هنوز ختم تکمیل‌شده‌ای در آرشیو نیست'}
                  </p>
                  <p className="text-[11px] text-muted leading-relaxed">
                    یک ختم صلوات، سوره قرآن، ذکر یا دعای خانوادگی بسازید و لینکش را در ایتا، بله، تلگرام یا پیامک بفرستید.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {visibleCircles.map((c) => {
                    const pct = getKhatmProgressPercent(c.currentCount, c.targetCount);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setActiveCircle(c);
                          setDetailTab('overview');
                          setView('detail');
                        }}
                        className="w-full rounded-3xl p-4 border text-right space-y-2.5 transition-transform active:scale-[0.99]"
                        style={{
                          background: `linear-gradient(135deg, color-mix(in srgb, ${theme.primary} 10%, ${theme.bg}) 0%, ${theme.bg} 100%)`,
                          borderColor: c.status === 'completed' ? theme.accent : theme.border,
                        }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-black text-app truncate">{c.title}</p>
                            {c.intention && (
                              <p className="text-[11px] truncate mt-0.5" style={{ color: theme.accent }}>
                                🤲 {c.intention}
                              </p>
                            )}
                          </div>
                          <span
                            className="px-2.5 py-1 rounded-full text-[10.5px] font-black shrink-0"
                            style={{
                              background:
                                c.status === 'completed'
                                  ? 'rgba(251,191,36,0.18)'
                                  : 'rgba(16,185,129,0.16)',
                              color: c.status === 'completed' ? '#FCD34D' : '#6EE7B7',
                            }}
                          >
                            {toFaDigits(pct)}٪
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full overflow-hidden bg-white/10">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${pct}%`,
                              background: `linear-gradient(90deg, ${theme.primary}, ${theme.accent})`,
                            }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[10.5px] text-muted font-bold">
                          <span>
                            {toFaDigits(c.currentCount.toLocaleString('en-US'))} /{' '}
                            {toFaDigits(c.targetCount.toLocaleString('en-US'))} {c.unitLabel}
                          </span>
                          <span>
                            {toFaDigits(c.memberCount)} همراه · سهم من: {toFaDigits(c.myContributedCount)}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* ===================== VIEW 2: CREATE WIZARD (3 STEPS) ===================== */}
          {view === 'create' && (
            <>
              {!user ? (
                <div
                  className="rounded-3xl p-5 border text-center space-y-3"
                  style={{ background: theme.bg, borderColor: theme.accent }}
                >
                  <Lock size={30} color={theme.accent} className="mx-auto" />
                  <h3 className="text-sm font-black text-app">
                    برای ساخت حلقه ختم وارد حساب وقت سحر شوید
                  </h3>
                  <p className="text-xs text-muted leading-relaxed">
                    بانی ختم به مدیریت اعضا، تمدید مهلت، لغو لینک دعوت و آرشیو دائمی نیاز دارد. اعضای خانواده شما می‌توانند بدون نصب اپ یا ثبت‌نام با لینک شما همراه شوند.
                  </p>
                  {onOpenAuth && (
                    <button
                      type="button"
                      onClick={() => onOpenAuth('signup')}
                      className="w-full py-3 rounded-2xl text-xs font-black shadow-md"
                      style={{ background: theme.primary, color: theme.bg }}
                    >
                      ورود یا ساخت حساب وقت سحر (۱۰ ثانیه)
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {/* Step indicator */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { s: 1 as const, label: '۱. نوع و محتوا' },
                      { s: 2 as const, label: '۲. هدف و نیت' },
                      { s: 3 as const, label: '۳. حریم خصوصی' },
                    ].map((st) => (
                      <div
                        key={st.s}
                        className="py-1.5 px-2 rounded-xl text-[10.5px] font-black text-center border"
                        style={{
                          background: createStep === st.s ? theme.primaryGlow : theme.bg,
                          borderColor: createStep === st.s ? theme.primary : theme.border,
                          color: createStep === st.s ? theme.primary : theme.textMuted,
                        }}
                      >
                        {st.label}
                      </div>
                    ))}
                  </div>

                  {createStep === 1 && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-2">
                        {[
                          { id: 'salawat' as const, icon: '📿', title: 'ختم صلوات', sub: '۱٬۰۰۰ تا ۱۰۰٬۰۰۰ صلوات' },
                          { id: 'surah' as const, icon: '📖', title: 'ختم سوره قرآن', sub: 'متصل به مصحف وقت سحر' },
                          { id: 'dhikr' as const, icon: '🌿', title: 'ختم ذکر', sub: 'متصل به ذکرشمار وقت سحر' },
                          { id: 'dua' as const, icon: '✨', title: 'دعای گروهی', sub: 'گنجینه دعاهای وقت سحر' },
                        ].map((opt) => {
                          const active = cType === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => handleSelectType(opt.id)}
                              className="rounded-2xl p-3 border text-right space-y-1 transition-all"
                              style={{
                                background: active ? theme.primaryGlow : theme.bg,
                                borderColor: active ? theme.primary : theme.border,
                              }}
                            >
                              <div className="text-lg">{opt.icon}</div>
                              <p className="text-xs font-black text-app">{opt.title}</p>
                              <p className="text-[10px] text-muted">{opt.sub}</p>
                            </button>
                          );
                        })}
                      </div>

                      {cType === 'surah' && (
                        <div className="space-y-2">
                          <div
                            className="flex items-center gap-2 rounded-2xl px-3 py-2 border"
                            style={{ background: theme.bg, borderColor: theme.border }}
                          >
                            <Search size={14} color={theme.textMuted} />
                            <input
                              type="text"
                              value={cSearch}
                              onChange={(e) => setCSearch(e.target.value)}
                              placeholder="جست‌وجوی سوره (مثلاً یس، واقعه، ملک...)"
                              className="w-full bg-transparent text-xs outline-none"
                              style={{ color: theme.text }}
                            />
                          </div>
                          <div className="max-h-44 overflow-y-auto space-y-1.5 pr-0.5">
                            {filteredSurahs.map((s) => {
                              const selected = cRefId === String(s.number);
                              return (
                                <button
                                  key={s.number}
                                  type="button"
                                  onClick={() => {
                                    setCRefId(String(s.number));
                                    setCRefLabel(s.nameFa);
                                    setCTitle(`ختم ۴۰ مرتبه ${s.nameFa}`);
                                  }}
                                  className="w-full rounded-2xl px-3 py-2 border flex items-center justify-between text-right"
                                  style={{
                                    background: selected ? theme.primaryGlow : theme.bg,
                                    borderColor: selected ? theme.primary : theme.border,
                                  }}
                                >
                                  <div className="min-w-0">
                                    <p className="text-xs font-black text-app truncate">
                                      {toFaDigits(s.number)}. {s.nameFa}
                                    </p>
                                    {s.virtueShort && (
                                      <p className="text-[10px] text-muted truncate">{s.virtueShort}</p>
                                    )}
                                  </div>
                                  <span className="text-[10px] font-bold text-muted shrink-0">
                                    {toFaDigits(s.ayahCount)} آیه
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {cType === 'dhikr' && (
                        <div className="space-y-2">
                          <div
                            className="flex items-center gap-2 rounded-2xl px-3 py-2 border"
                            style={{ background: theme.bg, borderColor: theme.border }}
                          >
                            <Search size={14} color={theme.textMuted} />
                            <input
                              type="text"
                              value={cSearch}
                              onChange={(e) => setCSearch(e.target.value)}
                              placeholder="جست‌وجو در کتابخانه اذکار وقت سحر..."
                              className="w-full bg-transparent text-xs outline-none"
                              style={{ color: theme.text }}
                            />
                          </div>
                          <div className="max-h-44 overflow-y-auto space-y-1.5 pr-0.5">
                            {filteredDhikrs.map((d) => {
                              const selected = cRefId === d.id;
                              return (
                                <button
                                  key={d.id}
                                  type="button"
                                  onClick={() => {
                                    setCRefId(d.id);
                                    setCRefLabel(d.arabic);
                                    setCTitle(`ختم ${d.arabic.slice(0, 32)}`);
                                  }}
                                  className="w-full rounded-2xl px-3 py-2 border text-right space-y-0.5"
                                  style={{
                                    background: selected ? theme.primaryGlow : theme.bg,
                                    borderColor: selected ? theme.primary : theme.border,
                                  }}
                                >
                                  <p className="text-xs font-black text-app truncate">{d.arabic}</p>
                                  <p className="text-[10px] text-muted truncate">{d.translation}</p>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {cType === 'dua' && (
                        <div className="space-y-2">
                          {loadingDuas ? (
                            <p className="text-xs text-muted text-center py-6">در حال بارگذاری دعاها...</p>
                          ) : (
                            <div className="max-h-48 overflow-y-auto space-y-1.5 pr-0.5">
                              {duasCatalog.map((d) => {
                                const selected = cRefId === d.id;
                                return (
                                  <button
                                    key={d.id}
                                    type="button"
                                    onClick={() => {
                                      setCRefId(d.id);
                                      setCRefLabel(d.titleFa);
                                      setCTitle(`ختم ${d.shortLabel}`);
                                      setCTarget(d.recommendedKhatmTarget);
                                    }}
                                    className="w-full rounded-2xl px-3 py-2.5 border text-right space-y-0.5"
                                    style={{
                                      background: selected ? theme.primaryGlow : theme.bg,
                                      borderColor: selected ? theme.primary : theme.border,
                                    }}
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <p className="text-xs font-black text-app">{d.titleFa}</p>
                                      <span className="text-[10px] font-bold" style={{ color: theme.accent }}>
                                        پیشنهاد: {toFaDigits(d.recommendedKhatmTarget)} بار
                                      </span>
                                    </div>
                                    <p className="text-[10px] text-muted truncate">{d.virtueFa}</p>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => setCreateStep(2)}
                        className="w-full py-3 rounded-2xl text-xs font-black flex items-center justify-center gap-1"
                        style={{ background: theme.primary, color: theme.bg }}
                      >
                        <span>مرحله بعد: هدف و نیت</span>
                        <ChevronLeft size={16} />
                      </button>
                    </div>
                  )}

                  {createStep === 2 && (
                    <div className="space-y-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-muted">عنوان حلقه ختم</label>
                        <input
                          type="text"
                          value={cTitle}
                          maxLength={100}
                          onChange={(e) => setCTitle(e.target.value)}
                          className="w-full rounded-2xl px-3.5 py-2.5 text-xs font-bold border outline-none"
                          style={{ background: theme.bg, borderColor: theme.border, color: theme.text }}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-muted">نیت مشترک (اختیاری)</label>
                        <input
                          type="text"
                          value={cIntention}
                          maxLength={200}
                          onChange={(e) => setCIntention(e.target.value)}
                          placeholder="مثلاً: سلامتی خانواده و شفای بیماران"
                          className="w-full rounded-2xl px-3.5 py-2.5 text-xs font-bold border outline-none"
                          style={{ background: theme.bg, borderColor: theme.border, color: theme.text }}
                        />
                        <div className="flex flex-wrap gap-1.5">
                          {QUICK_INTENTIONS.map((intent) => (
                            <button
                              key={intent}
                              type="button"
                              onClick={() => setCIntention(intent)}
                              className="px-2.5 py-1 rounded-full text-[10px] font-bold border"
                              style={{
                                background: cIntention === intent ? theme.primaryGlow : theme.bg,
                                borderColor: cIntention === intent ? theme.primary : theme.border,
                                color: cIntention === intent ? theme.primary : theme.textMuted,
                              }}
                            >
                              {intent}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-muted">
                          هدف کل ({getDefaultUnitLabel(cType)})
                        </label>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {(cType === 'salawat' || cType === 'dhikr'
                            ? [1000, 14000, 40000, 100000]
                            : [14, 40, 100, 129]
                          ).map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => setCTarget(preset)}
                              className="px-3 py-1.5 rounded-xl text-[11px] font-black border"
                              style={{
                                background: cTarget === preset ? theme.primary : theme.bg,
                                color: cTarget === preset ? theme.bg : theme.textMuted,
                                borderColor: cTarget === preset ? theme.primary : theme.border,
                              }}
                            >
                              {toFaDigits(preset.toLocaleString('en-US'))}
                            </button>
                          ))}
                          <input
                            type="number"
                            min={1}
                            max={10000000}
                            value={cTarget}
                            onChange={(e) => setCTarget(Math.max(1, Number(e.target.value) || 1))}
                            className="w-28 rounded-xl px-3 py-1.5 text-xs font-black border text-center outline-none"
                            style={{ background: theme.bg, borderColor: theme.border, color: theme.text }}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        {[
                          { id: 'free' as const, title: 'شمارش آزاد', desc: 'هرکس هرچقدر توانست ثبت کند' },
                          { id: 'assigned' as const, title: 'سهم‌بندی‌شده', desc: 'اعضا سهم مشخص برمی‌دارند' },
                        ].map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setCMode(m.id)}
                            className="rounded-2xl p-2.5 border text-right"
                            style={{
                              background: cMode === m.id ? theme.primaryGlow : theme.bg,
                              borderColor: cMode === m.id ? theme.primary : theme.border,
                            }}
                          >
                            <p className="text-xs font-black text-app">{m.title}</p>
                            <p className="text-[10px] text-muted mt-0.5">{m.desc}</p>
                          </button>
                        ))}
                      </div>

                      {cMode === 'assigned' && (
                        <div className="flex items-center justify-between gap-2 rounded-2xl p-3 border" style={{ background: theme.bg, borderColor: theme.border }}>
                          <span className="text-xs font-bold text-app">سهم اولیه خودتان ({getDefaultUnitLabel(cType)})</span>
                          <input
                            type="number"
                            min={0}
                            max={cTarget}
                            value={cOwnerShare}
                            onChange={(e) => setCOwnerShare(Math.max(0, Math.min(cTarget, Number(e.target.value) || 0)))}
                            className="w-20 rounded-xl px-2 py-1.5 text-xs font-black border text-center outline-none"
                            style={{ background: theme.surface, borderColor: theme.border, color: theme.text }}
                          />
                        </div>
                      )}

                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-muted">مهلت زمانی (اختیاری)</label>
                        <div className="grid grid-cols-4 gap-1.5">
                          {[
                            { d: 0, l: 'بدون مهلت' },
                            { d: 7, l: '۷ روزه' },
                            { d: 14, l: '۱۴ روزه' },
                            { d: 40, l: '۴۰ روزه' },
                          ].map((dl) => (
                            <button
                              key={dl.d}
                              type="button"
                              onClick={() => setCDeadlineDays(dl.d)}
                              className="py-2 rounded-xl text-[10.5px] font-black border"
                              style={{
                                background: cDeadlineDays === dl.d ? theme.accent : theme.bg,
                                color: cDeadlineDays === dl.d ? theme.bg : theme.textMuted,
                                borderColor: cDeadlineDays === dl.d ? theme.accent : theme.border,
                              }}
                            >
                              {dl.l}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setCreateStep(1)}
                          className="px-4 py-3 rounded-2xl text-xs font-black border"
                          style={{ background: theme.bg, borderColor: theme.border, color: theme.textMuted }}
                        >
                          قبلی
                        </button>
                        <button
                          type="button"
                          onClick={() => setCreateStep(3)}
                          className="flex-1 py-3 rounded-2xl text-xs font-black flex items-center justify-center gap-1"
                          style={{ background: theme.primary, color: theme.bg }}
                        >
                          <span>مرحله آخر: حریم خصوصی و تایید</span>
                          <ChevronLeft size={16} />
                        </button>
                      </div>
                    </div>
                  )}

                  {createStep === 3 && (
                    <div className="space-y-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-muted">نام شما به عنوان بانی ختم</label>
                        <input
                          type="text"
                          maxLength={40}
                          value={cOwnerName}
                          onChange={(e) => setCOwnerName(e.target.value)}
                          placeholder="مثلاً: مریم، مامان، حسین..."
                          className="w-full rounded-2xl px-3.5 py-2.5 text-xs font-bold border outline-none"
                          style={{ background: theme.bg, borderColor: theme.border, color: theme.text }}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-muted flex items-center gap-1">
                          <Shield size={12} /> نمایش عدد سهم اعضا (بدون جدول رقابت و ریا)
                        </label>
                        {[
                          { id: 'selectable' as const, title: 'انتخابی (پیشنهادی)', desc: 'هر عضو می‌تواند عدد سهم خود را مخفی یا نمایش دهد.' },
                          { id: 'private' as const, title: 'کاملاً خصوصی', desc: 'فقط مجموع کل حلقه دیده می‌شود و عدد افراد محفوظ می‌ماند.' },
                          { id: 'public' as const, title: 'نمایش داخل حلقه', desc: 'اعضای حلقه پیشرفت یکدیگر را برای همراهی می‌بینند.' },
                        ].map((pr) => (
                          <button
                            key={pr.id}
                            type="button"
                            onClick={() => setCPrivacy(pr.id)}
                            className="w-full rounded-2xl p-3 border text-right"
                            style={{
                              background: cPrivacy === pr.id ? theme.primaryGlow : theme.bg,
                              borderColor: cPrivacy === pr.id ? theme.primary : theme.border,
                            }}
                          >
                            <p className="text-xs font-black text-app">{pr.title}</p>
                            <p className="text-[10.5px] text-muted mt-0.5">{pr.desc}</p>
                          </button>
                        ))}
                      </div>

                      <div
                        className="rounded-2xl p-3.5 border space-y-1"
                        style={{ background: theme.bg, borderColor: theme.accent }}
                      >
                        <p className="text-[10.5px] font-black" style={{ color: theme.accent }}>
                          پیش‌نمایش حلقه ختم
                        </p>
                        <p className="text-xs font-black text-app">{cTitle}</p>
                        <p className="text-[11px] text-muted">
                          هدف: {toFaDigits(cTarget.toLocaleString('en-US'))} {getDefaultUnitLabel(cType)} ·{' '}
                          {cMode === 'free' ? 'شمارش آزاد' : 'سهم‌بندی‌شده'}
                        </p>
                      </div>

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setCreateStep(2)}
                          className="px-4 py-3 rounded-2xl text-xs font-black border"
                          style={{ background: theme.bg, borderColor: theme.border, color: theme.textMuted }}
                        >
                          قبلی
                        </button>
                        <button
                          type="button"
                          disabled={creating}
                          onClick={() => void handleCreateSubmit()}
                          className="flex-1 py-3 rounded-2xl text-xs font-black flex items-center justify-center gap-1.5 shadow-lg disabled:opacity-60"
                          style={{ background: theme.primary, color: theme.bg }}
                        >
                          <Sparkles size={15} />
                          <span>{creating ? 'در حال ساخت...' : 'ساخت حلقه و تولید لینک دعوت'}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </>
          )}

          {/* ===================== VIEW 3: CIRCLE DETAIL ===================== */}
          {view === 'detail' && activeCircle && (() => {
            const pct = getKhatmProgressPercent(activeCircle.currentCount, activeCircle.targetCount);
            const remaining = Math.max(0, activeCircle.targetCount - activeCircle.currentCount);
            const radius = 38;
            const circ = 2 * Math.PI * radius;
            const offset = circ * (1 - pct / 100);
            const myRemainingShare = Math.max(0, activeCircle.myAssignedCount - activeCircle.myContributedCount);
            const shareLinks = getQuickMessengerShareUrls(
              activeCircle,
              activeCircle.status === 'completed' ? 'completion' : 'invite'
            );

            return (
              <>
                {/* Hero Progress Card */}
                <div
                  className="rounded-3xl p-4 border space-y-3"
                  style={{
                    background: `radial-gradient(circle at top left, color-mix(in srgb, ${theme.primary} 18%, ${theme.bg}), ${theme.bg})`,
                    borderColor: activeCircle.status === 'completed' ? theme.accent : theme.border,
                  }}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className="px-2.5 py-0.5 rounded-full text-[10px] font-black"
                          style={{
                            background:
                              activeCircle.status === 'completed'
                                ? 'rgba(251,191,36,0.2)'
                                : activeCircle.status === 'paused'
                                ? 'rgba(248,113,113,0.18)'
                                : 'rgba(16,185,129,0.18)',
                            color:
                              activeCircle.status === 'completed'
                                ? '#FCD34D'
                                : activeCircle.status === 'paused'
                                ? '#FCA5A5'
                                : '#6EE7B7',
                          }}
                        >
                          {activeCircle.status === 'completed'
                            ? '✨ تکمیل‌شده'
                            : activeCircle.status === 'paused'
                            ? '⏸ متوقف‌شده'
                            : activeCircle.status === 'expired'
                            ? '⌛ مهلت تمام‌شده'
                            : '🌱 در حال اجرا'}
                        </span>
                        <span className="text-[10px] font-bold text-muted">
                          {activeCircle.syncMode === 'cloud' ? '● زنده ابری' : '● ذخیره محلی'}
                        </span>
                      </div>

                      <p className="text-lg font-black text-app">
                        {toFaDigits(activeCircle.currentCount.toLocaleString('en-US'))}{' '}
                        <span className="text-xs font-bold text-muted">
                          از {toFaDigits(activeCircle.targetCount.toLocaleString('en-US'))} {activeCircle.unitLabel}
                        </span>
                      </p>

                      <div className="flex items-center gap-3 text-[11px] font-bold text-muted">
                        <span>👥 {toFaDigits(activeCircle.memberCount)} همراه</span>
                        <span>⏳ {toFaDigits(remaining.toLocaleString('en-US'))} باقی‌مانده</span>
                      </div>
                    </div>

                    <div className="relative w-[86px] h-[86px] shrink-0 flex items-center justify-center">
                      <svg className="w-full h-full -rotate-90" viewBox="0 0 88 88">
                        <circle cx="44" cy="44" r={radius} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="7" />
                        <circle
                          cx="44"
                          cy="44"
                          r={radius}
                          fill="none"
                          stroke={activeCircle.status === 'completed' ? '#FBBF24' : theme.primary}
                          strokeWidth="7"
                          strokeLinecap="round"
                          strokeDasharray={circ}
                          strokeDashoffset={offset}
                        />
                      </svg>
                      <span className="absolute text-sm font-black" style={{ color: theme.accent }}>
                        {toFaDigits(pct)}٪
                      </span>
                    </div>
                  </div>

                  {activeCircle.pinnedMessage && (
                    <div
                      className="rounded-2xl px-3 py-2 text-[11px] font-bold border"
                      style={{
                        background: 'rgba(251,191,36,0.1)',
                        borderColor: 'rgba(251,191,36,0.35)',
                        color: '#FDE68A',
                      }}
                    >
                      📌 پیام بانی ختم: {activeCircle.pinnedMessage}
                    </div>
                  )}
                </div>

                {/* Sub-tabs */}
                <div
                  className="grid grid-cols-4 gap-1 p-1 rounded-2xl border"
                  style={{ background: theme.bg, borderColor: theme.border }}
                >
                  {[
                    { id: 'overview' as const, label: 'مشارکت' },
                    { id: 'members' as const, label: `اعضا (${toFaDigits(activeCircle.memberCount)})` },
                    { id: 'notes' as const, label: 'دل‌نوشته' },
                    { id: 'share' as const, label: 'دعوت' },
                  ].map((tb) => (
                    <button
                      key={tb.id}
                      type="button"
                      onClick={() => setDetailTab(tb.id)}
                      className="py-2 rounded-xl text-[10.5px] font-black transition-colors"
                      style={{
                        background: detailTab === tb.id ? theme.primary : 'transparent',
                        color: detailTab === tb.id ? theme.bg : theme.textMuted,
                      }}
                    >
                      {tb.label}
                    </button>
                  ))}
                </div>

                {/* -------- TAB: OVERVIEW / CONTRIBUTION / COMPLETION CEREMONY -------- */}
                {detailTab === 'overview' && (
                  <div className="space-y-3">
                    {activeCircle.status === 'completed' ? (
                      <div
                        className="rounded-3xl p-5 border text-center space-y-3.5"
                        style={{
                          background: `radial-gradient(circle at top, rgba(251,191,36,0.18), ${theme.bg})`,
                          borderColor: theme.accent,
                        }}
                      >
                        <Award size={36} color="#FBBF24" className="mx-auto" />
                        <div>
                          <h3 className="text-base font-black text-app">الحمدلله · ختم به سرانجام رسید</h3>
                          <p className="text-xs text-muted mt-1 leading-relaxed">
                            با همراهی {toFaDigits(activeCircle.memberCount)} نفر، مجموع{' '}
                            {toFaDigits(activeCircle.currentCount.toLocaleString('en-US'))}{' '}
                            {activeCircle.unitLabel} به نیت خیر ثبت شد. خداوند از همه عزیزان قبول فرماید 🤲
                          </p>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              void shareKhatmStoryPoster(activeCircle, 'completion').then(() =>
                                flashToast('پوستر یادگاری ۹:۱۶ آماده اشتراک‌گذاری شد ✨')
                              )
                            }
                            className="py-2.5 px-3 rounded-2xl text-[11px] font-black flex items-center justify-center gap-1.5"
                            style={{ background: theme.accent, color: theme.bg }}
                          >
                            <Image size={14} /> پوستر استوری
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void shareKhatmText(activeCircle, 'completion').then(() =>
                                flashToast('پیام تکمیل ختم آماده ارسال شد 🌱')
                              )
                            }
                            className="py-2.5 px-3 rounded-2xl text-[11px] font-black flex items-center justify-center gap-1.5"
                            style={{ background: theme.primary, color: theme.bg }}
                          >
                            <Share2 size={14} /> اشتراک نتیجه
                          </button>
                        </div>

                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={memorialInput}
                            onChange={(e) => setMemorialInput(e.target.value)}
                            placeholder="یک خط یادگاری برای آرشیو ختم بنویسید..."
                            className="flex-1 rounded-2xl px-3 py-2 text-xs border outline-none"
                            style={{ background: theme.surface, borderColor: theme.border, color: theme.text }}
                          />
                          <button
                            type="button"
                            onClick={() => void handleSendNote(memorialInput, 'memorial')}
                            className="px-3.5 py-2 rounded-2xl text-xs font-black"
                            style={{ background: theme.primary, color: theme.bg }}
                          >
                            ثبت
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={handleRestartWithSameConfig}
                          className="w-full py-2.5 rounded-2xl text-xs font-black border"
                          style={{ borderColor: theme.primary, color: theme.primary }}
                        >
                          ✨ شروع ختم جدید با همین مشخصات
                        </button>
                      </div>
                    ) : (
                      <>
                        {/* Direct Content Action: Open Surah / Dua / Live Tasbih */}
                        {(activeCircle.khatmType === 'surah' || activeCircle.khatmType === 'dua') &&
                          activeCircle.referenceId && (
                            <button
                              type="button"
                              onClick={() => setShowReaderModal(true)}
                              className="w-full py-3.5 px-4 rounded-2xl text-xs font-black flex items-center justify-center gap-2 shadow-md"
                              style={{ background: theme.accent, color: theme.bg }}
                            >
                              <BookOpen size={16} />
                              <span>
                                {activeCircle.khatmType === 'surah'
                                  ? `شروع تلاوت ${activeCircle.referenceLabel || 'سوره'} همین‌جا`
                                  : `قرائت متن ${activeCircle.referenceLabel || 'دعا'} همین‌جا`}
                              </span>
                            </button>
                          )}

                        {(activeCircle.khatmType === 'salawat' || activeCircle.khatmType === 'dhikr') && (
                          <button
                            type="button"
                            onClick={() => {
                              setTasbihSessionCount(0);
                              setShowTasbihDrawer((v) => !v);
                            }}
                            className="w-full py-3 px-4 rounded-2xl text-xs font-black flex items-center justify-between border"
                            style={{
                              background: showTasbihDrawer ? theme.primaryGlow : theme.bg,
                              borderColor: theme.primary,
                              color: theme.primary,
                            }}
                          >
                            <span>📿 تسبیح لرزشی زنده حلقه ({activeCircle.referenceLabel || 'صلوات'})</span>
                            <span className="text-[10.5px]">{showTasbihDrawer ? 'بستن' : 'باز کردن'}</span>
                          </button>
                        )}

                        {showTasbihDrawer && (
                          <div
                            className="rounded-3xl p-4 border text-center space-y-3"
                            style={{ background: theme.bg, borderColor: theme.primary }}
                          >
                            <p className="text-xs font-bold leading-relaxed text-app">
                              {activeCircle.referenceLabel || 'اللَّهُمَّ صَلِّ عَلَىٰ مُحَمَّدٍ وَآلِ مُحَمَّدٍ وَعَجِّلْ فَرَجَهُمْ'}
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                setTasbihSessionCount((n) => n + 1);
                                triggerHaptic((tasbihSessionCount + 1) % 33 === 0 ? 'milestone' : 'bead');
                              }}
                              className="w-28 h-28 mx-auto rounded-full border-4 flex flex-col items-center justify-center shadow-xl active:scale-95 transition-transform"
                              style={{
                                background: `radial-gradient(circle, ${theme.primaryGlow}, ${theme.surface})`,
                                borderColor: theme.primary,
                              }}
                            >
                              <span className="text-3xl font-black" style={{ color: theme.accent }}>
                                {toFaDigits(tasbihSessionCount)}
                              </span>
                              <span className="text-[10px] font-bold text-muted">لمس برای شمارش</span>
                            </button>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => setTasbihSessionCount(0)}
                                className="px-3.5 py-2.5 rounded-xl text-xs font-bold border"
                                style={{ borderColor: theme.border, color: theme.textMuted }}
                              >
                                صفر
                              </button>
                              <button
                                type="button"
                                disabled={tasbihSessionCount <= 0 || submittingContrib}
                                onClick={async () => {
                                  const amt = tasbihSessionCount;
                                  setTasbihSessionCount(0);
                                  setShowTasbihDrawer(false);
                                  await handleRecordContribution(amt);
                                }}
                                className="flex-1 py-2.5 rounded-xl text-xs font-black disabled:opacity-50"
                                style={{ background: theme.primary, color: theme.bg }}
                              >
                                ثبت {toFaDigits(tasbihSessionCount)} {activeCircle.unitLabel} در حلقه
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Quick Contribution Buttons */}
                        <div
                          className="rounded-3xl p-4 border space-y-3"
                          style={{ background: theme.bg, borderColor: theme.border }}
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-black text-app">ثبت سریع سهم من</span>
                            <span className="font-bold" style={{ color: theme.accent }}>
                              مشارکت من: {toFaDigits(activeCircle.myContributedCount.toLocaleString('en-US'))}{' '}
                              {activeCircle.unitLabel}
                            </span>
                          </div>

                          <div className="grid grid-cols-3 gap-2">
                            {(activeCircle.khatmType === 'salawat' || activeCircle.khatmType === 'dhikr'
                              ? [1, 33, 100]
                              : [1, 3, 5]
                            ).map((n) => (
                              <button
                                key={n}
                                type="button"
                                disabled={submittingContrib || activeCircle.status !== 'active'}
                                onClick={() => void handleRecordContribution(n)}
                                className="py-3 rounded-2xl text-xs font-black border transition-transform active:scale-95 disabled:opacity-50"
                                style={{
                                  background: theme.surface,
                                  borderColor: theme.primary,
                                  color: theme.primary,
                                }}
                              >
                                +{toFaDigits(n)} {activeCircle.unitLabel}
                              </button>
                            ))}
                          </div>

                          <div className="flex gap-2">
                            <input
                              type="number"
                              min={1}
                              max={1000000}
                              value={customAmount}
                              onChange={(e) => setCustomAmount(e.target.value)}
                              placeholder={`تعداد دلخواه (${activeCircle.unitLabel})...`}
                              className="flex-1 rounded-2xl px-3.5 py-2.5 text-xs font-bold border outline-none"
                              style={{ background: theme.surface, borderColor: theme.border, color: theme.text }}
                            />
                            <button
                              type="button"
                              disabled={submittingContrib || activeCircle.status !== 'active'}
                              onClick={() => {
                                const val = Math.floor(Number(customAmount));
                                if (!val || val <= 0) return;
                                setCustomAmount('');
                                void handleRecordContribution(val);
                              }}
                              className="px-4 py-2.5 rounded-2xl text-xs font-black disabled:opacity-50"
                              style={{ background: theme.primary, color: theme.bg }}
                            >
                              ثبت
                            </button>
                          </div>

                          {/* واگذاری محترمانه سهم در ختم‌های سهم‌بندی‌شده */}
                          {activeCircle.participationMode === 'assigned' && myRemainingShare > 0 && (
                            <div
                              className="rounded-2xl p-3 border flex items-center justify-between gap-2"
                              style={{ background: theme.surface, borderColor: theme.border }}
                            >
                              <div className="min-w-0">
                                <p className="text-[11px] font-black text-app">
                                  سهم تعهدشده شما: {toFaDigits(activeCircle.myAssignedCount)} · باقی‌مانده:{' '}
                                  {toFaDigits(myRemainingShare)}
                                </p>
                                <p className="text-[10px] text-muted mt-0.5">
                                  اگر فرصت نداشتید، بدون هیچ نگرانی باقی‌مانده را به حلقه بسپارید.
                                </p>
                              </div>
                              <button
                                type="button"
                                disabled={busyAction}
                                onClick={() => void handleReleaseShare()}
                                className="shrink-0 px-2.5 py-1.5 rounded-xl text-[10.5px] font-black border"
                                style={{ borderColor: theme.accent, color: theme.accent }}
                              >
                                واگذاری به حلقه
                              </button>
                            </div>
                          )}
                        </div>

                        {/* 3-Second Undo Snackbar */}
                        {undoEntry && (
                          <div
                            className="rounded-2xl px-3.5 py-2.5 border flex items-center justify-between gap-2"
                            style={{
                              background: 'rgba(15, 23, 42, 0.92)',
                              borderColor: theme.accent,
                            }}
                          >
                            <span className="text-[11px] font-bold text-white">
                              +{toFaDigits(undoEntry.amount)} {undoEntry.unitLabel} ثبت شد
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleUndo()}
                              className="px-3 py-1 rounded-xl text-[11px] font-black inline-flex items-center gap-1"
                              style={{ background: theme.accent, color: '#041311' }}
                            >
                              <Undo2 size={12} /> بازگشت (Undo)
                            </button>
                          </div>
                        )}

                        {/* Smart Guest-to-Account Conversion Hook (After First Contribution) */}
                        {showGuestAuthNudge && !user && onOpenAuth && (
                          <div
                            className="rounded-2xl p-3.5 border space-y-2"
                            style={{
                              background: 'rgba(16, 185, 129, 0.12)',
                              borderColor: theme.primary,
                            }}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-xs font-black text-emerald-200">
                                ✨ قبول حق! سهم شما ثبت شد
                              </p>
                              <button
                                type="button"
                                onClick={() => setShowGuestAuthNudge(false)}
                                className="text-muted"
                              >
                                <X size={14} />
                              </button>
                            </div>
                            <p className="text-[11px] text-muted leading-relaxed">
                              برای حفظ همیشگی سوابق ختم، دریافت اعلان تکمیل حلقه و ساخت ختم‌های خانوادگی بعدی، در ۱۰ ثانیه حساب وقت سحر بسازید (سهم فعلی شما خودکار منتقل می‌شود).
                            </p>
                            <button
                              type="button"
                              onClick={() => onOpenAuth('signup')}
                              className="w-full py-2.5 rounded-xl text-xs font-black"
                              style={{ background: theme.primary, color: theme.bg }}
                            >
                              ذخیره همیشگی با ساخت حساب وقت سحر
                            </button>
                          </div>
                        )}

                        {/* Owner Controls */}
                        {activeCircle.isOwner && (
                          <div
                            className="rounded-2xl p-3 border flex items-center justify-between gap-2 flex-wrap"
                            style={{ background: theme.bg, borderColor: theme.border }}
                          >
                            <span className="text-[10.5px] font-black text-muted">مدیریت بانی ختم:</span>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <button
                                type="button"
                                onClick={() =>
                                  void updateKhatmStatus(
                                    activeCircle.id,
                                    activeCircle.status === 'paused' ? 'active' : 'paused',
                                    { userId: user?.id, syncMode: activeCircle.syncMode }
                                  ).then((u) => {
                                    setActiveCircle(u);
                                    flashToast(u.status === 'paused' ? 'ختم موقتاً متوقف شد.' : 'ختم دوباره فعال شد.');
                                  })
                                }
                                className="px-2.5 py-1.5 rounded-xl text-[10.5px] font-black border inline-flex items-center gap-1"
                                style={{ borderColor: theme.border, color: theme.text }}
                              >
                                {activeCircle.status === 'paused' ? <Play size={11} /> : <Pause size={11} />}
                                {activeCircle.status === 'paused' ? 'ادامه' : 'توقف'}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void updateKhatmStatus(activeCircle.id, 'active', {
                                    endsAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
                                    userId: user?.id,
                                    syncMode: activeCircle.syncMode,
                                  }).then((u) => {
                                    setActiveCircle(u);
                                    flashToast('مهلت ختم ۷ روز تمدید شد.');
                                  })
                                }
                                className="px-2.5 py-1.5 rounded-xl text-[10.5px] font-black border inline-flex items-center gap-1"
                                style={{ borderColor: theme.border, color: theme.text }}
                              >
                                <Clock size={11} /> تمدید ۷ روز
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void rotateKhatmInviteCode(activeCircle.id, {
                                    userId: user?.id,
                                    syncMode: activeCircle.syncMode,
                                  }).then((u) => {
                                    setActiveCircle(u);
                                    flashToast('لینک دعوت قبلی لغو و لینک جدید ساخته شد.');
                                  })
                                }
                                className="px-2.5 py-1.5 rounded-xl text-[10.5px] font-black border inline-flex items-center gap-1"
                                style={{ borderColor: theme.border, color: theme.accent }}
                              >
                                <RefreshCw size={11} /> لینک جدید
                              </button>
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

                {/* -------- TAB: MEMBERS (PRIVACY-RESPECTING, NO LEADERBOARD) -------- */}
                {detailTab === 'members' && (
                  <div className="space-y-2">
                    <p className="text-[11px] text-muted px-1">
                      همراهان حلقه بدون رتبه‌بندی و رقابت (بر اساس تنظیمات حریم خصوصی بانی و هر عضو):
                    </p>
                    {activeCircle.members.map((m) => (
                      <div
                        key={m.id}
                        className="rounded-2xl p-3 border flex items-center justify-between gap-2"
                        style={{
                          background: m.isMe ? theme.primaryGlow : theme.bg,
                          borderColor: m.isMe ? theme.primary : theme.border,
                        }}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <NoorAvatarBadge avatarId={m.isMe ? getSavedAvatarId() : m.avatarId} displayName={m.displayName} size="sm" />
                          <div className="min-w-0">
                            <p className="text-xs font-black text-app truncate">
                              {m.displayName} {m.isMe ? '(شما)' : ''}{' '}
                              {m.role === 'owner' ? '· بانی' : ''}
                            </p>
                            {activeCircle.participationMode === 'assigned' && m.assignedCount > 0 && (
                              <p className="text-[10px] text-muted">
                                سهم تعهدشده: {toFaDigits(m.assignedCount)} {activeCircle.unitLabel}
                              </p>
                            )}
                          </div>
                        </div>

                        <span className="text-xs font-black shrink-0" style={{ color: m.contributedCount === null ? theme.textMuted : theme.accent }}>
                          {m.contributedCount === null
                            ? 'همراه در نیت (محفوظ)'
                            : `${toFaDigits(m.contributedCount.toLocaleString('en-US'))} ${activeCircle.unitLabel}`}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* -------- TAB: NOTES & QUICK ENCOURAGEMENT -------- */}
                {detailTab === 'notes' && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_ENCOURAGEMENT_MESSAGES.map((msg) => (
                        <button
                          key={msg}
                          type="button"
                          disabled={busyAction}
                          onClick={() => void handleSendNote(msg, 'quick')}
                          className="px-3 py-1.5 rounded-full text-[11px] font-bold border transition-transform active:scale-95"
                          style={{ background: theme.bg, borderColor: theme.border, color: theme.text }}
                        >
                          {msg}
                        </button>
                      ))}
                    </div>

                    <div className="space-y-2">
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={noteInput}
                          maxLength={220}
                          onChange={(e) => setNoteInput(e.target.value)}
                          placeholder="دل‌نوشته یا دعای کوتاه برای خانواده..."
                          className="flex-1 rounded-2xl px-3.5 py-2.5 text-xs border outline-none"
                          style={{ background: theme.bg, borderColor: theme.border, color: theme.text }}
                        />
                        <button
                          type="button"
                          disabled={busyAction || !noteInput.trim()}
                          onClick={() => void handleSendNote(noteInput, noteAsOwnerPin ? 'owner' : 'quick')}
                          className="px-4 py-2.5 rounded-2xl text-xs font-black inline-flex items-center gap-1 disabled:opacity-50"
                          style={{ background: theme.primary, color: theme.bg }}
                        >
                          <Send size={13} />
                        </button>
                      </div>
                      {activeCircle.isOwner && (
                        <button
                          type="button"
                          onClick={() => setNoteAsOwnerPin((v) => !v)}
                          className="text-[10.5px] font-bold flex items-center gap-1.5"
                          style={{ color: noteAsOwnerPin ? theme.accent : theme.textMuted }}
                        >
                          <Check size={12} /> سنجاق شدن این پیام به عنوان اطلاعیه بالای حلقه
                        </button>
                      )}
                    </div>

                    <div className="space-y-2 max-h-56 overflow-y-auto pr-0.5">
                      {activeCircle.notes.map((n) => (
                        <div
                          key={n.id}
                          className="rounded-2xl p-3 border space-y-1"
                          style={{
                            background:
                              n.noteType === 'milestone'
                                ? 'rgba(251,191,36,0.1)'
                                : theme.bg,
                            borderColor:
                              n.noteType === 'milestone' ? 'rgba(251,191,36,0.35)' : theme.border,
                          }}
                        >
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="font-black" style={{ color: theme.primary }}>
                              {n.authorName}
                            </span>
                            <span className="text-muted">
                              {n.noteType === 'milestone'
                                ? 'نقطه عطف'
                                : n.noteType === 'memorial'
                                ? 'یادگاری'
                                : n.noteType === 'owner'
                                ? 'اطلاعیه بانی'
                                : ''}
                            </span>
                          </div>
                          <p className="text-xs text-app leading-relaxed">{n.body}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* -------- TAB: UNIVERSAL SHARE (EITAA, BALE, TELEGRAM, WHATSAPP, SMS & STORY) -------- */}
                {detailTab === 'share' && (
                  <div className="space-y-3">
                    <div
                      className="rounded-2xl p-3.5 border space-y-2"
                      style={{ background: theme.bg, borderColor: theme.border }}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-muted">کد دعوت اختصاصی:</span>
                        <span className="font-black tracking-wider text-sm" style={{ color: theme.accent }} dir="ltr">
                          {activeCircle.inviteCode}
                        </span>
                      </div>
                      <p className="text-[10.5px] text-muted truncate" dir="ltr">
                        {buildKhatmInviteUrl(activeCircle.inviteCode)}
                      </p>
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            void shareKhatmText(
                              activeCircle,
                              activeCircle.status === 'completed' ? 'completion' : 'invite'
                            ).then((res) =>
                              flashToast(res === 'copied' ? 'متن دعوت کپی شد!' : 'پنجره اشتراک‌گذاری باز شد 🌱')
                            )
                          }
                          className="py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5"
                          style={{ background: theme.primary, color: theme.bg }}
                        >
                          <Share2 size={14} /> اشتراک همه‌کاره
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void copyToClipboardSafe(shareLinks.shareText).then(() =>
                              flashToast('متن و لینک دعوت در حافظه کپی شد ✓')
                            )
                          }
                          className="py-2.5 rounded-xl text-xs font-black border flex items-center justify-center gap-1.5"
                          style={{ borderColor: theme.border, color: theme.text }}
                        >
                          <Copy size={14} /> کپی لینک و متن
                        </button>
                      </div>
                    </div>

                    {/* پوستر استوری ۹:۱۶ */}
                    <button
                      type="button"
                      onClick={() =>
                        void shareKhatmStoryPoster(
                          activeCircle,
                          activeCircle.status === 'completed' ? 'completion' : 'invite'
                        ).then(() => flashToast('پوستر استوری ۹:۱۶ آماده اشتراک شد ✨'))
                      }
                      className="w-full py-3.5 px-4 rounded-2xl text-xs font-black flex items-center justify-center gap-2 shadow-md"
                      style={{ background: theme.accent, color: theme.bg }}
                    >
                      <Image size={16} />
                      <span>ساخت و اشتراک پوستر استوری (اینستاگرام، ایتا، تلگرام)</span>
                    </button>

                    {/* دکمه‌های سریع پیام‌رسان‌های داخلی و خارجی + پیامک */}
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold text-muted px-1">ارسال سریع در پیام‌رسان‌ها و پیامک:</p>
                      <div className="grid grid-cols-3 gap-2">
                        {[
                          { label: 'ایتا', href: shareLinks.eitaa },
                          { label: 'بله', href: shareLinks.bale },
                          { label: 'تلگرام', href: shareLinks.telegram },
                          { label: 'واتساپ', href: shareLinks.whatsapp },
                          { label: 'پیامک (SMS)', href: shareLinks.sms },
                        ].map((m) => (
                          <a
                            key={m.label}
                            href={m.href}
                            target={m.href.startsWith('sms:') ? undefined : '_blank'}
                            rel="noopener noreferrer"
                            className="py-2.5 px-2 rounded-2xl border text-[11px] font-black flex items-center justify-center gap-1"
                            style={{ background: theme.bg, borderColor: theme.border, color: theme.text }}
                          >
                            {m.href.startsWith('sms:') ? <MessageSquare size={12} /> : <ExternalLink size={12} />}
                            <span>{m.label}</span>
                          </a>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </>
            );
          })()}
        </div>
      </div>

      {/* Direct Quran / Dua Reader Modal wired to Khatm completion */}
      {showReaderModal && activeCircle && (
        <Suspense fallback={null}>
          <QuranAndMuhasabaModal
            initialMode={activeCircle.khatmType === 'dua' ? 'duas' : 'quran'}
            initialSurahNumber={
              activeCircle.khatmType === 'surah' && activeCircle.referenceId
                ? Number(activeCircle.referenceId)
                : undefined
            }
            initialDuaId={
              activeCircle.khatmType === 'dua' && activeCircle.referenceId
                ? activeCircle.referenceId
                : undefined
            }
            khatmCompleteLabel={`قرائت تمام شد · ثبت ۱ ${activeCircle.unitLabel} در حلقه`}
            onCompleteForKhatm={() => {
              void handleRecordContribution(1);
            }}
            onClose={() => setShowReaderModal(false)}
          />
        </Suspense>
      )}

      {showPaywall && quota && (
        <KhatmPlusPaywallModal quota={quota} onClose={() => setShowPaywall(false)} />
      )}

      {/* Manual Invite Code Join Gate */}
      {pendingJoinCode && (
        <KhatmWebJoinGate
          inviteCode={pendingJoinCode}
          onClose={() => setPendingJoinCode(null)}
          onOpenAuth={onOpenAuth}
          onJoined={(joined) => {
            setPendingJoinCode(null);
            setJoinCodeInput('');
            setActiveCircle(joined);
            setDetailTab('overview');
            setView('detail');
            void refreshCircles();
          }}
        />
      )}
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
}

export default KhatmHubModal;