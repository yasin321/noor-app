import { createPortal } from 'react-dom';
import { Hero30SelectorModal, loadHeroConfig, saveHeroConfig, resolveActiveHeroDesign, RenderHeroArtworkScene } from '@/components/HeroHorizon30Gallery';
import { ThemePatternWatermark } from '@/components/FigmaLuxuryElements';
import { KhatmSettingsCard } from '@/components/KhatmSettingsCard';
import { getTemperatureUnit, setTemperatureUnit, type TempUnit } from '@/lib/weatherService';


import { useState, useEffect, useMemo, useRef, useCallback, lazy, Suspense } from 'react';
import {
  Palette, Volume2, Bell, LogOut, User, Check, LogIn, MapPin,
  AlertCircle, Type, LayoutGrid, Crown, HelpCircle, ChevronLeft,
  Navigation, BookOpen, Shield, Download, Upload, CloudUpload, Database, RefreshCw, Globe, ChevronRight
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { useTheme } from '@/hooks/useTheme';
import { useI18n, LANGUAGE_OPTIONS } from '@/i18n';

import { OCCASION_MOTIFS, getSelectedOccasionMotif, setSelectedOccasionMotif, type OccasionMotifId } from '@/components/ThemeBackdropPattern';

import { useAuth } from '@/hooks/useAuth';
import { useBackHandler } from '@/lib/backNavigation';
import { applyDisplayScale } from '@/lib/displayScale';
import { checkFullScreenIntentPermission, openFullScreenIntentSettings, openAppNotificationSettings, checkExactAlarmPermission, openExactAlarmSettings, type FullScreenPermissionStatus, type ExactAlarmPermissionStatus } from '@/lib/nativeAlarmPermissions';
import { getDeviceReliabilityInfo, getDeviceReliabilityGuidance, openDeviceAutoStartSettings, openDeviceBatterySettings, type DeviceReliabilityInfo } from '@/lib/deviceReliability';
import { NOOR_PRIVACY_POLICY_URL, NOOR_SUPPORT_EMAIL, NOOR_SUPPORT_TELEGRAM_URL } from '@/lib/storeChannel';
import { themes, getAllThemes } from '@/lib/themes';
import {
  adhans, getAllAdhans, getDownloadedAdhanIds, syncNativeDownloadedAdhans, downloadAndCacheAdhan,
  playAdhanPreview, stopAdhanPreview, getAdhanDurationMode, setAdhanDurationMode,
  getAdhanDurationSeconds, getAdhanDurationLabelFa, getAdhanFadeOutEnabled, setAdhanFadeOutEnabled, type Adhan, type AdhanPlaybackDurationMode
} from '@/lib/adhans';
import { AdhanDurationDial } from '@/components/AdhanDurationDial';
import { FaslNoorSettingsSection } from '@/components/FaslNoorSettingsSection';
import { OfflineAudioVaultSection } from '@/components/OfflineAudioVaultSection';
import { getEffectivePreAdhanTracks, getEffectivePostAdhanTracks, getOfflineReadyPreAdhanTracks, getOfflineReadyPostAdhanTracks, loadTawashihConfig, syncAllTawashihNativeAlarms } from '@/lib/tawashihStore';
import { loadFaslNoorConfig, FASL_NOOR_CHANGED_EVENT } from '@/lib/faslNoorStore';
import { getHijriParts, getHijriOffsetDays, setHijriOffsetDays, HIJRI_OFFSET_CHANGED_EVENT, type HijriOffsetDays } from '@/lib/hijriCalendar';
import {
  loadAudioRotationSettings,
  updateChannelRotation,
  advanceChannelRotationNow,
  getOfflineReadyAdhanPool,
  resolveEffectiveAdhanForOccurrence,
  getIntervalLabelFa,
  getNextSwapLabelFa,
  ROTATION_INTERVAL_OPTIONS,
  AUDIO_ROTATION_CHANGED_EVENT,
  type AudioRotationSettings,
  type RotationInterval,
} from '@/lib/audioRotationEngine';
import { CITIES, getCityById, getCityDisplayName, getCountryDisplayName, getGuestCityId, setGuestCityId, findNearestCity, saveCustomGpsCoords, getCustomGpsCoords, clearCustomGpsCoords, normalizeCitySearchText, type City, type CityRegion } from '@/lib/cities';
import { NoorAlarm, cancelAllScheduledNotifications, rescheduleAllReminders, checkPermission, requestPermission } from '@/lib/reminderService';
import { HEADER_NOTIF_CHANGED_EVENT,
  loadHeaderNotifConfig,
  saveHeaderNotifConfig,
  syncPersistentHeaderNotificationFromStorage,
  type PersistentHeaderNotifConfig, getHeaderBadgeMode, setHeaderBadgeMode, type HeaderStatusBadgeMode } from '@/lib/persistentHeaderNotification';
import { getAvailableMethods, getRecommendedMethodForCountry, getAsrMadhab, saveAsrMadhab, getNightPrayerConfig, saveNightPrayerConfig, getPrayerManualOffsets, savePrayerManualOffsets, hasNonZeroManualOffsets, type AsrMadhab, type NightPrayerConfig, type PrayerManualOffsets } from '@/lib/prayerTimes';
import { getSpiritualDashboardStats, type PeriodRange } from '@/lib/tasbihStorage';
import { getDhikr } from '@/lib/dhikrLibrary';
import { getQuranDisplayMode, setQuranDisplayMode, type QuranDisplayMode } from '@/lib/quranCatalog';
import { getHomeModulesVisibility, setHomeModulesVisibility, type HomeModulesVisibility } from '@/components/HomeScreen';
import { isRamadanPreviewUnlocked, setRamadanPreviewUnlocked } from '@/lib/ramadanCompanionStore';
import { getNeshanApiKey, setNeshanApiKey } from '@/lib/neshanMosqueService';
import { runFullUserCloudSync } from '@/lib/cloudSyncService';
import { getCachedGlobalSyncSnapshot, GLOBAL_SYNC_UPDATED_EVENT, runGlobalSync } from '@/lib/globalSyncService';
import { GlobalSyncHubModal } from '@/components/GlobalSyncHubModal';
const AppTutorialModal = lazy(() => import('@/components/AppTutorialModal').then((m) => ({ default: m.AppTutorialModal })));
import { AdhanStudioAndTravelModal } from '@/components/AdhanStudioAndTravelModal';
const VipAnalyticsModal = lazy(() => import('@/components/VipAnalyticsModal').then((m) => ({ default: m.VipAnalyticsModal })));
import { getDiagnosticLogs, clearDiagnosticLogs, type AppLogEntry } from '@/lib/logger';
import { toFaDigits } from '@/lib/jalali';

const GUEST_NOTIF_KEY = 'noor_guest_notif_enabled';
const GUEST_ADHAN_KEY = 'noor_guest_adhan_id';

function getGuestAdhanId(): string {
  try { return localStorage.getItem(GUEST_ADHAN_KEY) || 'ahlolbait_21'; } catch { return 'ahlolbait_21'; }
}

function getGuestNotifEnabled(): boolean {
  try { return localStorage.getItem(GUEST_NOTIF_KEY) !== 'false'; } catch { return true; }
}

function setGuestNotifEnabled(enabled: boolean): void {
  try { localStorage.setItem(GUEST_NOTIF_KEY, enabled ? 'true' : 'false'); } catch {}
}

type SettingsSection = 'main' | 'language' | 'typography' | 'adhan' | 'city' | 'method' | 'theme' | 'customize' | 'neshan' | 'backup' | 'logs' | 'fasl_noor' | 'offline_vault';

const FONT_OPTIONS = [
  { id: 'Vazirmatn', nameFa: 'وزیرمتن (پیش‌فرض)', desc: 'بهترین خوانایی در رابط کاربری مدرن', sample: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ — وقت سحر' },
  { id: 'BNazanin', nameFa: 'نازنین (کتابی)', desc: 'فونت محبوب و کلاسیک متون فارسی و ادعیه', sample: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ — وقت سحر' },
  { id: 'Nastaliq', nameFa: 'نستعلیق ایرانی', desc: 'حس اصیل ایرانی ویژه اشعار، مناجات و ادعیه', sample: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ — وقت سحر' },
  { id: 'Parastoo', nameFa: 'پرستو (نرم)', desc: 'بسیار لطیف و مناسب مطالعه طولانی', sample: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ — وقت سحر' },
  { id: 'Samim', nameFa: 'صمیم (درشت)', desc: 'حروف باز و خوانا برای چشمان حساس', sample: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ — وقت سحر' },
  { id: 'AmiriQuran', nameFa: 'نسخ قرآنی (عثمان طه)', desc: 'رسم‌الخط اصیل مصحف شریف و مفاتیح‌الجنان', sample: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ — وقت سحر' },
];



function ThemeHeroSelectorCard({ theme, cityName }: { theme: { surface: string; primary: string; bg: string; border: string }; cityName: string }) {
  const [showHeroGalleryModal, setShowHeroGalleryModal] = useState(false);
  useBackHandler(showHeroGalleryModal, () => setShowHeroGalleryModal(false));
  const [heroCfg, setHeroCfg] = useState(() => loadHeroConfig());
  useEffect(() => {
    const syncHero = () => setHeroCfg(loadHeroConfig());
    window.addEventListener('noor-hero-config-changed', syncHero);
    return () => window.removeEventListener('noor-hero-config-changed', syncHero);
  }, []);
  const currentHeroDesign = resolveActiveHeroDesign(cityName, 'fajr');

  return (
    <>
      {showHeroGalleryModal && (
        <Hero30SelectorModal
          cityName={cityName}
          onClose={() => setShowHeroGalleryModal(false)}
          onSelectConfig={(next) => setHeroCfg(next)}
        />
      )}

      <div
        className="rounded-3xl p-4 border shadow-xl space-y-3 mb-4"
        style={{ background: theme.surface, borderColor: theme.primary }}
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-black text-app">
              🕌 تصویر بالای صفحه خانه
            </h3>
            <p className="text-[11px] text-muted mt-0.5">
              انتخاب منظره حرم‌ها، مساجد و مناسبت‌ها
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowHeroGalleryModal(true)}
            className="px-3.5 py-2 rounded-2xl text-xs font-black shadow-md transition-transform active:scale-95 shrink-0"
            style={{ background: theme.primary, color: theme.bg }}
          >
            🖼️ تغییر منظره ({heroCfg.mode === 'manual' ? 'دستی' : 'هوشمند'})
          </button>
        </div>

        <div
          onClick={() => setShowHeroGalleryModal(true)}
          role="button"
          tabIndex={0}
          className="rounded-2xl overflow-hidden border relative h-28 cursor-pointer"
          style={{ borderColor: theme.border }}
        >
          <RenderHeroArtworkScene design={currentHeroDesign} />
          <div
            className="absolute inset-x-0 bottom-0 px-3 py-1.5 flex items-center justify-between text-[11px] font-black"
            style={{ background: 'rgba(2, 12, 9, 0.84)', color: '#FEF08A' }}
          >
            <span className="truncate">{currentHeroDesign.titleFa}</span>
            <span className="text-[10px] text-emerald-300 shrink-0 mr-2">۴۰ منظره ←</span>
          </div>
        </div>
      </div>

      <p className="text-xs font-bold text-muted mb-2.5 px-1">🎨 انتخاب پوسته رنگی</p>
    </>
  );
}

function ContactYasinModal({ onClose }: { onClose: () => void }) {
  const [senderName, setSenderName] = useState('');
  const [subject, setSubject] = useState('پیشنهاد یا گزارش درباره اپلیکیشن وقت سحر');
  const [message, setMessage] = useState('');
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  const sanitizeText = (val: string) => val.replace(/[<>]/g, '').trim();

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText('ycnakbari@gmail.com');
      setStatusMsg({ type: 'ok', text: 'آدرس ایمیل ycnakbari@gmail.com کپی شد.' });
    } catch {
      setStatusMsg({ type: 'ok', text: 'ایمیل سازنده: ycnakbari@gmail.com' });
    }
  };

  const handleDirectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!navigator.onLine) {
      setIsOnline(false);
      setStatusMsg({
        type: 'err',
        text: 'اتصال اینترنت برقرار نیست! برای ارسال پیام به سازنده، لطفاً اینترنت گوشی را روشن کنید.',
      });
      return;
    }
    const cleanMsg = sanitizeText(message);
    const cleanSubj = sanitizeText(subject) || 'پیام کاربر وقت سحر';
    const cleanName = sanitizeText(senderName) || 'کاربر وقت سحر';

    if (cleanMsg.length < 3) {
      setStatusMsg({ type: 'err', text: 'لطفاً متن پیام یا پیشنهاد خود را وارد فرمایید.' });
      return;
    }

    setSending(true);
    setStatusMsg(null);
    try {
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 10000);
      let resp: Response;
      try {
        resp = await fetch('https://formsubmit.co/ajax/ycnakbari@gmail.com', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            name: cleanName,
            subject: cleanSubj,
            message: cleanMsg,
            _captcha: 'false',
          }),
        });
      } finally {
        window.clearTimeout(timeoutId);
      }
      if (resp.ok) {
        setStatusMsg({
          type: 'ok',
          text: 'پیام شما با موفقیت به ایمیل سازنده (ycnakbari@gmail.com) ارسال شد.',
        });
        setMessage('');
      } else {
        const mailto = `mailto:ycnakbari@gmail.com?subject=${encodeURIComponent(cleanSubj)}&body=${encodeURIComponent(cleanMsg)}`;
        window.location.href = mailto;
        setStatusMsg({
          type: 'ok',
          text: 'در حال باز کردن برنامه ایمیل برای ارسال مستقیم به ycnakbari@gmail.com...',
        });
      }
    } catch {
      const mailto = `mailto:ycnakbari@gmail.com?subject=${encodeURIComponent(cleanSubj)}&body=${encodeURIComponent(cleanMsg)}`;
      window.location.href = mailto;
      setStatusMsg({
        type: 'ok',
        text: 'در حال انتقال به برنامه ایمیل برای ارسال به ycnakbari@gmail.com...',
      });
    } finally {
      setSending(false);
    }
  };

  const modalUi = (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 999999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        backgroundColor: 'rgba(2, 12, 10, 0.86)',
        backdropFilter: 'blur(8px)',
      }}
      onClick={onClose}
      dir="rtl"
    >
      <div
        className="w-full max-w-md rounded-3xl p-4 border shadow-2xl space-y-3"
        style={{
          maxHeight: '85vh',
          overflowY: 'auto',
          margin: 'auto',
          background: 'linear-gradient(165deg, #0D382C 0%, #051B15 100%)',
          borderColor: 'rgba(52, 211, 153, 0.4)',
          color: '#ECFDF5',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b pb-2.5" style={{ borderColor: 'rgba(255,255,255,0.1)' }}>
          <div>
            <h3 className="text-sm font-black text-emerald-300">✉️ ارتباط با سازنده</h3>
            <p className="text-[11px] opacity-75 mt-0.5">ارسال مستقیم نظر، پیشنهاد یا گزارش به استودیو یاسین (یاسین اکبری)</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl border flex items-center justify-center text-xs"
            style={{ borderColor: 'rgba(255,255,255,0.15)', background: 'rgba(255,255,255,0.06)' }}
          >
            ✕
          </button>
        </div>

        <div
          className="rounded-2xl p-2.5 border flex items-center justify-between text-xs"
          style={{
            background: isOnline ? 'rgba(16, 185, 129, 0.14)' : 'rgba(239, 68, 68, 0.18)',
            borderColor: isOnline ? 'rgba(52, 211, 153, 0.35)' : 'rgba(248, 113, 113, 0.45)',
          }}
        >
          <span>{isOnline ? '🟢 اینترنت متصل است (آماده ارسال)' : '🔴 اینترنت قطع است! لطفاً متصل شوید'}</span>
          <button
            type="button"
            onClick={handleCopyEmail}
            className="px-2.5 py-1 rounded-lg text-[10px] font-bold border"
            style={{ borderColor: 'rgba(255,255,255,0.2)', background: 'rgba(255,255,255,0.08)' }}
          >
            کپی ایمیل
          </button>
        </div>

        <div className="rounded-2xl p-2.5 border flex items-center justify-between text-xs" style={{ background: 'rgba(0,0,0,0.25)', borderColor: 'rgba(255,255,255,0.1)' }}>
          <span className="text-[11px] opacity-75">پست الکترونیک رسمی سازنده:</span>
          <strong className="font-mono text-amber-300 select-all">ycnakbari@gmail.com</strong>
        </div>

        <form onSubmit={handleDirectSubmit} className="space-y-2.5">
          <div>
            <label className="block text-[11px] font-bold mb-1 opacity-85">نام شما (اختیاری):</label>
            <input
              type="text"
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              placeholder="مثلاً: علی رضایی"
              className="w-full rounded-xl px-3 py-2 text-xs border bg-black/30 text-white outline-none"
              style={{ borderColor: 'rgba(255,255,255,0.16)' }}
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold mb-1 opacity-85">موضوع پیام:</label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full rounded-xl px-3 py-2 text-xs border bg-black/30 text-white outline-none"
              style={{ borderColor: 'rgba(255,255,255,0.16)' }}
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold mb-1 opacity-85">متن پیام، پیشنهاد یا گزارش شما:</label>
            <textarea
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="پیام خود را اینجا بنویسید..."
              className="w-full rounded-xl p-3 text-xs border bg-black/30 text-white outline-none resize-none"
              style={{ borderColor: 'rgba(255,255,255,0.16)' }}
            />
          </div>

          {statusMsg && (
            <div
              className="p-2.5 rounded-xl text-[11px] font-bold border"
              style={{
                background: statusMsg.type === 'ok' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.22)',
                borderColor: statusMsg.type === 'ok' ? '#34D399' : '#F87171',
              }}
            >
              {statusMsg.text}
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={sending}
              className="flex-1 py-2.5 rounded-2xl font-black text-xs shadow-lg transition-transform active:scale-95"
              style={{ background: '#34D399', color: '#041511' }}
            >
              {sending ? 'در حال ارسال...' : '🚀 ارسال مستقیم به یاسین'}
            </button>
            <a
              href={`mailto:ycnakbari@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`}
              className="px-3 py-2.5 rounded-2xl font-bold text-[11px] border text-center"
              style={{ borderColor: 'rgba(255,255,255,0.2)', background: 'rgba(255,255,255,0.06)' }}
            >
              برنامه ایمیل
            </a>
          </div>
        </form>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalUi, document.body) : modalUi;
}

export function SettingsScreen({ onExitGuest }: { onExitGuest?: () => void }) {
  const { theme, themeId, setThemeId } = useTheme();
  const { lang, dir, isRtl, setLang, t, formatDigits } = useI18n();
  const [showContactDeveloperModal, setShowContactDeveloperModal] = useState(false);
  const [contactSubject, setContactSubject] = useState('پیشنهاد یا گزارش درباره اپلیکیشن وقت سحر');
  const [contactBody, setContactBody] = useState('');
  const [copiedEmailToast, setCopiedEmailToast] = useState(false);
  const [showAdhanStudioInSettings, setShowAdhanStudioInSettings] = useState(false);
  const { profile, signOut, updateProfile, user, deleteAccount } = useAuth();
  const [section, setSection] = useState<SettingsSection>(() => {
    try {
      const pending = sessionStorage.getItem('noor_open_settings_section');
      if (pending === 'fasl_noor') {
        sessionStorage.removeItem('noor_open_settings_section');
        return 'fasl_noor';
      }
    } catch {}
    return 'main';
  });
  const [faslEnabled, setFaslEnabled] = useState<boolean>(() => loadFaslNoorConfig().masterEnabled);
  useEffect(() => {
    const onFasl = () => setFaslEnabled(loadFaslNoorConfig().masterEnabled);
    window.addEventListener(FASL_NOOR_CHANGED_EVENT, onFasl);
    return () => window.removeEventListener(FASL_NOOR_CHANGED_EVENT, onFasl);
  }, []);

  const [guestCityId, setGuestCityIdState] = useState(getGuestCityId());
  const [citySearch, setCitySearch] = useState('');
  const [cityRegion, setCityRegion] = useState<'all' | CityRegion>('all');
  const [gpsDetecting, setGpsDetecting] = useState(false);
  const [gpsStatusMsg, setGpsStatusMsg] = useState<string | null>(null);
  const [customGps, setCustomGps] = useState(() => getCustomGpsCoords());
  const [asrMadhab, setAsrMadhabState] = useState<AsrMadhab>(() => getAsrMadhab());
  const [guestNotif, setGuestNotif] = useState(getGuestNotifEnabled());
  const [guestAdhanId, setGuestAdhanId] = useState(getGuestAdhanId());
  const [downloadedAdhans, setDownloadedAdhans] = useState<string[]>(() => getDownloadedAdhanIds());
  const [headerNotifCfg, setHeaderNotifCfg] = useState<PersistentHeaderNotifConfig>(() => loadHeaderNotifConfig());
  const [headerBadgeMode, setHeaderBadgeModeState] = useState<HeaderStatusBadgeMode>(() => getHeaderBadgeMode());
  const [hijriOffset, setHijriOffsetState] = useState<HijriOffsetDays>(() => getHijriOffsetDays());
  useEffect(() => {
    const onHeaderChanged = () => {
      setHeaderNotifCfg(loadHeaderNotifConfig());
      setHeaderBadgeModeState(getHeaderBadgeMode());
    };
    const onHijriChanged = () => setHijriOffsetState(getHijriOffsetDays());
    window.addEventListener(HEADER_NOTIF_CHANGED_EVENT, onHeaderChanged);
    window.addEventListener(HIJRI_OFFSET_CHANGED_EVENT, onHijriChanged);
    return () => {
      window.removeEventListener(HEADER_NOTIF_CHANGED_EVENT, onHeaderChanged);
      window.removeEventListener(HIJRI_OFFSET_CHANGED_EVENT, onHijriChanged);
    };
  }, []);
  const [rotationSettings, setRotationSettings] = useState<AudioRotationSettings>(() => loadAudioRotationSettings());
  useEffect(() => {
    const onRotChanged = () => setRotationSettings(loadAudioRotationSettings());
    window.addEventListener(AUDIO_ROTATION_CHANGED_EVENT, onRotChanged);
    return () => window.removeEventListener(AUDIO_ROTATION_CHANGED_EVENT, onRotChanged);
  }, []);
  useEffect(() => {
    const onVaultUpdated = () => {
      void syncNativeDownloadedAdhans().then(setDownloadedAdhans);
    };
    window.addEventListener('noor-offline-media-updated', onVaultUpdated);
    window.addEventListener('noor-surah-vault-updated', onVaultUpdated);
    window.addEventListener(GLOBAL_SYNC_UPDATED_EVENT, onVaultUpdated);
    if (!import.meta.env.VITE_E2E_OFFLINE) {
      void runGlobalSync().catch(() => {});
    }
    return () => {
      window.removeEventListener('noor-offline-media-updated', onVaultUpdated);
      window.removeEventListener('noor-surah-vault-updated', onVaultUpdated);
      window.removeEventListener(GLOBAL_SYNC_UPDATED_EVENT, onVaultUpdated);
    };
  }, []);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [previewingId, setPreviewingId] = useState<string | null>(null);
  const [adhanNotice, setAdhanNotice] = useState<string | null>(null);
  const [durationMode, setDurationModeState] = useState<AdhanPlaybackDurationMode>(() => getAdhanDurationMode());
  const [fadeOutEnabled, setFadeOutEnabledState] = useState<boolean>(() => getAdhanFadeOutEnabled());

  const [fontFamily, setFontFamily] = useState<string>(() => {
    try { return localStorage.getItem('noor_font_family') || 'Vazirmatn'; } catch { return 'Vazirmatn'; }
  });
  const [fontScale, setFontScale] = useState<string>(() => {
    try { return localStorage.getItem('noor_font_scale') || 'normal'; } catch { return 'normal'; }
  });
  const [quranViewMode, setQuranViewModeState] = useState<QuranDisplayMode>(() => getQuranDisplayMode());
  const [homeModules, setHomeModules] = useState<HomeModulesVisibility>(() => getHomeModulesVisibility());
  const [aboutTapCount, setAboutTapCount] = useState(0);
  const [ramadanPreviewUnlocked, setRamadanPreviewUnlockedState] = useState(() => isRamadanPreviewUnlocked());
  const [neshanKey, setNeshanKey] = useState<string>('');
  const [nightPrayerCfg, setNightPrayerCfg] = useState<NightPrayerConfig>(() => getNightPrayerConfig());

  const [showVipModal, setShowVipModal] = useState(false);
  const [showPreAdhanModal, setShowPreAdhanModal] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [showGlobalSyncHub, setShowGlobalSyncHub] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [notifSupported, setNotifSupported] = useState(true);
  const [notifMessage, setNotifMessage] = useState<string | null>(null);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const [period, setPeriod] = useState<PeriodRange>(30);
  const [logs, setLogs] = useState<AppLogEntry[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [guestMethod, setGuestMethod] = useState(() => {
    try { return localStorage.getItem('noor_guest_calc_method') || 'tehran'; } catch { return 'tehran'; }
  });
  const [manualOffsets, setManualOffsets] = useState<PrayerManualOffsets>(() => getPrayerManualOffsets());
  const [showManualOffsets, setShowManualOffsets] = useState(false);
  const [fullScreenPerm, setFullScreenPerm] = useState<FullScreenPermissionStatus>({
    granted: true,
    apiLevel: 0,
    needsSettings: false,
  });
  const [exactAlarmPerm, setExactAlarmPerm] = useState<ExactAlarmPermissionStatus>({
    granted: true,
    apiLevel: 0,
  });
  const [notifPermState, setNotifPermState] = useState<'granted' | 'denied' | 'prompt'>('granted');
  const [deviceReliability, setDeviceReliability] = useState<DeviceReliabilityInfo | null>(null);
  const [permFeedback, setPermFeedback] = useState<string | null>(null);

  const refreshAllPermissions = useCallback(() => {
    void checkFullScreenIntentPermission().then(setFullScreenPerm);
    void checkExactAlarmPermission().then(setExactAlarmPerm);
    void getDeviceReliabilityInfo().then(setDeviceReliability);
    void checkPermission().then((st) => {
      if (st === 'granted') setNotifPermState('granted');
      else if (st === 'denied') setNotifPermState('denied');
      else setNotifPermState('prompt');
    }).catch(() => {});
  }, []);

  useEffect(() => {
    refreshAllPermissions();
    const onVis = () => {
      if (document.visibilityState === 'visible') refreshAllPermissions();
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', refreshAllPermissions);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('focus', refreshAllPermissions);
    };
  }, [refreshAllPermissions]);

  const handleRequestOrOpenNotifPermission = async () => {
    setPermFeedback(null);
    if (!Capacitor.isNativePlatform()) {
      setPermFeedback('این مجوز روی نسخه اندروید گوشی قابل تنظیم است.');
      return;
    }
    try {
      const current = await checkPermission();
      if (current === 'granted') {
        setNotifPermState('granted');
        if (profile) await updateProfile({ notif_enabled: true });
        else {
          setGuestNotifEnabled(true);
          setGuestNotif(true);
        }
        await rescheduleAllReminders(true);
        setPermFeedback('مجوز اعلان فعال است و تمام اذان‌ها و سوره‌ها زمان‌بندی شدند.');
        return;
      }
      const next = await requestPermission();
      if (next === 'granted') {
        setNotifPermState('granted');
        if (profile) await updateProfile({ notif_enabled: true });
        else {
          setGuestNotifEnabled(true);
          setGuestNotif(true);
        }
        await rescheduleAllReminders(true);
        setPermFeedback('مجوز اعلان با موفقیت فعال و اذان‌ها زمان‌بندی شدند.');
      } else {
        setNotifPermState('denied');
        setPermFeedback('در حال باز کردن صفحه اعلان‌های وقت سحر در تنظیمات گوشی...');
        await openAppNotificationSettings();
      }
    } catch {
      await openAppNotificationSettings();
    }
  };

  useBackHandler(section !== 'main', () => setSection('main'));
  useBackHandler(showManualOffsets, () => setShowManualOffsets(false));
  useBackHandler(showContactDeveloperModal, () => setShowContactDeveloperModal(false));
  useBackHandler(showAdhanStudioInSettings, () => setShowAdhanStudioInSettings(false));
  useBackHandler(showVipModal, () => setShowVipModal(false));
  useBackHandler(showPreAdhanModal, () => setShowPreAdhanModal(false));
  useBackHandler(showGuide, () => setShowGuide(false));
  useBackHandler(showGlobalSyncHub, () => setShowGlobalSyncHub(false));
  useBackHandler(showPrivacyModal, () => setShowPrivacyModal(false));

  const dash = getSpiritualDashboardStats(period);
  const topDhikrObj = getDhikr(dash.topDhikrId);
  const notifEnabled = profile?.notif_enabled ?? guestNotif;

  // قطع خودکار صدای پیش‌نمایش اذان هنگام خروج از تب تنظیمات
  useEffect(() => {
    setNotifSupported(Capacitor.isNativePlatform());
    return () => {
      stopAdhanPreview();
    };
  }, []);

  useEffect(() => {
    const mapFont: Record<string, string> = {
      Vazirmatn: "'Vazirmatn', system-ui, sans-serif",
      BNazanin: "'BNazaninWeb', 'Parastoo', 'Vazirmatn', serif",
      Nastaliq: "'Gulzar', 'Mirza', 'Parastoo', serif",
      Parastoo: "'Parastoo', 'Vazirmatn', serif",
      Samim: "'Samim', 'Vazirmatn', sans-serif",
      AmiriQuran: "'Amiri', 'Amiri Quran', 'Parastoo', serif",
    };
    try { localStorage.setItem('noor_font_family', fontFamily); } catch {}
    if (lang === 'fa') {
      const chosen = mapFont[fontFamily] ?? mapFont.Vazirmatn;
      document.documentElement.style.setProperty('--app-font', chosen);
      document.body.style.fontFamily = chosen;
    }
  }, [fontFamily, lang]);

  useEffect(() => {
    applyDisplayScale(fontScale);
  }, [fontScale]);

  const toggleNotifications = async () => {
    setNotifMessage(null);
    const next = !notifEnabled;

    if (next && Capacitor.isNativePlatform()) {
      let permission = await checkPermission();
      if (permission !== 'granted') permission = await requestPermission();
      if (permission !== 'granted') {
        setNotifMessage('مجوز اعلان داده نشد؛ از تنظیمات گوشی، اعلان‌های وقت سحر را فعال کنید.');
        return;
      }
      if (Capacitor.getPlatform() === 'android') {
        try {
          const { exact_alarm } = await LocalNotifications.checkExactNotificationSetting();
          if (exact_alarm !== 'granted') {
            setNotifMessage('برای پخش دقیق اذان، دسترسی «آلارم‌ها و یادآوری‌ها» را فعال کنید.');
            return;
          }
        } catch {}
      }
    }

    if (profile) {
      await updateProfile({ notif_enabled: next });
    } else {
      setGuestNotifEnabled(next);
      setGuestNotif(next);
    }

    if (next) {
      const result = await rescheduleAllReminders(true);
      setNotifMessage(`${toFaDigits(result.succeeded)} برنامه یادآوری زمان‌بندی شد.`);
    } else {
      await cancelAllScheduledNotifications();
      setNotifMessage('اعلان‌های یادآوری خاموش شدند.');
    }
  };

  const handleExportLocalBackup = () => {
    try {
      const backupData: Record<string, string | null> = {};
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('noor_')) {
          backupData[k] = localStorage.getItem(k);
        }
      }
      const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `noor-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setBackupNotice('✅ فایل پشتیبان با موفقیت در گوشی شما دانلود شد.');
    } catch {
      setBackupNotice('⚠️ خطا در ساخت فایل پشتیبان.');
    }
  };

  const handleImportLocalBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target?.result || '{}'));
        if (!parsed || typeof parsed !== 'object') throw new Error('Invalid');
        let restoredCount = 0;
        for (const [k, v] of Object.entries(parsed)) {
          if (k.startsWith('noor_') && typeof v === 'string') {
            localStorage.setItem(k, v);
            restoredCount++;
          }
        }
        await rescheduleAllReminders(notifEnabled);
        setBackupNotice(`✅ ${toFaDigits(restoredCount)} بخش از اطلاعات و چله‌های شما با موفقیت بازیابی شد!`);
      } catch {
        setBackupNotice('⚠️ فایل انتخابی معتبر نیست.');
      }
    };
    reader.readAsText(file);
  };

  const handleCloudSyncNow = async () => {
    if (!user?.id) {
      setBackupNotice('برای پشتیبان‌گیری ابری، ابتدا وارد حساب کاربری شوید یا از دانلود فایل پشتیبان در گوشی استفاده کنید.');
      return;
    }
    setBackupNotice('در حال همگام‌سازی دوطرفه با سرور ابری وقت سحر...');
    const { ok } = await runFullUserCloudSync(user.id);
    setBackupNotice(ok ? '✅ آمار ذکرها، چله‌ها، نشانک‌های قرآن و تنظیمات شما با ابر همگام شد.' : '⚠️ خطا در ارتباط با سرور ابری؛ اتصال اینترنت را بررسی کنید.');
  };

  const currentCityId = profile?.city_id ?? guestCityId;
  const currentCity = getCityById(currentCityId);
  const currentMethod = profile?.calculation_method ?? guestMethod;
  const methods = getAvailableMethods();
  const selectedAdhanId = profile?.adhan_id ?? guestAdhanId;
  const allAdhans = getAllAdhans();
  const allThemes = getAllThemes();
  const selectedAdhanObj = allAdhans.find((a) => a.id === selectedAdhanId) ?? adhans[0];
  const selectedFontObj = FONT_OPTIONS.find((f) => f.id === fontFamily) ?? FONT_OPTIONS[0];

  const applyCity = async (id: string) => {
    clearCustomGpsCoords();
    setCustomGps(null);
    setGuestCityId(id);
    setGuestCityIdState(id);
    if (profile) await updateProfile({ city_id: id });
    window.dispatchEvent(new Event('noor-city-changed'));
    await rescheduleAllReminders(notifEnabled);
    void syncAllTawashihNativeAlarms(loadTawashihConfig());
    setSection('main');
  };

  const handleDetectGpsLocation = async () => {
    setGpsDetecting(true);
    setGpsStatusMsg('در حال دریافت مختصات دقیق GPS...');
    try {
      let lat: number | null = null;
      let lng: number | null = null;

      if (Capacitor.isNativePlatform()) {
        try {
          const nativeRes = await NoorAlarm.requestAndGetLocation();
          if (nativeRes?.locationDisabled) {
            setGpsStatusMsg('⚠️ سرویس مکان‌یاب (Location) گوشی خاموش است. لطفاً آن را روشن کنید و دوباره تلاش کنید.');
            void NoorAlarm.openLocationSettings?.();
            return;
          }
          if (nativeRes?.hasCoords && typeof nativeRes.lat === 'number' && typeof nativeRes.lng === 'number') {
            lat = Number(nativeRes.lat.toFixed(5));
            lng = Number(nativeRes.lng.toFixed(5));
          }
        } catch {}
      }

      if (lat === null || lng === null) {
        if (typeof navigator === 'undefined' || !navigator.geolocation) {
          setGpsStatusMsg('⚠️ دستگاه یا مرورگر شما از مکان‌یابی GPS پشتیبانی نمی‌کند.');
          return;
        }
        const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 60000,
          });
        });
        lat = Number(pos.coords.latitude.toFixed(5));
        lng = Number(pos.coords.longitude.toFixed(5));
      }

      const { city: nearest, distanceKm } = findNearestCity(lat, lng);
      const label =
        distanceKm <= 25
          ? nearest.nameFa + ' (مکان دقیق GPS)'
          : 'مکان دقیق GPS (نزدیک ' + nearest.nameFa + ')';
      saveCustomGpsCoords(lat, lng, label);
      setCustomGps({ lat, lng, labelFa: label });
      setGuestCityId(nearest.id);
      setGuestCityIdState(nearest.id);
      if (profile) await updateProfile({ city_id: nearest.id });

      const recMethod = getRecommendedMethodForCountry(nearest.countryCode);
      if (recMethod !== currentMethod && nearest.countryCode !== 'IR') {
        setGpsStatusMsg(
          '✅ مکان دقیق ثبت شد: ' +
            label +
            ' · روش پیشنهادی این منطقه: ' +
            (methods.find((m) => m.id === recMethod)?.name || recMethod)
        );
      } else {
        setGpsStatusMsg('✅ مکان دقیق GPS روی ' + label + ' تنظیم و اوقات شرعی به‌روزرسانی شد.');
      }
      window.dispatchEvent(new Event('noor-city-changed'));
      await rescheduleAllReminders(notifEnabled);
      void syncAllTawashihNativeAlarms(loadTawashihConfig());
    } catch {
      setGpsStatusMsg('⚠️ دسترسی مکان (GPS) داده نشد یا لوکیشن گوشی خاموش است.');
    } finally {
      setGpsDetecting(false);
    }
  };

  const applyTheme = async (id: string) => {
    setThemeId(id);
    const matched = getAllThemes().find((t) => t.id === id);
    if (matched?.wallpaperUrl) {
      saveHeroConfig({ mode: 'manual', selectedId: 'ota_theme_wp_' + matched.id });
    }
    if (profile) await updateProfile({ theme_id: id });
  };

  const applyAdhan = async (id: string) => {
    if (rotationSettings.adhan.enabled) {
      setRotationSettings(updateChannelRotation('adhan', { enabled: false }));
    }
    try { localStorage.setItem(GUEST_ADHAN_KEY, id); } catch {}
    setGuestAdhanId(id);
    if (profile) await updateProfile({ adhan_id: id });
    window.dispatchEvent(new Event('noor-adhan-config-changed'));
    await rescheduleAllReminders(notifEnabled);
  };

  const applyMethod = async (id: string) => {
    try { localStorage.setItem('noor_guest_calc_method', id); } catch {}
    setGuestMethod(id);
    if (profile) await updateProfile({ calculation_method: id });
    window.dispatchEvent(new Event('noor-calc-method-changed'));
    await rescheduleAllReminders(notifEnabled);
    void syncAllTawashihNativeAlarms(loadTawashihConfig());
    setSection('main');
  };

  // هدر مشترک زیرصفحه‌های تنظیمات
  const SubHeader = ({ title }: { title: string }) => (
    <div className="flex items-center justify-between pb-3 mb-5 border-b" style={{ borderColor: theme.border }}>
      <h1 className="text-xl font-black text-app">{title}</h1>
      <button
        type="button"
        onClick={() => {
          stopAdhanPreview();
          setPreviewingId(null);
          setSection('main');
        }}
        className="px-3.5 py-2 rounded-xl text-xs font-bold border"
        style={{ borderColor: theme.border, color: theme.primary }}
      >
        {isRtl ? t('common.back') + ' →' : '← ' + t('common.back')}
      </button>
    </div>
  );

  // ۰. زیرصفحه انتخاب زبان برنامه (فارسی / English / Español)
  if (section === 'language') {
    return (
      <div className="w-full max-w-xl mx-auto px-3.5 pt-4 pb-28 animate-fade-in" dir={dir}>
        <SubHeader title={t('lang.title')} />

        <div
          className="rounded-2xl p-3.5 border mb-4 text-xs text-muted leading-relaxed"
          style={{
            background: 'color-mix(in srgb, ' + theme.primary + ' 10%, ' + theme.surface + ')',
            borderColor: 'color-mix(in srgb, ' + theme.primary + ' 35%, ' + theme.border + ')',
          }}
        >
          {t('lang.intro')}
        </div>

        <div className="space-y-3">
          {LANGUAGE_OPTIONS.map((opt) => {
            const active = lang === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setLang(opt.id);
                }}
                className="w-full card-flat p-4 flex items-center justify-between gap-3 transition-all active:scale-[0.99]"
                style={{
                  borderColor: active ? theme.primary : theme.border,
                  background: active
                    ? 'color-mix(in srgb, ' + theme.primary + ' 14%, ' + theme.surface + ')'
                    : theme.surface,
                }}
              >
                <div className={isRtl ? 'text-right' : 'text-left'}>
                  <div className="flex items-center gap-2">
                    <span className="text-base font-black text-app">{opt.nativeName}</span>
                    <span className="text-[11px] font-bold text-muted">({opt.englishName})</span>
                  </div>
                  <p className="text-[11px] text-muted mt-1">{opt.regionNote}</p>
                </div>
                {active ? (
                  <span
                    className="px-2.5 py-1 rounded-full text-[10px] font-black flex items-center gap-1 shrink-0"
                    style={{ background: theme.primary, color: theme.bg }}
                  >
                    <Check size={12} /> {t('lang.currentBadge')}
                  </span>
                ) : (
                  <span
                    className="px-2.5 py-1 rounded-full text-[10px] font-bold border text-muted shrink-0"
                    style={{ borderColor: theme.border }}
                  >
                    {opt.dir.toUpperCase()}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // ۱. زیرصفحه فونت، اندازه نوشته و حالت نمایش قرآن
  if (section === 'typography') {
    return (
      <div className="w-full max-w-xl mx-auto px-3.5 pt-4 pb-28 animate-fade-in" dir={dir}>
        <SubHeader title="فونت، اندازه متن و نمایش قرآن" />

        <div className="space-y-5">
          <div>
            <p className="text-xs font-bold text-muted mb-2.5 px-1">۱. انتخاب فونت اپلیکیشن (با لمس هر گزینه درجا اعمال می‌شود):</p>
            <div className="space-y-2.5">
              {FONT_OPTIONS.map((f) => {
                const active = fontFamily === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFontFamily(f.id)}
                    className="w-full card-flat p-4 text-right flex items-center justify-between gap-3 transition-all"
                    style={{
                      borderColor: active ? theme.primary : theme.border,
                      background: active ? `color-mix(in srgb, ${theme.primary} 12%, ${theme.surface})` : theme.surface,
                    }}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-black text-app">{f.nameFa}</p>
                      <p className="text-[11px] text-muted mt-0.5">{f.desc}</p>
                      <p className="text-xs text-primary mt-2">{f.sample}</p>
                    </div>
                    {active && <Check size={20} color={theme.primary} className="shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="card-flat p-4 space-y-3">
            <p className="text-xs font-bold text-app">۲. اندازه نوشته‌ها (مناسب گروه‌های سنی مختلف):</p>
            <div className="grid grid-cols-2 gap-2">
              {[{ id: 'compact', label: 'کوچک / فشرده' }, 
                { id: 'normal', label: 'عادی (استاندارد)' },
                { id: 'medium', label: 'متوسط (خوانا)' },
                { id: 'senior', label: 'درشت (سالمندان)' },
              ].map((sz) => (
                <button
                  key={sz.id}
                  type="button"
                  onClick={() => setFontScale(sz.id)}
                  className="py-2.5 px-2 rounded-xl text-xs font-bold border transition-all"
                  style={{
                    borderColor: fontScale === sz.id ? theme.primary : theme.border,
                    background: fontScale === sz.id ? theme.primary : 'transparent',
                    color: fontScale === sz.id ? theme.bg : theme.textMuted,
                  }}
                >
                  {sz.label}
                </button>
              ))}
            </div>
          </div>

          <div className="card-flat p-4 space-y-3">
            <p className="text-xs font-bold text-app">۳. نحوه نمایش آیات در بخش قرآن کریم (۱۱۴ سوره):</p>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'page' as QuranDisplayMode, label: '📄 صفحه‌ای (مصحف)' },
                { id: 'chunk5' as QuranDisplayMode, label: '📑 ۵ آیه با هم' },
                { id: 'single' as QuranDisplayMode, label: '🔍 تک‌آیه درشت' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setQuranViewModeState(m.id);
                    setQuranDisplayMode(m.id);
                  }}
                  className="py-2.5 px-2 rounded-xl text-xs font-bold border transition-all"
                  style={{
                    borderColor: quranViewMode === m.id ? theme.primary : theme.border,
                    background: quranViewMode === m.id ? theme.primary : 'transparent',
                    color: quranViewMode === m.id ? theme.bg : theme.textMuted,
                  }}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ۲. زیرصفحه شخصی‌سازی امکانات و ستون‌های اوقات صفحه اول (چیدمان ماژولار کامل)
  if (section === 'customize') {
    const toggleMod = (key: keyof HomeModulesVisibility) => {
      const cur = homeModules[key] !== false;
      const next: HomeModulesVisibility = { ...homeModules, [key]: !cur };
      setHomeModules(next);
      setHomeModulesVisibility(next);
    };

    const applyLayoutPreset = (preset: 'minimal' | 'full') => {
      const next: HomeModulesVisibility =
        preset === 'minimal'
          ? {
              ...homeModules,
              showRamadanHorizon: true,
              showQuickDock: true,
              showActiveKhatm: true,
              showMoodStrip: false,
              showDeenWidgets: false,
              showContextualTip: false,
              showDailySummary: false,
            }
          : {
              ...homeModules,
              showRamadanHorizon: true,
              showQuickDock: true,
              showActiveKhatm: true,
              showMoodStrip: true,
              showDeenWidgets: true,
              showContextualTip: true,
              showDailySummary: true,
            };
      setHomeModules(next);
      setHomeModulesVisibility(next);
    };

    const cardModuleKeys: (keyof HomeModulesVisibility)[] = [
      'showRamadanHorizon',
      'showQuickDock',
      'showActiveKhatm',
      'showMoodStrip',
      'showDeenWidgets',
      'showContextualTip',
      'showDailySummary',
    ];
    const activeCardsCount = cardModuleKeys.filter((k) => homeModules[k] !== false).length;
    const isMinimalActive =
      homeModules.showRamadanHorizon !== false &&
      homeModules.showQuickDock !== false &&
      homeModules.showActiveKhatm !== false &&
      homeModules.showMoodStrip === false &&
      homeModules.showDeenWidgets === false &&
      homeModules.showContextualTip === false &&
      homeModules.showDailySummary === false;
    const isFullActive = activeCardsCount === cardModuleKeys.length;

    const renderGroupedToggleRow = (item: { key: keyof HomeModulesVisibility; title: string; desc: string }) => {
      const on = homeModules[item.key] !== false;
      return (
        <div
          key={item.key}
          className="px-3.5 py-3 flex items-center justify-between gap-3 min-h-[60px]"
          style={{ borderColor: theme.border }}
        >
          <div className="min-w-0 flex-1">
            <p className="text-xs sm:text-[13px] font-bold text-app leading-snug">{item.title}</p>
            <p className="text-[11px] text-muted mt-0.5 leading-relaxed">{item.desc}</p>
          </div>
          <button
            type="button"
            data-home-module-toggle={item.key}
            onClick={() => toggleMod(item.key)}
            aria-pressed={on}
            className="w-11 h-6 rounded-full transition-all relative shrink-0"
            style={{
              background: on ? theme.primary : `color-mix(in srgb, ${theme.textMuted} 25%, transparent)`,
            }}
          >
            <div
              className="absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all shadow-sm"
              style={isRtl ? { right: on ? '2px' : '22px' } : { left: on ? '22px' : '2px' }}
            />
          </button>
        </div>
      );
    };

    return (
      <div
        data-settings-customize-polished="true"
        className="w-full max-w-xl mx-auto px-3.5 pt-4 pb-36 animate-fade-in"
        dir={dir}
      >
        <SubHeader title={t('settings.rowCustomize')} />

        {/* پیش‌تنظیم یک‌لمسی چیدمان صفحه خانه */}
        <div
          className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl border mb-5"
          style={{ background: theme.surface, borderColor: theme.border }}
          data-home-layout-presets="true"
        >
          <button
            type="button"
            data-home-preset-btn="minimal"
            aria-pressed={isMinimalActive}
            onClick={() => applyLayoutPreset('minimal')}
            className="min-h-[44px] py-2 px-3 rounded-xl border text-xs font-black transition-all active:scale-95"
            style={{
              background: isMinimalActive
                ? `color-mix(in srgb, ${theme.primary} 18%, transparent)`
                : 'transparent',
              borderColor: isMinimalActive ? theme.primary : 'transparent',
              color: isMinimalActive ? theme.primary : theme.textMuted,
            }}
          >
            حالت خلوت (مینیمال)
          </button>
          <button
            type="button"
            data-home-preset-btn="full"
            aria-pressed={isFullActive}
            onClick={() => applyLayoutPreset('full')}
            className="min-h-[44px] py-2 px-3 rounded-xl border text-xs font-black transition-all active:scale-95"
            style={{
              background: isFullActive
                ? `color-mix(in srgb, ${theme.accent} 18%, transparent)`
                : 'transparent',
              borderColor: isFullActive ? theme.accent : 'transparent',
              color: isFullActive ? theme.accent : theme.textMuted,
            }}
          >
            نمایش همه بخش‌ها
          </button>
        </div>

        <p className="text-[11.5px] font-bold text-muted mb-2 px-1">{t('custom.prayerGroupTitle')}</p>
        <div
          className="rounded-2xl border overflow-hidden divide-y mb-5"
          style={{ background: theme.surface, borderColor: theme.border }}
        >
          {[
            { key: 'showAsrPrayer' as const, title: t('custom.asrTitle'), desc: t('custom.asrDesc') },
            { key: 'showIshaPrayer' as const, title: t('custom.ishaTitle'), desc: t('custom.ishaDesc') },
            { key: 'showMidnightTime' as const, title: t('custom.midnightTitle'), desc: t('custom.midnightDesc') },
          ].map(renderGroupedToggleRow)}
        </div>

        <div className="flex items-center justify-between gap-2 mb-2 px-1">
          <p className="text-[11.5px] font-bold text-muted">{t('custom.cardsGroupTitle')}</p>
          <span
            className="px-2 py-0.5 rounded-full text-[10px] font-black tabular-nums"
            style={{ background: `color-mix(in srgb, ${theme.primary} 14%, transparent)`, color: theme.primary }}
          >
            {dir === 'rtl'
              ? `${toFaDigits(activeCardsCount)} از ${toFaDigits(cardModuleKeys.length)} فعال`
              : `${activeCardsCount}/${cardModuleKeys.length} active`}
          </span>
        </div>
        <div
          className="rounded-2xl border overflow-hidden divide-y"
          style={{ background: theme.surface, borderColor: theme.border }}
        >
          {[
            {
              key: 'showRamadanHorizon' as const,
              title: dir === 'rtl' ? 'کارت افق و ضیافت رمضان' : 'Ramadan Sanctuary Card',
              desc: dir === 'rtl' ? 'شمارش معکوس، دعای روزانه، ۱ آیه امروز و باغ ۳۰ فانوس در صفحه خانه' : 'Daily Dua, 1-Ayah micro-habit, and 30-lantern garden on Home',
            },
            {
              key: 'showQuickDock' as const,
              title: dir === 'rtl' ? 'داک ۴ آیکونی دسترسی سریع' : 'Quick Access 4-Icon Dock',
              desc: dir === 'rtl' ? 'میان‌برهای سریع قرآن، تقویم، قبله‌نما و مساجد اطراف' : 'Fast shortcuts for Quran, Calendar, Qibla, and Mosques',
            },
            {
              key: 'showActiveKhatm' as const,
              title: dir === 'rtl' ? 'نوار ختم خانوادگی فعال' : 'Active Family Khatm Strip',
              desc: dir === 'rtl' ? 'نمایش پیشرفت حلقه‌های ختم مشترک در صفحه اول' : 'Shows active shared Khatm circles on Home',
            },
            {
              key: 'showMoodStrip' as const,
              title: dir === 'rtl' ? 'نوار حال‌وهوای دل' : 'Soul Mood Strip',
              desc: dir === 'rtl' ? 'انتخاب حال دل و دریافت آیه، دعا و ذکر متناسب' : 'Mood-based Quranic guidance & story cards',
            },
            { key: 'showDeenWidgets' as const, title: t('custom.deenWidgetsTitle'), desc: t('custom.deenWidgetsDesc') },
            { key: 'showContextualTip' as const, title: t('custom.tipTitle'), desc: t('custom.tipDesc') },
            { key: 'showDailySummary' as const, title: t('custom.summaryTitle'), desc: t('custom.summaryDesc') },
          ].map(renderGroupedToggleRow)}
        </div>
      </div>
    );
  }
  // ۳. زیرصفحه پشتیبان‌گیری و بازیابی اطلاعات (Backup & Restore)
  if (section === 'backup') {
    return (
      <div className="w-full max-w-xl mx-auto px-3.5 pt-4 pb-28 animate-fade-in" dir={dir}>
        <SubHeader title="پشتیبان‌گیری و حفظ اطلاعات" />

        {backupNotice && (
          <div
            className="mb-4 rounded-2xl px-4 py-3 text-xs font-bold text-center shadow-lg"
            style={{ background: theme.primary, color: theme.bg }}
          >
            {backupNotice}
          </div>
        )}

        <div className="space-y-3.5">
          <div className="card-flat p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Download size={18} color={theme.primary} />
              <p className="text-sm font-bold text-app">۱. دانلود فایل پشتیبان در حافظه گوشی</p>
            </div>
            <p className="text-xs text-muted leading-relaxed">
              تمام چله‌های ۴۰ روزه، یادآوری‌ها، آخرین آیه قرآن، دفترچه محاسبه نفس و آمار تسبیح خود را در یک فایل ذخیره کنید تا حتی در صورت تعویض گوشی، هرگز پاک نشوند.
            </p>
            <button
              type="button"
              onClick={handleExportLocalBackup}
              className="w-full py-3 rounded-2xl text-xs font-bold flex items-center justify-center gap-2"
              style={{ background: theme.primary, color: theme.bg }}
            >
              <Download size={16} />
              <span>دانلود فایل پشتیبان (JSON)</span>
            </button>
          </div>

          <div className="card-flat p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Upload size={18} color={theme.accent} />
              <p className="text-sm font-bold text-app">۲. بازیابی اطلاعات از فایل پشتیبان</p>
            </div>
            <p className="text-xs text-muted leading-relaxed">
              اگر قبلاً فایل پشتیبان وقت سحر را ذخیره کرده‌اید، آن را انتخاب کنید تا تمام برنامه‌ها و کارنامه شما فوراً بازگردد:
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportLocalBackup}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-3 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 border"
              style={{ borderColor: theme.accent, color: theme.accent }}
            >
              <Upload size={16} />
              <span>انتخاب فایل پشتیبان و بازیابی</span>
            </button>
          </div>

          <div className="card-flat p-4 space-y-3">
            <div className="flex items-center gap-2">
              <CloudUpload size={18} color={theme.primary} />
              <p className="text-sm font-bold text-app">۳. همگام‌سازی ابری (حساب کاربری)</p>
            </div>
            <p className="text-xs text-muted leading-relaxed">
              ذخیره مستقیم تنظیمات، موضع قرآن و چله‌ها در سرور ابری برای کاربران عضو:
            </p>
            <button
              type="button"
              onClick={() => void handleCloudSyncNow()}
              className="w-full py-3 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 border"
              style={{ borderColor: theme.primary, color: theme.primary }}
            >
              <CloudUpload size={16} />
              <span>بروزرسانی پشتیبان ابری من</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ۴. امنیت توکن نشان: مدیریت توکن به صورت کامل در لایه سرویس داخلی انجام می‌شود

  // ۵. زیرصفحه پوسته‌ها
  if (section === 'theme') {
    return (
      <div
        data-settings-theme-polished="true"
        className="w-full max-w-xl mx-auto px-3.5 pt-4 pb-36 animate-fade-in"
        dir={dir}
      >
        <SubHeader title="پوسته و ظاهر" />
        <ThemeHeroSelectorCard theme={theme} cityName={getCityDisplayName(currentCity, lang)} />

        <div className="flex items-center justify-between gap-2 mt-4 mb-2.5 px-1">
          <p className="text-[11.5px] font-bold text-muted">
            {dir === 'rtl' ? 'انتخاب پوسته رنگی' : 'Color Themes'}
          </p>
          <span
            className="px-2 py-0.5 rounded-full text-[10px] font-black tabular-nums"
            style={{ background: theme.surface, color: theme.textMuted }}
          >
            {dir === 'rtl' ? `${toFaDigits(allThemes.length)} پوسته` : `${allThemes.length} themes`}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {allThemes.map((itemTheme) => {
            const isActive = themeId === itemTheme.id;
            return (
              <button
                key={itemTheme.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => void applyTheme(itemTheme.id)}
                className="rounded-2xl p-3 border text-right flex flex-col justify-between gap-2.5 h-full transition-all active:scale-[0.98]"
                style={{
                  background: isActive
                    ? `color-mix(in srgb, ${itemTheme.primary} 10%, ${theme.surface})`
                    : theme.surface,
                  borderColor: isActive ? itemTheme.primary : theme.border,
                  boxShadow: isActive ? `0 0 0 1px ${itemTheme.primary}` : 'none',
                }}
              >
                <div
                  className="w-full h-20 rounded-xl relative overflow-hidden border border-white/10"
                  style={{ background: itemTheme.gradient }}
                >
                  {isActive && (
                    <span
                      className="absolute top-2 left-2 w-6 h-6 rounded-full flex items-center justify-center shadow-md"
                      style={{ background: itemTheme.primary }}
                    >
                      <Check size={13} color={itemTheme.bg} strokeWidth={3} />
                    </span>
                  )}
                  {itemTheme.isRemoteOta && (
                    <span
                      className="absolute bottom-1.5 right-1.5 px-2 py-0.5 rounded-full text-[9px] font-black backdrop-blur-sm"
                      style={{ background: 'rgba(4, 21, 17, 0.72)', color: '#6EE7B7' }}
                    >
                      {itemTheme.occasionFa || 'پوسته آنلاین'}
                    </span>
                  )}
                </div>

                <div className="min-w-0">
                  <p className="text-app font-black text-xs sm:text-[13px] truncate">{itemTheme.nameFa}</p>
                  <p
                    className="text-[10.5px] mt-0.5 truncate"
                    style={{ color: isActive ? itemTheme.primary : theme.textMuted }}
                  >
                    {lang === 'fa'
                      ? isActive
                        ? 'پوسته فعال شما'
                        : itemTheme.occasionFa || 'لمس برای انتخاب'
                      : itemTheme.name}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }
  // ۶. زیرصفحه انتخاب شهر و مکان‌یابی جهانی
  if (section === 'city') {
    const q = citySearch.trim().toLowerCase();
    const filteredCities = CITIES.filter((c) => {
      if (cityRegion !== 'all' && c.region !== cityRegion) return false;
      if (!q) return true;
      return (
        normalizeCitySearchText(c.nameFa).includes(normalizeCitySearchText(q)) ||
        c.countryFa.includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.country.toLowerCase().includes(q) ||
        (c.nameEs || '').toLowerCase().includes(q) ||
        (c.countryEs || '').toLowerCase().includes(q)
      );
    });
    const grouped = filteredCities.reduce<Record<string, City[]>>((acc, c) => {
      const cName = getCountryDisplayName(c, lang);
      (acc[cName] ??= []).push(c);
      return acc;
    }, {});

    const regionTabs: { id: 'all' | CityRegion; label: string }[] = [
      { id: 'all', label: t('city.regionAll') + ' (' + formatDigits(CITIES.length) + ')' },
      { id: 'iran', label: t('city.regionIran') },
      { id: 'middle_east', label: t('city.regionMiddleEast') },
      { id: 'europe', label: t('city.regionEurope') },
      { id: 'north_america', label: t('city.regionNorthAmerica') },
      { id: 'latin_america', label: t('city.regionLatinAmerica') },
      { id: 'asia_oceania', label: t('city.regionAsiaOceania') },
      { id: 'africa', label: t('city.regionAfrica') },
    ];

    return (
      <div className="w-full max-w-xl mx-auto px-3.5 pt-4 pb-28 animate-fade-in" dir={dir}>
        <SubHeader title={t('city.title')} />

        {/* کارت مکان‌یابی سریع GPS برای دقت ۱۰۰٪ روی مختصات واقعی کاربر در کل دنیا */}
        <div
          className="rounded-3xl p-4 border mb-4 space-y-2.5 shadow-lg"
          style={{
            background: 'radial-gradient(circle at top left, color-mix(in srgb, ' + theme.primary + ' 18%, ' + theme.surface + '), ' + theme.surface + ')',
            borderColor: 'color-mix(in srgb, ' + theme.primary + ' 45%, ' + theme.border + ')',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-black text-app">{t('city.gpsTitle')}</p>
              <p className="text-[10.5px] text-muted mt-0.5">
                {customGps
                  ? t('city.gpsActivePrefix') + ' ' + (customGps.labelFa || getCityDisplayName(currentCity, lang))
                  : t('city.gpsDesc')}
              </p>
            </div>
            {customGps && (
              <button
                type="button"
                onClick={() => {
                  clearCustomGpsCoords();
                  setCustomGps(null);
                  setGpsStatusMsg('مختصات GPS پاک شد و روی مرکز شهر انتخابی برگشت.');
                  window.dispatchEvent(new Event('noor-city-changed'));
                }}
                className="px-2.5 py-1 rounded-xl text-[10px] font-bold border text-muted shrink-0"
                style={{ borderColor: theme.border }}
              >
                حذف GPS
              </button>
            )}
          </div>

          <button
            type="button"
            disabled={gpsDetecting}
            onClick={handleDetectGpsLocation}
            className="w-full py-2.5 rounded-2xl text-xs font-black flex items-center justify-center gap-2 transition-transform active:scale-[0.99] disabled:opacity-60"
            style={{ background: theme.primary, color: theme.bg }}
          >
            <Navigation size={14} />
            <span>{gpsDetecting ? t('city.gpsDetecting') : t('city.gpsBtn')}</span>
          </button>

          {gpsStatusMsg && (
            <p className="text-[11px] font-bold text-primary leading-relaxed">{gpsStatusMsg}</p>
          )}
        </div>

        <input
          type="text"
          value={citySearch}
          onChange={(e) => setCitySearch(e.target.value)}
          placeholder={t('city.searchPlaceholder')}
          className="w-full px-4 py-3 rounded-2xl text-xs text-app border outline-none mb-3"
          style={{ borderColor: theme.border, background: theme.surface }}
        />

        {/* فیلتر سریع مناطق جهان */}
        <div className="flex gap-1.5 overflow-x-auto pb-3 mb-2">
          {regionTabs.map((rt) => {
            const active = cityRegion === rt.id;
            return (
              <button
                key={rt.id}
                type="button"
                onClick={() => setCityRegion(rt.id)}
                className="px-3 py-1.5 rounded-full text-[10.5px] font-bold border shrink-0 transition-all"
                style={{
                  borderColor: active ? theme.primary : theme.border,
                  background: active ? theme.primary : theme.surface,
                  color: active ? theme.bg : theme.textMuted,
                }}
              >
                {rt.label}
              </button>
            );
          })}
        </div>

        {Object.keys(grouped).length === 0 ? (
          <p className="text-xs text-muted text-center py-8">
            {t('city.empty')}
          </p>
        ) : (
          Object.entries(grouped).map(([country, cities]) => (
            <div key={country} className="mb-5">
              <p className="text-muted text-xs font-semibold mb-2">
                {country} ({toFaDigits(cities.length)})
              </p>
              <div className="space-y-2">
                {cities.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => void applyCity(c.id)}
                    className="w-full card-flat p-4 flex items-center justify-between"
                    style={{ borderColor: currentCityId === c.id && !customGps ? theme.primary : theme.border }}
                  >
                    <div className="text-right">
                      <p className="text-app font-bold text-sm">{getCityDisplayName(c, lang)} {lang === 'fa' && <span className="text-[11px] font-normal text-muted">({c.name})</span>}</p>
                      <p className="text-muted text-[11px]" dir="ltr">{c.timezone}</p>
                    </div>
                    {currentCityId === c.id && !customGps && <Check size={18} color={theme.primary} />}
                  </button>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    );
  }

  // ۷. زیرصفحه روش محاسبه
  if (section === 'method') {
    const updateOffset = (key: keyof PrayerManualOffsets, delta: number) => {
      const next: PrayerManualOffsets = {
        ...manualOffsets,
        [key]: Math.max(-5, Math.min(5, manualOffsets[key] + delta)),
      };
      setManualOffsets(next);
      savePrayerManualOffsets(next);
      void rescheduleAllReminders(notifEnabled);
    };

    const resetOffsets = () => {
      const zero: PrayerManualOffsets = { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 };
      setManualOffsets(zero);
      savePrayerManualOffsets(zero);
      void rescheduleAllReminders(notifEnabled);
    };

    return (
      <div className="w-full max-w-xl mx-auto px-3.5 pt-4 pb-28 animate-fade-in" dir={dir}>
        <SubHeader title={t('method.title')} />

        <div
          className="rounded-2xl p-3.5 border mb-4 text-[11px] text-muted leading-relaxed"
          style={{
            background: 'color-mix(in srgb, ' + theme.primary + ' 10%, ' + theme.surface + ')',
            borderColor: 'color-mix(in srgb, ' + theme.primary + ' 35%, ' + theme.border + ')',
          }}
        >
          {t('method.intro')}
        </div>

        <div className="space-y-2">
          {methods.map((m) => (
            <button
              key={m.id}
              onClick={() => void applyMethod(m.id)}
              className="w-full card-flat p-4 flex items-center justify-between"
              style={{ borderColor: currentMethod === m.id ? theme.primary : theme.border }}
            >
              <div className="text-right">
                <p className="text-app font-bold text-sm">{lang === 'en' ? m.nameEn : lang === 'es' ? m.nameEs : m.name}</p>
                <p className="text-[10.5px] mt-0.5" style={{ color: m.id === 'tehran' ? theme.primary : theme.textMuted }}>
                  {lang === 'en' ? m.regionEn : lang === 'es' ? m.regionEs : m.regionFa}
                </p>
              </div>
              {currentMethod === m.id && <Check size={18} color={theme.primary} />}
            </button>
          ))}
        </div>

        {/* انتخابگر فقه وقت عصر (استاندارد / حنفی برای کاربران جهانی) */}
        <div className="mt-5 rounded-3xl p-4 border space-y-2.5" style={{ background: theme.surface, borderColor: theme.border }}>
          <div>
            <p className="text-xs font-black text-app">{t('method.asrTitle')}</p>
            <p className="text-[10.5px] text-muted mt-0.5">
              {t('method.asrDesc')}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { id: 'standard' as AsrMadhab, label: t('method.asrStandard') },
                { id: 'hanafi' as AsrMadhab, label: t('method.asrHanafi') },
              ]
            ).map((opt) => {
              const active = asrMadhab === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setAsrMadhabState(opt.id);
                    saveAsrMadhab(opt.id);
                    void rescheduleAllReminders(notifEnabled);
                  }}
                  className="py-2.5 px-2 rounded-2xl text-[11px] font-black border transition-all"
                  style={{
                    borderColor: active ? theme.primary : theme.border,
                    background: active ? theme.primary : theme.bg,
                    color: active ? theme.bg : theme.textMuted,
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* کشوی اختیاری تنظیم احتیاط شرعی دستی (بسته به صورت پیش‌فرض) */}
        <div className="mt-5 rounded-3xl border overflow-hidden" style={{ background: theme.surface, borderColor: theme.border }}>
          <button
            type="button"
            onClick={() => setShowManualOffsets((v) => !v)}
            className="w-full px-4 py-3.5 flex items-center justify-between text-right"
          >
            <div>
              <p className="text-xs font-black text-app">{t('method.manualTitle')}</p>
              <p className="text-[10.5px] text-muted mt-0.5">
                {hasNonZeroManualOffsets(manualOffsets)
                  ? t('method.manualActive')
                  : t('method.manualDefault')}
              </p>
            </div>
            <span className="text-xs font-bold text-primary shrink-0">
              {showManualOffsets ? t('method.manualClose') : t('method.manualOpen')}
            </span>
          </button>

          {showManualOffsets && (
            <div className="px-4 pb-4 pt-2 border-t space-y-2.5" style={{ borderColor: theme.border }}>
              <p className="text-[10.5px] text-muted leading-relaxed">
                {t('method.manualHint')}
              </p>
              {(
                [
                  { key: 'fajr', label: 'اذان صبح' },
                  { key: 'dhuhr', label: 'اذان ظهر' },
                  { key: 'asr', label: 'اذان عصر' },
                  { key: 'maghrib', label: 'اذان مغرب' },
                  { key: 'isha', label: 'اذان عشاء' },
                ] as const
              ).map((item) => {
                const v = manualOffsets[item.key];
                return (
                  <div
                    key={item.key}
                    className="flex items-center justify-between py-1.5 px-3 rounded-xl border"
                    style={{ background: theme.bg, borderColor: theme.border }}
                  >
                    <span className="text-xs font-bold text-app">{item.label}</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => updateOffset(item.key, -1)}
                        className="w-7 h-7 rounded-lg border text-xs font-black text-app"
                        style={{ borderColor: theme.border }}
                      >
                        −
                      </button>
                      <span
                        dir="ltr"
                        className="w-14 text-center text-xs font-black"
                        style={{ color: v === 0 ? theme.textMuted : theme.primary }}
                      >
                        {v > 0 ? '+' + toFaDigits(v) : toFaDigits(v)} دقیقه
                      </span>
                      <button
                        type="button"
                        onClick={() => updateOffset(item.key, 1)}
                        className="w-7 h-7 rounded-lg border text-xs font-black text-app"
                        style={{ borderColor: theme.border }}
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
              {hasNonZeroManualOffsets(manualOffsets) && (
                <button
                  type="button"
                  onClick={resetOffsets}
                  className="w-full py-2 rounded-xl text-[11px] font-black border"
                  style={{ borderColor: theme.primary, color: theme.primary }}
                >
                  {t('method.manualReset')}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ۸. زیرصفحه کلکسیون مؤذنان (ایران، مصر، ترکیه، حرمین) + انتخاب مدت پخش
  if (section === 'fasl_noor') {
    return <FaslNoorSettingsSection onBack={() => setSection('main')} notifEnabled={notifEnabled} />;
  }

  if (section === 'offline_vault') {
    return <OfflineAudioVaultSection onBack={() => setSection('main')} />;
  }

  if (section === 'adhan') {
    const cleanAdhanLabel = (raw?: string) => (raw || '').replace(/^[۰-۹0-9]+\.\s*/, '').trim();

    const handleChangeDurationMode = (m: AdhanPlaybackDurationMode) => {
      setDurationModeState(m);
      setAdhanDurationMode(m);
      window.dispatchEvent(new Event('noor-adhan-config-changed'));
      void rescheduleAllReminders(notifEnabled);
      const label = getAdhanDurationLabelFa(m);
      setAdhanNotice(`مدت پخش اذان روی «${label}» تنظیم شد.`);
    };

    const handleDownloadAdhan = async (a: Adhan) => {
      setDownloadingId(a.id);
      setAdhanNotice(`در حال ذخیره آفلاین «${a.reciter}» روی گوشی...`);
      const res = await downloadAndCacheAdhan(a);
      const synced = await syncNativeDownloadedAdhans();
      setDownloadedAdhans(synced);
      setDownloadingId(null);
      if (res.ok) {
        await applyAdhan(a.id);
        setAdhanNotice(`صدای «${a.reciter}» روی گوشی ذخیره و فعال شد (۱۰۰٪ آفلاین).`);
      } else {
        setAdhanNotice(res.error || 'دانلود انجام نشد؛ اتصال اینترنت را بررسی کنید.');
      }
    };

    const handlePreview = async (a: Adhan) => {
      if (previewingId === a.id) {
        void stopAdhanPreview();
        setPreviewingId(null);
        return;
      }
      setPreviewingId(a.id);
      const dur = getAdhanDurationSeconds(durationMode);
      try {
        await playAdhanPreview(
          a,
          dur,
          100,
          () => {
            setPreviewingId((prev) => (prev === a.id ? null : prev));
            void syncNativeDownloadedAdhans().then(setDownloadedAdhans);
          },
          (errMsg) => {
            setPreviewingId((prev) => (prev === a.id ? null : prev));
            setAdhanNotice(errMsg);
          }
        );
      } catch {
        setPreviewingId(null);
      }
    };

    const handleLockScreenTest = async () => {
      const chosenObj = resolveEffectiveAdhanForOccurrence('dhuhr', new Date(), localStorage.getItem('noor_guest_adhan_id') || 'ahlolbait_21');
      const chosenId = chosenObj?.id || 'ahlolbait_21';
      const durSec = getAdhanDurationSeconds(durationMode);
      const durLabel = getAdhanDurationLabelFa(durationMode);
      if (Capacitor.isNativePlatform()) {
        await NoorAlarm.scheduleNativeAlarm({
          id: 70998,
          triggerAtMillis: Date.now() + 5000,
          title: 'تست پخش اذان روی صفحه قفل',
          body: `وقت سحر — ${cleanAdhanLabel(chosenObj?.nameFa) || 'اذان انتخابی شما'} (${durLabel})`,
          soundType: 'adhan',
          adhanId: chosenId,
          audioUrl: chosenObj?.audioUrl || '',
          durationSeconds: durSec,
          volumePercent: 100,
        });
        setAdhanNotice(`تست اذان (${durLabel}) برای ۵ ثانیه دیگر کوک شد؛ همین الان صفحه را قفل کنید.`);
      } else {
        void playAdhanPreview(chosenObj, durSec, 100);
        setAdhanNotice(`در حال پخش پیش‌نمایش (${durLabel})...`);
      }
    };

    const activeAdhanObj = getAllAdhans().find((a) => a.id === selectedAdhanId) || adhans[0];

    return (
      <div
        data-settings-adhan-polished="true"
        className="w-full max-w-xl mx-auto px-3.5 pt-4 pb-36 animate-fade-in"
        dir={dir}
      >
        <SubHeader title="انتخاب مؤذن و اذان" />

        {/* نوار فشرده تست قفل صفحه و وضعیت مجوز (بدون اشغال بالای صفحه) */}
        <div
          data-adhan-lockscreen-test="true"
          className="rounded-2xl px-3.5 py-3 mb-3.5 border space-y-2"
          style={{
            background: theme.surface,
            borderColor: theme.border,
          }}
        >
          <div className="flex items-center justify-between gap-2.5">
            <div className="min-w-0">
              <p className="text-xs font-black text-app truncate">تست واقعی روی صفحه قفل</p>
              <p className="text-[10.5px] text-muted mt-0.5 truncate">
                {Capacitor.isNativePlatform() && fullScreenPerm.granted
                  ? 'پخش ۵ ثانیه بعد · نمایش روی قفل فعال است'
                  : 'دکمه را بزنید و بلافاصله گوشی را قفل کنید'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleLockScreenTest()}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl border text-[11px] font-black shrink-0 transition-transform active:scale-95"
              style={{
                background: theme.bg,
                borderColor: `color-mix(in srgb, ${theme.primary} 45%, ${theme.border})`,
                color: theme.primary,
              }}
            >
              تست ۵ ثانیه‌ای
            </button>
          </div>
          <p className="text-[10px] text-muted border-t pt-1.5" style={{ borderColor: theme.border }}>
            با فشردن هر دکمه ولوم صدا یا دکمه قفل گوشی، پخش اذان فوراً متوقف می‌شود.
          </p>
        </div>

        {/* هشدار مجوز تمام‌صفحه فقط وقتی واقعاً خاموش است */}
        {Capacitor.isNativePlatform() && (fullScreenPerm.needsSettings || fullScreenPerm.apiLevel >= 34) && !fullScreenPerm.granted && (
          <div
            className="rounded-2xl p-3.5 mb-3.5 border space-y-2"
            style={{
              background: 'rgba(245, 158, 11, 0.14)',
              borderColor: 'rgba(251, 191, 36, 0.55)',
            }}
          >
            <p className="text-xs font-black text-app">فعال‌سازی صفحه اذان روی قفل گوشی</p>
            <p className="text-[11px] text-muted leading-relaxed">
              برای بالا آمدن صفحه اذان و دکمه توقف روی قفل گوشی، مجوز اعلان‌های تمام‌صفحه را برای «وقت سحر» روشن کنید.
            </p>
            <button
              type="button"
              onClick={() => void openFullScreenIntentSettings()}
              className="w-full min-h-[40px] py-2 rounded-xl text-xs font-black"
              style={{ background: theme.accent, color: theme.bg }}
            >
              باز کردن مجوز نمایش روی قفل ←
            </button>
          </div>
        )}

        {/* Toast شناور (بدون پرش و جابه‌جایی صفحه) */}
        {adhanNotice && (
          <div
            role="status"
            data-adhan-floating-toast="true"
            className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] w-[min(92vw,26rem)] rounded-2xl px-3.5 py-2.5 border shadow-2xl flex items-center justify-between gap-2.5 animate-fade-in"
            style={{
              background: theme.surface,
              borderColor: theme.primary,
              boxShadow: '0 14px 36px rgba(0, 0, 0, 0.45)',
            }}
          >
            <span className="text-xs font-bold text-app leading-relaxed">{adhanNotice}</span>
            <button
              type="button"
              aria-label="بستن اعلان"
              onClick={() => setAdhanNotice(null)}
              className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-black text-muted shrink-0"
              style={{ background: theme.surfaceAlt }}
            >
              ✕
            </button>
          </div>
        )}

        <AdhanDurationDial
          value={durationMode}
          onChange={handleChangeDurationMode}
          fadeOutEnabled={fadeOutEnabled}
          onToggleFadeOut={(nextFade) => {
            const saved = setAdhanFadeOutEnabled(nextFade);
            setFadeOutEnabledState(saved);
            void rescheduleAllReminders(notifEnabled);
            void syncPersistentHeaderNotificationFromStorage();
            setAdhanNotice(
              saved
                ? 'پایان نرم صدا (۲.۵ ثانیه) برای اذان‌های زمان‌دار فعال شد.'
                : 'قطع دقیق با ولوم ثابت برای اذان‌های زمان‌دار فعال شد.'
            );
          }}
          reciterLabel={cleanAdhanLabel(activeAdhanObj?.nameFa)}
          isPreviewing={Boolean(previewingId)}
          onTestPreview={async () => {
            if (previewingId) {
              await stopAdhanPreview();
              setPreviewingId(null);
              return;
            }
            const targetAdhan =
              resolveEffectiveAdhanForOccurrence('dhuhr', new Date(), selectedAdhanId) ||
              activeAdhanObj ||
              adhans[0];
            if (!targetAdhan) return;
            setPreviewingId(targetAdhan.id);
            const dur = getAdhanDurationSeconds(durationMode);
            try {
              await playAdhanPreview(
                targetAdhan,
                dur,
                100,
                () => setPreviewingId((prev) => (prev === targetAdhan.id ? null : prev)),
                (errMsg) => {
                  setPreviewingId(null);
                  setAdhanNotice(errMsg);
                }
              );
            } catch {
              setPreviewingId(null);
            }
          }}
        />

        {(() => {
          const adhanRot = rotationSettings.adhan;
          const offlinePool = getOfflineReadyAdhanPool();
          const activeRotated = resolveEffectiveAdhanForOccurrence('dhuhr', new Date(), selectedAdhanId);
          const poolCountFa = toFaDigits(offlinePool.length);
          return (
            <div
              data-adhan-auto-rotate="true"
              className="mb-4 p-4 rounded-2xl border space-y-3"
              style={{
                borderColor: adhanRot.enabled ? theme.accent : theme.border,
                background: adhanRot.enabled
                  ? `linear-gradient(155deg, color-mix(in srgb, ${theme.accent} 13%, ${theme.surface}) 0%, ${theme.surface} 100%)`
                  : theme.surface,
              }}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h2 className="text-sm font-black text-app">تنوع خودکار مؤذن</h2>
                    <span
                      className="px-2 py-0.5 rounded-full text-[10px] font-black"
                      style={{
                        background: adhanRot.enabled
                          ? `color-mix(in srgb, ${theme.accent} 20%, transparent)`
                          : theme.surfaceAlt,
                        color: adhanRot.enabled ? theme.accent : theme.textMuted,
                      }}
                    >
                      {poolCountFa} مؤذن آفلاین
                    </span>
                  </div>
                  <p className="text-[11px] text-muted mt-0.5 leading-relaxed">
                    مؤذن بدون تکرار پشت‌سرهم از میان اذان‌های آماده روی گوشی عوض می‌شود.
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={adhanRot.enabled}
                  onClick={async () => {
                    const nextEnabled = !adhanRot.enabled;
                    const updated = updateChannelRotation('adhan', { enabled: nextEnabled });
                    setRotationSettings(updated);
                    window.dispatchEvent(new Event('noor-adhan-config-changed'));
                    await rescheduleAllReminders(notifEnabled);
                    setAdhanNotice(
                      nextEnabled
                        ? `تنوع خودکار مؤذن (${getIntervalLabelFa(updated.adhan.interval)}) برای ۱۴ نوبت آینده کوک شد.`
                        : 'حالت انتخاب مؤذن ثابت فعال شد.'
                    );
                  }}
                  className="w-11 h-6 rounded-full p-0.5 flex items-center shrink-0 transition-all"
                  style={{
                    background: adhanRot.enabled ? theme.accent : 'rgba(255, 255, 255, 0.16)',
                    justifyContent: adhanRot.enabled ? 'flex-start' : 'flex-end',
                  }}
                >
                  <span className="w-5 h-5 rounded-full bg-white shadow flex items-center justify-center">
                    {adhanRot.enabled && <Check size={11} color="#B45309" strokeWidth={3} />}
                  </span>
                </button>
              </div>

              {adhanRot.enabled && (
                <>
                  <div className="grid grid-cols-4 gap-1.5">
                    {ROTATION_INTERVAL_OPTIONS.map((opt) => {
                      const active = adhanRot.interval === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={async () => {
                            const updated = updateChannelRotation('adhan', {
                              enabled: true,
                              interval: opt.id as RotationInterval,
                            });
                            setRotationSettings(updated);
                            window.dispatchEvent(new Event('noor-adhan-config-changed'));
                            await rescheduleAllReminders(notifEnabled);
                            setAdhanNotice(`بازه تعویض مؤذن روی «${opt.labelFa}» تنظیم شد.`);
                          }}
                          className="min-h-[36px] py-1.5 px-1.5 rounded-xl text-[11px] font-black border text-center transition-all active:scale-95"
                          style={{
                            background: active ? theme.accent : theme.bg,
                            borderColor: active ? theme.accent : theme.border,
                            color: active ? theme.bg : theme.text,
                          }}
                        >
                          {opt.labelFa}
                        </button>
                      );
                    })}
                  </div>

                  <div
                    className="rounded-xl p-3 border flex items-center justify-between gap-2"
                    style={{ background: theme.bg, borderColor: `color-mix(in srgb, ${theme.accent} 35%, ${theme.border})` }}
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] font-black text-app truncate">
                        مؤذن فعال الان: {activeRotated.reciter.replace('زنده یاد ', '').replace('استاد ', '')}
                      </p>
                      <p className="text-[10px] text-muted mt-0.5">{getNextSwapLabelFa(adhanRot)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        const { settings: updated, activeItem } = advanceChannelRotationNow('adhan', offlinePool, 'dhuhr');
                        setRotationSettings(updated);
                        window.dispatchEvent(new Event('noor-adhan-config-changed'));
                        await rescheduleAllReminders(notifEnabled);
                        if (activeItem) {
                          setAdhanNotice(`مؤذن فعال به «${activeItem.reciter}» تغییر کرد.`);
                        }
                      }}
                      className="min-h-[34px] px-3 py-1.5 rounded-xl text-[11px] font-black shrink-0 border transition-transform active:scale-95"
                      style={{
                        background: `color-mix(in srgb, ${theme.accent} 16%, transparent)`,
                        borderColor: `color-mix(in srgb, ${theme.accent} 42%, transparent)`,
                        color: theme.accent,
                      }}
                    >
                      تعویض الان ↻
                    </button>
                  </div>
                </>
              )}
            </div>
          );
        })()}

        <div className="flex items-center justify-between gap-2 mb-2.5 px-1">
          <p className="text-[11.5px] font-bold text-muted">فهرست مؤذن‌ها</p>
          <span className="text-[10.5px] text-muted tabular-nums">
            {toFaDigits(allAdhans.length)} مؤذن
          </span>
        </div>

        <div className="space-y-2.5">
          {allAdhans.map((a) => {
            const isSelected = selectedAdhanId === a.id;
            const isDownloaded = downloadedAdhans.includes(a.id) || Boolean(a.bundledOffline);
            const isDownloading = downloadingId === a.id;
            const isPreviewing = previewingId === a.id;
            const cleanName = cleanAdhanLabel(a.nameFa);

            return (
              <div
                key={a.id}
                className="w-full rounded-2xl p-3.5 border transition-all"
                style={{
                  borderColor: isSelected ? theme.primary : theme.border,
                  background: isSelected ? `color-mix(in srgb, ${theme.primary} 9%, ${theme.surface})` : theme.surface,
                }}
              >
                <div className="flex items-start justify-between gap-2 mb-2.5">
                  <div className="min-w-0">
                    <p className="text-app font-black text-xs sm:text-sm truncate">{cleanName}</p>
                    <p className="text-primary text-[11.5px] font-bold mt-0.5 truncate">{a.reciter}</p>
                    <p className="text-muted text-[10.5px] mt-0.5 truncate">{a.originFa}</p>
                  </div>
                  {isSelected && (
                    <span
                      className="px-2.5 py-1 rounded-full text-[10px] font-black flex items-center gap-1 shrink-0"
                      style={{ background: theme.primary, color: theme.bg }}
                    >
                      <Check size={11} strokeWidth={3} /> فعال
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-2.5 border-t" style={{ borderColor: theme.border }}>
                  <button
                    type="button"
                    onClick={() => void handlePreview(a)}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold border transition-all shrink-0 active:scale-95"
                    style={{
                      borderColor: isPreviewing ? '#f87171' : theme.border,
                      background: isPreviewing ? 'rgba(248, 113, 113, 0.12)' : theme.bg,
                      color: isPreviewing ? '#fca5a5' : theme.accent,
                    }}
                  >
                    {isPreviewing ? 'توقف صدا' : 'پیش‌شنوایی'}
                  </button>

                  {!isDownloaded ? (
                    <button
                      type="button"
                      disabled={isDownloading}
                      onClick={() => void handleDownloadAdhan(a)}
                      className="flex-1 min-h-[40px] py-2 rounded-xl text-xs font-black disabled:opacity-60 active:scale-95"
                      style={{ background: theme.primary, color: theme.bg }}
                    >
                      {isDownloading ? 'در حال ذخیره آفلاین...' : 'دانلود و ذخیره آفلاین'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        await applyAdhan(a.id);
                        setAdhanNotice(`«${a.reciter}» به عنوان مؤذن اصلی انتخاب شد.`);
                      }}
                      className="flex-1 min-h-[40px] py-2 rounded-xl text-xs font-black active:scale-95"
                      style={{
                        background: isSelected ? `color-mix(in srgb, ${theme.primary} 16%, transparent)` : theme.primary,
                        color: isSelected ? theme.primary : theme.bg,
                      }}
                    >
                      {isSelected ? '✓ مؤذن فعال شما' : 'انتخاب این مؤذن'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }
  // ۹. زیرصفحه لاگ‌های فنی
  if (section === 'logs') {
    return (
      <div className="w-full max-w-xl mx-auto px-3.5 pt-4 pb-28 animate-fade-in" dir={dir}>
        <SubHeader title="گزارش فنی و وضعیت سیستم" />
        <div className="flex gap-2 mb-3">
          <button
            type="button"
            onClick={() => setLogs(getDiagnosticLogs())}
            className="px-3.5 py-2 rounded-xl text-xs font-bold"
            style={{ background: theme.primary, color: theme.bg }}
          >
            بروزرسانی گزارش
          </button>
          <button
            type="button"
            onClick={() => {
              clearDiagnosticLogs();
              setLogs([]);
            }}
            className="px-3.5 py-2 rounded-xl text-xs font-bold border text-muted"
            style={{ borderColor: theme.border }}
          >
            پاک کردن
          </button>
        </div>
        {logs.length === 0 ? (
          <p className="text-muted text-xs py-8 text-center">گزارشی ثبت نشده است.</p>
        ) : (
          <div className="space-y-2 text-left" dir="ltr">
            {logs.map((l, idx) => (
              <div key={idx} className="p-2.5 rounded-xl text-[10px] font-mono border" style={{ borderColor: theme.border }}>
                <div className="font-bold" style={{ color: l.level === 'error' ? '#fca5a5' : theme.primary }}>
                  [{l.level.toUpperCase()}] {l.scope} - {l.timestamp.slice(11, 19)}
                </div>
                <div className="text-app mt-0.5" dir="rtl">{l.message}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // ============================================================================
  // صفحه اصلی تنظیمات ۲۰۲۶: معماری ۴لایه (هویت + بنتوی عبادی + دِک ظاهر + سیستم آرام)
  // ============================================================================
  const offlineReadyCount = getOfflineReadyPreAdhanTracks().length + getOfflineReadyPostAdhanTracks().length;
  const offlineTotalCount = Math.max(
    offlineReadyCount,
    getEffectivePreAdhanTracks().length + getEffectivePostAdhanTracks().length
  );
  const offlinePct = offlineTotalCount > 0 ? Math.min(100, Math.round((offlineReadyCount / offlineTotalCount) * 100)) : 100;
  const allPermsReady = notifPermState === 'granted' && exactAlarmPerm.granted && fullScreenPerm.granted;
  const syncSnap = getCachedGlobalSyncSnapshot();
  const activeThemeObj = allThemes.find((th) => th.id === themeId);
  const activeMethodLabel = (() => {
    const m = methods.find((x) => x.id === currentMethod);
    if (!m) return 'Tehran';
    return lang === 'en' ? m.nameEn : lang === 'es' ? m.nameEs : m.name;
  })();

  const GroupedRow = ({
    icon: Icon,
    title,
    value,
    onClick,
    accent,
  }: {
    icon: typeof Palette;
    title: string;
    value: string;
    onClick: () => void;
    accent?: boolean;
  }) => (
    <button
      type="button"
      onClick={onClick}
      data-row-stacked="true"
      className="w-full min-h-[54px] px-3.5 py-3 flex items-center justify-between gap-2.5 transition-colors active:bg-white/5"
    >
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
          style={{
            background: accent
              ? `color-mix(in srgb, ${theme.accent} 16%, transparent)`
              : `color-mix(in srgb, ${theme.primary} 12%, transparent)`,
          }}
        >
          <Icon size={17} color={accent ? theme.accent : theme.primary} />
        </div>
        <div className="min-w-0 flex-1 text-right">
          <div className="text-xs sm:text-[13px] font-bold text-app leading-snug truncate">{title}</div>
          {value && (
            <div className="text-[11px] text-muted mt-0.5 truncate">{value}</div>
          )}
        </div>
      </div>
      <ChevronLeft size={16} className="text-muted shrink-0" />
    </button>
  );

  return (
    <div
      data-settings-redesign-2026="true"
      className="w-full max-w-xl mx-auto px-3.5 pt-4 pb-32 animate-fade-in"
      dir={dir}
    >
      {showGuide && <Suspense fallback={null}><AppTutorialModal onClose={() => setShowGuide(false)} /></Suspense>}
      {showPreAdhanModal && <AdhanStudioAndTravelModal initialSection="studio" onClose={() => setShowPreAdhanModal(false)} />}
      {showVipModal && <Suspense fallback={null}><VipAnalyticsModal initialTab="vip" onClose={() => setShowVipModal(false)} /></Suspense>}
      {showGlobalSyncHub && (
        <GlobalSyncHubModal
          onClose={() => setShowGlobalSyncHub(false)}
          onOpenAuth={onExitGuest}
          onAppliedAdhan={(id) => setGuestAdhanId(id)}
        />
      )}

      {/* هدر ادیتوریال تنظیمات */}
      <div className="flex items-center justify-between gap-2 mb-4">
        <div>
          <h1 className="text-2xl font-black text-app tracking-tight">{t('settings.title')}</h1>
        </div>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className="min-h-[38px] px-3.5 py-1.5 rounded-full border text-xs font-bold flex items-center gap-1.5 transition-transform active:scale-95"
          style={{
            background: `color-mix(in srgb, ${theme.primary} 12%, ${theme.surface})`,
            borderColor: `color-mix(in srgb, ${theme.primary} 28%, ${theme.border})`,
            color: theme.primary,
          }}
        >
          <HelpCircle size={14} />
          <span>{t('settings.guide')}</span>
        </button>
      </div>

      {/* لایه ۱: کارت هویت جمع‌وجور + ورود ابری در دسترس + خلاصه آرام کارنامه */}
      <section
        className="rounded-3xl p-4 mb-3.5 border space-y-3 relative overflow-hidden"
        style={{
          background: `linear-gradient(160deg, color-mix(in srgb, ${theme.primary} 10%, ${theme.surface}) 0%, ${theme.surface} 70%)`,
          borderColor: theme.border,
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 shadow-sm"
              style={{ background: theme.primary }}
            >
              <User size={20} color={theme.bg} />
            </div>
            <div className="min-w-0">
              <p className="text-app font-black text-sm truncate">
                {profile?.display_name || (user ? t('common.noorUser') : t('common.guest'))}
              </p>
              <p className="text-[11px] font-bold text-primary truncate">{dash.levelTitle}</p>
            </div>
          </div>

          {!user && onExitGuest ? (
            <button
              type="button"
              onClick={onExitGuest}
              className="min-h-[36px] px-3 py-1.5 rounded-xl text-[11px] font-black flex items-center gap-1.5 shrink-0 active:scale-95"
              style={{ background: theme.primary, color: theme.bg }}
            >
              <LogIn size={13} />
              <span>{dir === 'rtl' ? 'ورود ابری' : 'Sign in'}</span>
            </button>
          ) : (
            <div className="flex gap-1 shrink-0">
              {([7, 30, 90] as PeriodRange[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setPeriod(d)}
                  className="px-2 py-1 rounded-lg text-[10px] font-bold"
                  style={{
                    background: period === d ? theme.primary : `color-mix(in srgb, ${theme.primary} 10%, transparent)`,
                    color: period === d ? theme.bg : theme.textMuted,
                  }}
                >
                  {d === 7 ? t('settings.period7') : d === 30 ? t('settings.period30') : t('settings.period90')}
                </button>
              ))}
            </div>
          )}
        </div>

        {!user && dash.totalCount === 0 && dash.totalRounds === 0 && dash.streakDays === 0 ? (
          <p
            data-settings-guest-empty-hint="true"
            className="text-[11px] text-muted leading-relaxed pt-1 border-t"
            style={{ borderColor: theme.border }}
          >
            {dir === 'rtl'
              ? 'با ثبت اولین ذکر یا ورود به حساب ابری، خلاصهٔ کارنامه معنوی شما اینجا نمایش داده می‌شود.'
              : 'Your spiritual summary will appear here once you log your first dhikr or sign in.'}
          </p>
        ) : (
          <>
            {/* سینی یکپارچه آمار با خطوط جداکنندهٔ ظریف */}
            <div
              className="grid grid-cols-3 divide-x divide-x-reverse rounded-2xl border py-2.5 text-center"
              style={{ background: `color-mix(in srgb, ${theme.bg} 75%, transparent)`, borderColor: theme.border }}
            >
              <div className="px-1">
                <p className="text-sm font-black text-primary tabular-nums">{dash.totalCount.toLocaleString('fa-IR')}</p>
                <p className="text-[10px] text-muted mt-0.5">{t('settings.statTotalDhikr')}</p>
              </div>
              <div className="px-1" style={{ borderColor: theme.border }}>
                <p className="text-sm font-black text-accent tabular-nums">{dash.totalRounds.toLocaleString('fa-IR')}</p>
                <p className="text-[10px] text-muted mt-0.5">{t('settings.statRounds')}</p>
              </div>
              <div className="px-1" style={{ borderColor: theme.border }}>
                <p className="text-sm font-black text-primary tabular-nums">{dash.streakDays.toLocaleString('fa-IR')} روز</p>
                <p className="text-[10px] text-muted mt-0.5">{t('settings.statStreak')}</p>
              </div>
            </div>

            {topDhikrObj && (
              <p className="text-[11px] text-muted text-center" data-settings-top-dhikr="true">
                محبوب‌ترین ذکر شما: <strong className="text-app">{topDhikrObj.arabic}</strong>
              </p>
            )}

            {!user && onExitGuest && (
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <span className="text-[10.5px] text-muted truncate">
                  {dir === 'rtl' ? 'بازهٔ نمایش کارنامه:' : 'Range:'}
                </span>
                <div className="flex gap-1 shrink-0">
                  {([7, 30, 90] as PeriodRange[]).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setPeriod(d)}
                      className="px-2 py-0.5 rounded-lg text-[10px] font-bold"
                      style={{
                        background: period === d ? theme.primary : `color-mix(in srgb, ${theme.primary} 10%, transparent)`,
                        color: period === d ? theme.bg : theme.textMuted,
                      }}
                    >
                      {d === 7 ? t('settings.period7') : d === 30 ? t('settings.period30') : t('settings.period90')}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {/* جایگاه منطقی حلقه ختم خانوادگی کنار پروفایل کاربری */}
      <div className="mb-5">
        <KhatmSettingsCard />
      </div>

      {/* لایه ۲: هسته عبادی و صوتی (بنتوی نامتقارن + پنل افق و محاسبه) */}
      <p className="text-[11.5px] font-bold text-muted mb-2.5 px-1">{t('settings.catPrayer')}</p>
      <div className="space-y-2.5 mb-6" data-settings-prayer-bento="true">
        {/* کارت شاخص تمام‌عرض: صدای مؤذن و مدت پخش اذان */}
        <button
          type="button"
          onClick={() => setSection('adhan')}
          data-row-stacked="true"
          className="w-full rounded-2xl p-3.5 border flex items-center justify-between gap-3 text-right transition-transform active:scale-[0.99]"
          style={{
            background: `linear-gradient(145deg, color-mix(in srgb, ${theme.primary} 14%, ${theme.surface}) 0%, ${theme.surface} 100%)`,
            borderColor: `color-mix(in srgb, ${theme.primary} 36%, ${theme.border})`,
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06)',
          }}
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
              style={{ background: `color-mix(in srgb, ${theme.primary} 20%, transparent)` }}
            >
              <Volume2 size={20} color={theme.primary} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-black text-app leading-snug truncate">{t('settings.rowAdhan')}</div>
              <div className="text-[11px] font-bold mt-0.5 truncate" style={{ color: theme.primary }}>
                {rotationSettings.adhan.enabled
                  ? `🎲 تنوع خودکار (${getIntervalLabelFa(rotationSettings.adhan.interval)})`
                  : selectedAdhanObj.reciter.replace('مرحوم ', '').replace('استاد ', '')}
              </div>
            </div>
          </div>
          <ChevronLeft size={17} className="text-muted shrink-0" />
        </button>

        {/* ردیف بنتوی دوکاشی: مرکز صوت‌های آفلاین + فصل نور */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setSection('offline_vault')}
            data-row-stacked="true"
            className="rounded-2xl p-3.5 border text-right flex flex-col justify-between gap-2.5 min-h-[112px] transition-transform active:scale-[0.98]"
            style={{ background: theme.surface, borderColor: theme.border }}
          >
            <div className="flex items-center justify-between gap-1.5">
              <span
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: `color-mix(in srgb, ${theme.primary} 14%, transparent)` }}
              >
                <Download size={17} color={theme.primary} />
              </span>
              <span
                className="px-2 py-0.5 rounded-full text-[10px] font-black tabular-nums"
                style={{
                  background: `color-mix(in srgb, ${theme.primary} 15%, transparent)`,
                  color: theme.primary,
                }}
              >
                {dir === 'rtl'
                  ? `${toFaDigits(offlineReadyCount)}/${toFaDigits(offlineTotalCount)}`
                  : `${offlineReadyCount}/${offlineTotalCount}`}
              </span>
            </div>
            <div className="min-w-0">
              <div className="text-xs font-black text-app leading-snug line-clamp-2">
                {dir === 'rtl' ? 'مرکز صوت‌های آفلاین' : 'Offline Audio Vault'}
              </div>
              <div className="text-[10.5px] text-muted mt-0.5 truncate">
                {dir === 'rtl' ? `${toFaDigits(offlineReadyCount)} صوت آماده پخش` : `${offlineReadyCount} ready`}
              </div>
              <div className="h-1 w-full rounded-full bg-white/10 overflow-hidden mt-2">
                <div
                  className="h-full rounded-full transition-all"
                  style={{ width: `${offlinePct}%`, background: theme.primary }}
                />
              </div>
            </div>
          </button>

          <div data-settings-fasl-noor="true" className="h-full">
            <button
              type="button"
              onClick={() => setSection('fasl_noor')}
              data-row-stacked="true"
              className="w-full h-full rounded-2xl p-3.5 border text-right flex flex-col justify-between gap-2.5 min-h-[112px] transition-transform active:scale-[0.98]"
              style={{
                background: `linear-gradient(155deg, color-mix(in srgb, ${theme.accent} 13%, ${theme.surface}) 0%, ${theme.surface} 100%)`,
                borderColor: `color-mix(in srgb, ${theme.accent} 42%, ${theme.border})`,
              }}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{ background: `color-mix(in srgb, ${theme.accent} 18%, transparent)` }}
                >
                  <Crown size={17} color={theme.accent} />
                </span>
                <span
                  className="px-2 py-0.5 rounded-full text-[10px] font-black"
                  style={{
                    background: faslEnabled
                      ? `color-mix(in srgb, ${theme.primary} 18%, transparent)`
                      : `color-mix(in srgb, ${theme.accent} 18%, transparent)`,
                    color: faslEnabled ? theme.primary : theme.accent,
                  }}
                >
                  {faslEnabled ? 'فعال' : 'اختیاری'}
                </span>
              </div>
              <div className="min-w-0">
                <div className="text-xs font-black text-app leading-snug truncate">فصل نور</div>
                <div className="text-[10.5px] text-muted mt-0.5 line-clamp-2 leading-relaxed">
                  {faslEnabled ? 'دعای رجب، شعبان و رمضان فعال است' : 'والپیپر و دعای ماه‌های نور'}
                </div>
              </div>
            </button>
          </div>
        </div>

        {/* پنل یکپارچه افق و روش محاسبه */}
        <div
          className="rounded-2xl border overflow-hidden divide-y"
          style={{ background: theme.surface, borderColor: theme.border }}
        >
          <GroupedRow
            icon={MapPin}
            title={t('settings.rowCity')}
            value={customGps ? 'GPS · ' + getCityDisplayName(currentCity, lang) : getCityDisplayName(currentCity, lang)}
            onClick={() => setSection('city')}
          />
          <div style={{ borderColor: theme.border }}>
            <GroupedRow
              icon={BookOpen}
              title={t('settings.rowMethod')}
              value={activeMethodLabel}
              onClick={() => setSection('method')}
            />
          </div>
        </div>
      </div>

      {/* لایه ۳: ظاهر، خوانایی و شخصی‌سازی (شبکه ۲×۲ بصری بدون کادر طلایی اضافی) */}
      <p className="text-[11.5px] font-bold text-muted mb-2.5 px-1">{t('settings.catAppearance')}</p>
      <div className="grid grid-cols-2 gap-2.5 mb-6" data-settings-appearance-deck="true">
        <button
          type="button"
          onClick={() => setSection('theme')}
          data-row-stacked="true"
          className="rounded-2xl p-3.5 border text-right flex flex-col justify-between gap-2.5 min-h-[104px] transition-transform active:scale-[0.98]"
          style={{ background: theme.surface, borderColor: theme.border }}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: `color-mix(in srgb, ${theme.primary} 14%, transparent)` }}
            >
              <Palette size={16} color={theme.primary} />
            </span>
            <span className="flex items-center gap-1 shrink-0" aria-hidden="true">
              <span className="w-3 h-3 rounded-full border border-white/20" style={{ background: theme.bg }} />
              <span className="w-3 h-3 rounded-full border border-white/20" style={{ background: theme.primary }} />
              <span className="w-3 h-3 rounded-full border border-white/20" style={{ background: theme.accent }} />
            </span>
          </div>
          <div className="min-w-0">
            <div className="text-xs font-black text-app leading-snug truncate">{t('settings.rowTheme')}</div>
            <div className="text-[10.5px] text-muted mt-0.5 truncate">
              {activeThemeObj?.[lang === 'fa' ? 'nameFa' : 'nameEn'] ?? 'زمردی شب'}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSection('customize')}
          data-row-stacked="true"
          className="rounded-2xl p-3.5 border text-right flex flex-col justify-between gap-2.5 min-h-[104px] transition-transform active:scale-[0.98]"
          style={{ background: theme.surface, borderColor: theme.border }}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: `color-mix(in srgb, ${theme.primary} 14%, transparent)` }}
            >
              <LayoutGrid size={16} color={theme.primary} />
            </span>
            <ChevronLeft size={15} className="text-muted shrink-0" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-black text-app leading-snug truncate">{t('settings.rowCustomize')}</div>
            <div className="text-[10.5px] text-muted mt-0.5 truncate">{t('settings.rowCustomizeVal')}</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSection('typography')}
          data-row-stacked="true"
          className="rounded-2xl p-3.5 border text-right flex flex-col justify-between gap-2.5 min-h-[104px] transition-transform active:scale-[0.98]"
          style={{ background: theme.surface, borderColor: theme.border }}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: `color-mix(in srgb, ${theme.primary} 14%, transparent)` }}
            >
              <Type size={16} color={theme.primary} />
            </span>
            <span className="text-[11px] font-bold text-primary/90 shrink-0" aria-hidden="true">
              بِسمِ الله
            </span>
          </div>
          <div className="min-w-0">
            <div className="text-xs font-black text-app leading-snug truncate">{t('settings.rowTypography')}</div>
            <div className="text-[10.5px] text-muted mt-0.5 truncate">
              {selectedFontObj.nameFa.replace('فونت ', '').split(' ')[0]}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSection('language')}
          data-row-stacked="true"
          className="rounded-2xl p-3.5 border text-right flex flex-col justify-between gap-2.5 min-h-[104px] transition-transform active:scale-[0.98]"
          style={{ background: theme.surface, borderColor: theme.border }}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: `color-mix(in srgb, ${theme.primary} 14%, transparent)` }}
            >
              <Globe size={16} color={theme.primary} />
            </span>
            <span
              className="px-2 py-0.5 rounded-full text-[10px] font-black"
              style={{ background: theme.surfaceAlt, color: theme.text }}
            >
              {LANGUAGE_OPTIONS.find((l) => l.id === lang)?.nativeName ?? 'فارسی'}
            </span>
          </div>
          <div className="min-w-0">
            <div className="text-xs font-black text-app leading-snug truncate">{t('settings.rowLanguage')}</div>
            <div className="text-[10.5px] text-muted mt-0.5 truncate">
              {dir === 'rtl' ? 'فارسی · English · Español' : 'FA · EN · ES'}
            </div>
          </div>
        </button>
      </div>

      {/* لایه ۴: همگام‌سازی ابری، کارنامه معنوی، پشتیبان‌گیری و اعلان‌ها */}
      <p className="text-[11.5px] font-bold text-muted mb-2.5 px-1">{t('settings.catCloud')}</p>
      <div className="space-y-3 mb-6">
        <div
          className="rounded-2xl border overflow-hidden divide-y"
          style={{ background: theme.surface, borderColor: theme.border }}
        >
          <GroupedRow
            icon={RefreshCw}
            title={t('settings.rowGlobalSync')}
            value={
              syncSnap.updateAvailable
                ? t('settings.rowGlobalSyncUpdate')
                : formatDigits(syncSnap.mediaItems.length) + ' ' + t('settings.rowGlobalSyncCount')
            }
            onClick={() => setShowGlobalSyncHub(true)}
            accent={Boolean(syncSnap.updateAvailable || syncSnap.mediaItems.length > 0)}
          />
          <div style={{ borderColor: theme.border }}>
            <GroupedRow
              icon={Crown}
              title={t('settings.rowAnalytics')}
              value={t('settings.rowAnalyticsVal')}
              onClick={() => setShowVipModal(true)}
            />
          </div>
          <div style={{ borderColor: theme.border }}>
            <GroupedRow
              icon={Database}
              title={t('settings.rowBackup')}
              value={t('settings.rowBackupVal')}
              onClick={() => {
                setBackupNotice(null);
                setSection('backup');
              }}
            />
          </div>
          <div className="px-3.5 py-3" style={{ borderColor: theme.border }}>
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{ background: `color-mix(in srgb, ${theme.primary} 12%, transparent)` }}
                >
                  <Bell size={17} color={theme.primary} />
                </div>
                <span className="text-app font-bold text-xs sm:text-[13px] truncate">{t('settings.rowNotifications')}</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={notifEnabled}
                onClick={() => void toggleNotifications()}
                className="w-11 h-6 rounded-full transition-all relative shrink-0"
                style={{
                  background: notifEnabled ? theme.primary : `color-mix(in srgb, ${theme.textMuted} 25%, transparent)`,
                }}
              >
                <div
                  className="absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all shadow-sm"
                  style={{ right: notifEnabled ? '2px' : '22px' }}
                />
              </button>
            </div>
            {notifMessage && <p className="text-[11px] text-primary mt-2 pr-12">{notifMessage}</p>}
            {!notifSupported && (
              <div className="flex items-center gap-2 mt-2 pt-2 border-t text-muted text-[11px]" style={{ borderColor: theme.border }}>
                <AlertCircle size={13} color={theme.accent} />
                <span>{t('settings.notifAndroidOnly')}</span>
              </div>
            )}
          </div>
        </div>

        {/* کارت هوشمند سلامت مجوزها و اعلان دائمی نوار بالا (بدون کادر تو‌در‌تو + سوییچ‌های یک‌رنگ) */}
        <div
          data-permission-manager="true"
          className="rounded-2xl border overflow-hidden divide-y"
          style={{
            borderColor: !allPermsReady ? 'rgba(251, 191, 36, 0.55)' : theme.border,
            background: notifPermState !== 'granted' ? 'rgba(245, 158, 11, 0.08)' : theme.surface,
          }}
        >
          {/* هدر وضعیت سلامت */}
          <div className="px-3.5 py-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                style={{
                  background: allPermsReady
                    ? `color-mix(in srgb, ${theme.primary} 15%, transparent)`
                    : 'rgba(251, 191, 36, 0.18)',
                }}
              >
                <Shield size={17} color={allPermsReady ? theme.primary : theme.accent} />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-[13px] font-black text-app truncate">
                  سلامت اعلان‌ها و نوار بالای گوشی
                </p>
                <p className="text-[10.5px] text-muted mt-0.5 truncate">
                  {notifPermState === 'granted'
                    ? 'مجوز پخش سر وقت اذان و سوره فعال است'
                    : 'برای پخش اذان، مجوز اعلان را فعال کنید'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {allPermsReady && (
                <span
                  className="px-2 py-0.5 rounded-full text-[10px] font-black"
                  style={{
                    background: `color-mix(in srgb, ${theme.primary} 16%, transparent)`,
                    color: theme.primary,
                  }}
                >
                  آماده
                </span>
              )}
              <button
                type="button"
                data-permission-recheck-btn="true"
                onClick={() => void handleRequestOrOpenNotifPermission()}
                className="px-2.5 py-1 rounded-xl text-[10.5px] font-black active:scale-95"
                style={{
                  background: allPermsReady ? theme.bg : theme.accent,
                  color: allPermsReady ? theme.primary : theme.bg,
                  border: allPermsReady ? `1px solid ${theme.border}` : 'none',
                }}
              >
                {allPermsReady ? 'بررسی مجدد' : 'درخواست مجوز'}
              </button>
            </div>
          </div>

          {/* راهنمای هوشمند و برندمحور پایداری اعلان (استاندارد جهانی — فقط در صورت نیاز گوشی کاربر) */}
          {(() => {
            if (!Capacitor.isNativePlatform() || !deviceReliability) return null;
            const rawLang = typeof document !== 'undefined' ? document.documentElement.lang : 'fa';
            const uiLang: 'fa' | 'en' | 'es' = rawLang === 'en' || rawLang === 'es' ? rawLang : 'fa';
            const guidance = getDeviceReliabilityGuidance(deviceReliability, uiLang);
            if (!guidance) return null;
            return (
              <div
                data-device-reliability-guide="true"
                data-oem-family={deviceReliability.oemFamily}
                className="px-3.5 py-2.5 flex items-center justify-between gap-2.5"
                style={{ borderColor: theme.border }}
              >
                <div className="min-w-0">
                  <p className="text-[11.5px] font-bold text-app">{guidance.title}</p>
                  <p className="text-[10px] text-muted mt-0.5 leading-relaxed">{guidance.description}</p>
                </div>
                <button
                  type="button"
                  data-device-reliability-action={guidance.action}
                  onClick={() => {
                    if (guidance.action === 'autostart') {
                      void openDeviceAutoStartSettings();
                    } else {
                      void openDeviceBatterySettings();
                    }
                  }}
                  className="min-h-[34px] px-3 py-1.5 rounded-xl border text-[10.5px] font-black shrink-0 active:scale-95"
                  style={{
                    background: theme.bg,
                    borderColor: `color-mix(in srgb, ${theme.primary} 42%, ${theme.border})`,
                    color: theme.primary,
                  }}
                >
                  {guidance.buttonLabel}
                </button>
              </div>
            );
          })()}

          {/* تنظیمات اعلان دائمی هدر گوشی + عدد نوار بالا + هلال ماه + دمای هوا */}
          <div
            data-header-notif-toggle="true"
            className="px-3.5 py-3 space-y-3"
            style={{ borderColor: theme.border }}
          >
            <div className="flex items-center justify-between gap-2.5">
              <div className="min-w-0">
                <p className="text-xs font-bold text-app">اعلان دائمی هدر گوشی (تاریخ و شمارش معکوس)</p>
                <p className="text-[10.5px] text-muted mt-0.5">
                  بی‌صدا، بدون مصرف باتری و همیشه در دسترس
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={headerNotifCfg.enabled}
                onClick={async () => {
                  const nextEnabled = !headerNotifCfg.enabled;
                  if (nextEnabled && Capacitor.isNativePlatform() && notifPermState !== 'granted') {
                    const status = await requestPermission().catch(() => 'denied' as const);
                    if (status !== 'granted') {
                      setPermFeedback('برای نمایش اعلان دائمی هدر گوشی، ابتدا مجوز اعلان را فعال کنید.');
                      return;
                    }
                  }
                  const saved = saveHeaderNotifConfig({ enabled: nextEnabled });
                  setHeaderNotifCfg(saved);
                  await syncPersistentHeaderNotificationFromStorage({
                    enabled: saved.enabled,
                    showWeather: saved.showWeather,
                  });
                  setPermFeedback(
                    nextEnabled
                      ? 'اعلان دائمی تاریخ شمسی و اذان بعدی در هدر گوشی فعال شد.'
                      : 'اعلان دائمی هدر گوشی غیرفعال شد.'
                  );
                }}
                className="w-11 h-6 rounded-full p-0.5 flex items-center shrink-0 transition-all"
                style={{
                  background: headerNotifCfg.enabled ? theme.primary : 'rgba(255, 255, 255, 0.16)',
                  justifyContent: headerNotifCfg.enabled ? 'flex-start' : 'flex-end',
                }}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow flex items-center justify-center">
                  {headerNotifCfg.enabled && <Check size={11} color="#065F46" strokeWidth={3} />}
                </span>
              </button>
            </div>

            {headerNotifCfg.enabled && (
              <div
                data-header-badge-mode="true"
                className="pt-2.5 border-t space-y-3"
                style={{ borderColor: theme.border }}
              >
                <div>
                  <p className="text-[11px] font-bold text-app mb-1.5">عدد نوار بالای گوشی</p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'ramadan_smart', label: 'هوشمند رمضانی' },
                        { id: 'jalali', label: 'روز شمسی' },
                        { id: 'hijri', label: 'روز قمری' },
                      ] as { id: HeaderStatusBadgeMode; label: string }[]
                    ).map((opt) => {
                      const active = headerBadgeMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          data-badge-mode-opt={opt.id}
                          aria-pressed={active}
                          onClick={async () => {
                            const nextM = setHeaderBadgeMode(opt.id);
                            setHeaderBadgeModeState(nextM);
                            await syncPersistentHeaderNotificationFromStorage({ badgeMode: nextM });
                            setPermFeedback(`عدد نوار بالا روی «${opt.label}» تنظیم شد.`);
                          }}
                          className="min-h-[34px] py-1.5 px-1.5 rounded-xl border text-[10.5px] font-black text-center transition-all active:scale-95"
                          style={{
                            background: active ? `color-mix(in srgb, ${theme.primary} 18%, transparent)` : theme.bg,
                            borderColor: active ? theme.primary : theme.border,
                            color: active ? theme.primary : theme.textMuted,
                          }}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[10.5px] mt-1.5 text-muted">
                    {(() => {
                      const hp = getHijriParts(new Date(), hijriOffset);
                      const jDayStr = toFaDigits(new Intl.DateTimeFormat('fa-IR-u-ca-persian', { day: 'numeric' }).format(new Date()));
                      if (headerBadgeMode === 'hijri') {
                        return `عدد فعلی نوار بالا: ${toFaDigits(hp.hd)} (${hp.formattedFa})`;
                      }
                      if (headerBadgeMode === 'jalali') {
                        return `عدد فعلی نوار بالا: ${jDayStr} (روز شمسی)`;
                      }
                      return hp.isRamadan
                        ? `عدد فعلی نوار بالا: ${toFaDigits(hp.hd)} (حالت هوشمند · ماه رمضان)`
                        : `عدد فعلی نوار بالا: ${jDayStr} (شمسی — با آغاز رمضان خودکار قمری می‌شود)`;
                    })()}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold text-app">تنظیم دقیق هلال ماه قمری</p>
                    <p className="text-[10px] text-muted">انطباق روز رمضان و مناسبت‌ها با رؤیت هلال</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0" data-hijri-offset-control="true">
                    {([-1, 0, 1] as HijriOffsetDays[]).map((off) => {
                      const active = hijriOffset === off;
                      const lbl = off === -1 ? '−۱ روز' : off === 1 ? '+۱ روز' : 'پیش‌فرض';
                      return (
                        <button
                          key={off}
                          type="button"
                          data-hijri-offset={String(off)}
                          aria-pressed={active}
                          onClick={async () => {
                            const savedOff = setHijriOffsetDays(off);
                            setHijriOffsetState(savedOff);
                            await syncPersistentHeaderNotificationFromStorage({ hijriOffsetDays: savedOff });
                            setPermFeedback(`تنظیم هلال ماه قمری روی «${lbl}» ذخیره شد.`);
                          }}
                          className="min-h-[30px] px-2 py-1 rounded-lg border text-[10px] font-black transition-all active:scale-95"
                          style={{
                            background: active ? `color-mix(in srgb, ${theme.primary} 20%, transparent)` : theme.bg,
                            borderColor: active ? theme.primary : theme.border,
                            color: active ? theme.primary : theme.textMuted,
                          }}
                        >
                          {lbl}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div
                  className="pt-2.5 border-t flex items-center justify-between gap-2"
                  style={{ borderColor: theme.border }}
                >
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold text-app">نمایش دمای هوا در اعلان</p>
                    <p className="text-[10px] text-muted">از کش آمادهٔ برنامه · بدون مصرف اینترنت اضافه</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={headerNotifCfg.showWeather}
                    onClick={async () => {
                      const nextW = !headerNotifCfg.showWeather;
                      const saved = saveHeaderNotifConfig({ showWeather: nextW });
                      setHeaderNotifCfg(saved);
                      await syncPersistentHeaderNotificationFromStorage({
                        enabled: saved.enabled,
                        showWeather: saved.showWeather,
                      });
                    }}
                    className="w-10 h-5 rounded-full p-0.5 flex items-center shrink-0 transition-all"
                    style={{
                      background: headerNotifCfg.showWeather ? theme.primary : 'rgba(255, 255, 255, 0.16)',
                      justifyContent: headerNotifCfg.showWeather ? 'flex-start' : 'flex-end',
                    }}
                  >
                    <span className="w-4 h-4 rounded-full bg-white shadow block" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {Capacitor.isNativePlatform() && !exactAlarmPerm.granted && (
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-2" style={{ borderColor: theme.border }}>
              <div className="min-w-0">
                <p className="text-xs font-bold text-app">آلارم دقیق (اندروید ۱۲ به بالا)</p>
                <p className="text-[10.5px] text-muted mt-0.5">برای جلوگیری از تأخیر در پخش اذان</p>
              </div>
              <button
                type="button"
                onClick={() => void openExactAlarmSettings()}
                className="px-3 py-1.5 rounded-xl text-[11px] font-black shrink-0"
                style={{ background: theme.accent, color: theme.bg }}
              >
                فعال‌سازی
              </button>
            </div>
          )}

          {Capacitor.isNativePlatform() && (fullScreenPerm.needsSettings || fullScreenPerm.apiLevel >= 34) && !fullScreenPerm.granted && (
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-2" style={{ borderColor: theme.border }}>
              <div className="min-w-0">
                <p className="text-xs font-bold text-app">نمایش تمام‌صفحه روی قفل گوشی</p>
                <p className="text-[10.5px] text-muted mt-0.5">برای باز شدن صفحه اذان و دکمه توقف روی قفل</p>
              </div>
              <button
                type="button"
                onClick={() => void openFullScreenIntentSettings()}
                className="px-3 py-1.5 rounded-xl text-[11px] font-black shrink-0"
                style={{ background: theme.accent, color: theme.bg }}
              >
                تنظیم مجوز
              </button>
            </div>
          )}

          <div
            className="px-3.5 py-2.5 flex items-center justify-between gap-2"
            style={{ background: `color-mix(in srgb, ${theme.bg} 55%, transparent)`, borderColor: theme.border }}
          >
            <button
              type="button"
              onClick={() => void openAppNotificationSettings()}
              className="text-[11px] font-bold"
              style={{ color: theme.primary }}
            >
              تنظیمات اعلان گوشی
            </button>
            <button
              type="button"
              onClick={refreshAllPermissions}
              className="text-[11px] font-bold text-muted"
            >
              بررسی مجدد وضعیت
            </button>
          </div>

          {permFeedback && (
            <div className="px-3.5 py-2 text-[11px] font-bold text-primary" style={{ borderColor: theme.border }}>
              {permFeedback}
            </div>
          )}
        </div>
      </div>

      {/* لایه ۵: اعتماد، پشتیبانی و درباره «وقت سحر» */}
      <p className="text-[11.5px] font-bold text-muted mb-2.5 px-1">{t('settings.catSupport')}</p>
      <div
        className="rounded-2xl border overflow-hidden divide-y mb-4"
        style={{ background: theme.surface, borderColor: theme.border }}
      >
        <GroupedRow
          icon={Shield}
          title={t('privacy.rowTitle')}
          value={t('privacy.rowVal')}
          onClick={() => {
            setConfirmDeleteAccount(false);
            setShowPrivacyModal(true);
          }}
        />
        <div
          onClick={() => setShowContactDeveloperModal(true)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') setShowContactDeveloperModal(true);
          }}
          className="px-3.5 py-3 flex items-center justify-between gap-2.5 cursor-pointer transition-colors active:bg-white/5"
          style={{ borderColor: theme.border }}
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center text-base shrink-0"
              style={{ background: `color-mix(in srgb, ${theme.primary} 14%, transparent)` }}
            >
              ✉️
            </div>
            <div className="min-w-0 flex-1 text-right">
              <p className="text-xs sm:text-[13px] font-bold text-app truncate">{t('settings.supportTitle')}</p>
              <p className="text-[11px] text-primary/90 mt-0.5 truncate" dir="ltr">
                ycnakbari@gmail.com
              </p>
              <p className="text-[10px] text-muted mt-0.5 truncate">
                {t('settings.supportSubtitle')}
              </p>
            </div>
          </div>
          <span
            className="px-3 py-1.5 rounded-xl text-[11px] font-black shrink-0"
            style={{ background: `color-mix(in srgb, ${theme.primary} 16%, transparent)`, color: theme.primary }}
          >
            {isRtl ? t('settings.supportBtn') + ' ←' : t('settings.supportBtn') + ' →'}
          </span>
        </div>
      </div>

      {/* کارت امضای ۶لایه «درباره وقت سحر» — کهکشان، کاشی‌کاری حرم، گنبد و مناره، هاله ورق طلا، بیت حافظ و امضای یاسین */}
      <section
        data-about-sahar-card="true"
        className="rounded-[30px] relative overflow-hidden border shadow-2xl min-h-[356px] flex flex-col justify-center"
        style={{
          background:
            'radial-gradient(ellipse 95% 68% at 18% 14%, rgba(20, 148, 126, 0.42) 0%, transparent 62%), radial-gradient(ellipse 84% 64% at 86% 86%, rgba(212, 168, 83, 0.22) 0%, transparent 64%), linear-gradient(162deg, #031714 0%, #06251F 48%, #02100D 100%)',
          borderColor: 'rgba(232, 198, 122, 0.56)',
          boxShadow: '0 18px 42px rgba(0, 0, 0, 0.52), inset 0 1px 0 rgba(254, 240, 138, 0.28)',
        }}
      >
        {/* لایه ۱، ۲، ۳ و ۵: کهکشان راه‌شیری زنده، گره‌چینی هندسی پررنگ و واضح، سیلوئت لطیف حرم و قاب محرابی */}
        <svg
          aria-hidden="true"
          viewBox="0 0 360 340"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 w-full h-full pointer-events-none select-none"
        >
          <defs>
            <filter id="saharNebulaBlur" x="-25%" y="-25%" width="150%" height="150%">
              <feGaussianBlur stdDeviation="14" />
            </filter>
            <linearGradient id="saharMilkyWayOuter" x1="0%" y1="50%" x2="100%" y2="50%">
              <stop offset="0%" stopColor="#0D9488" stopOpacity="0" />
              <stop offset="26%" stopColor="#2DD4BF" stopOpacity="0.28" />
              <stop offset="52%" stopColor="#99F6E4" stopOpacity="0.24" />
              <stop offset="76%" stopColor="#FDE68A" stopOpacity="0.2" />
              <stop offset="100%" stopColor="#0F766E" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="saharMilkyWayCore" x1="0%" y1="50%" x2="100%" y2="50%">
              <stop offset="0%" stopColor="#FEF3C7" stopOpacity="0" />
              <stop offset="38%" stopColor="#FEF3C7" stopOpacity="0.24" />
              <stop offset="62%" stopColor="#5EEAD4" stopOpacity="0.26" />
              <stop offset="100%" stopColor="#FEF3C7" stopOpacity="0" />
            </linearGradient>

            {/* لایه ۲: گره‌چینی هندسی اسلامی پررنگ و شفاف (ستاره هشت‌پر + لوزی‌های متقاطع فیروزه‌ای و طلایی) */}
            <pattern id="saharShrineTile" width="44" height="44" patternUnits="userSpaceOnUse">
              <path
                d="M22 2 L27.5 16.5 L42 22 L27.5 27.5 L22 42 L16.5 27.5 L2 22 L16.5 16.5 Z"
                fill="none"
                stroke="#F3D27A"
                strokeWidth="1.05"
                strokeOpacity="0.62"
              />
              <rect
                x="11"
                y="11"
                width="22"
                height="22"
                fill="none"
                stroke="#34D399"
                strokeWidth="0.8"
                strokeOpacity="0.42"
              />
              <rect
                x="11"
                y="11"
                width="22"
                height="22"
                transform="rotate(45 22 22)"
                fill="none"
                stroke="#FDE68A"
                strokeWidth="0.75"
                strokeOpacity="0.44"
              />
              <path
                d="M0 0 L11 11 M44 0 L33 11 M0 44 L11 33 M44 44 L33 33 M22 0 L22 6 M22 38 L22 44 M0 22 L6 22 M38 22 L44 22"
                stroke="#2DD4BF"
                strokeWidth="0.85"
                strokeOpacity="0.46"
              />
              <circle cx="22" cy="22" r="3.2" fill="none" stroke="#FEF08A" strokeWidth="0.85" strokeOpacity="0.58" />
              <circle cx="22" cy="22" r="1.1" fill="#FDE68A" fillOpacity="0.55" />
            </pattern>
            <radialGradient id="saharTileFade" cx="50%" cy="52%" r="66%">
              <stop offset="0%" stopColor="#fff" stopOpacity="0.34" />
              <stop offset="56%" stopColor="#fff" stopOpacity="0.68" />
              <stop offset="100%" stopColor="#fff" stopOpacity="1" />
            </radialGradient>
            <mask id="saharTileMask">
              <rect width="360" height="340" fill="url(#saharTileFade)" />
            </mask>

            <linearGradient id="saharDomeGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.3" />
              <stop offset="45%" stopColor="#14B8A6" stopOpacity="0.2" />
              <stop offset="100%" stopColor="#031512" stopOpacity="0.02" />
            </linearGradient>
            <linearGradient id="saharGoldStroke" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.92" />
              <stop offset="50%" stopColor="#D4A853" stopOpacity="0.52" />
              <stop offset="100%" stopColor="#FEF08A" stopOpacity="0.86" />
            </linearGradient>
          </defs>

          {/* لایه ۱: نوار کهکشان راه‌شیری (سحابی دولایه + غبار ستارگان) */}
          <g data-sahar-milkyway="true">
            <ellipse
              cx="182"
              cy="108"
              rx="230"
              ry="52"
              transform="rotate(-17 182 108)"
              fill="url(#saharMilkyWayOuter)"
              filter="url(#saharNebulaBlur)"
            />
            <ellipse
              cx="188"
              cy="106"
              rx="190"
              ry="22"
              transform="rotate(-17 188 106)"
              fill="url(#saharMilkyWayCore)"
              filter="url(#saharNebulaBlur)"
            />
            <g fill="#E6FFFA" opacity="0.56">
              <circle cx="24" cy="166" r="0.75" />
              <circle cx="42" cy="154" r="0.85" />
              <circle cx="58" cy="144" r="0.65" />
              <circle cx="71" cy="152" r="0.8" />
              <circle cx="88" cy="136" r="0.9" />
              <circle cx="104" cy="130" r="0.7" />
              <circle cx="118" cy="122" r="0.95" />
              <circle cx="131" cy="130" r="0.65" />
              <circle cx="145" cy="116" r="0.85" />
              <circle cx="158" cy="108" r="0.7" />
              <circle cx="174" cy="102" r="1.0" />
              <circle cx="192" cy="98" r="0.75" />
              <circle cx="206" cy="104" r="0.65" />
              <circle cx="222" cy="88" r="0.9" />
              <circle cx="238" cy="82" r="0.8" />
              <circle cx="252" cy="90" r="0.7" />
              <circle cx="268" cy="74" r="0.95" />
              <circle cx="284" cy="66" r="0.75" />
              <circle cx="298" cy="74" r="0.65" />
              <circle cx="314" cy="58" r="0.9" />
              <circle cx="332" cy="50" r="0.8" />
              <circle cx="346" cy="44" r="0.7" />
            </g>
          </g>

          {/* لایه ۲: کاشی‌کاری و گره‌چینی هندسی پررنگ و واضح */}
          <rect
            data-sahar-geometry-layer="true"
            width="360"
            height="340"
            fill="url(#saharShrineTile)"
            mask="url(#saharTileMask)"
            opacity="0.92"
          />

          {/* ستاره‌های چشمک‌زن در ۳ ریتم مستقل */}
          <g fill="#FEF9C3" className="sahar-twinkle-a">
            <circle cx="34" cy="36" r="1.35" />
            <circle cx="96" cy="56" r="1.45" />
            <circle cx="164" cy="42" r="1.15" />
            <circle cx="242" cy="38" r="1.35" />
            <circle cx="318" cy="52" r="1.5" />
            <circle cx="64" cy="136" r="1.2" />
            <circle cx="296" cy="122" r="1.25" />
          </g>
          <g fill="#A7F3D0" className="sahar-twinkle-b">
            <circle cx="76" cy="30" r="1.15" />
            <circle cx="134" cy="72" r="1.25" />
            <circle cx="214" cy="26" r="1.2" />
            <circle cx="274" cy="88" r="1.3" />
            <circle cx="336" cy="84" r="1.15" />
            <circle cx="44" cy="96" r="1.1" />
            <circle cx="228" cy="128" r="1.2" />
          </g>
          <g fill="#FDE68A" className="sahar-twinkle-c">
            <circle cx="114" cy="34" r="1.05" />
            <circle cx="194" cy="64" r="1.25" />
            <circle cx="262" cy="52" r="1.15" />
            <circle cx="304" cy="30" r="1.3" />
            <circle cx="84" cy="108" r="1.1" />
            <circle cx="326" cy="144" r="1.15" />
          </g>

          {/* ستاره‌های چهارپرِ درخشان */}
          <g fill="#FFFBEB" className="sahar-star-glint">
            <path d="M108 72 L109.3 75.5 L112.8 76.8 L109.3 78.1 L108 81.6 L106.7 78.1 L103.2 76.8 L106.7 75.5 Z" />
            <path d="M278 48 L279.2 51.2 L282.4 52.4 L279.2 53.6 L278 56.8 L276.8 53.6 L273.6 52.4 L276.8 51.2 Z" />
            <path d="M322 96 L323 98.6 L325.6 99.6 L323 100.6 L322 103.2 L321 100.6 L318.4 99.6 L321 98.6 Z" />
            <path d="M46 126 L47 128.5 L49.5 129.5 L47 130.5 L46 133 L45 130.5 L42.5 129.5 L45 128.5 Z" />
          </g>

          {/* هلال ماه در آسمان چپ بالا */}
          <path
            d="M52 38 A12 12 0 1 0 64 54 A9.4 9.4 0 1 1 52 38 Z"
            fill="#FDE68A"
            opacity="0.84"
          />

          {/* لایه ۳: سیلوئت لطیف و کمرنگ گنبد و مناره‌های حرم در افق پایین */}
          <g data-sahar-shrine-layer="true" opacity="0.34">
            <path d="M48 340 L48 214 L54 205 L60 214 L60 340 Z" fill="url(#saharDomeGrad)" />
            <rect x="45" y="222" width="18" height="3.2" rx="1" fill="#FDE68A" opacity="0.28" />
            <line x1="54" y1="196" x2="54" y2="205" stroke="#FDE68A" strokeWidth="1" opacity="0.48" />
            <path d="M300 340 L300 222 L305 214 L310 222 L310 340 Z" fill="url(#saharDomeGrad)" />
            <rect x="297" y="229" width="16" height="2.8" rx="1" fill="#FDE68A" opacity="0.24" />
            <line x1="305" y1="206" x2="305" y2="214" stroke="#FDE68A" strokeWidth="1" opacity="0.44" />
            <path
              d="M124 340 L124 278 C124 240 151 218 180 198 C209 218 236 240 236 278 L236 340 Z"
              fill="url(#saharDomeGrad)"
            />
            <line x1="180" y1="184" x2="180" y2="199" stroke="#FDE68A" strokeWidth="1.1" opacity="0.52" />
            <circle cx="180" cy="190" r="2" fill="#FDE68A" opacity="0.52" />
            <path
              d="M126 276 C126 240 152 219 180 199 C208 219 234 240 234 276"
              fill="none"
              stroke="url(#saharGoldStroke)"
              strokeWidth="0.85"
              opacity="0.5"
            />
          </g>

          {/* لایه ۵: قاب دوخطه محرابی طلایی با گره‌های گوشه */}
          <path
            d="M24 326 L336 326 Q348 326 348 314 L348 34 Q348 22 336 22 L226 22 Q204 22 194 12 L180 4 L166 12 Q156 22 134 22 L24 22 Q12 22 12 34 L12 314 Q12 326 24 326 Z"
            fill="none"
            stroke="url(#saharGoldStroke)"
            strokeWidth="1.35"
          />
          <path
            d="M29 320 L331 320 Q342 320 342 309 L342 39 Q342 28 331 28 L224 28 Q204 28 193 18 L180 10.5 L167 18 Q156 28 136 28 L29 28 Q18 28 18 39 L18 309 Q18 320 29 320 Z"
            fill="none"
            stroke="#F3D27A"
            strokeOpacity="0.46"
            strokeWidth="0.85"
          />
          {/* لوزی‌های تذهیب ۴ گوشه قاب */}
          <g fill="#FDE68A" opacity="0.72">
            <path d="M26 34 L30 38 L26 42 L22 38 Z" />
            <path d="M334 34 L338 38 L334 42 L330 38 Z" />
            <path d="M26 306 L30 310 L26 314 L22 310 Z" />
            <path d="M334 306 L338 310 L334 314 L330 310 Z" />
          </g>
        </svg>

        {/* ستاره‌های دنباله‌دار متحرک */}
        <div
          aria-hidden="true"
          dir="ltr"
          data-sahar-shooting-stars="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <span className="sahar-shooting-star sahar-shooting-star-1" />
          <span className="sahar-shooting-star sahar-shooting-star-2" />
        </div>

        {/* لایه ۴: هالهٔ برق‌زننده ورق طلا */}
        <div
          aria-hidden="true"
          className="sahar-gold-shimmer pointer-events-none absolute inset-y-0 -left-1/3 w-1/2"
          style={{
            background:
              'linear-gradient(105deg, transparent 0%, rgba(254, 240, 138, 0.08) 42%, rgba(254, 240, 138, 0.24) 50%, rgba(45, 212, 191, 0.08) 58%, transparent 100%)',
          }}
        />

        {/* لایه ۶: محتوا، تاج شمسه، بیت حافظ و امضای یاسین */}
        <div className="relative z-10 px-6 py-8 text-center space-y-4" dir={dir}>
          <div className="flex flex-col items-center gap-2">
            <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
              <path
                d="M14 2 L16.8 9.2 L24 12 L16.8 14.8 L14 22 L11.2 14.8 L4 12 L11.2 9.2 Z"
                fill="rgba(253, 230, 138, 0.22)"
                stroke="#FDE68A"
                strokeWidth="1.2"
              />
              <rect
                x="10"
                y="8"
                width="8"
                height="8"
                transform="rotate(45 14 12)"
                fill="none"
                stroke="#D4A853"
                strokeWidth="1"
              />
              <circle cx="14" cy="12" r="1.9" fill="#FEF08A" />
            </svg>
            <h3 className="text-[16px] font-black tracking-tight text-white drop-shadow-sm">
              {dir === 'rtl' ? 'درباره وقت سحر' : 'About Sahar Time'}
            </h3>
            <div className="flex items-center justify-center gap-2 w-44">
              <span className="h-px flex-1" style={{ background: 'linear-gradient(90deg, transparent, rgba(253, 230, 138, 0.68))' }} />
              <span className="w-1.5 h-1.5 rotate-45 inline-block" style={{ background: '#FDE68A' }} />
              <span className="h-px flex-1" style={{ background: 'linear-gradient(270deg, transparent, rgba(253, 230, 138, 0.68))' }} />
            </div>
          </div>

          <blockquote className="py-3 space-y-2.5" dir="rtl">
            <p
              className="text-[18.5px] sm:text-[20px] leading-[2.15]"
              style={{
                fontFamily: "'Gulzar', 'Noto Nastaliq Urdu', 'Amiri Quran', serif",
                color: '#FBE5A2',
                textShadow: '0 2px 16px rgba(245, 193, 86, 0.36)',
              }}
            >
              دوش وقتِ سحر از غصه نجاتم دادند
            </p>
            <p
              className="text-[18.5px] sm:text-[20px] leading-[2.15]"
              style={{
                fontFamily: "'Gulzar', 'Noto Nastaliq Urdu', 'Amiri Quran', serif",
                color: '#E6FAF3',
                textShadow: '0 2px 14px rgba(45, 212, 191, 0.28)',
              }}
            >
              واندر آن ظلمتِ شب آبِ حیاتم دادند
            </p>
            <footer className="text-[11px] font-bold pt-1 tracking-wide" style={{ color: 'rgba(253, 230, 138, 0.84)' }}>
              — لسان‌الغیب حافظ شیرازی —
            </footer>
          </blockquote>

          <div className="pt-2.5 space-y-3">
            <div className="h-px w-full" style={{ background: 'linear-gradient(90deg, transparent, rgba(253, 230, 138, 0.42), transparent)' }} />
            <div className="flex flex-col items-center gap-2.5">
              <p
                className="text-[14px] font-bold leading-relaxed"
                style={{
                  fontFamily: "'Amiri Quran', 'Gulzar', 'Vazirmatn', serif",
                  color: '#FEF08A',
                  textShadow: '0 0 14px rgba(251, 191, 36, 0.32)',
                }}
                dir="rtl"
              >
                اللهم بارک لمولانا یا صاحب الزمان
              </p>
              <button
                type="button"
                data-about-preview-unlock="true"
                onClick={() => {
                  const nextCount = aboutTapCount + 1;
                  if (nextCount >= 5) {
                    const nextUnlocked = setRamadanPreviewUnlocked(!ramadanPreviewUnlocked);
                    setRamadanPreviewUnlockedState(nextUnlocked);
                    setAboutTapCount(0);
                  } else {
                    setAboutTapCount(nextCount);
                  }
                }}
                className="px-5 py-1.5 rounded-full text-[11.5px] font-black border transition-transform active:scale-95"
                style={{
                  background: ramadanPreviewUnlocked
                    ? 'rgba(16, 185, 129, 0.28)'
                    : 'rgba(253, 230, 138, 0.12)',
                  borderColor: ramadanPreviewUnlocked
                    ? '#34D399'
                    : 'rgba(253, 230, 138, 0.46)',
                  color: ramadanPreviewUnlocked ? '#A7F3D0' : '#FBE5A2',
                }}
              >
                {ramadanPreviewUnlocked ? 'Preview ON' : dir === 'rtl' ? 'یاسین' : 'Yasin Studio'}
              </button>
            </div>
          </div>
        </div>
      </section>

      {showContactDeveloperModal && <ContactYasinModal onClose={() => setShowContactDeveloperModal(false)} />}

      {user ? (
        <button
          type="button"
          onClick={() => void signOut()}
          className="w-full mt-4 py-3.5 rounded-2xl flex items-center justify-center gap-2 text-xs font-bold"
          style={{ background: 'rgba(239,68,68,0.12)', color: '#fca5a5' }}
        >
          <LogOut size={16} /> {t('settings.signOut')}
        </button>
      ) : onExitGuest ? (
        <button
          type="button"
          onClick={onExitGuest}
          className="w-full mt-4 py-3.5 rounded-2xl border flex items-center justify-center gap-2 text-xs font-bold"
          style={{
            background: `color-mix(in srgb, ${theme.primary} 12%, ${theme.surface})`,
            borderColor: `color-mix(in srgb, ${theme.primary} 35%, ${theme.border})`,
            color: theme.primary,
          }}
        >
          <LogIn size={16} /> {t('settings.signInCta')}
        </button>
      ) : null}
      {showPrivacyModal && (
        <div
          className="fixed inset-0 z-[999] flex items-center justify-center p-4 animate-fade-in"
          style={{ background: 'rgba(0,0,0,0.84)', backdropFilter: 'blur(8px)' }}
          dir={dir}
          onClick={() => setShowPrivacyModal(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl p-5 border shadow-2xl space-y-3.5 max-h-[86vh] overflow-y-auto"
            style={{ background: theme.surface, borderColor: theme.border }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b" style={{ borderColor: theme.border }}>
              <div className="flex items-center gap-2">
                <Shield size={18} color={theme.primary} />
                <h3 className="text-base font-black text-app">{t('privacy.modalTitle')}</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPrivacyModal(false)}
                className="text-xs font-bold text-muted px-2 py-1"
              >
                {t('common.close')} ✕
              </button>
            </div>

            <div
              className="rounded-2xl p-3 border text-xs font-black text-center leading-relaxed"
              style={{
                background: 'rgba(16, 185, 129, 0.14)',
                borderColor: 'rgba(52, 211, 153, 0.45)',
                color: '#6EE7B7',
              }}
            >
              {t('privacy.badge')}
            </div>

            <p className="text-xs text-muted leading-relaxed">{t('privacy.p1')}</p>
            <p className="text-xs text-muted leading-relaxed">{t('privacy.p2')}</p>

            <a
              href={NOOR_PRIVACY_POLICY_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-2.5 rounded-2xl text-xs font-black flex items-center justify-center border"
              style={{ borderColor: theme.primary, color: theme.primary, background: 'color-mix(in srgb, ' + theme.primary + ' 12%, transparent)' }}
            >
              {t('privacy.openWebBtn')}
            </a>

            <div className="flex items-center justify-between gap-2 text-[11px] text-muted pt-1">
              <a href={NOOR_SUPPORT_TELEGRAM_URL} target="_blank" rel="noopener noreferrer" className="underline text-primary font-bold">
                Telegram: @ak_yacn
              </a>
              <a href={'mailto:' + NOOR_SUPPORT_EMAIL} className="underline text-accent font-bold" dir="ltr">
                {NOOR_SUPPORT_EMAIL}
              </a>
            </div>

            {user && (
              <div
                className="rounded-2xl p-3.5 border space-y-2 mt-2"
                style={{ background: 'rgba(239, 68, 68, 0.08)', borderColor: 'rgba(239, 68, 68, 0.35)' }}
              >
                <p className="text-xs font-black" style={{ color: '#FCA5A5' }}>{t('privacy.deleteTitle')}</p>
                <p className="text-[11px] text-muted leading-relaxed">{t('privacy.deleteDesc')}</p>
                <button
                  type="button"
                  disabled={deletingAccount}
                  onClick={async () => {
                    if (!confirmDeleteAccount) {
                      setConfirmDeleteAccount(true);
                      return;
                    }
                    setDeletingAccount(true);
                    try {
                      await deleteAccount();
                      setShowPrivacyModal(false);
                      setConfirmDeleteAccount(false);
                    } finally {
                      setDeletingAccount(false);
                    }
                  }}
                  className="w-full py-2.5 rounded-xl text-xs font-black disabled:opacity-60"
                  style={{
                    background: confirmDeleteAccount ? '#DC2626' : 'rgba(239, 68, 68, 0.22)',
                    color: '#FFFFFF',
                  }}
                >
                  {deletingAccount
                    ? t('privacy.deleting')
                    : confirmDeleteAccount
                    ? t('privacy.deleteConfirmBtn')
                    : t('privacy.deleteBtn')}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
}