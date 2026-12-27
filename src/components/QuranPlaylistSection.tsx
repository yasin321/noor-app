import { useState, useEffect, useCallback, useMemo, useSyncExternalStore, useRef } from 'react';
import {
  Play,
  Pause,
  Square,
  SkipBack,
  SkipForward,
  Plus,
  Trash2,
  ChevronUp,
  ChevronDown,
  Search,
  Check,
  Sparkles,
  Volume2,
  Gauge,
  Repeat,
  Clock,
  ListMusic,
  BellRing,
  WifiOff,
  RefreshCw,
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { Download as DownloadVaultIcon, CheckCircle2 as SavedVaultIcon } from 'lucide-react';
import {
  SURAH_VAULT_UPDATED_EVENT,
  getSavedCuratedSurahNumbers,
  getAllSavedSurahNumbers,
  syncSurahOfflineVault,
  downloadSurahToDeviceVault,
  downloadPlaylistSurahsToVault,
  downloadAllCuratedSurahsToVault,
} from '@/lib/surahOfflineVault';
import { useTheme } from '@/hooks/useTheme';
import { ALL_114_SURAHS } from '@/lib/quranCatalog';
import { toFaDigits } from '@/lib/jalali';
import { NoorAlarm } from '@/lib/reminderService';
import {
  getPlaylistEngineSnapshot,
  subscribePlaylistEngine,
  playPlaylistTrack,
  stopPlaylistEngine,
  togglePlaylistPlayPause,
  armPlaylistSleepTimer,
  setPlaylistEngineRate,
  seekPlaylistTo,
  syncPlaylistQueueMutation,
  setPlaylistEngineStatusMessage,
} from '@/lib/quranPlaylistEngine';
import {
  QURAN_PLAYLISTS_CHANGED_EVENT,
  CURATED_PLAYLIST_SURAH_NUMBERS,
  EXTRA_PLAYLIST_SURAH_NUMBERS,
  QURAN_RECITERS,
  PLAYLIST_SPEED_OPTIONS,
  OFFLINE_PLAYLIST_TRACKS,
  getOfflinePlaylistTrack,
  getPlaylistTrackLabel,
  loadQuranPlaylists,
  createQuranPlaylist,
  updateQuranPlaylist,
  deleteQuranPlaylist,
  moveSurahInList,
  getReciterSurahUrls,
  buildNativeRotationQueue,
  getPlaylistNativeAlarmId,
  estimatePlaylistDurationMinutes,
  computeNextPlaybackStep,
  type QuranPlaylist,
  type QuranReciterId,
  type PlaylistGapSeconds,
  type SurahRepeatCount,
  type PlaylistSleepMinutes,
  type DailyAlarmScheduleMode,
} from '@/lib/quranPlaylistStore';

interface ExtendedNativeAlarmBridge {
  scheduleNativeAlarm?: (opts: {
    id: number;
    triggerAtMillis: number;
    title: string;
    body: string;
    soundType?: string;
    adhanId?: string;
    audioUrl?: string;
    durationSeconds?: number;
    fadeOutEnabled?: boolean;
    volumePercent?: number;
    playbackRate?: number;
    repeatDaily?: boolean;
    rotationQueueJson?: string;
  }) => Promise<{ scheduled?: boolean }>;
  cancelNativeAlarm?: (opts: { id: number }) => Promise<void>;
  downloadAdhanAudio?: (opts: {
    adhanId: string;
    audioUrl: string;
    fallbackUrl?: string;
  }) => Promise<{ downloaded?: boolean }>;
}

function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '۰۰:۰۰';
  const total = Math.floor(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${toFaDigits(String(m).padStart(2, '0'))}:${toFaDigits(String(s).padStart(2, '0'))}`;
}



export function QuranPlaylistSection() {
  const { theme } = useTheme();
  const [playlists, setPlaylists] = useState<QuranPlaylist[]>(() => loadQuranPlaylists());
  const [activeId, setActiveId] = useState<string>(() => loadQuranPlaylists()[0]?.id || 'preset_morning_routine');

  const activePlaylist = useMemo(
    () => playlists.find((p) => p.id === activeId) ?? playlists[0],
    [playlists, activeId]
  );

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [showSurahPicker, setShowSurahPicker] = useState(false);
  const [pickerTab, setPickerTab] = useState<'offline' | 'surahs'>('offline');
  const [surahQuery, setSurahQuery] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [savedSurahNums, setSavedSurahNums] = useState<number[]>(() => getSavedCuratedSurahNumbers());
  const [allSavedSurahNums, setAllSavedSurahNums] = useState<number[]>(() => getAllSavedSurahNumbers());
  const [bulkSaving, setBulkSaving] = useState<{
    active: boolean;
    done: number;
    total: number;
    percent: number;
    currentSurah: number | null;
  }>({
    active: false,
    done: 0,
    total: CURATED_PLAYLIST_SURAH_NUMBERS.length,
    percent: 0,
    currentSurah: null,
  });
  const [playlistSaving, setPlaylistSaving] = useState<{
    active: boolean;
    done: number;
    total: number;
    currentSurah: number | null;
    percent: number;
    filePercent: number;
  }>({
    active: false,
    done: 0,
    total: 0,
    currentSurah: null,
    percent: 0,
    filePercent: 0,
  });
  const [singleSavingSurah, setSingleSavingSurah] = useState<number | null>(null);
  const [singleSavingPercent, setSingleSavingPercent] = useState<number>(0);
  const [dragSeekSec, setDragSeekSec] = useState<number | null>(null);

  const engineSnap = useSyncExternalStore(
    subscribePlaylistEngine,
    getPlaylistEngineSnapshot,
    getPlaylistEngineSnapshot
  );

  // همگام‌سازی فقط در لحظه ورود به صفحه پلی‌لیست (هنگام چرخیدن بین پلی‌لیست‌ها کاربر را به عقب برنگرداند)
  const initialSyncedRef = useRef(false);
  useEffect(() => {
    if (initialSyncedRef.current) return;
    initialSyncedRef.current = true;
    const snapNow = getPlaylistEngineSnapshot();
    if (snapNow.isPlaying && snapNow.playlistId && playlists.some((p) => p.id === snapNow.playlistId)) {
      setActiveId(snapNow.playlistId);
    }
  }, []);

  useEffect(() => {
    setDragSeekSec(null);
  }, [engineSnap.trackId, engineSnap.isPlaying]);

  const isViewingActiveEngine = Boolean(activePlaylist && engineSnap.playlistId === activePlaylist.id);
  const isPlaying = isViewingActiveEngine && engineSnap.isPlaying;
  const isPaused = isViewingActiveEngine && engineSnap.isPaused;
  const isBuffering = isViewingActiveEngine && engineSnap.isBuffering;
  const currentTrackIdx = isViewingActiveEngine ? engineSnap.trackIndex : 0;
  const currentRepeatIdx = isViewingActiveEngine ? engineSnap.repeatIndex : 1;
  const currentTimeSec = isViewingActiveEngine ? engineSnap.currentTimeSec : 0;
  const durationSec = isViewingActiveEngine ? engineSnap.durationSec : 0;
  const gapCountdown = isViewingActiveEngine ? engineSnap.gapCountdown : 0;
  const sleepRemainingSec = isViewingActiveEngine ? engineSnap.sleepRemainingSec : 0;
  const [localNotice, setLocalNotice] = useState<string | null>(null);
  const statusMessage = localNotice || (isViewingActiveEngine ? engineSnap.statusMessage : null);
  const setStatusMessage = useCallback((msg: string | null) => {
    setLocalNotice(msg);
    setPlaylistEngineStatusMessage(msg);
  }, []);
  const setCurrentTrackIdx = useCallback((_idx: number) => {}, []);

  const stopPlayback = useCallback((msg?: string) => {
    stopPlaylistEngine(msg);
    if (msg !== undefined) setLocalNotice(msg);
  }, []);

  useEffect(() => {
    const onSync = () => setPlaylists(loadQuranPlaylists());
    const activeRec = activePlaylist?.reciterId || 'afasy';
    const onVault = () => {
      setSavedSurahNums(getSavedCuratedSurahNumbers('afasy'));
      setAllSavedSurahNums(getAllSavedSurahNumbers(activeRec));
    };
    setAllSavedSurahNums(getAllSavedSurahNumbers(activeRec));
    window.addEventListener(QURAN_PLAYLISTS_CHANGED_EVENT, onSync);
    window.addEventListener(SURAH_VAULT_UPDATED_EVENT, onVault);
    void syncSurahOfflineVault().then((nums) => {
      setSavedSurahNums(nums);
      setAllSavedSurahNums(getAllSavedSurahNumbers(activeRec));
    });
    return () => {
      window.removeEventListener(QURAN_PLAYLISTS_CHANGED_EVENT, onSync);
      window.removeEventListener(SURAH_VAULT_UPDATED_EVENT, onVault);
    };
  }, [activePlaylist?.reciterId]);

  // سرعت پخش فقط هنگام کلیک مستقیم کاربر روی دکمه‌های سرعت تغییر می‌کند تا با شروع MediaPlayer تداخل نداشته باشد.

  const startTrackAt = useCallback(
    (trackIdx: number, repeatIdx = 1, urlAttempt = 0) => {
      if (!activePlaylist) return;
      setLocalNotice(null);
      playPlaylistTrack(activePlaylist, trackIdx, repeatIdx, urlAttempt);
    },
    [activePlaylist]
  );

  const armSleepTimerIfNeeded = useCallback((minutes: PlaylistSleepMinutes) => {
    armPlaylistSleepTimer(minutes);
  }, []);

  const handlePrimaryPlayPause = () => {
    if (!activePlaylist || activePlaylist.surahNumbers.length === 0) {
      setStatusMessage('ابتدا از بخش «افزودن سوره / دعا»، موارد دلخواه را اضافه کنید.');
      return;
    }
    setLocalNotice(null);
    if (isViewingActiveEngine && engineSnap.isPlaying) {
      togglePlaylistPlayPause(activePlaylist);
      return;
    }
    armPlaylistSleepTimer(activePlaylist.sleepTimerMinutes);
    playPlaylistTrack(activePlaylist, 0, 1, 0);
  };
  const patchActive = (patch: Partial<QuranPlaylist>) => {
    if (!activePlaylist) return;
    const updated = updateQuranPlaylist(activePlaylist.id, patch);
    setPlaylists(updated);
  };

  const handleToggleDailyAlarm = async (
    enabled: boolean,
    timeStr: string,
    modeOverride?: DailyAlarmScheduleMode
  ) => {
    if (!activePlaylist || activePlaylist.surahNumbers.length === 0) return;
    const mode: DailyAlarmScheduleMode = modeOverride ?? activePlaylist.dailyAlarmMode ?? 'single_first';
    const nextPlaylist: QuranPlaylist = {
      ...activePlaylist,
      dailyAlarmEnabled: enabled,
      dailyAlarmTime: timeStr,
      dailyAlarmMode: mode,
    };
    patchActive({ dailyAlarmEnabled: enabled, dailyAlarmTime: timeStr, dailyAlarmMode: mode });

    const alarmId = getPlaylistNativeAlarmId(activePlaylist.id);
    const bridge = NoorAlarm as unknown as ExtendedNativeAlarmBridge;
    if (Capacitor.isNativePlatform()) {
      try { await bridge.cancelNativeAlarm?.({ id: alarmId }); } catch {}
      if (enabled) {
        const [hh, mm] = timeStr.split(':').map(Number);
        const now = new Date();
        const trigger = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hh || 6, mm || 30, 0, 0);
        if (trigger.getTime() <= now.getTime() + 10_000) trigger.setDate(trigger.getDate() + 1);

        const queue = buildNativeRotationQueue(nextPlaylist);
        const first = queue[0];
        // پیش‌دانلود هوشمند فایل‌های آنلاین در حافظه گوشی برای پخش تضمینی در حالت قفل صفحه
        const itemsToCache = mode === 'nightly_rotate' ? queue.slice(0, 5) : [first];
        for (const item of itemsToCache) {
          if (item.audioUrl.startsWith('http')) {
            try {
              void bridge.downloadAdhanAudio?.({
                adhanId: item.adhanId,
                audioUrl: item.audioUrl,
                fallbackUrl: item.fallbackUrl,
              });
            } catch {}
          }
        }
        try {
          await bridge.scheduleNativeAlarm?.({
            id: alarmId,
            triggerAtMillis: trigger.getTime(),
            title: mode === 'nightly_rotate' ? first.title : `🎧 ${activePlaylist.name}`,
            body: first.body,
            soundType: 'surah_chant',
            adhanId: first.adhanId,
            audioUrl: first.audioUrl,
            durationSeconds: 0,
            fadeOutEnabled: false,
            volumePercent: 100,
            playbackRate: activePlaylist.speed,
            repeatDaily: true,
            rotationQueueJson: mode === 'nightly_rotate' && queue.length >= 2 ? JSON.stringify(queue) : '',
          });
        } catch {}
      }
    }
    setStatusMessage(
      enabled
        ? mode === 'nightly_rotate'
          ? `🔄 چرخش شبانه «${activePlaylist.name}» هر شب ساعت ${toFaDigits(timeStr)} کوک شد (ماندگار پس از ریستارت).`
          : `⏰ پخش روزانه «${activePlaylist.name}» ساعت ${toFaDigits(timeStr)} کوک شد (ماندگار پس از ریستارت).`
        : 'پخش روزانه این پلی‌لیست خاموش شد.'
    );
  };

  const handleCreateNewPlaylist = () => {
    const clean = newListName.trim();
    if (!clean) return;
    stopPlayback();
    const created = createQuranPlaylist(clean, [36, 56], 2);
    setPlaylists(loadQuranPlaylists());
    setActiveId(created.id);
    setNewListName('');
    setShowCreateForm(false);
    setShowSurahPicker(true);
    setPickerTab('surahs');
    setStatusMessage(`✨ پلی‌لیست «${created.name}» ساخته شد. سوره‌ها یا دعاها را بچینید.`);
  };

  const handleDeleteActive = () => {
    if (!activePlaylist || playlists.length <= 1) return;
    stopPlayback();
    const nextList = deleteQuranPlaylist(activePlaylist.id);
    setPlaylists(nextList);
    setActiveId(nextList[0]?.id || '');
    setStatusMessage('پلی‌لیست حذف شد.');
  };

  const estimatedMinutes = activePlaylist
    ? estimatePlaylistDurationMinutes(
        activePlaylist.surahNumbers,
        activePlaylist.speed,
        activePlaylist.repeatEachSurah,
        activePlaylist.gapSeconds
      )
    : 0;

  const currentTrackId = activePlaylist?.surahNumbers[currentTrackIdx] ?? activePlaylist?.surahNumbers[0];
  const currentTrackInfo = currentTrackId ? getPlaylistTrackLabel(currentTrackId) : null;
  const reciterObj = QURAN_RECITERS.find((r) => r.id === activePlaylist?.reciterId) ?? QURAN_RECITERS[0];

  const curatedOnlySurahs = useMemo(
    () =>
      [...CURATED_PLAYLIST_SURAH_NUMBERS, ...EXTRA_PLAYLIST_SURAH_NUMBERS]
        .map((n) => ALL_114_SURAHS.find((s) => s.number === n))
        .filter((x): x is (typeof ALL_114_SURAHS)[number] => Boolean(x)),
    []
  );

  const filteredSurahs = useMemo(() => {
    const q = surahQuery.trim().toLowerCase();
    if (!q) return curatedOnlySurahs;
    return curatedOnlySurahs.filter(
      (s) =>
        s.nameFa.toLowerCase().includes(q) ||
        s.nameAr.includes(q) ||
        String(s.number) === q ||
        toFaDigits(s.number) === q
    );
  }, [curatedOnlySurahs, surahQuery]);

  const progressPct = durationSec > 0 ? Math.min(100, Math.round((currentTimeSec / durationSec) * 100)) : 0;

  const handleBulkSaveAllSurahs = async () => {
    if (bulkSaving.active) return;
    const reciter = activePlaylist?.reciterId || 'afasy';
    setBulkSaving({
      active: true,
      done: savedSurahNums.length,
      total: CURATED_PLAYLIST_SURAH_NUMBERS.length,
      percent: Math.round((savedSurahNums.length / CURATED_PLAYLIST_SURAH_NUMBERS.length) * 100),
      currentSurah: CURATED_PLAYLIST_SURAH_NUMBERS[0] ?? null,
    });
    setStatusMessage('در حال ذخیره دائمی ۱۱ سوره روی حافظه گوشی (بدون افزایش حجم اپ)...');
    const res = await downloadAllCuratedSurahsToVault(
      reciter,
      (done, total, currentSurah, overallPct) =>
        setBulkSaving({
          active: true,
          done,
          total,
          percent: overallPct ?? (total > 0 ? Math.round((done / total) * 100) : 0),
          currentSurah,
        })
    );
    const updated = getSavedCuratedSurahNumbers(reciter);
    setSavedSurahNums(updated);
    setAllSavedSurahNums(getAllSavedSurahNumbers(reciter));
    setBulkSaving({
      active: false,
      done: updated.length,
      total: CURATED_PLAYLIST_SURAH_NUMBERS.length,
      percent: res.failed === 0 ? 100 : Math.round((updated.length / CURATED_PLAYLIST_SURAH_NUMBERS.length) * 100),
      currentSurah: null,
    });
    if (res.failed === 0) {
      setStatusMessage('✅ همه ۱۱ سوره برای همیشه روی گوشی ذخیره شدند؛ از این به بعد فوری و بدون اینترنت پخش می‌شوند.');
    } else {
      setStatusMessage(`ذخیره انجام شد (${toFaDigits(updated.length)} از ${toFaDigits(res.total)} سوره روی گوشی آماده است).`);
    }
  };

  const activeDownloadableSurahs = useMemo(() => {
    if (!activePlaylist) return [] as number[];
    const seen = new Set<number>();
    const out: number[] = [];
    for (const n of activePlaylist.surahNumbers) {
      if (n >= 1 && n <= 114 && !seen.has(n)) {
        seen.add(n);
        out.push(n);
      }
    }
    return out;
  }, [activePlaylist]);

  const activeSavedCount = useMemo(
    () => activeDownloadableSurahs.filter((n) => allSavedSurahNums.includes(n)).length,
    [activeDownloadableSurahs, allSavedSurahNums]
  );

  const isActivePlaylistFullySaved =
    activeDownloadableSurahs.length > 0 && activeSavedCount >= activeDownloadableSurahs.length;

  const handleSaveActivePlaylistOffline = async () => {
    if (!activePlaylist || playlistSaving.active || activeDownloadableSurahs.length === 0) return;
    const initPct = Math.round((activeSavedCount / activeDownloadableSurahs.length) * 100);
    setPlaylistSaving({
      active: true,
      done: activeSavedCount,
      total: activeDownloadableSurahs.length,
      currentSurah: activeDownloadableSurahs[0] ?? null,
      percent: initPct,
      filePercent: 0,
    });
    setStatusMessage(
      `در حال دانلود و ذخیره دائمی «${activePlaylist.name}» (${toFaDigits(activeDownloadableSurahs.length)} سوره) روی حافظه گوشی...`
    );
    try {
      const res = await downloadPlaylistSurahsToVault(
        activeDownloadableSurahs,
        activePlaylist.reciterId || 'afasy',
        (done, total, currentSurah, overallPct, filePct) => {
          setPlaylistSaving({
            active: true,
            done,
            total,
            currentSurah,
            percent: overallPct ?? (total > 0 ? Math.round((done / total) * 100) : 0),
            filePercent: filePct ?? 0,
          });
        }
      );
      const nextCurated = getSavedCuratedSurahNumbers(activePlaylist.reciterId || 'afasy');
      const nextAll = getAllSavedSurahNumbers(activePlaylist.reciterId || 'afasy');
      setSavedSurahNums(nextCurated);
      setAllSavedSurahNums(nextAll);
      const nowSaved = activeDownloadableSurahs.filter((n) => nextAll.includes(n)).length;
      if (res.failed === 0) {
        setStatusMessage(
          `✅ کل پلی‌لیست «${activePlaylist.name}» برای همیشه روی گوشی ذخیره شد؛ از این پس همیشه بدون اینترنت قابل پخش است.`
        );
      } else {
        setStatusMessage(
          `ذخیره انجام شد (${toFaDigits(nowSaved)} از ${toFaDigits(activeDownloadableSurahs.length)} سوره روی گوشی آماده است).`
        );
      }
    } finally {
      setPlaylistSaving({ active: false, done: 0, total: 0, currentSurah: null, percent: 0, filePercent: 0 });
    }
  };

  const handleSaveSingleSurahOffline = async (surahNum: number) => {
    if (!activePlaylist || singleSavingSurah !== null || playlistSaving.active) return;
    setSingleSavingSurah(surahNum);
    setSingleSavingPercent(1);
    const label = getPlaylistTrackLabel(surahNum).titleFa;
    setStatusMessage(`در حال دانلود ${label} (۱٪)...`);
    try {
      const reciter = activePlaylist.reciterId || 'afasy';
      const res = await downloadSurahToDeviceVault(surahNum, reciter, (pct) => {
        setSingleSavingPercent(pct);
        setStatusMessage(`در حال دانلود ${label} (${toFaDigits(pct)}٪)...`);
      });
      setSavedSurahNums(getSavedCuratedSurahNumbers(reciter));
      setAllSavedSurahNums(getAllSavedSurahNumbers(reciter));
      if (res.ok) {
        setSingleSavingPercent(100);
        setStatusMessage(`✅ ${label} (۱۰۰٪) برای همیشه روی گوشی ذخیره شد و بدون اینترنت پخش می‌شود.`);
      } else {
        setStatusMessage(res.error || 'دانلود کامل نشد؛ اتصال اینترنت را بررسی کنید.');
      }
    } finally {
      setSingleSavingSurah(null);
      setSingleSavingPercent(0);
    }
  };

  const allCuratedSaved = savedSurahNums.length >= CURATED_PLAYLIST_SURAH_NUMBERS.length;

  return (
    <div data-quran-playlist-view="true" className="space-y-3.5 pb-6" dir="rtl">
      <div
        data-surah-vault-bar="true"
        className="px-3 py-2.5 rounded-2xl border space-y-2"
        style={{
          background: allCuratedSaved ? 'rgba(16, 185, 129, 0.14)' : 'rgba(251, 191, 36, 0.1)',
          borderColor: allCuratedSaved ? 'rgba(52, 211, 153, 0.42)' : 'rgba(251, 191, 36, 0.35)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-black text-app flex items-center gap-1 truncate">
              {allCuratedSaved ? (
                <SavedVaultIcon size={13} color="#34D399" />
              ) : (
                <DownloadVaultIcon size={13} color="#FBBF24" />
              )}
              <span>
                حافظه دائمی گوشی: {toFaDigits(savedSurahNums.length)} از {toFaDigits(CURATED_PLAYLIST_SURAH_NUMBERS.length)} سوره
              </span>
            </p>
            <p className="text-[9.5px] text-muted truncate">
              {bulkSaving.active
                ? `در حال دانلود ${
                    bulkSaving.currentSurah ? getPlaylistTrackLabel(bulkSaving.currentSurah).titleFa : ''
                  } · ${toFaDigits(bulkSaving.percent)}٪ (${toFaDigits(bulkSaving.done)} از ${toFaDigits(bulkSaving.total)})`
                : allCuratedSaved
                ? 'پخش فوری و بدون نیاز به اینترنت فعال است'
                : 'یک‌بار ذخیره کنید تا هرگز دوباره دانلود نشود'}
            </p>
          </div>

          {!allCuratedSaved && (
            <button
              type="button"
              data-surah-vault-save-all="true"
              disabled={bulkSaving.active}
              onClick={() => void handleBulkSaveAllSurahs()}
              className="px-2.5 py-1.5 rounded-xl text-[10px] font-black shrink-0 flex items-center gap-1 disabled:opacity-75 active:scale-95"
              style={{ background: '#FBBF24', color: '#041512' }}
            >
              <DownloadVaultIcon size={12} />
              <span>{bulkSaving.active ? `${toFaDigits(bulkSaving.percent)}٪` : 'ذخیره ۱۱ سوره'}</span>
            </button>
          )}
        </div>

        {bulkSaving.active && (
          <div className="space-y-1" data-bulk-download-progress="true">
            <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.12)' }}>
              <div
                className="h-full rounded-full transition-[width] duration-200"
                style={{
                  width: `${Math.max(4, Math.min(100, bulkSaving.percent))}%`,
                  background: 'linear-gradient(90deg, #FBBF24 0%, #34D399 100%)',
                }}
              />
            </div>
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {playlists.map((pl) => {
          const active = pl.id === activePlaylist?.id;
          return (
            <button
              key={pl.id}
              type="button"
              data-playlist-pill={pl.id}
              onClick={() => {
                if (pl.id !== activePlaylist?.id) {
                  setActiveId(pl.id);
                  setLocalNotice(null);
                }
              }}
              className="px-2.5 py-1.5 rounded-full border text-[10.5px] font-black transition-all active:scale-95"
              style={{
                background: active ? theme.primary : theme.surfaceAlt,
                borderColor: active ? theme.primary : theme.border,
                color: active ? theme.bg : theme.text,
              }}
            >
              {pl.name} ({toFaDigits(pl.surahNumbers.length)})
            </button>
          );
        })}

        <button
          type="button"
          data-playlist-create-btn="true"
          onClick={() => setShowCreateForm((v) => !v)}
          className="px-2.5 py-1.5 rounded-full border text-[10.5px] font-black flex items-center gap-1 transition-all active:scale-95"
          style={{
            background: 'rgba(251, 191, 36, 0.14)',
            borderColor: 'rgba(251, 191, 36, 0.45)',
            color: '#FDE68A',
          }}
        >
          <Plus size={12} /> لیست جدید
        </button>
      </div>

      {showCreateForm && (
        <div
          className="p-3 rounded-2xl border space-y-2"
          style={{ background: theme.surfaceAlt, borderColor: 'rgba(251, 191, 36, 0.45)' }}
        >
          <p className="text-[11px] font-black text-app">نام پلی‌لیست جدید (مثلاً: روتین صبحگاهی ۲x)</p>
          <div className="flex items-center gap-2">
            <input
              type="text"
              data-playlist-new-name="true"
              value={newListName}
              onChange={(e) => setNewListName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleCreateNewPlaylist();
              }}
              placeholder="نام پلی‌لیست..."
              className="flex-1 min-w-0 px-3 py-2 rounded-xl border text-xs bg-transparent text-app outline-none"
              style={{ borderColor: theme.border }}
            />
            <button
              type="button"
              data-playlist-confirm-create="true"
              onClick={handleCreateNewPlaylist}
              className="px-3.5 py-2 rounded-xl text-xs font-black shrink-0"
              style={{ background: theme.primary, color: theme.bg }}
            >
              ساخت
            </button>
          </div>
        </div>
      )}

      {activePlaylist && (
        <div
          className="p-4 rounded-3xl border space-y-3"
          style={{
            background: 'linear-gradient(155deg, rgba(10, 48, 39, 0.88) 0%, rgba(5, 22, 18, 0.96) 100%)',
            borderColor: isPlaying ? '#FBBF24' : 'rgba(52, 211, 153, 0.4)',
            boxShadow: '0 10px 26px rgba(0, 0, 0, 0.28)',
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <ListMusic size={15} color="#FBBF24" />
                <h3 className="text-sm font-black text-white truncate">{activePlaylist.name}</h3>
              </div>
              <p className="text-[11px] mt-0.5 truncate" style={{ color: '#A7F3D0' }}>
                {currentTrackInfo
                  ? `${isPlaying ? (isBuffering ? 'در حال بارگذاری: ' : 'در حال پخش: ') : 'آماده پخش: '}${currentTrackInfo.titleFa}`
                  : 'لیست خالی است'}
              </p>
              <p className="text-[10px] mt-0.5" style={{ color: 'rgba(253, 230, 138, 0.85)' }}>
                {currentTrackInfo?.isOffline ? '⚡ صوت ۱۰۰٪ آفلاین' : reciterObj.nameFa} ·{' '}
                {toFaDigits(activePlaylist.surahNumbers.length)} مورد · حدود {toFaDigits(estimatedMinutes)} دقیقه با سرعت{' '}
                {toFaDigits(activePlaylist.speed)}x
              </p>
            </div>

            {playlists.length > 1 && (
              <button
                type="button"
                onClick={handleDeleteActive}
                title="حذف این پلی‌لیست"
                className="p-1.5 rounded-xl border text-red-300 shrink-0 active:scale-95"
                style={{ borderColor: 'rgba(248, 113, 113, 0.3)', background: 'rgba(239, 68, 68, 0.1)' }}
              >
                <Trash2 size={13} />
              </button>
            )}
          </div>

          {activeDownloadableSurahs.length > 0 && (
            <div
              data-active-playlist-download-bar="true"
              className="px-3 py-2.5 rounded-2xl border space-y-2"
              style={{
                background: isActivePlaylistFullySaved ? 'rgba(16, 185, 129, 0.16)' : 'rgba(251, 191, 36, 0.12)',
                borderColor: isActivePlaylistFullySaved ? 'rgba(52, 211, 153, 0.45)' : 'rgba(251, 191, 36, 0.38)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-black text-white flex items-center gap-1 truncate">
                    {isActivePlaylistFullySaved ? (
                      <SavedVaultIcon size={13} color="#34D399" />
                    ) : (
                      <DownloadVaultIcon size={13} color="#FBBF24" />
                    )}
                    <span className="truncate">
                      {isActivePlaylistFullySaved
                        ? 'ذخیره دائمی انجام شد · پخش ۱۰۰٪ آفلاین'
                        : `ذخیره دائمی این لیست (${toFaDigits(activeSavedCount)} از ${toFaDigits(activeDownloadableSurahs.length)} سوره)`}
                    </span>
                  </p>
                  <p className="text-[9.5px] truncate" style={{ color: '#A7F3D0' }}>
                    {playlistSaving.active
                      ? `در حال دانلود ${
                          playlistSaving.currentSurah ? getPlaylistTrackLabel(playlistSaving.currentSurah).titleFa : ''
                        } · ${toFaDigits(playlistSaving.percent)}٪ (${toFaDigits(playlistSaving.done)} از ${toFaDigits(playlistSaving.total)})`
                      : singleSavingSurah !== null
                      ? `در حال دانلود ${getPlaylistTrackLabel(singleSavingSurah).titleFa} · ${toFaDigits(singleSavingPercent)}٪`
                      : isActivePlaylistFullySaved
                      ? 'همه سوره‌های این پلی‌لیست همیشه بدون اینترنت روی گوشی آماده‌اند'
                      : 'یک‌بار دانلود کنید تا برای همیشه بدون اینترنت پخش شود'}
                  </p>
                </div>
                {!isActivePlaylistFullySaved && (
                  <button
                    type="button"
                    data-active-playlist-download-btn="true"
                    disabled={playlistSaving.active || singleSavingSurah !== null}
                    onClick={() => void handleSaveActivePlaylistOffline()}
                    className="px-2.5 py-1.5 rounded-xl text-[10px] font-black shrink-0 flex items-center gap-1 disabled:opacity-75 active:scale-95"
                    style={{ background: '#FBBF24', color: '#041512' }}
                  >
                    <DownloadVaultIcon size={12} />
                    <span>
                      {playlistSaving.active
                        ? `${toFaDigits(playlistSaving.percent)}٪`
                        : singleSavingSurah !== null
                        ? `${toFaDigits(singleSavingPercent)}٪`
                        : 'دانلود این لیست'}
                    </span>
                  </button>
                )}
              </div>

              {(playlistSaving.active || singleSavingSurah !== null) && (
                <div className="space-y-1" data-playlist-download-progress="true">
                  <div className="flex items-center justify-between text-[9.5px] font-black" style={{ color: '#FEF08A' }}>
                    <span>
                      {playlistSaving.active
                        ? `پیشرفت کل لیست (${toFaDigits(playlistSaving.done)}/${toFaDigits(playlistSaving.total)})`
                        : 'پیشرفت دانلود سوره'}
                    </span>
                    <span>
                      {toFaDigits(playlistSaving.active ? playlistSaving.percent : singleSavingPercent)}٪
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.14)' }}>
                    <div
                      className="h-full rounded-full transition-[width] duration-200"
                      style={{
                        width: `${Math.max(4, Math.min(100, playlistSaving.active ? playlistSaving.percent : singleSavingPercent))}%`,
                        background: 'linear-gradient(90deg, #FBBF24 0%, #34D399 100%)',
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {(() => {
            const displayedSec = dragSeekSec !== null ? dragSeekSec : currentTimeSec;
            const displayedPct =
              durationSec > 0 ? Math.min(100, Math.max(0, Math.round((displayedSec / durationSec) * 100))) : progressPct;
            const commitDragSeek = () => {
              if (dragSeekSec !== null) {
                const target = dragSeekSec;
                setDragSeekSec(null);
                seekPlaylistTo(target);
              }
            };
            return (
          <div className="space-y-1">
            <div className="relative h-5 flex items-center" dir="ltr">
              <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.14)' }}>
                <div
                  className="h-full rounded-full transition-[width] duration-150"
                  style={{ width: `${displayedPct}%`, background: 'linear-gradient(90deg, #10B981, #FBBF24)' }}
                />
              </div>
              {isPlaying && durationSec > 0 && (
                <>
                  <span
                    className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rounded-full shadow"
                    style={{ left: `${displayedPct}%`, background: '#FEF08A', border: '2px solid #059669' }}
                  />
                  <input
                    type="range"
                    min={0}
                    max={Math.max(1, Math.floor(durationSec))}
                    value={Math.min(Math.floor(durationSec), Math.floor(displayedSec))}
                    aria-label="جستجو در زمان پخش"
                    data-playlist-seek-slider="true"
                    onPointerDown={() => setDragSeekSec(Math.floor(currentTimeSec))}
                    onTouchStart={() => setDragSeekSec(Math.floor(currentTimeSec))}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (dragSeekSec !== null) {
                        setDragSeekSec(val);
                      } else {
                        seekPlaylistTo(val);
                      }
                    }}
                    onPointerUp={commitDragSeek}
                    onTouchEnd={commitDragSeek}
                    onMouseUp={commitDragSeek}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                </>
              )}
            </div>
            <div className="flex items-center justify-between text-[10px]" dir="ltr" style={{ color: 'rgba(167, 243, 208, 0.8)' }}>
              <span>{formatClock(displayedSec)}</span>
              <span dir="rtl">
                مورد {toFaDigits(Math.min(currentTrackIdx + 1, Math.max(1, activePlaylist.surahNumbers.length)))} از{' '}
                {toFaDigits(activePlaylist.surahNumbers.length)}
                {activePlaylist.repeatEachSurah > 1
                  ? ` · تکرار ${toFaDigits(currentRepeatIdx)}/${toFaDigits(activePlaylist.repeatEachSurah)}`
                  : ''}
              </span>
              <span>{formatClock(durationSec)}</span>
            </div>
          </div>
            );
          })()}

          {gapCountdown > 0 && (
            <div
              className="px-3 py-1.5 rounded-xl text-[11px] font-bold text-center"
              style={{ background: 'rgba(251, 191, 36, 0.16)', color: '#FEF08A' }}
            >
              ⏳ پخش مورد بعدی تا {toFaDigits(gapCountdown)} ثانیه دیگر آغاز می‌شود...
            </div>
          )}

          {sleepRemainingSec > 0 && (
            <div
              className="px-3 py-1 rounded-xl text-[10px] font-bold text-center"
              style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#A7F3D0' }}
            >
              🌙 تایمر خواب فعال: توقف خودکار تا {formatClock(sleepRemainingSec)} دیگر
            </div>
          )}

          {statusMessage && (
            <div
              className="px-3 py-1.5 rounded-xl text-[11px] font-bold text-center"
              style={{ background: 'rgba(16, 185, 129, 0.18)', color: '#ECFDF5' }}
            >
              {statusMessage}
            </div>
          )}

          <div className="flex items-center justify-center gap-2.5 pt-0.5" dir="ltr">
            <button
              type="button"
              onClick={() => {
                if (activePlaylist.surahNumbers.length === 0) return;
                startTrackAt(Math.max(0, currentTrackIdx - 1), 1, 0);
              }}
              aria-label="مورد قبلی"
              className="w-10 h-10 rounded-full border flex items-center justify-center text-white active:scale-95"
              style={{ borderColor: 'rgba(255,255,255,0.18)', background: 'rgba(255,255,255,0.06)' }}
            >
              <SkipBack size={16} />
            </button>

            <button
              type="button"
              data-playlist-play-btn="true"
              onClick={handlePrimaryPlayPause}
              className="px-5 h-11 rounded-full font-black text-xs flex items-center gap-2 shadow-lg transition-transform active:scale-95"
              dir="rtl"
              style={{
                background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
                color: '#FFFFFF',
              }}
            >
              {isPlaying && !isPaused ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
              <span>
                {isPlaying && !isPaused
                  ? 'مکث'
                  : isPlaying && isPaused
                  ? 'ادامه پخش'
                  : 'پخش پشت‌سرهم'}
              </span>
            </button>

            {isPlaying && (
              <button
                type="button"
                onClick={() => stopPlayback('پخش متوقف شد.')}
                aria-label="توقف کامل"
                className="w-10 h-10 rounded-full border flex items-center justify-center text-red-200 active:scale-95"
                style={{ borderColor: 'rgba(248,113,113,0.45)', background: 'rgba(239,68,68,0.18)' }}
              >
                <Square size={14} fill="currentColor" />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (activePlaylist.surahNumbers.length === 0) return;
                const step = computeNextPlaybackStep(
                  { trackIndex: currentTrackIdx, repeatIndex: activePlaylist.repeatEachSurah },
                  activePlaylist
                );
                if (step.action === 'play') startTrackAt(step.trackIndex, 1, 0);
                else stopPlayback('✨ به پایان لیست رسیدید.');
              }}
              aria-label="مورد بعدی"
              className="w-10 h-10 rounded-full border flex items-center justify-center text-white active:scale-95"
              style={{ borderColor: 'rgba(255,255,255,0.18)', background: 'rgba(255,255,255,0.06)' }}
            >
              <SkipForward size={16} />
            </button>
          </div>

          <div className="pt-2 border-t space-y-1.5" style={{ borderColor: 'rgba(255,255,255,0.1)' }}>
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold text-white flex items-center gap-1">
                <Gauge size={13} color="#FBBF24" /> سرعت پخش (بدون تغییر لحن قاری)
              </span>
              <span className="font-black" style={{ color: '#FEF08A' }} data-playlist-active-speed="true">
                {toFaDigits(activePlaylist.speed)}x
              </span>
            </div>
            <div className="grid grid-cols-6 gap-1">
              {PLAYLIST_SPEED_OPTIONS.map((sp) => {
                const active = activePlaylist.speed === sp;
                return (
                  <button
                    key={sp}
                    type="button"
                    data-playlist-speed={String(sp)}
                    aria-pressed={active}
                    onClick={() => {
                      patchActive({ speed: sp });
                      if (isViewingActiveEngine && engineSnap.isPlaying) {
                        setPlaylistEngineRate(sp);
                      }
                    }}
                    className="py-1.5 rounded-xl border text-[10.5px] font-black text-center transition-all active:scale-95"
                    style={{
                      background: active ? '#FBBF24' : 'rgba(255,255,255,0.06)',
                      borderColor: active ? '#FBBF24' : 'rgba(255,255,255,0.12)',
                      color: active ? '#041512' : '#ECFDF5',
                    }}
                  >
                    {toFaDigits(sp)}x
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            data-playlist-advanced-toggle="true"
            onClick={() => setShowAdvanced((v) => !v)}
            className="w-full py-1.5 px-2.5 rounded-xl border text-[11px] font-bold flex items-center justify-between"
            style={{
              background: 'rgba(255,255,255,0.04)',
              borderColor: 'rgba(255,255,255,0.12)',
              color: '#A7F3D0',
            }}
          >
            <span className="flex items-center gap-1.5">
              <Sparkles size={12} color="#FBBF24" />
              کوک شبانه و چرخشی · {activePlaylist.dailyAlarmEnabled ? `⏰ ${toFaDigits(activePlaylist.dailyAlarmTime || '06:30')}` : 'تنظیمات پخش'}
            </span>
            {showAdvanced ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>

          {showAdvanced && (
            <div className="space-y-3 pt-1">
              {/* کوک پخش روزانه + حالت چرخش شبانه (شب ۱ ← شب ۲ ← شب ۳) */}
              <div className="p-2.5 rounded-xl border space-y-2" style={{ borderColor: 'rgba(251,191,36,0.35)', background: 'rgba(251,191,36,0.08)' }}>
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-black text-amber-200 flex items-center gap-1">
                      <BellRing size={12} /> کوک پخش خودکار (حتی در قفل صفحه و پس از ریستارت)
                    </p>
                    <p className="text-[9.5px] text-emerald-100/80">تکرار خودکار روزانه در هسته اندروید</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <input
                      type="time"
                      value={activePlaylist.dailyAlarmTime || '06:30'}
                      onChange={(e) => {
                        const t = e.target.value || '06:30';
                        void handleToggleDailyAlarm(Boolean(activePlaylist.dailyAlarmEnabled), t);
                      }}
                      className="px-2 py-1 rounded-lg border text-[11px] font-bold bg-black/30 text-white"
                      style={{ borderColor: 'rgba(255,255,255,0.2)' }}
                    />
                    <button
                      type="button"
                      role="switch"
                      data-playlist-daily-alarm-switch="true"
                      aria-checked={Boolean(activePlaylist.dailyAlarmEnabled)}
                      onClick={() =>
                        void handleToggleDailyAlarm(!activePlaylist.dailyAlarmEnabled, activePlaylist.dailyAlarmTime || '06:30')
                      }
                      className="w-10 h-5 rounded-full p-0.5 flex items-center transition-all"
                      style={{
                        background: activePlaylist.dailyAlarmEnabled ? '#10B981' : 'rgba(255,255,255,0.2)',
                        justifyContent: activePlaylist.dailyAlarmEnabled ? 'flex-start' : 'flex-end',
                      }}
                    >
                      <span className="w-4 h-4 rounded-full bg-white shadow block" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5 pt-1 border-t" style={{ borderColor: 'rgba(255,255,255,0.1)' }}>
                  {(
                    [
                      { id: 'single_first', label: 'همیشگی (مورد اول)' },
                      { id: 'nightly_rotate', label: '🔄 چرخشی (هر شب یکی)' },
                    ] as { id: DailyAlarmScheduleMode; label: string }[]
                  ).map((m) => {
                    const active = (activePlaylist.dailyAlarmMode || 'single_first') === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        data-playlist-alarm-mode={m.id}
                        aria-pressed={active}
                        onClick={() =>
                          void handleToggleDailyAlarm(
                            Boolean(activePlaylist.dailyAlarmEnabled),
                            activePlaylist.dailyAlarmTime || '06:30',
                            m.id
                          )
                        }
                        className="py-1.5 px-2 rounded-lg border text-[10px] font-black flex items-center justify-center gap-1"
                        style={{
                          background: active ? 'rgba(16, 185, 129, 0.28)' : 'rgba(255,255,255,0.04)',
                          borderColor: active ? '#34D399' : 'rgba(255,255,255,0.14)',
                          color: active ? '#ECFDF5' : '#A7F3D0',
                        }}
                      >
                        {m.id === 'nightly_rotate' && <RefreshCw size={10} />}
                        <span>{m.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-white flex items-center gap-1">
                  <Repeat size={12} color="#34D399" /> پس از اتمام آخرین مورد
                </span>
                <div className="flex items-center gap-1">
                  {(
                    [
                      { id: 'stop', lbl: 'توقف خودکار' },
                      { id: 'repeat_all', lbl: 'تکرار کل لیست' },
                    ] as const
                  ).map((opt) => {
                    const active = activePlaylist.endBehavior === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-playlist-end={opt.id}
                        aria-pressed={active}
                        onClick={() => patchActive({ endBehavior: opt.id })}
                        className="px-2.5 py-1 rounded-lg border text-[10px] font-black"
                        style={{
                          background: active ? 'rgba(16, 185, 129, 0.25)' : 'rgba(255,255,255,0.05)',
                          borderColor: active ? '#34D399' : 'rgba(255,255,255,0.12)',
                          color: active ? '#ECFDF5' : '#A7F3D0',
                        }}
                      >
                        {opt.lbl}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-[11px] font-bold text-white flex items-center gap-1">
                  <Volume2 size={12} color="#34D399" /> قاری سوره‌های کامل (سرور سریع تست‌شده)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {QURAN_RECITERS.map((rec) => {
                    const active = activePlaylist.reciterId === rec.id;
                    return (
                      <button
                        key={rec.id}
                        type="button"
                        onClick={() => {
                          const nextReciter = rec.id as QuranReciterId;
                          patchActive({ reciterId: nextReciter });
                          if (isViewingActiveEngine && engineSnap.isPlaying && activePlaylist) {
                            const updatedPl = { ...activePlaylist, reciterId: nextReciter };
                            playPlaylistTrack(updatedPl, currentTrackIdx, currentRepeatIdx, 0);
                          }
                        }}
                        className="px-2.5 py-1 rounded-lg border text-[10px] font-bold"
                        style={{
                          background: active ? 'rgba(251, 191, 36, 0.2)' : 'rgba(255,255,255,0.05)',
                          borderColor: active ? '#FBBF24' : 'rgba(255,255,255,0.12)',
                          color: active ? '#FEF08A' : '#ECFDF5',
                        }}
                      >
                        {rec.nameFa}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <span className="text-[10.5px] font-bold text-white">مکث بین موارد</span>
                  <div className="grid grid-cols-3 gap-1">
                    {([0, 2, 5] as PlaylistGapSeconds[]).map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => patchActive({ gapSeconds: g })}
                        className="py-1 rounded-lg border text-[10px] font-black"
                        style={{
                          background: activePlaylist.gapSeconds === g ? '#10B981' : 'rgba(255,255,255,0.05)',
                          borderColor: activePlaylist.gapSeconds === g ? '#10B981' : 'rgba(255,255,255,0.12)',
                          color: '#FFFFFF',
                        }}
                      >
                        {toFaDigits(g)} ث
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-[10.5px] font-bold text-white">تکرار هر مورد</span>
                  <div className="grid grid-cols-3 gap-1">
                    {([1, 2, 3] as SurahRepeatCount[]).map((rep) => (
                      <button
                        key={rep}
                        type="button"
                        onClick={() => patchActive({ repeatEachSurah: rep })}
                        className="py-1 rounded-lg border text-[10px] font-black"
                        style={{
                          background: activePlaylist.repeatEachSurah === rep ? '#10B981' : 'rgba(255,255,255,0.05)',
                          borderColor: activePlaylist.repeatEachSurah === rep ? '#10B981' : 'rgba(255,255,255,0.12)',
                          color: '#FFFFFF',
                        }}
                      >
                        {toFaDigits(rep)}×
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-[10.5px] font-bold text-white flex items-center gap-1">
                  <Clock size={12} color="#FBBF24" /> تایمر خواب (قطع خودکار)
                </span>
                <div className="grid grid-cols-5 gap-1">
                  {([0, 15, 30, 45, 60] as PlaylistSleepMinutes[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        patchActive({ sleepTimerMinutes: m });
                        if (isPlaying) armSleepTimerIfNeeded(m);
                      }}
                      className="py-1 rounded-lg border text-[10px] font-black"
                      style={{
                        background: activePlaylist.sleepTimerMinutes === m ? 'rgba(251,191,36,0.22)' : 'rgba(255,255,255,0.05)',
                        borderColor: activePlaylist.sleepTimerMinutes === m ? '#FBBF24' : 'rgba(255,255,255,0.12)',
                        color: activePlaylist.sleepTimerMinutes === m ? '#FEF08A' : '#ECFDF5',
                      }}
                    >
                      {m === 0 ? 'خاموش' : `${toFaDigits(m)} دق`}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {activePlaylist && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="text-xs font-black text-app">
              ترتیب پخش ({toFaDigits(activePlaylist.surahNumbers.length)} مورد)
            </span>
            <button
              type="button"
              data-playlist-add-surah-toggle="true"
              onClick={() => setShowSurahPicker((v) => !v)}
              className="px-3 py-1 rounded-full border text-[11px] font-black flex items-center gap-1 active:scale-95"
              style={{
                background: showSurahPicker ? theme.primary : theme.surfaceAlt,
                borderColor: theme.primary,
                color: showSurahPicker ? theme.bg : theme.primary,
              }}
            >
              <Plus size={12} /> افزودن سوره / دعا
            </button>
          </div>

          {showSurahPicker && (
            <div
              className="p-3 rounded-2xl border space-y-2.5"
              style={{ background: theme.surfaceAlt, borderColor: theme.border }}
            >
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  data-picker-tab="offline"
                  onClick={() => setPickerTab('offline')}
                  className="py-1.5 px-2 rounded-xl border text-[10.5px] font-black flex items-center justify-center gap-1"
                  style={{
                    background: pickerTab === 'offline' ? 'rgba(251,191,36,0.2)' : theme.bg,
                    borderColor: pickerTab === 'offline' ? '#FBBF24' : theme.border,
                    color: pickerTab === 'offline' ? '#FEF08A' : theme.textMuted,
                  }}
                >
                  <WifiOff size={12} /> دعاها و صوت‌های آماده ({toFaDigits(OFFLINE_PLAYLIST_TRACKS.length)})
                </button>
                <button
                  type="button"
                  data-picker-tab="surahs"
                  onClick={() => setPickerTab('surahs')}
                  className="py-1.5 px-2 rounded-xl border text-[10.5px] font-black"
                  style={{
                    background: pickerTab === 'surahs' ? theme.primary : theme.bg,
                    borderColor: pickerTab === 'surahs' ? theme.primary : theme.border,
                    color: pickerTab === 'surahs' ? theme.bg : theme.textMuted,
                  }}
                >
                  سوره‌های منتخب ({toFaDigits(curatedOnlySurahs.length)} سوره)
                </button>
              </div>

              {pickerTab === 'offline' ? (
                <div className="max-h-52 overflow-y-auto space-y-1 pr-0.5">
                  {OFFLINE_PLAYLIST_TRACKS.map((item) => {
                    const alreadyIn = activePlaylist.surahNumbers.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-add-offline-id={String(item.id)}
                        onClick={() =>
                          patchActive({ surahNumbers: [...activePlaylist.surahNumbers, item.id] })
                        }
                        className="w-full px-2.5 py-2 rounded-xl border flex items-center justify-between gap-2 text-right transition-all active:scale-[0.99]"
                        style={{
                          background: alreadyIn ? 'rgba(16, 185, 129, 0.14)' : theme.bg,
                          borderColor: alreadyIn ? 'rgba(16, 185, 129, 0.45)' : theme.border,
                        }}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-app truncate">
                            {item.kind === 'dua' ? '🤲 ' : '📖 '}
                            {item.titleFa}
                          </p>
                          <p className="text-[10px] text-amber-300/90">{item.subtitleFa}</p>
                        </div>
                        <span
                          className="px-2 py-0.5 rounded-lg text-[10px] font-black shrink-0 flex items-center gap-0.5"
                          style={{ background: theme.primary, color: theme.bg }}
                        >
                          {alreadyIn ? <Check size={11} /> : <Plus size={11} />} افزودن
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl border" style={{ borderColor: theme.border, background: theme.bg }}>
                    <Search size={14} color={theme.textMuted} />
                    <input
                      type="text"
                      data-playlist-surah-search="true"
                      value={surahQuery}
                      onChange={(e) => setSurahQuery(e.target.value)}
                      placeholder="جستجوی نام یا شماره سوره (مثلاً نوح، حشر، شمس، لیل)..."
                      className="flex-1 min-w-0 bg-transparent text-xs text-app outline-none"
                    />
                  </div>

                  <div className="max-h-48 overflow-y-auto space-y-1 pr-0.5">
                    {filteredSurahs.map((s) => {
                      const alreadyIn = activePlaylist.surahNumbers.includes(s.number);
                      return (
                        <button
                          key={s.number}
                          type="button"
                          data-add-surah-num={String(s.number)}
                          onClick={() => {
                            patchActive({ surahNumbers: [...activePlaylist.surahNumbers, s.number] });
                          }}
                          className="w-full px-2.5 py-2 rounded-xl border flex items-center justify-between gap-2 text-right transition-all active:scale-[0.99]"
                          style={{
                            background: alreadyIn ? 'rgba(16, 185, 129, 0.12)' : theme.bg,
                            borderColor: alreadyIn ? 'rgba(16, 185, 129, 0.4)' : theme.border,
                          }}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-app truncate">
                              {toFaDigits(s.number)}. {s.nameFa}
                            </p>
                            <p className="text-[10px] text-muted">
                              {toFaDigits(s.ayahCount)} آیه · {s.revelationType}
                            </p>
                          </div>
                          <span
                            className="px-2 py-0.5 rounded-lg text-[10px] font-black shrink-0 flex items-center gap-0.5"
                            style={{ background: theme.primary, color: theme.bg }}
                          >
                            {alreadyIn ? <Check size={11} /> : <Plus size={11} />} افزودن
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {activePlaylist.surahNumbers.length === 0 ? (
            <div
              className="p-5 rounded-2xl border text-center text-xs text-muted"
              style={{ background: theme.surfaceAlt, borderColor: theme.border }}
            >
              هنوز موردی در این لیست نیست؛ روی «افزودن سوره / دعا» بزنید.
            </div>
          ) : (
            <div className="space-y-1.5" data-playlist-queue="true">
              {activePlaylist.surahNumbers.map((num, idx) => {
                const info = getPlaylistTrackLabel(num);
                const isCurrent = isPlaying && idx === currentTrackIdx;
                return (
                  <div
                    key={`${num}_${idx}`}
                    data-playlist-item-idx={String(idx)}
                    data-playlist-item-surah={String(num)}
                    className="px-3 py-2 rounded-2xl border flex items-center justify-between gap-2"
                    style={{
                      background: isCurrent ? 'rgba(16, 185, 129, 0.16)' : theme.surfaceAlt,
                      borderColor: isCurrent ? '#34D399' : theme.border,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (isCurrent) {
                          togglePlaylistPlayPause(activePlaylist);
                          return;
                        }
                        armSleepTimerIfNeeded(activePlaylist.sleepTimerMinutes);
                        startTrackAt(idx, 1, 0);
                      }}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-right"
                    >
                      <span
                        className="w-6 h-6 rounded-full text-[11px] font-black flex items-center justify-center shrink-0"
                        style={{
                          background: isCurrent ? '#FBBF24' : 'rgba(255,255,255,0.08)',
                          color: isCurrent ? '#041512' : theme.text,
                        }}
                      >
                        {toFaDigits(idx + 1)}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-black text-app truncate">{info.titleFa}</p>
                        {(() => {
                          const onDevice = info.isOffline || (num >= 1 && num <= 114 && allSavedSurahNums.includes(num));
                          return (
                            <p className="text-[10px] truncate" style={{ color: onDevice ? '#6EE7B7' : theme.textMuted }}>
                              {info.isOffline
                                ? info.subtitleFa
                                : onDevice
                                ? '⚡ ذخیره دائمی روی گوشی · پخش آنی آفلاین'
                                : info.subtitleFa}
                            </p>
                          );
                        })()}
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      {!info.isOffline && num >= 1 && num <= 114 && !allSavedSurahNums.includes(num) && (
                        <button
                          type="button"
                          disabled={singleSavingSurah === num || playlistSaving.active}
                          aria-label={`ذخیره دائمی ${info.titleFa}`}
                          data-save-track-surah={String(num)}
                          onClick={() => void handleSaveSingleSurahOffline(num)}
                          className="w-7 h-7 rounded-lg border flex items-center justify-center disabled:opacity-40 active:scale-95"
                          style={{
                            borderColor: 'rgba(251, 191, 36, 0.45)',
                            background: 'rgba(251, 191, 36, 0.14)',
                            color: '#FBBF24',
                          }}
                          title="ذخیره دائمی این سوره روی گوشی"
                        >
                          <DownloadVaultIcon size={12} />
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={idx === 0}
                        aria-label="انتقال به بالا"
                        data-move-up={String(idx)}
                        onClick={() => {
                          const nextNums = moveSurahInList(activePlaylist.surahNumbers, idx, idx - 1);
                          patchActive({ surahNumbers: nextNums });
                          syncPlaylistQueueMutation(activePlaylist.id, nextNums, { type: 'move', from: idx, to: idx - 1 });
                        }}
                        className="w-7 h-7 rounded-lg border flex items-center justify-center disabled:opacity-30"
                        style={{ borderColor: theme.border, color: theme.textMuted }}
                      >
                        <ChevronUp size={13} />
                      </button>
                      <button
                        type="button"
                        disabled={idx === activePlaylist.surahNumbers.length - 1}
                        aria-label="انتقال به پایین"
                        data-move-down={String(idx)}
                        onClick={() => {
                          const nextNums = moveSurahInList(activePlaylist.surahNumbers, idx, idx + 1);
                          patchActive({ surahNumbers: nextNums });
                          syncPlaylistQueueMutation(activePlaylist.id, nextNums, { type: 'move', from: idx, to: idx + 1 });
                        }}
                        className="w-7 h-7 rounded-lg border flex items-center justify-center disabled:opacity-30"
                        style={{ borderColor: theme.border, color: theme.textMuted }}
                      >
                        <ChevronDown size={13} />
                      </button>
                      <button
                        type="button"
                        aria-label="حذف از لیست"
                        onClick={() => {
                          const nextNums = activePlaylist.surahNumbers.filter((_, i) => i !== idx);
                          patchActive({ surahNumbers: nextNums });
                          syncPlaylistQueueMutation(activePlaylist.id, nextNums, { type: 'remove', index: idx });
                        }}
                        className="w-7 h-7 rounded-lg border flex items-center justify-center text-red-400"
                        style={{ borderColor: 'rgba(248,113,113,0.28)' }}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}