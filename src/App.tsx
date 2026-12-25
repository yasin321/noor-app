import { loadTawashihConfig, syncAllTawashihNativeAlarms } from '@/lib/tawashihStore';
import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { AuthProvider, useAuth } from '@/hooks/useAuth';
import { ThemeProvider } from '@/hooks/useTheme';
import { LanguageProvider, useI18n } from '@/i18n';
const AuthScreen = lazy(() => import('@/components/AuthScreen').then((m) => ({ default: m.AuthScreen })));
import { BottomNav, type Tab } from '@/components/BottomNav';
import { GlobalPlaylistMiniPlayer } from '@/components/GlobalPlaylistMiniPlayer';
import { HomeScreen } from '@/components/HomeScreen';
const TasbihCounter = lazy(() => import('@/components/TasbihCounter').then((m) => ({ default: m.TasbihCounter })));
const LibraryScreen = lazy(() => import('@/components/LibraryScreen').then((m) => ({ default: m.LibraryScreen })));
const RemindersScreen = lazy(() => import('@/components/RemindersScreen').then((m) => ({ default: m.RemindersScreen })));
const SettingsScreen = lazy(() => import('@/components/SettingsScreen').then((m) => ({ default: m.SettingsScreen })));
const KhatmWebJoinGate = lazy(() => import('@/components/KhatmWebJoinGate').then((m) => ({ default: m.KhatmWebJoinGate })));
const KhatmHubModal = lazy(() => import('@/components/KhatmHubModal').then((m) => ({ default: m.KhatmHubModal })));
import { NotificationPermissionModal } from '@/components/NotificationPermissionModal';
const AppTutorialModal = lazy(() => import('@/components/AppTutorialModal').then((m) => ({ default: m.AppTutorialModal })));
import { rescheduleAll, purgeLegacyPrePostAdhanReminders } from '@/lib/reminderService';
import { syncAllSurahNativeAlarms } from '@/lib/surahAlarmService';
import { runGlobalSync } from '@/lib/globalSyncService';
import { runFullUserCloudSync, installAutoCloudSync } from '@/lib/cloudSyncService';
import { GlobalUpdateBanner } from '@/components/GlobalUpdateBanner';
import { WhatsNewModal, shouldShowWhatsNewAfterUpdate, markWhatsNewVersionSeen } from '@/components/WhatsNewModal';
import { LiveNotificationPopup, BirthdayCelebrationModal } from '@/components/InboxAndBirthdayModal';
import {
  fetchInboxMessages,
  subscribeLiveInbox,
  shouldShowBirthdayPopupToday,
  type InboxMessage,
} from '@/lib/inboxService';
import { logEvent } from '@/lib/logger';
import { Capacitor } from '@capacitor/core';
import { useBackHandler } from '@/lib/backNavigation';
import { claimGuestKhatmsForUser, type KhatmCircleSnapshot } from '@/lib/khatmService';
import { extractKhatmCodeFromUrl } from '@/lib/khatmShareService';

export function getGuestNotifEnabled(): boolean {
  try {
    const val = localStorage.getItem('noor_guest_notif_enabled');
    return val === null ? true : val === 'true';
  } catch {
    return true;
  }
}

function AppContent() {
  const { user, profile, loading } = useAuth();
  const { isRtl } = useI18n();
  const [tab, setTab] = useState<Tab>('home');
  const [navigationDirection, setNavigationDirection] = useState<'forward' | 'backward'>('forward');
  const [showAuth, setShowAuth] = useState(false);
  const [authInitialMode, setAuthInitialMode] = useState<'signin' | 'signup'>('signin');
  const [authContextBanner, setAuthContextBanner] = useState<string | null>(null);
  const openAuthWithContext = (mode: 'signin' | 'signup' = 'signin', banner?: string) => {
    setAuthInitialMode(mode);
    setAuthContextBanner(banner ?? null);
    setShowAuth(true);
  };
  const [deepLinkKhatmCode, setDeepLinkKhatmCode] = useState<string | null>(() => {
    try {
      const w = window as unknown as { __noorPendingKhatmCode?: string };
      const fromUrl = extractKhatmCodeFromUrl();
      const fromNative = w.__noorPendingKhatmCode ? String(w.__noorPendingKhatmCode).toUpperCase() : null;
      const fromSession = sessionStorage.getItem('noor_pending_khatm_code_v1');
      const resolved = fromUrl || fromNative || (fromSession ? fromSession.trim().toUpperCase() : null);
      if (resolved) {
        sessionStorage.setItem('noor_pending_khatm_code_v1', resolved);
      }
      return resolved;
    } catch {
      return null;
    }
  });
  const [deepLinkCircle, setDeepLinkCircle] = useState<KhatmCircleSnapshot | null>(null);
  const FIRST_RUN_TUTORIAL_KEY = 'noor_tutorial_seen_v1';
  const [showFirstTimeGuide, setShowFirstTimeGuide] = useState<boolean>(() => {
    try {
      return localStorage.getItem(FIRST_RUN_TUTORIAL_KEY) !== '1' && localStorage.getItem(FIRST_RUN_TUTORIAL_KEY) !== 'true';
    } catch {
      return false;
    }
  });
  const [showWhatsNew, setShowWhatsNew] = useState<boolean>(() => shouldShowWhatsNewAfterUpdate());
  const dismissFirstTimeGuide = () => {
    try {
      localStorage.setItem(FIRST_RUN_TUTORIAL_KEY, '1');
    } catch {}
    markWhatsNewVersionSeen();
    setShowWhatsNew(false);
    setShowFirstTimeGuide(false);
  };
  const [livePopupMsg, setLivePopupMsg] = useState<InboxMessage | null>(null);
  const [showBirthdayModal, setShowBirthdayModal] = useState<boolean>(false);

  const touchStartRef = useRef<{ x: number; y: number; id: number; multi: boolean } | null>(null);
  const tabOrder: Tab[] = ['tasbih', 'library', 'home', 'reminders', 'settings'];

  // به محض اینکه دیتای اولیه برنامه آماده شد، صفحه گرافیکی آغازین (در index.html) را به نرمی کنار بزن
  useEffect(() => {
    if (!loading) {
      const timer = setTimeout(() => {
        const bootSplash = document.getElementById('noor-instant-boot-splash');
        if (bootSplash) {
          bootSplash.classList.add('splash-hidden');
          setTimeout(() => bootSplash.remove(), 500);
        }
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [loading]);

  const navigateTo = (nextTab: Tab) => {
    if (nextTab === tab) return;
    setNavigationDirection(tabOrder.indexOf(nextTab) >= tabOrder.indexOf(tab) ? 'forward' : 'backward');
    setTab(nextTab);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    // اگر بیش از یک انگشت روی صفحه باشد یا روی بخش ذکرشمار/عناصر قفل‌شده باشیم، سوایپ تعویض تب را کاملاً غیرفعال کن
    if (e.touches.length > 1) {
      touchStartRef.current = null;
      return;
    }
    const target = e.target as HTMLElement | null;
    if (target) {
      if (target.closest('input, select, textarea, [data-no-swipe="true"], [role="dialog"], .fixed.inset-0')) {
        touchStartRef.current = null;
        return;
      }
      // اگر لمس داخل هر لیست یا نوار اسکرول‌شونده افقی شروع شده باشد، سوایپ تعویض تب غیرفعال شود
      let node: HTMLElement | null = target;
      while (node && node !== e.currentTarget) {
        if (node.scrollWidth > node.clientWidth + 4) {
          const ovx = window.getComputedStyle(node).overflowX;
          if (ovx === 'auto' || ovx === 'scroll') {
            touchStartRef.current = null;
            return;
          }
        }
        node = node.parentElement;
      }
    }
    const t = e.touches[0];
    if (!t) return;
    if (typeof window !== 'undefined' && (t.clientX < 28 || t.clientX > window.innerWidth - 28)) {
      touchStartRef.current = null;
      return;
    }
    touchStartRef.current = { x: t.clientX, y: t.clientY, id: t.identifier, multi: false };
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length > 1 && touchStartRef.current) {
      touchStartRef.current.multi = true;
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartRef.current) return;
    const start = touchStartRef.current;
    // اگر در طول لمس بیش از یک انگشت درگیر بوده یا هنوز انگشت دیگری روی صفحه است، صفحه عوض نشود
    if (start.multi || e.touches.length > 0 || e.changedTouches.length > 1) {
      touchStartRef.current = null;
      return;
    }
    const t = Array.from(e.changedTouches).find((ct) => ct.identifier === start.id);
    touchStartRef.current = null;
    if (!t) return;

    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;

    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.45) {
      const currentIndex = tabOrder.indexOf(tab);
      if (currentIndex === -1) return;
      const moveNext = isRtl ? dx > 0 : dx < 0;
      if (moveNext && currentIndex < tabOrder.length - 1) {
        navigateTo(tabOrder[currentIndex + 1]);
      } else if (!moveNext && currentIndex > 0) {
        navigateTo(tabOrder[currentIndex - 1]);
      }
    }
  };

  const notifEnabled = profile?.notif_enabled ?? getGuestNotifEnabled();

  useEffect(() => {
    if (!loading && Capacitor.isNativePlatform()) {
      logEvent('info', 'AppStartup', 'شروع زمان‌بندی مجدد یادآوری‌ها در بدو ورود', {
        notifEnabled,
        userId: user?.id ?? 'guest',
      });
      void purgeLegacyPrePostAdhanReminders().then(async () => {
        void syncAllTawashihNativeAlarms(loadTawashihConfig());
        void syncAllSurahNativeAlarms();
      });
      void rescheduleAll(notifEnabled).then((res) => {
        logEvent('info', 'AppStartup', 'نتیجه زمان‌بندی مجدد در بدو ورود', res);
      });
    }
  }, [loading, user?.id, notifEnabled]);

  // باززمان‌بندی کامل تمام لایه‌های اذان/قبل و بعد/سوره/رجب هنگام تغییر شهر، روش محاسبه یا بازگشت از پس‌زمینه
  useEffect(() => {
    if (loading || !Capacitor.isNativePlatform()) return;
    let debounceTimer: number | null = null;
    let lastResumeSyncAt = Date.now();

    const triggerFullPipelineSync = () => {
      if (debounceTimer !== null) window.clearTimeout(debounceTimer);
      debounceTimer = window.setTimeout(() => {
        void syncAllTawashihNativeAlarms(loadTawashihConfig());
        void syncAllSurahNativeAlarms();
        void rescheduleAll(notifEnabled);
      }, 450);
    };

    const onVisibility = () => {
      if (document.hidden) return;
      const nowMs = Date.now();
      if (nowMs - lastResumeSyncAt < 15 * 60 * 1000) return;
      lastResumeSyncAt = nowMs;
      triggerFullPipelineSync();
    };

    window.addEventListener('noor-city-changed', triggerFullPipelineSync);
    window.addEventListener('noor-calc-method-changed', triggerFullPipelineSync);
    window.addEventListener('noor-adhan-config-changed', triggerFullPipelineSync);
    window.addEventListener('noor-hijri-offset-changed', triggerFullPipelineSync);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      if (debounceTimer !== null) window.clearTimeout(debounceTimer);
      window.removeEventListener('noor-city-changed', triggerFullPipelineSync);
      window.removeEventListener('noor-calc-method-changed', triggerFullPipelineSync);
      window.removeEventListener('noor-adhan-config-changed', triggerFullPipelineSync);
      window.removeEventListener('noor-hijri-offset-changed', triggerFullPipelineSync);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [loading, notifEnabled]);

  // همگام‌سازی غیربلاکه و سبک با سرور (سینک گلوبال محتوا/نسخه + بکاپ ابری کاربر)
  useEffect(() => {
    if (loading) return;
    const timer = window.setTimeout(() => {
      void runGlobalSync();
      if (user?.id) {
        void runFullUserCloudSync(user.id);
      }
    }, 900);
    return () => window.clearTimeout(timer);
  }, [loading, user?.id]);

  // سینک خودکار استاندارد (Debounce 8s + پس‌زمینه + بازگشت اینترنت) + ادغام خودکار سابقه ختم مهمان
  useEffect(() => {
    if (loading || !user?.id) return;
    setShowAuth(false);
    setAuthContextBanner(null);
    try {
      const pending = sessionStorage.getItem('noor_pending_khatm_code_v1');
      if (pending && pending.trim()) {
        setDeepLinkKhatmCode((cur) => cur || pending.trim().toUpperCase());
      }
    } catch {}
    void claimGuestKhatmsForUser(user.id);
    return installAutoCloudSync(user.id);
  }, [loading, user?.id]);

  // دریافت دیپ‌لینک زنده حلقه ختم از اندروید و پاک‌سازی پارامتر URL مرورگر
  useEffect(() => {
    try {
      const w = window as unknown as { __noorPendingKhatmCode?: string };
      if (w.__noorPendingKhatmCode) {
        const code = String(w.__noorPendingKhatmCode).toUpperCase();
        delete w.__noorPendingKhatmCode;
        setDeepLinkKhatmCode(code);
      }
      if (typeof window !== 'undefined' && window.location.search.includes('khatm=')) {
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete('khatm');
        window.history.replaceState({}, '', cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
      }
    } catch {}

    const onNativeDeepLink = (ev: Event) => {
      const detail = (ev as CustomEvent<string>).detail;
      if (typeof detail === 'string' && detail.trim()) {
        const clean = detail.trim().toUpperCase();
        try { sessionStorage.setItem('noor_pending_khatm_code_v1', clean); } catch {}
        setDeepLinkKhatmCode(clean);
      }
    };
    window.addEventListener('noor-khatm-deeplink', onNativeDeepLink);
    return () => window.removeEventListener('noor-khatm-deeplink', onNativeDeepLink);
  }, []);

  useEffect(() => {
    if (loading) return;
    const timer = window.setTimeout(() => {
      void fetchInboxMessages(profile?.display_name).then((res) => {
        if (res.pendingPopup) setLivePopupMsg(res.pendingPopup);
      });
      if (shouldShowBirthdayPopupToday()) {
        setShowBirthdayModal(true);
      }
    }, 1100);
    return () => window.clearTimeout(timer);
  }, [loading, profile?.display_name]);

  useEffect(() => {
    const unsub = subscribeLiveInbox((msg) => {
      if (msg.show_popup) setLivePopupMsg(msg);
    });
    return unsub;
  }, []);

  useBackHandler(tab !== 'home', () => navigateTo('home'));
  useBackHandler(showFirstTimeGuide, dismissFirstTimeGuide);
  useBackHandler(Boolean(livePopupMsg), () => setLivePopupMsg(null));
  useBackHandler(showBirthdayModal, () => setShowBirthdayModal(false));
  useBackHandler(showAuth && !user, () => setShowAuth(false));

  if (showAuth && !user) {
    return (
      <Suspense fallback={<div className="min-h-screen" style={{ background: 'var(--bg)' }} />}>
        <div className="min-h-screen flex flex-col" style={{ background: 'var(--bg)' }}>
          {authContextBanner && (
            <div
              className="mx-4 mt-3 rounded-2xl px-3.5 py-2.5 border text-xs font-bold text-center leading-relaxed"
              dir="rtl"
              style={{
                background: 'rgba(16, 185, 129, 0.14)',
                borderColor: 'rgba(52, 211, 153, 0.45)',
                color: '#A7F3D0',
              }}
            >
              {authContextBanner}
            </div>
          )}
          <div className="flex-1">
            <AuthScreen
              initialMode={authInitialMode}
              onBack={() => {
                setShowAuth(false);
                setAuthContextBanner(null);
              }}
            />
          </div>
        </div>
      </Suspense>
    );
  }

  return (
    <div
      className="min-h-screen"
      style={{ background: 'var(--bg)', color: 'var(--text)' }}
      onTouchStartCapture={handleTouchStart}
      onTouchMoveCapture={handleTouchMove}
      onTouchEndCapture={handleTouchEnd}
    >
      {showFirstTimeGuide && !deepLinkKhatmCode && !deepLinkCircle && <Suspense fallback={null}><AppTutorialModal onClose={dismissFirstTimeGuide} /></Suspense>}
      {!showFirstTimeGuide && showWhatsNew && !deepLinkKhatmCode && !deepLinkCircle && <WhatsNewModal onClose={() => setShowWhatsNew(false)} />}
      {!showFirstTimeGuide && !showWhatsNew && <NotificationPermissionModal />}
      <GlobalUpdateBanner />
      {livePopupMsg && (
        <LiveNotificationPopup
          message={livePopupMsg}
          onClose={() => setLivePopupMsg(null)}
          onNavigate={navigateTo}
        />
      )}
      {showBirthdayModal && (
        <BirthdayCelebrationModal
          displayName={profile?.display_name}
          onClose={() => setShowBirthdayModal(false)}
        />
      )}
      <main key={tab} className={`page-transition page-transition-${navigationDirection}`} aria-live="polite">
        <Suspense
          fallback={
            <div className="min-h-[60vh] flex items-center justify-center">
              <div className="w-7 h-7 rounded-full border-2 border-emerald-400/30 border-t-emerald-400 animate-spin" />
            </div>
          }
        >
          {tab === 'home' && <HomeScreen onNavigate={navigateTo} onOpenAuth={openAuthWithContext} />}
          {tab === 'tasbih' && <TasbihCounter onNavigate={navigateTo} />}
          {tab === 'library' && <LibraryScreen onNavigate={navigateTo} />}
          {tab === 'reminders' && <RemindersScreen onOpenAuth={openAuthWithContext} />}
          {tab === 'settings' && <SettingsScreen onExitGuest={() => setShowAuth(true)} />}
        </Suspense>
      </main>
      {deepLinkKhatmCode && (
        <Suspense fallback={null}>
          <KhatmWebJoinGate
            inviteCode={deepLinkKhatmCode}
            onClose={() => setDeepLinkKhatmCode(null)}
            onOpenAuth={openAuthWithContext}
            onJoined={(joined) => {
              setDeepLinkKhatmCode(null);
              setDeepLinkCircle(joined);
            }}
          />
        </Suspense>
      )}
      {deepLinkCircle && (
        <Suspense fallback={null}>
          <KhatmHubModal
            initialView="detail"
            initialCircle={deepLinkCircle}
            onClose={() => setDeepLinkCircle(null)}
            onOpenAuth={openAuthWithContext}
          />
        </Suspense>
      )}
      <GlobalPlaylistMiniPlayer
        onOpenPlaylist={() => {
          try { sessionStorage.setItem('noor_open_quran_mode_v1', 'playlist'); } catch {}
          if (tab !== 'home') {
            navigateTo('home');
          } else {
            window.dispatchEvent(new CustomEvent('noor-open-quran-playlist'));
          }
        }}
      />
      <BottomNav active={tab} onChange={navigateTo} />
    </div>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <ThemeProvider>
          <AppContent />
        </ThemeProvider>
      </AuthProvider>
    </LanguageProvider>
  );
}
