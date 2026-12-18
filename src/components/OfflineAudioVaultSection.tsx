import { useState, useEffect, useRef } from 'react';
import { ArrowLeft, CheckCircle2, Download, Loader2, Play, Shuffle, Square, Volume2 } from 'lucide-react';
import { useTheme } from '@/hooks/useTheme';
import { toFaDigits } from '@/lib/jalali';
import {
  getEffectivePreAdhanTracks,
  getEffectivePostAdhanTracks,
  getOfflineReadyPreAdhanTracks,
  getOfflineReadyPostAdhanTracks,
  type TrackOption,
} from '@/lib/tawashihStore';
import {
  isTrackOnDemandMedia,
  isTrackSavedOffline,
  resolveTawashihPreviewUrls,
  saveTrackToPermanentVault,
} from '@/lib/tawashihMediaPolicy';
import { SURAH_VAULT_UPDATED_EVENT } from '@/lib/surahOfflineVault';
import { getOfflineReadyAdhanPool } from '@/lib/audioRotationEngine';

interface Props {
  onBack: () => void;
}

type VaultTab = 'pre' | 'post';

function cleanTrackTitle(raw: string): string {
  return (raw || '').replace(/^[✨🌙🎵]+\s*/, '').trim();
}

export function OfflineAudioVaultSection({ onBack }: Props) {
  const { theme } = useTheme();
  const [tab, setTab] = useState<VaultTab>('post');
  const [, setVersion] = useState(0);
  const [downloadingIds, setDownloadingIds] = useState<Set<string>>(() => new Set());
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [previewLoadingId, setPreviewLoadingId] = useState<string | null>(null);
  const [bulkState, setBulkState] = useState<{ active: boolean; done: number; total: number }>({
    active: false,
    done: 0,
    total: 0,
  });
  const [notice, setNotice] = useState<string | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);

  const stopPreview = () => {
    const audio = previewAudioRef.current;
    if (audio) {
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch {}
      previewAudioRef.current = null;
    }
    setPlayingId(null);
    setPreviewLoadingId(null);
  };

  useEffect(() => {
    const sync = () => setVersion((v) => v + 1);
    window.addEventListener(SURAH_VAULT_UPDATED_EVENT, sync);
    window.addEventListener('noor-offline-media-updated', sync);
    return () => {
      stopPreview();
      window.removeEventListener(SURAH_VAULT_UPDATED_EVENT, sync);
      window.removeEventListener('noor-offline-media-updated', sync);
    };
  }, []);

  const preAll = getEffectivePreAdhanTracks();
  const postAll = getEffectivePostAdhanTracks();
  const preReady = getOfflineReadyPreAdhanTracks();
  const postReady = getOfflineReadyPostAdhanTracks();
  const adhanReadyCount = getOfflineReadyAdhanPool().length;

  const activeList: TrackOption[] = tab === 'pre' ? preAll : postAll;
  const activeReadyCount = tab === 'pre' ? preReady.length : postReady.length;
  const pendingDownloads = activeList.filter((t) => !isTrackSavedOffline(t));

  const handlePreviewToggle = async (track: TrackOption) => {
    if (playingId === track.id || previewLoadingId === track.id) {
      stopPreview();
      return;
    }
    stopPreview();
    setNotice(null);
    const urls = resolveTawashihPreviewUrls(track).filter(Boolean);
    if (urls.length === 0) {
      setNotice('فایل پیش‌شنوایی برای این مورد یافت نشد.');
      return;
    }

    setPreviewLoadingId(track.id);
    let started = false;
    for (const url of urls) {
      try {
        const audio = new Audio(url);
        audio.preload = 'auto';
        audio.onended = () => {
          setPlayingId((cur) => (cur === track.id ? null : cur));
          previewAudioRef.current = null;
        };
        audio.onerror = () => {
          setPlayingId((cur) => (cur === track.id ? null : cur));
          setPreviewLoadingId((cur) => (cur === track.id ? null : cur));
        };
        previewAudioRef.current = audio;
        await audio.play();
        setPreviewLoadingId(null);
        setPlayingId(track.id);
        started = true;
        break;
      } catch {
        // try next fallback URL
      }
    }
    if (!started) {
      stopPreview();
      setNotice('پخش پیش‌شنوایی نیازمند اتصال اینترنت یا دانلود قبلی این صوت است.');
    }
  };

  const handleDownloadSingle = async (track: TrackOption) => {
    if (downloadingIds.has(track.id)) return;
    setDownloadingIds((prev) => new Set(prev).add(track.id));
    setNotice(null);
    try {
      const res = await saveTrackToPermanentVault(track);
      setVersion((v) => v + 1);
      const cleanName = cleanTrackTitle(track.titleFa);
      setNotice(
        res.ok
          ? `«${cleanName}» ذخیره شد و وارد استخر شانسی آفلاین گردید.`
          : `اتصال برای دانلود «${cleanName}» برقرار نشد؛ لطفاً اینترنت را بررسی کنید.`
      );
    } finally {
      setDownloadingIds((prev) => {
        const next = new Set(prev);
        next.delete(track.id);
        return next;
      });
    }
  };

  const handleDownloadAllPending = async () => {
    if (bulkState.active || pendingDownloads.length === 0) return;
    const total = pendingDownloads.length;
    setBulkState({ active: true, done: 0, total });
    setNotice(null);
    let okCount = 0;
    for (let i = 0; i < pendingDownloads.length; i++) {
      const item = pendingDownloads[i];
      const res = await saveTrackToPermanentVault(item);
      if (res.ok) okCount += 1;
      setBulkState({ active: true, done: i + 1, total });
      setVersion((v) => v + 1);
    }
    setBulkState({ active: false, done: okCount, total });
    setNotice(
      okCount === total
        ? `همه ${toFaDigits(total)} صوت روی گوشی ذخیره شدند و برای پخش شانسی ۱۰۰٪ آفلاین آماده‌اند.`
        : `${toFaDigits(okCount)} از ${toFaDigits(total)} صوت ذخیره شد.`
    );
  };

  return (
    <div
      data-offline-audio-vault-view="true"
      className="w-full max-w-xl mx-auto px-3.5 pt-4 pb-40 space-y-4 animate-fade-in"
      dir="rtl"
    >
      {/* هدر هم‌تراز با سایر زیرصفحه‌ها: تیتر راست، بازگشت چپ */}
      <div className="flex items-center justify-between gap-2 pb-1">
        <div className="min-w-0">
          <h1 className="text-lg sm:text-xl font-black text-app truncate">مرکز صوت‌های آفلاین</h1>
          <p className="text-[11px] text-muted mt-0.5">پیش‌شنوایی و ذخیرهٔ دائم برای پخش بدون اینترنت</p>
        </div>
        <button
          type="button"
          onClick={() => {
            stopPreview();
            onBack();
          }}
          className="min-h-[40px] px-3.5 py-1.5 rounded-full border text-xs font-black flex items-center gap-1.5 text-app shrink-0 active:scale-95"
          style={{
            background: theme.surfaceAlt,
            borderColor: `color-mix(in srgb, ${theme.accent} 45%, ${theme.border})`,
            color: theme.accent,
          }}
        >
          <span>بازگشت</span>
          <ArrowLeft size={14} />
        </button>
      </div>

      {/* کارت تضمین استخر شانسی آفلاین */}
      <div
        data-offline-shuffle-summary="true"
        className="rounded-2xl p-4 border space-y-3"
        style={{
          background: `linear-gradient(150deg, color-mix(in srgb, ${theme.primary} 14%, ${theme.surface}) 0%, ${theme.surface} 100%)`,
          borderColor: `color-mix(in srgb, ${theme.primary} 36%, ${theme.border})`,
        }}
      >
        <div className="flex items-start gap-2.5">
          <span
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{
              background: `color-mix(in srgb, ${theme.primary} 18%, transparent)`,
              color: theme.primary,
            }}
          >
            <Shuffle size={17} />
          </span>
          <div className="min-w-0">
            <h2 className="text-xs font-black text-app">تضمین پخش شانسی بدون قطعی</h2>
            <p className="text-[11px] text-muted mt-0.5 leading-relaxed">
              در حالت «شانسی / تنوع خودکار»، برنامه فقط از میان صوت‌های آماده روی گوشی انتخاب می‌کند تا هیچ نوبتی بی‌صدا نماند.
            </p>
          </div>
        </div>

        <div
          className="grid grid-cols-3 divide-x divide-x-reverse rounded-xl border text-center py-2.5"
          style={{ background: theme.bg, borderColor: theme.border }}
        >
          <div className="px-1">
            <span className="text-base font-black block tabular-nums" style={{ color: theme.primary }}>
              {toFaDigits(adhanReadyCount)}
            </span>
            <span className="text-[11px] text-muted block">مؤذن آماده</span>
          </div>
          <div className="px-1" style={{ borderColor: theme.border }}>
            <span className="text-base font-black block tabular-nums" style={{ color: theme.accent }}>
              {toFaDigits(preReady.length)}/{toFaDigits(preAll.length)}
            </span>
            <span className="text-[11px] text-muted block">پیش از اذان</span>
          </div>
          <div className="px-1" style={{ borderColor: theme.border }}>
            <span className="text-base font-black block tabular-nums" style={{ color: theme.primary }}>
              {toFaDigits(postReady.length)}/{toFaDigits(postAll.length)}
            </span>
            <span className="text-[11px] text-muted block">پس از اذان</span>
          </div>
        </div>
      </div>

      {/* تب‌بندی */}
      <div
        className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl border"
        style={{ background: theme.surface, borderColor: theme.border }}
      >
        {[
          { id: 'post' as const, label: `پس از اذان (${toFaDigits(postReady.length)}/${toFaDigits(postAll.length)})` },
          { id: 'pre' as const, label: `پیش از اذان (${toFaDigits(preReady.length)}/${toFaDigits(preAll.length)})` },
        ].map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-vault-tab={item.id}
              onClick={() => setTab(item.id)}
              className="min-h-[40px] px-2 py-1.5 rounded-xl text-xs font-black transition-all truncate"
              style={{
                background: active ? theme.primary : 'transparent',
                color: active ? theme.bg : theme.textMuted,
              }}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* نوار دانلود دسته‌ای */}
      <div
        className="rounded-2xl px-3.5 py-3 border flex items-center justify-between gap-2.5"
        style={{ background: theme.surface, borderColor: theme.border }}
      >
        <div className="min-w-0">
          <p className="text-xs font-black text-app">
            {pendingDownloads.length === 0
              ? `همه ${toFaDigits(activeReadyCount)} صوت این بخش آفلاین هستند`
              : `${toFaDigits(pendingDownloads.length)} صوت برای افزایش تنوع شانسی آماده دانلود است`}
          </p>
          {bulkState.active && (
            <p className="text-[11px] font-bold mt-0.5" style={{ color: theme.accent }}>
              در حال ذخیره {toFaDigits(bulkState.done)} از {toFaDigits(bulkState.total)}...
            </p>
          )}
        </div>
        {pendingDownloads.length > 0 && (
          <button
            type="button"
            data-vault-download-all="true"
            disabled={bulkState.active}
            onClick={() => void handleDownloadAllPending()}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-black shrink-0 flex items-center gap-1.5 disabled:opacity-60 active:scale-95"
            style={{ background: theme.primary, color: theme.bg }}
          >
            {bulkState.active ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
            <span>دانلود همه</span>
          </button>
        )}
      </div>

      {notice && (
        <div
          className="rounded-2xl px-3.5 py-2.5 text-xs font-bold text-center border"
          style={{
            background: `color-mix(in srgb, ${theme.primary} 14%, ${theme.surface})`,
            borderColor: `color-mix(in srgb, ${theme.primary} 38%, transparent)`,
            color: theme.text,
          }}
        >
          {notice}
        </div>
      )}

      {/* فهرست صوت‌ها با پیش‌شنوایی فوری */}
      <div
        className="rounded-2xl border overflow-hidden divide-y"
        style={{ background: theme.surface, borderColor: theme.border }}
        data-vault-track-list="true"
      >
        {activeList.map((track) => {
          const isSaved = isTrackSavedOffline(track);
          const isOnDemand = isTrackOnDemandMedia(track);
          const isLoading = downloadingIds.has(track.id);
          const isPlaying = playingId === track.id;
          const isPreviewLoading = previewLoadingId === track.id;
          const displayTitle = cleanTrackTitle(track.titleFa);

          return (
            <div
              key={track.id}
              data-vault-track-id={track.id}
              className="px-3.5 py-3 flex items-center justify-between gap-2.5 transition-colors"
              style={{
                borderColor: theme.border,
                background: isPlaying ? `color-mix(in srgb, ${theme.primary} 10%, transparent)` : 'transparent',
              }}
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <button
                  type="button"
                  data-vault-preview-id={track.id}
                  aria-label={isPlaying ? `توقف پیش‌شنوایی ${displayTitle}` : `پیش‌شنوایی ${displayTitle}`}
                  onClick={() => void handlePreviewToggle(track)}
                  className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 transition-all active:scale-95"
                  style={{
                    background: isPlaying
                      ? theme.primary
                      : isSaved
                      ? `color-mix(in srgb, ${theme.primary} 14%, transparent)`
                      : theme.surfaceAlt,
                    borderColor: isPlaying
                      ? theme.primary
                      : isSaved
                      ? `color-mix(in srgb, ${theme.primary} 32%, transparent)`
                      : theme.border,
                    color: isPlaying ? theme.bg : isSaved ? theme.primary : theme.text,
                  }}
                >
                  {isPreviewLoading ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : isPlaying ? (
                    <Square size={13} fill="currentColor" />
                  ) : (
                    <Play size={14} fill="currentColor" />
                  )}
                </button>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-black text-app truncate">{displayTitle}</p>
                  <p className="text-[11px] text-muted truncate mt-0.5 flex items-center gap-1">
                    {isSaved && <Volume2 size={11} className="shrink-0 opacity-75" />}
                    <span className="truncate">
                      {track.subtitleFa} · {track.durationFa}
                    </span>
                  </p>
                </div>
              </div>

              {isSaved ? (
                <span
                  className="px-2.5 py-1 rounded-full text-[11px] font-black shrink-0 flex items-center gap-1"
                  style={{
                    background: `color-mix(in srgb, ${theme.primary} 16%, transparent)`,
                    color: theme.primary,
                  }}
                >
                  <CheckCircle2 size={12} />
                  <span>{isOnDemand ? 'ذخیره‌شده' : 'داخل اپ'}</span>
                </span>
              ) : (
                <button
                  type="button"
                  data-vault-download-id={track.id}
                  disabled={isLoading || bulkState.active}
                  onClick={() => void handleDownloadSingle(track)}
                  className="min-h-[36px] px-3 py-1.5 rounded-xl text-[11px] font-black shrink-0 flex items-center gap-1 disabled:opacity-60 active:scale-95"
                  style={{ background: theme.primary, color: theme.bg }}
                >
                  {isLoading ? <Loader2 size={12} className="animate-spin" /> : <Download size={12} />}
                  <span>{isLoading ? 'ذخیره...' : 'دانلود'}</span>
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}