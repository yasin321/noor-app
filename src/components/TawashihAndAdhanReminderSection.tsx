import { GLOBAL_SYNC_UPDATED_EVENT, runGlobalSync } from '@/lib/globalSyncService';
import { createPortal } from 'react-dom';
import { useState, useEffect, useRef, useCallback } from 'react';
import { Bell, Volume2, Square, Clock, Check, Copy, Sparkles, X, ChevronDown } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { adhans, getAllAdhans, playAdhanPreview, stopAdhanPreview } from '@/lib/adhans';
import { Download as VaultDownloadIcon, CheckCircle2 as VaultSavedIcon } from 'lucide-react';
import { SURAH_VAULT_UPDATED_EVENT, syncSurahOfflineVault } from '@/lib/surahOfflineVault';
import {
  isTrackOnDemandMedia,
  isTrackSavedOffline,
  resolveTawashihNativeAlarmMedia,
  resolveTawashihPreviewUrls,
  saveTrackToPermanentVault,
} from '@/lib/tawashihMediaPolicy';
import {
  AUTO_ROTATE_ID,
  loadAudioRotationSettings,
  updateChannelRotation,
  advanceChannelRotationNow,
  resolveEffectiveAdhanForOccurrence,
  getIntervalLabelFa,
  getNextSwapLabelFa,
  ROTATION_INTERVAL_OPTIONS,
  AUDIO_ROTATION_CHANGED_EVENT,
  type AudioRotationSettings,
  type RotationInterval,
} from '@/lib/audioRotationEngine';
import { setAlarmPlaybackSpeed } from '@/lib/reminderService';
import {
  NoorAlarm,
  PrayerTabKey,
  TrackOption,
  PRE_ADHAN_TRACKS,
  POST_ADHAN_TRACKS,
  getVisibleAdhanPrayerKeys,
  getEffectivePreAdhanTracks,
  getEffectivePostAdhanTracks,
  getOfflineReadyPreAdhanTracks,
  getOfflineReadyPostAdhanTracks,
  SlotConfig,
  AllPrayersTawashihMap,
  SYNC_EVENT_NAME,
  DEFAULT_CONFIG,
  loadTawashihConfig,
  resolveTawashihTrackForOccurrence,
  saveTawashihConfig,
  PRAYER_META,
  QUICK_OFFSET_PILLS,
  SPEED_OPTIONS,
  toEnDigits,
  toFaDigits,
  addMinutesToTimeStr,
  resolveEffectivePrayerTimes,
  syncAllTawashihNativeAlarms,
} from '@/lib/tawashihStore';
export * from '@/lib/tawashihStore';

export function TawashihAndAdhanReminderSection({
  times,
  cityName,
  cityNameFa,
  onToast,
}: {
  times?: Record<string, string>;
  cityName?: string;
  cityNameFa?: string;
  onToast?: (msg: string) => void;
}) {
  const resolvedCityName = cityNameFa || cityName || 'مشهد';
  const effectiveTimes = resolveEffectivePrayerTimes(times);

  const [config, setConfig] = useState<AllPrayersTawashihMap>(() => loadTawashihConfig());
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [activePrayer, setActivePrayer] = useState<PrayerTabKey>('fajr');
  const [editingSlot, setEditingSlot] = useState<'before' | 'after' | null>(null);
  const [liveStatusBadge, setLiveStatusBadge] = useState<string | null>(null);
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);
  const [rotationSettings, setRotationSettings] = useState<AudioRotationSettings>(() => loadAudioRotationSettings());
  useEffect(() => {
    const onRot = () => setRotationSettings({ ...loadAudioRotationSettings() });
    window.addEventListener(AUDIO_ROTATION_CHANGED_EVENT, onRot);
    window.addEventListener(GLOBAL_SYNC_UPDATED_EVENT, onRot);
    if (!import.meta.env.VITE_E2E_OFFLINE) {
      void runGlobalSync().catch(() => {});
    }
    return () => {
      window.removeEventListener(AUDIO_ROTATION_CHANGED_EVENT, onRot);
      window.removeEventListener(GLOBAL_SYNC_UPDATED_EVENT, onRot);
    };
  }, []);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const badgeTimerRef = useRef<number | null>(null);

  const flashSavedBadge = useCallback((msg: string) => {
    setLiveStatusBadge(msg);
    if (badgeTimerRef.current) window.clearTimeout(badgeTimerRef.current);
    badgeTimerRef.current = window.setTimeout(() => setLiveStatusBadge(null), 2600);
  }, []);

  const stopLocalAudio = useCallback(() => {
    if (audioRef.current) {
      try {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
        audioRef.current.removeAttribute('src');
      } catch {}
      audioRef.current = null;
    }
    setPlayingTrackId(null);
    void stopAdhanPreview();
  }, []);

  const [vaultTick, setVaultTick] = useState(0);
  const [savingTrackIds, setSavingTrackIds] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    const onExternalSync = () => setConfig(loadTawashihConfig());
    const onVaultSync = () => setVaultTick((v) => v + 1);
    window.addEventListener(SYNC_EVENT_NAME, onExternalSync);
    window.addEventListener(SURAH_VAULT_UPDATED_EVENT, onVaultSync);
    void syncSurahOfflineVault().then(() => setVaultTick((v) => v + 1));
    return () => {
      window.removeEventListener(SYNC_EVENT_NAME, onExternalSync);
      window.removeEventListener(SURAH_VAULT_UPDATED_EVENT, onVaultSync);
      stopLocalAudio();
      if (badgeTimerRef.current) window.clearTimeout(badgeTimerRef.current);
    };
  }, [stopLocalAudio]);

  const handleSaveTrackToVault = useCallback(
    async (track: TrackOption, silent = false) => {
      if (!isTrackOnDemandMedia(track) || isTrackSavedOffline(track)) return;
      setSavingTrackIds((prev) => { const next = new Set(prev); next.add(track.id); return next; });
      const res = await saveTrackToPermanentVault(track);
      setSavingTrackIds((prev) => { const next = new Set(prev); next.delete(track.id); return next; });
      setVaultTick((v) => v + 1);
      if (res.ok) {
        if (!silent) {
          flashSavedBadge(`⚡ «${track.titleFa}» برای همیشه روی گوشی ذخیره شد`);
          if (onToast) onToast(`✅ «${track.titleFa}» کامل و دائمی روی گوشی ذخیره شد.`);
        }
      } else if (!silent) {
        flashSavedBadge('⚠️ برای ذخیره اولیه اتصال اینترنت را بررسی کنید');
      }
    },
    [flashSavedBadge, onToast]
  );

  const togglePlayTrack = (track: TrackOption, speedToUse = 1.0) => {
    if (playingTrackId === track.id) {
      stopLocalAudio();
      return;
    }
    stopLocalAudio();
    const candidates = resolveTawashihPreviewUrls(track);
    if (candidates.length === 0) return;

    const validSpeed = Number.isFinite(speedToUse) && speedToUse >= 0.5 && speedToUse <= 3.0 ? speedToUse : 1.0;
    const audio = new Audio();
    audio.volume = 1.0;
    audioRef.current = audio;
    setPlayingTrackId(track.id);

    const tryCandidate = (idx: number) => {
      if (audioRef.current !== audio) return;
      if (idx >= candidates.length) {
        setPlayingTrackId(null);
        return;
      }
      audio.src = candidates[idx];
      audio.playbackRate = validSpeed;
      audio.defaultPlaybackRate = validSpeed;
      (audio as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch = true;
      audio.onloadedmetadata = () => { audio.playbackRate = validSpeed; };
      audio.onplay = () => { audio.playbackRate = validSpeed; };
      audio.onplaying = () => {
        audio.playbackRate = validSpeed;
        if (isTrackOnDemandMedia(track) && !isTrackSavedOffline(track)) {
          void handleSaveTrackToVault(track, true);
        }
      };
      audio.onended = () => { setPlayingTrackId(null); };
      audio.onerror = () => { tryCandidate(idx + 1); };
      audio.play().catch(() => { tryCandidate(idx + 1); });
    };

    tryCandidate(0);
  };

  const togglePlayMainAdhan = () => {
    if (playingTrackId === 'main_adhan_preview') {
      stopLocalAudio();
      return;
    }
    stopLocalAudio();
    const selectedAdhanId = localStorage.getItem('noor_guest_adhan_id') || 'ahlolbait_21';
    const found = resolveEffectiveAdhanForOccurrence(currentMeta.key, new Date(), selectedAdhanId) || getAllAdhans()[0] || adhans[0];
    setPlayingTrackId('main_adhan_preview');
    void playAdhanPreview(found, 0, 100, () => {
      setPlayingTrackId(null);
    });
  };

  const [visiblePrayerKeys, setVisiblePrayerKeys] = useState<PrayerTabKey[]>(() => getVisibleAdhanPrayerKeys());
  const visiblePrayerKeysSig = visiblePrayerKeys.join(',');

  useEffect(() => {
    const syncVisible = () => {
      const nextKeys = getVisibleAdhanPrayerKeys();
      setVisiblePrayerKeys(nextKeys);
      setActivePrayer((prev) => (nextKeys.includes(prev) ? prev : nextKeys[0] || 'fajr'));
    };
    syncVisible();
    window.addEventListener('noor-home-modules-changed', syncVisible);
    window.addEventListener('noor-adhan-config-changed', syncVisible);
    return () => {
      window.removeEventListener('noor-home-modules-changed', syncVisible);
      window.removeEventListener('noor-adhan-config-changed', syncVisible);
    };
  }, []);

  useEffect(() => {
    void syncAllTawashihNativeAlarms(config, effectiveTimes, resolvedCityName);
  }, [effectiveTimes.fajr, effectiveTimes.dhuhr, effectiveTimes.asr, effectiveTimes.maghrib, effectiveTimes.isha, resolvedCityName, visiblePrayerKeysSig]);

  // ذخیره، پاک کردن آلارم قبلی و کوک فوری جدیدترین انتخاب پشت دست کاربر
  const commitConfigInstantly = useCallback(
    (nextCfg: AllPrayersTawashihMap, badgeText: string, toastText?: string) => {
      setConfig(nextCfg);
      saveTawashihConfig(nextCfg);
      void syncAllTawashihNativeAlarms(nextCfg, effectiveTimes, resolvedCityName);
      flashSavedBadge(badgeText);
      if (toastText && onToast) onToast(toastText);
    },
    [effectiveTimes, resolvedCityName, flashSavedBadge, onToast]
  );

  const visiblePrayerMeta = PRAYER_META.filter((pm) => visiblePrayerKeys.includes(pm.key));
  const safeActivePrayer: PrayerTabKey = visiblePrayerKeys.includes(activePrayer)
    ? activePrayer
    : visiblePrayerMeta[0]?.key || 'fajr';
  const currentPrayerCfg = config[safeActivePrayer] || DEFAULT_CONFIG[safeActivePrayer];
  const currentMeta = visiblePrayerMeta.find((m) => m.key === safeActivePrayer) || visiblePrayerMeta[0] || PRAYER_META[0];
  const rawPrayerTime = toEnDigits(effectiveTimes[safeActivePrayer] || '04:52');
  const beforeClock = addMinutesToTimeStr(rawPrayerTime, -currentPrayerCfg.before.minutesOffset);
  const afterClock = addMinutesToTimeStr(rawPrayerTime, currentPrayerCfg.after.minutesOffset);

  const isBeforeAutoRotate = currentPrayerCfg.before.trackId === AUTO_ROTATE_ID;
  const isAfterAutoRotate = currentPrayerCfg.after.trackId === AUTO_ROTATE_ID;
  const selectedBeforeTrack = resolveTawashihTrackForOccurrence(currentPrayerCfg.before.trackId, false, currentMeta.key, new Date());
  const selectedAfterTrack = resolveTawashihTrackForOccurrence(currentPrayerCfg.after.trackId, true, currentMeta.key, new Date());

  const activeTotalCount = visiblePrayerMeta.reduce((sum, pm) => {
    const item = config[pm.key];
    return sum + (item?.before?.enabled ? 1 : 0) + (item?.after?.enabled ? 1 : 0);
  }, 0);

  const patchSlotInstantly = (
    slot: 'before' | 'after',
    patch: Partial<SlotConfig>,
    customBadge?: string
  ) => {
    const nextSlot: SlotConfig = { ...currentPrayerCfg[slot], ...patch };
    const nextCfg: AllPrayersTawashihMap = {
      ...config,
      [activePrayer]: {
        ...currentPrayerCfg,
        [slot]: nextSlot,
      },
    };
    const nextClock =
      slot === 'before'
        ? addMinutesToTimeStr(rawPrayerTime, -nextSlot.minutesOffset)
        : addMinutesToTimeStr(rawPrayerTime, nextSlot.minutesOffset);

    const badge =
      customBadge ||
      (nextSlot.enabled
        ? `✓ ذخیره شد · کوک برای ساعت ${toFaDigits(nextClock)}`
        : '🔕 یادآور خاموش و آلارم قبلی پاک شد');

    commitConfigInstantly(nextCfg, badge);
  };

  const applyCurrentToAllPrayers = () => {
    const tpl = currentPrayerCfg;
    const nextCfg: AllPrayersTawashihMap = {
      fajr: { before: { ...tpl.before }, after: { ...tpl.after } },
      dhuhr: { before: { ...tpl.before }, after: { ...tpl.after } },
      asr: { before: { ...tpl.before }, after: { ...tpl.after } },
      maghrib: { before: { ...tpl.before }, after: { ...tpl.after } },
      isha: { before: { ...tpl.before }, after: { ...tpl.after } },
    };
    commitConfigInstantly(
      nextCfg,
      '✓ برای تمام ۵ نماز جایگزین و کوک شد',
      '✨ تنظیمات برای همه نمازها جایگزین شد (آلارم‌های قبلی پاک شدند)'
    );
  };

  const handleTestNativeAlarm10s = async () => {
    stopLocalAudio();
    const track = currentPrayerCfg.after.enabled ? selectedAfterTrack : selectedBeforeTrack;
    const testSpeed = currentPrayerCfg.after.enabled ? currentPrayerCfg.after.speed : currentPrayerCfg.before.speed;
    if (!Capacitor.isNativePlatform()) {
      togglePlayTrack(track, testSpeed);
      flashSavedBadge('🔊 پیش‌نمایش تست در مرورگر پخش شد');
      return;
    }
    try {
      await NoorAlarm.requestNotificationPermission().catch(() => {});
      await LocalNotifications.requestPermissions().catch(() => {});
      await NoorAlarm.cancelNativeAlarm({ id: 79999 }).catch(() => {});
      await NoorAlarm.scheduleNativeAlarm({
        id: 79999,
        triggerAtMillis: Date.now() + 10000,
        title: `🕌 تست آلارم وقت سحر — ${track.titleFa}`,
        body: `پخش با سرعت ${toFaDigits(testSpeed)}x (تست قفل صفحه)`,
        soundType: 'surah_chant',
        ...resolveTawashihNativeAlarmMedia(track),
        durationSeconds: 0,
        volumePercent: 100,
        playbackRate: testSpeed,
      });
      flashSavedBadge('✅ برای ۱۰ ثانیه بعد کوک شد · صفحه را قفل کنید');
      if (onToast) onToast('✅ آلارم تست برای ۱۰ ثانیه بعد کوک شد! الان صفحه گوشی را قفل کنید.');
    } catch {
      flashSavedBadge('❌ دسترسی اعلان یا باتری را بررسی کنید');
    }
  };

  const editingSlotCfg = editingSlot ? currentPrayerCfg[editingSlot] : null;
  const editorTracks = editingSlot === 'after' ? getEffectivePostAdhanTracks() : getEffectivePreAdhanTracks();
  const editingClock =
    editingSlot === 'before'
      ? beforeClock
      : editingSlot === 'after'
      ? afterClock
      : rawPrayerTime;

  return (
    <div
      className={"rounded-[26px] border shadow-xl relative overflow-hidden transition-all duration-300 " + (isExpanded ? "p-4 space-y-3" : "p-3.5")}
      style={{
        background: 'linear-gradient(180deg, rgba(13, 39, 34, 0.96) 0%, rgba(8, 26, 22, 0.98) 100%)',
        borderColor: 'rgba(52, 211, 153, 0.22)',
      }}
      dir="rtl"
    >
      {/* هدر کشویی جمع‌وجور (Progressive Disclosure 2026) با عنوان کوتاه «تعقیبات» */}
      <button
        type="button"
        onClick={() => setIsExpanded((prev) => !prev)}
        aria-expanded={isExpanded}
        className="w-full flex items-center justify-between gap-2 text-right transition-opacity active:opacity-85"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
            style={{
              background: 'rgba(16, 185, 129, 0.16)',
              border: '1px solid rgba(52, 211, 153, 0.35)',
              color: '#34D399',
            }}
          >
            <Volume2 size={19} />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-black text-white">تعقیبات</h3>
            <p className="text-[10.5px] text-emerald-100/65 mt-0.5 truncate">
              {isExpanded
                ? 'تنظیم نوای قبل و تلاوت بعد از اذان · ذخیره خودکار'
                : `${selectedBeforeTrack.titleFa} · ${selectedAfterTrack.titleFa}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className="px-2.5 py-1 rounded-full text-[10px] font-black border"
            style={{
              background: activeTotalCount > 0 ? 'rgba(16, 185, 129, 0.15)' : 'rgba(255, 255, 255, 0.05)',
              borderColor: activeTotalCount > 0 ? 'rgba(52, 211, 153, 0.4)' : 'rgba(255, 255, 255, 0.12)',
              color: activeTotalCount > 0 ? '#34D399' : 'rgba(255, 255, 255, 0.55)',
            }}
          >
            {toFaDigits(activeTotalCount)} فعال
          </span>
          <div
            className="w-8 h-8 rounded-xl border border-white/10 bg-white/5 flex items-center justify-center text-emerald-200 transition-transform duration-300"
            style={{ transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)' }}
          >
            <ChevronDown size={16} />
          </div>
        </div>
      </button>

      {isExpanded && (
        <div className="space-y-3.5 pt-2.5 mt-1 border-t border-white/10 animate-fade-in">
      {/* نوار تایید زنده لحظه‌ای (جایگزین دکمه ذخیره) */}
      {liveStatusBadge && (
        <div
          className="px-3 py-2 rounded-2xl border flex items-center justify-center gap-1.5 text-[11px] font-black animate-fade-in"
          style={{
            background: 'rgba(16, 185, 129, 0.18)',
            borderColor: 'rgba(52, 211, 153, 0.45)',
            color: '#A7F3D0',
          }}
        >
          <Sparkles size={13} className="text-amber-300 shrink-0" />
          <span>{liveStatusBadge}</span>
        </div>
      )}

      {/* تب‌های نمازهای فعال (منبع حقیقت واحد؛ هماهنگ با انتخاب کاربر) */}
      <div
        data-tawashih-prayer-tabs="true"
        className="grid gap-1 p-1 rounded-2xl border"
        style={{
          gridTemplateColumns: `repeat(${Math.max(1, visiblePrayerMeta.length)}, minmax(0, 1fr))`,
          background: 'rgba(4, 16, 14, 0.65)',
          borderColor: 'rgba(255, 255, 255, 0.07)',
        }}
      >
        {visiblePrayerMeta.map((pm) => {
          const isSelected = safeActivePrayer === pm.key;
          const pState = config[pm.key] || DEFAULT_CONFIG[pm.key];
          return (
            <button
              key={pm.key}
              type="button"
              data-tawashih-prayer-tab={pm.key}
              onClick={() => {
                stopLocalAudio();
                setEditingSlot(null);
                setActivePrayer(pm.key);
              }}
              className="py-1.5 px-1 rounded-xl flex flex-col items-center justify-center gap-1 transition-all"
              style={{
                background: isSelected ? 'rgba(20, 62, 52, 0.95)' : 'transparent',
                border: isSelected ? '1px solid rgba(52, 211, 153, 0.4)' : '1px solid transparent',
                color: isSelected ? '#FFFFFF' : 'rgba(236, 253, 245, 0.55)',
              }}
            >
              <span className="text-[11px] font-black">{pm.labelFa}</span>
              <div className="flex items-center gap-1 h-1.5">
                <span className="w-1.5 h-1.5 rounded-full" style={{ background: pState.before.enabled ? '#FBBF24' : 'rgba(255,255,255,0.15)' }} />
                <span className="w-1.5 h-1.5 rounded-full" style={{ background: pState.after.enabled ? '#34D399' : 'rgba(255,255,255,0.15)' }} />
              </div>
            </button>
          );
        })}
      </div>

      {/* تایم‌لاین ۳ مرحله‌ای: قبل از اذان -> اذان -> بعد از اذان */}
      <div className="relative space-y-2.5">
        {/* ۱. قبل از اذان */}
        <div className="flex items-stretch gap-2.5">
          <div className="flex flex-col items-center pt-2 shrink-0">
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center border"
              style={{
                background: currentPrayerCfg.before.enabled ? 'rgba(251, 191, 36, 0.16)' : 'rgba(255,255,255,0.04)',
                borderColor: currentPrayerCfg.before.enabled ? '#FBBF24' : 'rgba(255,255,255,0.15)',
                color: currentPrayerCfg.before.enabled ? '#FBBF24' : 'rgba(255,255,255,0.4)',
              }}
            >
              <Clock size={14} />
            </div>
            <div className="w-0.5 flex-1 my-1" style={{ background: 'rgba(52, 211, 153, 0.25)' }} />
          </div>

          <div
            className="flex-1 rounded-2xl p-3 border space-y-2.5 transition-all"
            style={{
              background: 'rgba(7, 24, 21, 0.78)',
              borderColor: currentPrayerCfg.before.enabled ? 'rgba(251, 191, 36, 0.35)' : 'rgba(255, 255, 255, 0.08)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-lg text-[10px] font-black" style={{ background: 'rgba(251, 191, 36, 0.18)', color: '#FBBF24' }}>
                  قبل از اذان
                </span>
                <strong className="text-xs font-black tracking-wider text-white">
                  {currentPrayerCfg.before.enabled ? toFaDigits(beforeClock) : 'خاموش'}
                </strong>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={currentPrayerCfg.before.enabled}
                onClick={() => patchSlotInstantly('before', { enabled: !currentPrayerCfg.before.enabled })}
                className="w-10 h-5 rounded-full p-0.5 transition-colors flex items-center"
                style={{
                  background: currentPrayerCfg.before.enabled ? '#FBBF24' : 'rgba(255,255,255,0.18)',
                  justifyContent: currentPrayerCfg.before.enabled ? 'flex-start' : 'flex-end',
                }}
              >
                <span className="w-4 h-4 rounded-full bg-white shadow-md block" />
              </button>
            </div>

            {/* چیپ‌های انتخاب سریع دقیقه (تک‌کلیکی و خودکار) */}
            <div className="flex items-center gap-1 flex-wrap">
              {QUICK_OFFSET_PILLS.map((m) => {
                const active = currentPrayerCfg.before.enabled && currentPrayerCfg.before.minutesOffset === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => patchSlotInstantly('before', { minutesOffset: m, enabled: true })}
                    className="px-2 py-0.5 rounded-lg text-[10px] font-black border transition-all active:scale-95"
                    style={{
                      background: active ? '#FBBF24' : 'rgba(255,255,255,0.04)',
                      borderColor: active ? '#FBBF24' : 'rgba(255,255,255,0.1)',
                      color: active ? '#041511' : 'rgba(236,253,245,0.7)',
                    }}
                  >
                    {toFaDigits(m)} دق
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2">
              <div
                onClick={() => { stopLocalAudio(); setEditingSlot('before'); }}
                role="button"
                tabIndex={0}
                className="flex-1 rounded-xl p-2 border flex items-center justify-between gap-2 cursor-pointer transition-colors"
                style={{
                  background: 'rgba(15, 46, 39, 0.65)',
                  borderColor: 'rgba(255,255,255,0.08)',
                }}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      togglePlayTrack(selectedBeforeTrack, currentPrayerCfg.before.speed);
                    }}
                    className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                    style={{ background: 'rgba(251, 191, 36, 0.2)', color: '#FBBF24' }}
                  >
                    {playingTrackId === selectedBeforeTrack.id ? <Square size={11} /> : <Volume2 size={13} />}
                  </button>
                  <div className="min-w-0">
                    <div className="text-xs font-black text-white truncate">
                      {currentPrayerCfg.before.mode === 'notification_only'
                        ? 'فقط اعلان (بدون صدا)'
                        : isBeforeAutoRotate
                        ? `🎲 تنوع خودکار (${getIntervalLabelFa(rotationSettings.pre_adhan.interval)})`
                        : selectedBeforeTrack.titleFa}
                    </div>
                    <div className="text-[10px] text-emerald-100/60 truncate">
                      {currentPrayerCfg.before.mode === 'notification_only'
                        ? 'نوتیفیکیشن بی‌صدا'
                        : isBeforeAutoRotate
                        ? `الان: ${selectedBeforeTrack.titleFa} · ${toFaDigits(currentPrayerCfg.before.speed || 1)}x`
                        : `${selectedBeforeTrack.subtitleFa} · ${toFaDigits(currentPrayerCfg.before.speed || 1)}x`}
                    </div>
                  </div>
                </div>
                <span className="text-[10.5px] font-black text-amber-300 shrink-0 px-1">تغییر ‹</span>
              </div>
            </div>
          </div>
        </div>

        {/* ۲. اذان اصلی */}
        <div className="flex items-center gap-2.5">
          <div className="flex flex-col items-center shrink-0">
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center shadow-lg"
              style={{ background: 'linear-gradient(135deg, #34D399 0%, #10B981 100%)', color: '#041511' }}
            >
              <Bell size={15} />
            </div>
          </div>

          <div
            className="flex-1 rounded-2xl px-3.5 py-2.5 border flex items-center justify-between"
            style={{
              background: 'linear-gradient(90deg, rgba(16, 68, 56, 0.85) 0%, rgba(9, 39, 33, 0.9) 100%)',
              borderColor: 'rgba(52, 211, 153, 0.4)',
            }}
          >
            <div>
              <div className="text-xs font-black text-white">{currentMeta.adhanTitleFa}</div>
              <div className="text-[10px] text-emerald-200/70">پخش اذان کامل</div>
            </div>

            <div className="flex items-center gap-2">
              <strong className="text-sm font-black tracking-wider text-sky-400">{toFaDigits(rawPrayerTime)}</strong>
              <button
                type="button"
                onClick={togglePlayMainAdhan}
                className="w-7 h-7 rounded-full border flex items-center justify-center bg-white/5 border-white/20 text-white"
              >
                {playingTrackId === 'main_adhan_preview' ? <Square size={11} /> : <Volume2 size={13} />}
              </button>
            </div>
          </div>
        </div>

        {/* ۳. بعد از اذان */}
        <div className="flex items-stretch gap-2.5">
          <div className="flex flex-col items-center pt-1 shrink-0">
            <div className="w-0.5 h-2 mb-1" style={{ background: 'rgba(52, 211, 153, 0.25)' }} />
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center border"
              style={{
                background: currentPrayerCfg.after.enabled ? 'rgba(52, 211, 153, 0.16)' : 'rgba(255,255,255,0.04)',
                borderColor: currentPrayerCfg.after.enabled ? '#34D399' : 'rgba(255,255,255,0.15)',
                color: currentPrayerCfg.after.enabled ? '#34D399' : 'rgba(255,255,255,0.4)',
              }}
            >
              <Clock size={14} />
            </div>
          </div>

          <div
            className="flex-1 rounded-2xl p-3 border space-y-2.5 transition-all"
            style={{
              background: 'rgba(7, 24, 21, 0.78)',
              borderColor: currentPrayerCfg.after.enabled ? 'rgba(52, 211, 153, 0.35)' : 'rgba(255, 255, 255, 0.08)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-lg text-[10px] font-black" style={{ background: 'rgba(52, 211, 153, 0.18)', color: '#34D399' }}>
                  بعد از اذان
                </span>
                <strong className="text-xs font-black tracking-wider text-white">
                  {currentPrayerCfg.after.enabled ? toFaDigits(afterClock) : 'خاموش'}
                </strong>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={currentPrayerCfg.after.enabled}
                onClick={() => patchSlotInstantly('after', { enabled: !currentPrayerCfg.after.enabled })}
                className="w-10 h-5 rounded-full p-0.5 transition-colors flex items-center"
                style={{
                  background: currentPrayerCfg.after.enabled ? '#34D399' : 'rgba(255,255,255,0.18)',
                  justifyContent: currentPrayerCfg.after.enabled ? 'flex-start' : 'flex-end',
                }}
              >
                <span className="w-4 h-4 rounded-full bg-white shadow-md block" />
              </button>
            </div>

            {/* چیپ‌های انتخاب سریع دقیقه (تک‌کلیکی و خودکار) */}
            <div className="flex items-center gap-1 flex-wrap">
              {QUICK_OFFSET_PILLS.map((m) => {
                const active = currentPrayerCfg.after.enabled && currentPrayerCfg.after.minutesOffset === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => patchSlotInstantly('after', { minutesOffset: m, enabled: true })}
                    className="px-2 py-0.5 rounded-lg text-[10px] font-black border transition-all active:scale-95"
                    style={{
                      background: active ? '#34D399' : 'rgba(255,255,255,0.04)',
                      borderColor: active ? '#34D399' : 'rgba(255,255,255,0.1)',
                      color: active ? '#041511' : 'rgba(236,253,245,0.7)',
                    }}
                  >
                    {toFaDigits(m)} دق
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2">
              <div
                onClick={() => { stopLocalAudio(); setEditingSlot('after'); }}
                role="button"
                tabIndex={0}
                className="flex-1 rounded-xl p-2 border flex items-center justify-between gap-2 cursor-pointer transition-colors"
                style={{
                  background: 'rgba(15, 46, 39, 0.65)',
                  borderColor: 'rgba(255,255,255,0.08)',
                }}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      togglePlayTrack(selectedAfterTrack, currentPrayerCfg.after.speed);
                    }}
                    className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                    style={{ background: 'rgba(52, 211, 153, 0.2)', color: '#34D399' }}
                  >
                    {playingTrackId === selectedAfterTrack.id ? <Square size={11} /> : <Volume2 size={13} />}
                  </button>
                  <div className="min-w-0">
                    <div className="text-xs font-black text-white truncate">
                      {currentPrayerCfg.after.mode === 'notification_only'
                        ? 'فقط اعلان (بدون صدا)'
                        : isAfterAutoRotate
                        ? `🎲 تنوع خودکار (${getIntervalLabelFa(rotationSettings.post_adhan.interval)})`
                        : selectedAfterTrack.titleFa}
                    </div>
                    <div className="text-[10px] text-emerald-100/60 truncate">
                      {currentPrayerCfg.after.mode === 'notification_only'
                        ? 'نوتیفیکیشن بی‌صدا'
                        : isAfterAutoRotate
                        ? `الان: ${selectedAfterTrack.titleFa} · ${toFaDigits(currentPrayerCfg.after.speed || 1)}x`
                        : `${selectedAfterTrack.subtitleFa} · ${toFaDigits(currentPrayerCfg.after.speed || 1)}x`}
                    </div>
                  </div>
                </div>
                <span className="text-[10.5px] font-black text-emerald-300 shrink-0 px-1">تغییر ‹</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* پنجره انتخاب شیک و بدون دکمه ذخیره (هر لمس بلافاصله جایگزین قبلی و کوک می‌شود) */}
      {editingSlot && editingSlotCfg && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
          style={{ background: 'rgba(2, 12, 10, 0.84)', backdropFilter: 'blur(8px)' }}
          onClick={() => { stopLocalAudio(); setEditingSlot(null); }}
          dir="rtl"
        >
          <div
            className="w-full max-w-md rounded-3xl p-4 border space-y-3.5 shadow-2xl max-h-[86vh] flex flex-col"
            style={{ background: 'linear-gradient(165deg, #0A2922 0%, #051612 100%)', borderColor: 'rgba(251, 191, 36, 0.45)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b pb-2.5" style={{ borderColor: 'rgba(255,255,255,0.1)' }}>
              <div>
                <h4 className="text-xs font-black text-amber-300">
                  {editingSlot === 'before' ? `تواشیح قبل از ${currentMeta.adhanTitleFa}` : `سوره و تعقیبات بعد از ${currentMeta.adhanTitleFa}`}
                </h4>
                <p className="text-[10.5px] text-emerald-200/80 mt-0.5">
                  {editingSlotCfg.enabled
                    ? `✓ کوک خودکار روی ساعت ${toFaDigits(editingClock)} · آلارم قبلی خودکار پاک می‌شود`
                    : 'با انتخاب هر گزینه به‌صورت خودکار فعال و کوک می‌شود'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => { stopLocalAudio(); setEditingSlot(null); }}
                aria-label="بستن"
                className="w-8 h-8 rounded-full border flex items-center justify-center text-white/85 border-white/20 bg-white/5"
              >
                <X size={15} />
              </button>
            </div>

            {/* حالت پخش صوتی یا فقط اعلان */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => patchSlotInstantly(editingSlot, { enabled: true, mode: 'audio' })}
                className="p-3 rounded-2xl border flex items-center justify-between transition-all text-right"
                style={{
                  background: editingSlotCfg.mode === 'audio' ? 'rgba(42, 39, 18, 0.75)' : 'rgba(255,255,255,0.03)',
                  borderColor: editingSlotCfg.mode === 'audio' ? '#FBBF24' : 'rgba(255,255,255,0.1)',
                }}
              >
                <div>
                  <div className="text-xs font-black" style={{ color: editingSlotCfg.mode === 'audio' ? '#FBBF24' : '#FFFFFF' }}>پخش صوتی</div>
                  <div className="text-[10px] opacity-65 text-white mt-0.5">پخش کامل نوا یا سوره</div>
                </div>
                <Volume2 size={16} className={editingSlotCfg.mode === 'audio' ? 'text-amber-300' : 'text-gray-400'} />
              </button>

              <button
                type="button"
                onClick={() => {
                  stopLocalAudio();
                  patchSlotInstantly(editingSlot, { enabled: true, mode: 'notification_only' });
                }}
                className="p-3 rounded-2xl border flex items-center justify-between transition-all text-right"
                style={{
                  background: editingSlotCfg.mode === 'notification_only' ? 'rgba(42, 39, 18, 0.75)' : 'rgba(255,255,255,0.03)',
                  borderColor: editingSlotCfg.mode === 'notification_only' ? '#FBBF24' : 'rgba(255,255,255,0.1)',
                }}
              >
                <div>
                  <div className="text-xs font-black" style={{ color: editingSlotCfg.mode === 'notification_only' ? '#FBBF24' : '#FFFFFF' }}>فقط اعلان</div>
                  <div className="text-[10px] opacity-65 text-white mt-0.5">یادآور بی‌صدا</div>
                </div>
                <Bell size={16} className={editingSlotCfg.mode === 'notification_only' ? 'text-amber-300' : 'text-gray-400'} />
              </button>
            </div>

            {editingSlotCfg.mode === 'audio' && (
              <>
                <div className="flex items-center justify-between pt-0.5">
                  <span className="text-xs font-black text-white">انتخاب تک‌کلیکی (ذخیره آنی)</span>
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] text-emerald-200/70 ml-1">سرعت:</span>
                    {SPEED_OPTIONS.map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => {
                          setAlarmPlaybackSpeed(sp);
                          if (audioRef.current) audioRef.current.playbackRate = sp;
                          patchSlotInstantly(editingSlot, { enabled: true, speed: sp });
                        }}
                        className="px-2 py-0.5 rounded-lg text-[10px] font-black border"
                        style={{
                          background: editingSlotCfg.speed === sp ? '#FBBF24' : 'rgba(255,255,255,0.05)',
                          borderColor: editingSlotCfg.speed === sp ? '#FBBF24' : 'rgba(255,255,255,0.12)',
                          color: editingSlotCfg.speed === sp ? '#041511' : '#D1FAE5',
                        }}
                      >
                        {toFaDigits(sp)}x
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 max-h-64 overflow-y-auto pr-0.5">
                  {(() => {
                    const chKey = editingSlot === 'after' ? 'post_adhan' : 'pre_adhan';
                    const chCfg = rotationSettings[chKey];
                    const isAutoSelected = editingSlotCfg.trackId === AUTO_ROTATE_ID;
                    const activePreviewTrack = resolveTawashihTrackForOccurrence(AUTO_ROTATE_ID, editingSlot === 'after', currentMeta.key, new Date());
                    return (
                      <div
                        data-slot-auto-rotate={chKey}
                        onClick={() => {
                          const updated = updateChannelRotation(chKey, { enabled: true });
                          setRotationSettings(updated);
                          patchSlotInstantly(
                            editingSlot,
                            { enabled: true, mode: 'audio', trackId: AUTO_ROTATE_ID },
                            `🎲 تنوع خودکار (${getIntervalLabelFa(updated[chKey].interval)}) برای ۷ روز آینده کوک شد`
                          );
                        }}
                        role="button"
                        tabIndex={0}
                        className="rounded-2xl p-3 border space-y-2.5 cursor-pointer transition-all"
                        style={{
                          background: isAutoSelected
                            ? 'linear-gradient(145deg, rgba(251, 191, 36, 0.2) 0%, rgba(16, 185, 129, 0.14) 100%)'
                            : 'rgba(13, 36, 31, 0.72)',
                          borderColor: isAutoSelected ? '#FBBF24' : 'rgba(251, 191, 36, 0.28)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0 text-right">
                            <div className="text-xs font-black text-amber-200 flex items-center gap-1.5">
                              <span>🎲 تنوع خودکار (تغییر بدون تکرار)</span>
                            </div>
                            <div className="text-[10px] text-emerald-100/75 mt-0.5 truncate">
                              از بین {toFaDigits(editorTracks.length)} نوای موجود و سینک‌شده · الان: {activePreviewTrack.titleFa}
                            </div>
                          </div>
                          <div
                            className="w-5 h-5 rounded-full border flex items-center justify-center shrink-0"
                            style={{
                              background: isAutoSelected ? '#FBBF24' : 'transparent',
                              borderColor: isAutoSelected ? '#FBBF24' : 'rgba(255,255,255,0.25)',
                            }}
                          >
                            {isAutoSelected && <Check size={12} strokeWidth={3} className="text-black" />}
                          </div>
                        </div>

                        {isAutoSelected && (
                          <div className="space-y-2 pt-1 border-t border-white/10" onClick={(e) => e.stopPropagation()}>
                            <div className="grid grid-cols-4 gap-1">
                              {ROTATION_INTERVAL_OPTIONS.map((opt) => {
                                const activeInt = chCfg.interval === opt.id;
                                return (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => {
                                      const updated = updateChannelRotation(chKey, {
                                        enabled: true,
                                        interval: opt.id as RotationInterval,
                                      });
                                      setRotationSettings(updated);
                                      patchSlotInstantly(
                                        editingSlot,
                                        { enabled: true, mode: 'audio', trackId: AUTO_ROTATE_ID },
                                        `🎲 بازه تنوع روی «${opt.labelFa}» ذخیره شد`
                                      );
                                    }}
                                    className="py-1.5 px-1 rounded-lg text-[10px] font-black border text-center"
                                    style={{
                                      background: activeInt ? '#FBBF24' : 'rgba(255,255,255,0.06)',
                                      borderColor: activeInt ? '#FBBF24' : 'rgba(255,255,255,0.12)',
                                      color: activeInt ? '#041511' : '#ECFDF5',
                                    }}
                                  >
                                    {opt.labelFa}
                                  </button>
                                );
                              })}
                            </div>
                            <div className="flex items-center justify-between gap-2 text-[10px]">
                              <span className="text-emerald-200/80">{getNextSwapLabelFa(chCfg)}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  const offlinePool = editingSlot === 'after' ? getOfflineReadyPostAdhanTracks() : getOfflineReadyPreAdhanTracks();
                                  const { settings: updated, activeItem } = advanceChannelRotationNow(chKey, offlinePool.length > 0 ? offlinePool : editorTracks, currentMeta.key);
                                  setRotationSettings(updated);
                                  patchSlotInstantly(
                                    editingSlot,
                                    { enabled: true, mode: 'audio', trackId: AUTO_ROTATE_ID },
                                    activeItem ? `↻ نوای فعال به «${activeItem.titleFa}» تغییر کرد` : undefined
                                  );
                                }}
                                className="px-2.5 py-1 rounded-lg font-black border text-amber-200 border-amber-400/40 bg-amber-400/15"
                              >
                                تعویض الان ↻
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {editorTracks.map((tr) => {
                    void vaultTick;
                    const isSelected = editingSlotCfg.trackId === tr.id;
                    const isPlaying = playingTrackId === tr.id;
                    const isOnDemand = isTrackOnDemandMedia(tr);
                    const isSavedOffline = !isOnDemand || isTrackSavedOffline(tr);
                    const isSavingNow = savingTrackIds.has(tr.id);
                    return (
                      <div
                        key={tr.id}
                        data-tawashih-track-id={tr.id}
                        onClick={() => {
                          patchSlotInstantly(
                            editingSlot,
                            { enabled: true, mode: 'audio', trackId: tr.id },
                            isOnDemand && !isSavedOffline
                              ? `✓ «${tr.titleFa}» کوک شد · در حال ذخیره دائمی روی گوشی...`
                              : `✓ «${tr.titleFa}» جایگزین و برای ${toFaDigits(editingClock)} کوک شد`
                          );
                          if (isOnDemand && !isSavedOffline) {
                            void handleSaveTrackToVault(tr, false);
                          }
                        }}
                        role="button"
                        tabIndex={0}
                        className="rounded-2xl p-3 border flex items-center justify-between gap-2 cursor-pointer transition-all active:scale-[0.99]"
                        style={{
                          background: isSelected ? 'rgba(42, 39, 18, 0.55)' : 'rgba(13, 36, 31, 0.65)',
                          borderColor: isSelected ? '#FBBF24' : 'rgba(255, 255, 255, 0.08)',
                        }}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              patchSlotInstantly(editingSlot, { enabled: true, mode: 'audio', trackId: tr.id });
                              togglePlayTrack(tr, editingSlotCfg.speed);
                            }}
                            className="w-8 h-8 rounded-full border flex items-center justify-center shrink-0"
                            style={{
                              background: isPlaying ? '#FBBF24' : 'rgba(255,255,255,0.06)',
                              borderColor: isPlaying ? '#FBBF24' : 'rgba(255,255,255,0.16)',
                              color: isPlaying ? '#041511' : '#D1FAE5',
                            }}
                          >
                            {isPlaying ? <Square size={12} /> : <Volume2 size={14} />}
                          </button>
                          <div className="min-w-0 text-right">
                            <div className="text-xs font-black text-white truncate">{tr.titleFa}</div>
                            <div className="text-[10px] text-emerald-100/60 truncate mt-0.5">{tr.subtitleFa} · {tr.durationFa}</div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {isOnDemand && isSavedOffline && (
                            <span
                              data-tawashih-track-saved="true"
                              className="px-2 py-0.5 rounded-lg text-[9.5px] font-black flex items-center gap-1 border"
                              style={{
                                background: 'rgba(16, 185, 129, 0.16)',
                                borderColor: 'rgba(52, 211, 153, 0.38)',
                                color: '#6EE7B7',
                              }}
                            >
                              <VaultSavedIcon size={11} />
                              <span>آفلاین</span>
                            </span>
                          )}
                          {isOnDemand && !isSavedOffline && (
                            <button
                              type="button"
                              data-tawashih-track-save="true"
                              disabled={isSavingNow}
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleSaveTrackToVault(tr, false);
                              }}
                              className="px-2 py-1 rounded-lg text-[9.5px] font-black flex items-center gap-1 disabled:opacity-60 active:scale-95"
                              style={{ background: '#FBBF24', color: '#041512' }}
                            >
                              <VaultDownloadIcon size={11} />
                              <span>{isSavingNow ? 'ذخیره...' : 'ذخیره'}</span>
                            </button>
                          )}
                          <div
                            className="w-5 h-5 rounded-full border flex items-center justify-center shrink-0"
                            style={{
                              background: isSelected ? '#FBBF24' : 'transparent',
                              borderColor: isSelected ? '#FBBF24' : 'rgba(255,255,255,0.25)',
                            }}
                          >
                            {isSelected && <Check size={12} strokeWidth={3} className="text-black" />}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
              <span className="text-[10.5px] font-bold text-emerald-300 flex items-center gap-1">
                <Check size={13} />
                <span>تغییرات خودکار ذخیره شده‌اند</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  stopLocalAudio();
                  patchSlotInstantly(editingSlot, { enabled: false });
                  setEditingSlot(null);
                }}
                className="px-3.5 py-2 rounded-xl font-black text-[11px] border text-rose-200 bg-rose-500/10 border-rose-400/30"
              >
                خاموش کردن این یادآور
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* دکمه‌های کاربردی پایین */}
      <button
        type="button"
        onClick={applyCurrentToAllPrayers}
        className="w-full py-2.5 rounded-2xl border text-[11px] font-black flex items-center justify-center gap-2 transition-transform active:scale-[0.99]"
        style={{ background: 'rgba(255, 255, 255, 0.03)', borderColor: 'rgba(255, 255, 255, 0.08)', color: 'rgba(236, 253, 245, 0.78)' }}
      >
        <Copy size={13} />
        <span>اعمال برای همه نمازها</span>
      </button>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => { void handleTestNativeAlarm10s(); }}
          className="py-2.5 px-2 rounded-2xl border text-[11px] font-black flex items-center justify-center gap-1.5 transition-transform active:scale-[0.98]"
          style={{
            background: 'rgba(251, 191, 36, 0.14)',
            borderColor: 'rgba(251, 191, 36, 0.45)',
            color: '#FDE68A',
          }}
        >
          <Bell size={13} />
          <span>تست آلارم (۱۰ ثانیه)</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (Capacitor.isNativePlatform()) {
              void NoorAlarm.requestNotificationPermission().catch(() => {});
              void NoorAlarm.openBatteryOptimizationSettings().catch(() => {});
            } else {
              flashSavedBadge('این دکمه روی گوشی تنظیمات باتری را باز می‌کند');
            }
          }}
          className="py-2.5 px-2 rounded-2xl border text-[11px] font-black flex items-center justify-center gap-1.5 transition-transform active:scale-[0.98]"
          style={{
            background: 'rgba(16, 185, 129, 0.12)',
            borderColor: 'rgba(52, 211, 153, 0.35)',
            color: '#A7F3D0',
          }}
        >
          <Clock size={13} />
          <span>تنظیمات صفحه خاموش</span>
        </button>
      </div>
        </div>
      )}
    </div>
  );
}

