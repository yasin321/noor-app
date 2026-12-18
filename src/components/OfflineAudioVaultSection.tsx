import { useState, useEffect } from 'react';
import { ArrowRight, CheckCircle2, Download, Loader2, Shuffle, Sparkles, Volume2 } from 'lucide-react';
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
  saveTrackToPermanentVault,
} from '@/lib/tawashihMediaPolicy';
import { SURAH_VAULT_UPDATED_EVENT } from '@/lib/surahOfflineVault';
import { getOfflineReadyAdhanPool } from '@/lib/audioRotationEngine';

interface Props {
  onBack: () => void;
}

type VaultTab = 'pre' | 'post';

export function OfflineAudioVaultSection({ onBack }: Props) {
  const { theme } = useTheme();
  const [tab, setTab] = useState<VaultTab>('post');
  const [, setVersion] = useState(0);
  const [downloadingIds, setDownloadingIds] = useState<Set<string>>(() => new Set());
  const [bulkState, setBulkState] = useState<{ active: boolean; done: number; total: number }>({
    active: false,
    done: 0,
    total: 0,
  });
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => setVersion((v) => v + 1);
    window.addEventListener(SURAH_VAULT_UPDATED_EVENT, sync);
    window.addEventListener('noor-offline-media-updated', sync);
    return () => {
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

  const handleDownloadSingle = async (track: TrackOption) => {
    if (downloadingIds.has(track.id)) return;
    setDownloadingIds((prev) => new Set(prev).add(track.id));
    setNotice(null);
    try {
      const res = await saveTrackToPermanentVault(track);
      setVersion((v) => v + 1);
      setNotice(
        res.ok
          ? `✅ «${track.titleFa}» ذخیره شد و وارد استخر شانسی آفلاین گردید.`
          : `اتصال برای دانلود «${track.titleFa}» برقرار نشد؛ لطفاً اینترنت را بررسی کنید.`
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
        ? `✨ همه ${toFaDigits(total)} صوت روی گوشی ذخیره شدند و برای پخش شانسی ۱۰۰٪ آفلاین آماده‌اند.`
        : `${toFaDigits(okCount)} از ${toFaDigits(total)} صوت ذخیره شد.`
    );
  };

  return (
    <div
      data-offline-audio-vault-view="true"
      className="w-full max-w-xl mx-auto px-3.5 pt-4 pb-28 space-y-4 animate-fade-in"
      dir="rtl"
    >
      {/* هدر */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[40px] px-3 py-1.5 rounded-2xl border text-xs font-black flex items-center gap-1.5 text-app active:scale-95"
          style={{ background: theme.surfaceAlt, borderColor: theme.border }}
        >
          <ArrowRight size={15} />
          <span>بازگشت</span>
        </button>
        <h1 className="text-sm font-black text-app truncate">مرکز صوت‌های آفلاین</h1>
        <div className="w-16" />
      </div>

      {/* کارت توضیح استاندارد استخر شانسی آفلاین */}
      <div
        data-offline-shuffle-summary="true"
        className="rounded-3xl p-4 border space-y-3"
        style={{
          background: 'linear-gradient(150deg, rgba(16, 185, 129, 0.14) 0%, rgba(251, 191, 36, 0.08) 100%)',
          borderColor: 'rgba(52, 211, 153, 0.35)',
        }}
      >
        <div className="flex items-start gap-2.5">
          <span
            className="w-9 h-9 rounded-2xl flex items-center justify-center shrink-0"
            style={{ background: 'rgba(16, 185, 129, 0.2)', color: '#6EE7B7' }}
          >
            <Shuffle size={18} />
          </span>
          <div className="min-w-0">
            <h2 className="text-xs font-black text-app">تضمین پخش شانسی بدون قطعی</h2>
            <p className="text-[11px] text-muted mt-0.5 leading-relaxed">
              وقتی اعلان پیش یا پس از اذان را روی «شانسی / تنوع خودکار» می‌گذارید، برنامه فقط از میان صوت‌های آماده روی گوشی انتخاب می‌کند تا هیچ نوبتی بی‌صدا نماند.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-2xl p-2.5 border" style={{ background: theme.surface, borderColor: theme.border }}>
            <span className="text-base font-black block" style={{ color: '#6EE7B7' }}>
              {toFaDigits(adhanReadyCount)}
            </span>
            <span className="text-[11px] text-muted block">مؤذن آماده</span>
          </div>
          <div className="rounded-2xl p-2.5 border" style={{ background: theme.surface, borderColor: theme.border }}>
            <span className="text-base font-black block" style={{ color: '#FDE68A' }}>
              {toFaDigits(preReady.length)}/{toFaDigits(preAll.length)}
            </span>
            <span className="text-[11px] text-muted block">پیش از اذان</span>
          </div>
          <div className="rounded-2xl p-2.5 border" style={{ background: theme.surface, borderColor: theme.border }}>
            <span className="text-base font-black block" style={{ color: '#A7F3D0' }}>
              {toFaDigits(postReady.length)}/{toFaDigits(postAll.length)}
            </span>
            <span className="text-[11px] text-muted block">پس از اذان</span>
          </div>
        </div>
      </div>

      {/* تب‌بندی */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl" style={{ background: theme.surfaceAlt }}>
        {[
          { id: 'post' as const, label: `پس از اذان و سوره‌ها (${toFaDigits(postReady.length)}/${toFaDigits(postAll.length)})` },
          { id: 'pre' as const, label: `پیش از اذان (${toFaDigits(preReady.length)}/${toFaDigits(preAll.length)})` },
        ].map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-vault-tab={item.id}
              onClick={() => setTab(item.id)}
              className="min-h-[40px] px-2 py-1.5 rounded-xl text-[11px] font-black transition-all truncate"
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
        className="rounded-2xl p-3 border flex items-center justify-between gap-2"
        style={{ background: theme.surfaceAlt, borderColor: theme.border }}
      >
        <div className="min-w-0">
          <p className="text-xs font-black text-app">
            {pendingDownloads.length === 0
              ? `✨ همه ${toFaDigits(activeReadyCount)} صوت این بخش آفلاین هستند`
              : `${toFaDigits(pendingDownloads.length)} صوت برای افزایش تنوع شانسی قابل دانلود است`}
          </p>
          {bulkState.active && (
            <p className="text-[11px] text-amber-300 mt-0.5">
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
            className="min-h-[38px] px-3 py-1.5 rounded-xl text-[11px] font-black shrink-0 flex items-center gap-1 disabled:opacity-60 active:scale-95"
            style={{ background: '#FBBF24', color: '#041512' }}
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
            background: 'rgba(16, 185, 129, 0.14)',
            borderColor: 'rgba(52, 211, 153, 0.35)',
            color: '#ECFDF5',
          }}
        >
          {notice}
        </div>
      )}

      {/* فهرست صوت‌ها */}
      <div className="space-y-2" data-vault-track-list="true">
        {activeList.map((track) => {
          const isSaved = isTrackSavedOffline(track);
          const isOnDemand = isTrackOnDemandMedia(track);
          const isLoading = downloadingIds.has(track.id);
          return (
            <div
              key={track.id}
              data-vault-track-id={track.id}
              className="rounded-2xl p-3 border flex items-center justify-between gap-2.5"
              style={{
                background: theme.surface,
                borderColor: isSaved ? 'rgba(52, 211, 153, 0.3)' : theme.border,
              }}
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <span
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{
                    background: isSaved ? 'rgba(16, 185, 129, 0.16)' : 'rgba(255,255,255,0.06)',
                    color: isSaved ? '#34D399' : theme.textMuted,
                  }}
                >
                  {isSaved ? <Volume2 size={16} /> : <Sparkles size={16} />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-black text-app truncate">{track.titleFa}</p>
                  <p className="text-[11px] text-muted truncate mt-0.5">
                    {track.subtitleFa} · {track.durationFa}
                  </p>
                </div>
              </div>

              {isSaved ? (
                <span
                  className="px-2.5 py-1 rounded-full text-[11px] font-black shrink-0 flex items-center gap-1"
                  style={{ background: 'rgba(16, 185, 129, 0.16)', color: '#6EE7B7' }}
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
                  <span>{isLoading ? 'در حال دانلود' : 'دانلود'}</span>
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}