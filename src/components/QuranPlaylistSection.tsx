import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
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
} from 'lucide-react';
import { useTheme } from '@/hooks/useTheme';
import { ALL_114_SURAHS } from '@/lib/quranCatalog';
import { toFaDigits } from '@/lib/jalali';
import {
  QURAN_RECITERS,
  PLAYLIST_SPEED_OPTIONS,
  loadQuranPlaylists,
  createQuranPlaylist,
  updateQuranPlaylist,
  deleteQuranPlaylist,
  moveSurahInList,
  getReciterSurahUrls,
  estimatePlaylistDurationMinutes,
  computeNextPlaybackStep,
  type QuranPlaylist,
  type PlaylistPlaybackSpeed,
  type QuranReciterId,
  type PlaylistGapSeconds,
  type SurahRepeatCount,
  type PlaylistSleepMinutes,
} from '@/lib/quranPlaylistStore';

function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '۰۰:۰۰';
  const total = Math.floor(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${toFaDigits(String(m).padStart(2, '0'))}:${toFaDigits(String(s).padStart(2, '0'))}`;
}

function applyNaturalRate(el: HTMLAudioElement, rate: number): void {
  const safe = Number.isFinite(rate) && rate >= 0.5 && rate <= 2.5 ? rate : 1;
  try {
    el.defaultPlaybackRate = safe;
    el.playbackRate = safe;
    const ext = el as HTMLAudioElement & { preservesPitch?: boolean; webkitPreservesPitch?: boolean };
    if ('preservesPitch' in ext) ext.preservesPitch = true;
    if ('webkitPreservesPitch' in ext) ext.webkitPreservesPitch = true;
  } catch {}
}

export function QuranPlaylistSection() {
  const { theme } = useTheme();
  const [playlists, setPlaylists] = useState<QuranPlaylist[]>(() => loadQuranPlaylists());
  const [activeId, setActiveId] = useState<string>(() => loadQuranPlaylists()[0]?.id || 'preset_morning_routine');

  const activePlaylist = useMemo(
    () => playlists.find((p) => p.id === activeId) ?? playlists[0],
    [playlists, activeId]
  );

  // Creation / Picker / Advanced drawers
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [showSurahPicker, setShowSurahPicker] = useState(false);
  const [surahQuery, setSurahQuery] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Playback runtime state
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [currentTrackIdx, setCurrentTrackIdx] = useState(0);
  const [currentRepeatIdx, setCurrentRepeatIdx] = useState(1);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [durationSec, setDurationSec] = useState(0);
  const [gapCountdown, setGapCountdown] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number>(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const gapTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const sleepTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const sessionTokenRef = useRef(0);
  const activePlaylistRef = useRef<QuranPlaylist>(activePlaylist);
  activePlaylistRef.current = activePlaylist;

  const clearTimers = useCallback(() => {
    if (gapTimerRef.current) {
      clearInterval(gapTimerRef.current);
      gapTimerRef.current = null;
    }
    if (sleepTimerRef.current) {
      clearInterval(sleepTimerRef.current);
      sleepTimerRef.current = null;
    }
    setGapCountdown(0);
    setSleepRemainingSec(0);
  }, []);

  const stopPlayback = useCallback(
    (msg?: string) => {
      sessionTokenRef.current += 1;
      clearTimers();
      if (audioRef.current) {
        try {
          audioRef.current.onended = null;
          audioRef.current.onerror = null;
          audioRef.current.ontimeupdate = null;
          audioRef.current.pause();
          audioRef.current.src = '';
        } catch {}
        audioRef.current = null;
      }
      setIsPlaying(false);
      setIsPaused(false);
      setCurrentTimeSec(0);
      setDurationSec(0);
      if (msg) setStatusMessage(msg);
      try {
        if ('mediaSession' in navigator) {
          navigator.mediaSession.playbackState = 'none';
        }
      } catch {}
    },
    [clearTimers]
  );

  // Cleanup on unmount
  useEffect(() => () => stopPlayback(), [stopPlayback]);

  // Apply live playback rate immediately whenever user taps a speed chip
  useEffect(() => {
    if (audioRef.current && activePlaylist) {
      applyNaturalRate(audioRef.current, activePlaylist.speed);
    }
  }, [activePlaylist?.speed]);

  const startTrackAt = useCallback(
    (trackIdx: number, repeatIdx: number, urlAttempt = 0) => {
      const pl = activePlaylistRef.current;
      if (!pl || pl.surahNumbers.length === 0) {
        stopPlayback('ابتدا حداقل یک سوره به پلی‌لیست اضافه کنید.');
        return;
      }

      const safeIdx = Math.max(0, Math.min(pl.surahNumbers.length - 1, trackIdx));
      const surahNum = pl.surahNumbers[safeIdx];
      const surahMeta = ALL_114_SURAHS.find((s) => s.number === surahNum);
      const urls = getReciterSurahUrls(pl.reciterId, surahNum);
      const targetUrl = urls[urlAttempt];

      if (!targetUrl) {
        setStatusMessage('عدم دسترسی به صوت این سوره — در حال رفتن به سورهٔ بعدی...');
        const nextStep = computeNextPlaybackStep({ trackIndex: safeIdx, repeatIndex: repeatIdx }, pl);
        if (nextStep.action === 'stop') {
          stopPlayback('✨ پخش پلی‌لیست به پایان رسید و خودکار متوقف شد.');
        } else {
          startTrackAt(nextStep.trackIndex, nextStep.repeatIndex, 0);
        }
        return;
      }

      sessionTokenRef.current += 1;
      const myToken = sessionTokenRef.current;

      if (gapTimerRef.current) {
        clearInterval(gapTimerRef.current);
        gapTimerRef.current = null;
      }
      setGapCountdown(0);

      if (audioRef.current) {
        try {
          audioRef.current.onended = null;
          audioRef.current.onerror = null;
          audioRef.current.pause();
        } catch {}
      }

      const el = new Audio(targetUrl);
      el.preload = 'auto';
      applyNaturalRate(el, pl.speed);
      audioRef.current = el;

      setCurrentTrackIdx(safeIdx);
      setCurrentRepeatIdx(repeatIdx);
      setCurrentTimeSec(0);
      setDurationSec(0);
      setIsPlaying(true);
      setIsPaused(false);
      setStatusMessage(null);

      el.onloadedmetadata = () => {
        if (myToken !== sessionTokenRef.current) return;
        applyNaturalRate(el, activePlaylistRef.current.speed);
        if (Number.isFinite(el.duration)) setDurationSec(el.duration);
      };

      el.ontimeupdate = () => {
        if (myToken !== sessionTokenRef.current) return;
        setCurrentTimeSec(el.currentTime || 0);
        if (Number.isFinite(el.duration) && el.duration > 0) setDurationSec(el.duration);
      };

      el.onerror = () => {
        if (myToken !== sessionTokenRef.current) return;
        if (urlAttempt + 1 < urls.length) {
          startTrackAt(safeIdx, repeatIdx, urlAttempt + 1);
        } else {
          const nextStep = computeNextPlaybackStep(
            { trackIndex: safeIdx, repeatIndex: repeatIdx },
            activePlaylistRef.current
          );
          if (nextStep.action === 'stop') {
            stopPlayback('اتصال اینترنت برای دریافت تلاوت برقرار نیست.');
          } else {
            startTrackAt(nextStep.trackIndex, nextStep.repeatIndex, 0);
          }
        }
      };

      el.onended = () => {
        if (myToken !== sessionTokenRef.current) return;
        const latest = activePlaylistRef.current;
        const step = computeNextPlaybackStep({ trackIndex: safeIdx, repeatIndex: repeatIdx }, latest);
        if (step.action === 'stop') {
          stopPlayback('✨ پخش کل پلی‌لیست با موفقیت تمام شد و خودکار قطع گردید.');
          return;
        }
        const gap = latest.gapSeconds;
        if (gap > 0) {
          let left = gap;
          setGapCountdown(left);
          gapTimerRef.current = setInterval(() => {
            if (myToken !== sessionTokenRef.current) {
              if (gapTimerRef.current) clearInterval(gapTimerRef.current);
              return;
            }
            left -= 1;
            if (left <= 0) {
              if (gapTimerRef.current) {
                clearInterval(gapTimerRef.current);
                gapTimerRef.current = null;
              }
              setGapCountdown(0);
              startTrackAt(step.trackIndex, step.repeatIndex, 0);
            } else {
              setGapCountdown(left);
            }
          }, 1000);
        } else {
          startTrackAt(step.trackIndex, step.repeatIndex, 0);
        }
      };

      // Lockscreen & headset controls via MediaSession API
      try {
        if ('mediaSession' in navigator) {
          const reciterName = QURAN_RECITERS.find((r) => r.id === pl.reciterId)?.nameFa || 'تلاوت قرآن';
          navigator.mediaSession.metadata = new MediaMetadata({
            title: surahMeta ? surahMeta.nameFa : `سوره ${surahNum}`,
            artist: `${reciterName} · ${toFaDigits(pl.speed)}x`,
            album: pl.name,
          });
          navigator.mediaSession.playbackState = 'playing';
          navigator.mediaSession.setActionHandler('play', () => {
            if (audioRef.current) {
              applyNaturalRate(audioRef.current, activePlaylistRef.current.speed);
              void audioRef.current.play();
              setIsPaused(false);
            }
          });
          navigator.mediaSession.setActionHandler('pause', () => {
            if (audioRef.current) {
              audioRef.current.pause();
              setIsPaused(true);
            }
          });
          navigator.mediaSession.setActionHandler('stop', () => stopPlayback());
          navigator.mediaSession.setActionHandler('nexttrack', () => {
            const nxt = computeNextPlaybackStep(
              { trackIndex: safeIdx, repeatIndex: activePlaylistRef.current.repeatEachSurah },
              activePlaylistRef.current
            );
            if (nxt.action === 'play') startTrackAt(nxt.trackIndex, 1, 0);
            else stopPlayback('✨ پخش پلی‌لیست به پایان رسید.');
          });
          navigator.mediaSession.setActionHandler('previoustrack', () => {
            const prevIdx = Math.max(0, safeIdx - 1);
            startTrackAt(prevIdx, 1, 0);
          });
        }
      } catch {}

      void el.play().then(
        () => {
          if (myToken === sessionTokenRef.current) {
            applyNaturalRate(el, activePlaylistRef.current.speed);
          }
        },
        () => {
          if (myToken === sessionTokenRef.current) {
            setIsPaused(true);
          }
        }
      );
    },
    [stopPlayback]
  );

  const armSleepTimerIfNeeded = useCallback(
    (minutes: PlaylistSleepMinutes) => {
      if (sleepTimerRef.current) {
        clearInterval(sleepTimerRef.current);
        sleepTimerRef.current = null;
      }
      if (!minutes || minutes <= 0) {
        setSleepRemainingSec(0);
        return;
      }
      let left = minutes * 60;
      setSleepRemainingSec(left);
      sleepTimerRef.current = setInterval(() => {
        left -= 1;
        if (left <= 0) {
          stopPlayback('🌙 تایمر خواب به پایان رسید و پخش خودکار قطع شد.');
        } else {
          setSleepRemainingSec(left);
        }
      }, 1000);
    },
    [stopPlayback]
  );

  const handlePrimaryPlayPause = () => {
    if (!activePlaylist || activePlaylist.surahNumbers.length === 0) {
      setStatusMessage('ابتدا از بخش «افزودن سوره»، سوره‌های دلخواه خود را به لیست اضافه کنید.');
      return;
    }
    if (isPlaying && !isPaused && audioRef.current) {
      audioRef.current.pause();
      setIsPaused(true);
      try {
        if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
      } catch {}
      return;
    }
    if (isPlaying && isPaused && audioRef.current) {
      applyNaturalRate(audioRef.current, activePlaylist.speed);
      void audioRef.current.play();
      setIsPaused(false);
      try {
        if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
      } catch {}
      return;
    }
    armSleepTimerIfNeeded(activePlaylist.sleepTimerMinutes);
    startTrackAt(0, 1, 0);
  };

  const patchActive = (patch: Partial<QuranPlaylist>) => {
    if (!activePlaylist) return;
    const updated = updateQuranPlaylist(activePlaylist.id, patch);
    setPlaylists(updated);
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
    setStatusMessage(`✨ پلی‌لیست «${created.name}» ساخته شد. سوره‌های دلخواهتان را بچینید.`);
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

  const currentSurahNum = activePlaylist?.surahNumbers[currentTrackIdx] ?? activePlaylist?.surahNumbers[0];
  const currentSurahMeta = ALL_114_SURAHS.find((s) => s.number === currentSurahNum);
  const reciterObj = QURAN_RECITERS.find((r) => r.id === activePlaylist?.reciterId) ?? QURAN_RECITERS[0];

  const filteredSurahs = useMemo(() => {
    const q = surahQuery.trim().toLowerCase();
    if (!q) return ALL_114_SURAHS.slice(0, 30);
    return ALL_114_SURAHS.filter(
      (s) =>
        s.nameFa.toLowerCase().includes(q) ||
        s.nameAr.includes(q) ||
        String(s.number) === q ||
        toFaDigits(s.number) === q
    ).slice(0, 30);
  }, [surahQuery]);

  const progressPct = durationSec > 0 ? Math.min(100, Math.round((currentTimeSec / durationSec) * 100)) : 0;

  return (
    <div data-quran-playlist-view="true" className="space-y-3.5" dir="rtl">
      {/* ۱. نوار انتخاب پلی‌لیست‌های شخصی + دکمه ساخت لیست جدید */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {playlists.map((pl) => {
          const active = pl.id === activePlaylist?.id;
          return (
            <button
              key={pl.id}
              type="button"
              data-playlist-pill={pl.id}
              onClick={() => {
                if (pl.id !== activePlaylist?.id) {
                  stopPlayback();
                  setActiveId(pl.id);
                  setCurrentTrackIdx(0);
                  setStatusMessage(null);
                }
              }}
              className="px-3 py-1.5 rounded-full border text-[11px] font-black whitespace-nowrap shrink-0 transition-all active:scale-95"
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
          className="px-3 py-1.5 rounded-full border text-[11px] font-black whitespace-nowrap shrink-0 flex items-center gap-1 transition-all active:scale-95"
          style={{
            background: 'rgba(251, 191, 36, 0.14)',
            borderColor: 'rgba(251, 191, 36, 0.45)',
            color: '#FDE68A',
          }}
        >
          <Plus size={12} /> لیست جدید
        </button>
      </div>

      {/* فرم ساخت سریع پلی‌لیست جدید */}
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

      {/* ۲. کارت پخش‌کنندهٔ لوکس پلی‌لیست */}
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
                {currentSurahMeta
                  ? `${isPlaying ? 'در حال پخش: ' : 'آماده پخش: '}${currentSurahMeta.nameFa}`
                  : 'لیست خالی است'}
              </p>
              <p className="text-[10px] mt-0.5" style={{ color: 'rgba(253, 230, 138, 0.85)' }}>
                {reciterObj.nameFa} · {toFaDigits(activePlaylist.surahNumbers.length)} سوره · حدود{' '}
                {toFaDigits(estimatedMinutes)} دقیقه با سرعت {toFaDigits(activePlaylist.speed)}x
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

          {/* نوار پیشرفت سوره فعلی */}
          <div className="space-y-1">
            <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.12)' }}>
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${progressPct}%`, background: 'linear-gradient(90deg, #10B981, #FBBF24)' }}
              />
            </div>
            <div className="flex items-center justify-between text-[10px]" style={{ color: 'rgba(167, 243, 208, 0.8)' }}>
              <span>{formatClock(currentTimeSec)}</span>
              <span>
                سوره {toFaDigits(Math.min(currentTrackIdx + 1, Math.max(1, activePlaylist.surahNumbers.length)))} از{' '}
                {toFaDigits(activePlaylist.surahNumbers.length)}
                {activePlaylist.repeatEachSurah > 1
                  ? ` · تکرار ${toFaDigits(currentRepeatIdx)}/${toFaDigits(activePlaylist.repeatEachSurah)}`
                  : ''}
              </span>
              <span>{formatClock(durationSec)}</span>
            </div>
          </div>

          {gapCountdown > 0 && (
            <div
              className="px-3 py-1.5 rounded-xl text-[11px] font-bold text-center"
              style={{ background: 'rgba(251, 191, 36, 0.16)', color: '#FEF08A' }}
            >
              ⏳ تلاوت سورهٔ بعدی تا {toFaDigits(gapCountdown)} ثانیه دیگر آغاز می‌شود...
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

          {/* دکمه‌های کنترل اصلی */}
          <div className="flex items-center justify-center gap-2.5 pt-0.5">
            <button
              type="button"
              onClick={() => {
                if (activePlaylist.surahNumbers.length === 0) return;
                startTrackAt(Math.max(0, currentTrackIdx - 1), 1, 0);
              }}
              aria-label="سوره قبلی"
              className="w-10 h-10 rounded-full border flex items-center justify-center text-white active:scale-95"
              style={{ borderColor: 'rgba(255,255,255,0.18)', background: 'rgba(255,255,255,0.06)' }}
            >
              <SkipForward size={16} />
            </button>

            <button
              type="button"
              data-playlist-play-btn="true"
              onClick={handlePrimaryPlayPause}
              className="px-5 h-11 rounded-full font-black text-xs flex items-center gap-2 shadow-lg transition-transform active:scale-95"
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
              aria-label="سوره بعدی"
              className="w-10 h-10 rounded-full border flex items-center justify-center text-white active:scale-95"
              style={{ borderColor: 'rgba(255,255,255,0.18)', background: 'rgba(255,255,255,0.06)' }}
            >
              <SkipBack size={16} />
            </button>
          </div>

          {/* ۳. انتخاب سرعت پخش (0.75x تا 2x) */}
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
                    onClick={() => patchActive({ speed: sp })}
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

          {/* ۴. تنظیمات تکمیلی جمع‌شونده (توقف پایان لیست، قاری، مکث، تکرار، تایمر خواب) */}
          <button
            type="button"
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
              تنظیمات پخش: {activePlaylist.endBehavior === 'stop' ? 'توقف خودکار در پایان' : 'تکرار لیست'} · مکث{' '}
              {toFaDigits(activePlaylist.gapSeconds)}ث
            </span>
            {showAdvanced ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>

          {showAdvanced && (
            <div className="space-y-3 pt-1">
              {/* پایان لیست */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-white flex items-center gap-1">
                  <Repeat size={12} color="#34D399" /> پس از اتمام آخرین سوره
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

              {/* انتخاب قاری */}
              <div className="space-y-1">
                <span className="text-[11px] font-bold text-white flex items-center gap-1">
                  <Volume2 size={12} color="#34D399" /> قاری این پلی‌لیست
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {QURAN_RECITERS.map((rec) => {
                    const active = activePlaylist.reciterId === rec.id;
                    return (
                      <button
                        key={rec.id}
                        type="button"
                        onClick={() => patchActive({ reciterId: rec.id as QuranReciterId })}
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

              {/* مکث بین سوره‌ها و تکرار هر سوره */}
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <span className="text-[10.5px] font-bold text-white">مکث بین سوره‌ها</span>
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
                  <span className="text-[10.5px] font-bold text-white">تکرار هر سوره</span>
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

              {/* تایمر خواب */}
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

      {/* ۵. صف سوره‌های چیده‌شده با قابلیت جابه‌جایی بالا/پایین و افزودن سوره */}
      {activePlaylist && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="text-xs font-black text-app">
              ترتیب پخش سوره‌ها ({toFaDigits(activePlaylist.surahNumbers.length)} سوره)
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
              <Plus size={12} /> افزودن سوره
            </button>
          </div>

          {showSurahPicker && (
            <div
              className="p-3 rounded-2xl border space-y-2.5"
              style={{ background: theme.surfaceAlt, borderColor: theme.border }}
            >
              <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl border" style={{ borderColor: theme.border, background: theme.bg }}>
                <Search size={14} color={theme.textMuted} />
                <input
                  type="text"
                  data-playlist-surah-search="true"
                  value={surahQuery}
                  onChange={(e) => setSurahQuery(e.target.value)}
                  placeholder="جستجوی نام یا شماره سوره (مثلاً کهف، ۵۶، یس)..."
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
            </div>
          )}

          {activePlaylist.surahNumbers.length === 0 ? (
            <div
              className="p-5 rounded-2xl border text-center text-xs text-muted"
              style={{ background: theme.surfaceAlt, borderColor: theme.border }}
            >
              هنوز سوره‌ای در این لیست نیست؛ روی «افزودن سوره» بزنید.
            </div>
          ) : (
            <div className="space-y-1.5" data-playlist-queue="true">
              {activePlaylist.surahNumbers.map((num, idx) => {
                const meta = ALL_114_SURAHS.find((s) => s.number === num);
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
                        <p className="text-xs font-black text-app truncate">
                          {meta ? meta.nameFa : `سوره ${toFaDigits(num)}`}
                        </p>
                        <p className="text-[10px] text-muted">
                          {meta ? `${toFaDigits(meta.ayahCount)} آیه · ${meta.nameAr}` : ''}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        aria-label="انتقال به بالا"
                        data-move-up={String(idx)}
                        onClick={() =>
                          patchActive({ surahNumbers: moveSurahInList(activePlaylist.surahNumbers, idx, idx - 1) })
                        }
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
                        onClick={() =>
                          patchActive({ surahNumbers: moveSurahInList(activePlaylist.surahNumbers, idx, idx + 1) })
                        }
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