import { useState, useSyncExternalStore } from 'react';
import { Play, Pause, SkipForward, X, ListMusic, Minimize2, Maximize2 } from 'lucide-react';
import { useTheme } from '@/hooks/useTheme';
import {
  getPlaylistEngineSnapshot,
  subscribePlaylistEngine,
  togglePlaylistPlayPause,
  skipNextPlaylistTrack,
  stopPlaylistEngine,
} from '@/lib/quranPlaylistEngine';

interface Props {
  onOpenPlaylist: () => void;
}

export function GlobalPlaylistMiniPlayer({ onOpenPlaylist }: Props) {
  const { theme } = useTheme();
  const snap = useSyncExternalStore(subscribePlaylistEngine, getPlaylistEngineSnapshot, getPlaylistEngineSnapshot);
  const [collapsed, setCollapsed] = useState(false);

  if (!snap.isPlaying) return null;

  const progressPct =
    snap.durationSec > 0 ? Math.min(100, Math.max(0, Math.round((snap.currentTimeSec / snap.durationSec) * 100))) : 0;

  if (collapsed) {
    const ringRadius = 21;
    const ringCirc = 2 * Math.PI * ringRadius;
    const ringOffset = ringCirc - (progressPct / 100) * ringCirc;

    return (
      <div
        data-global-playlist-miniplayer="true"
        data-miniplayer-mode="orb"
        className="fixed left-3 z-40 flex items-center gap-1.5 animate-fade-in"
        style={{ bottom: 'calc(5.2rem + var(--safe-bottom))' }}
        dir="rtl"
      >
        <div
          className="relative w-[54px] h-[54px] rounded-full flex items-center justify-center shadow-2xl border backdrop-blur-xl"
          style={{
            background: 'linear-gradient(145deg, rgba(8, 42, 34, 0.96) 0%, rgba(4, 18, 15, 0.98) 100%)',
            borderColor: 'rgba(251, 191, 36, 0.5)',
            boxShadow: '0 8px 26px rgba(0, 0, 0, 0.5)',
          }}
        >
          <svg className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none" viewBox="0 0 54 54">
            <circle cx="27" cy="27" r={ringRadius} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="2.5" />
            <circle
              cx="27"
              cy="27"
              r={ringRadius}
              fill="none"
              stroke="#FBBF24"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray={ringCirc}
              strokeDashoffset={ringOffset}
            />
          </svg>
          <button
            type="button"
            data-miniplayer-playpause="true"
            aria-label={snap.isPaused ? 'ادامه پخش' : 'مکث'}
            onClick={() => togglePlaylistPlayPause()}
            className="relative z-10 w-10 h-10 rounded-full flex items-center justify-center text-amber-200 active:scale-90"
          >
            {snap.isPaused ? <Play size={18} fill="currentColor" /> : <Pause size={18} fill="currentColor" />}
          </button>

          <button
            type="button"
            data-miniplayer-expand="true"
            aria-label="باز کردن نوار پخش"
            onClick={() => setCollapsed(false)}
            className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full flex items-center justify-center border shadow-md active:scale-90"
            style={{ background: theme.surface, borderColor: 'rgba(52, 211, 153, 0.5)', color: '#A7F3D0' }}
          >
            <Maximize2 size={11} />
          </button>
          <button
            type="button"
            data-miniplayer-stop="true"
            aria-label="توقف و بستن پخش"
            onClick={() => stopPlaylistEngine()}
            className="absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-full flex items-center justify-center border shadow-md active:scale-90"
            style={{ background: '#3F1219', borderColor: 'rgba(248, 113, 113, 0.55)', color: '#FECACA' }}
          >
            <X size={11} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      data-global-playlist-miniplayer="true"
      data-miniplayer-mode="bar"
      className="fixed inset-x-0 z-40 px-3 pointer-events-none animate-fade-in"
      style={{ bottom: 'calc(5.15rem + var(--safe-bottom))' }}
      dir="rtl"
    >
      <div
        className="max-w-lg mx-auto rounded-2xl border overflow-hidden shadow-2xl pointer-events-auto backdrop-blur-2xl"
        style={{
          background: 'linear-gradient(145deg, rgba(8, 42, 34, 0.96) 0%, rgba(4, 18, 15, 0.98) 100%)',
          borderColor: 'rgba(251, 191, 36, 0.42)',
          boxShadow: '0 10px 28px rgba(0, 0, 0, 0.48)',
        }}
      >
        {/* نوار پیشرفت باریک بالایی */}
        <div className="h-[2.5px] w-full bg-white/10">
          <div
            className="h-full transition-all duration-500"
            style={{
              width: `${progressPct}%`,
              background: 'linear-gradient(90deg, #10B981 0%, #FBBF24 100%)',
            }}
          />
        </div>

        <div className="px-2.5 py-2 flex items-center gap-2 min-h-[50px]">
          {/* بخش قابل لمس عنوان: بازگشت سریع به تب پلی‌لیست */}
          <button
            type="button"
            data-miniplayer-open="true"
            onClick={onOpenPlaylist}
            className="flex items-center gap-2.5 min-w-0 flex-1 text-right active:opacity-80"
          >
            <span
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{
                background: 'rgba(251, 191, 36, 0.16)',
                color: '#FDE68A',
              }}
            >
              <ListMusic size={17} className={!snap.isPaused ? 'animate-pulse' : ''} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-black text-white truncate">
                {snap.trackTitleFa || snap.playlistName || 'پلی‌لیست قرآن'}
              </p>
              <p className="text-[11px] text-emerald-200/85 truncate">
                {snap.isBuffering
                  ? 'در حال اتصال...'
                  : snap.isPaused
                  ? 'مکث‌شده · لمس برای باز کردن'
                  : snap.trackSubtitleFa}
              </p>
            </div>
          </button>

          {/* دکمه‌های کنترل استاندارد */}
          <div className="flex items-center gap-1 shrink-0" dir="ltr">
            <button
              type="button"
              data-miniplayer-stop="true"
              aria-label="توقف و بستن"
              onClick={() => stopPlaylistEngine()}
              className="w-8 h-8 rounded-xl flex items-center justify-center text-red-200/90 bg-red-500/15 active:scale-90"
            >
              <X size={14} />
            </button>
            <button
              type="button"
              data-miniplayer-collapse="true"
              aria-label="جمع کردن به گوی شناور"
              onClick={() => setCollapsed(true)}
              className="w-8 h-8 rounded-xl flex items-center justify-center text-emerald-100/85 bg-white/10 active:scale-90"
            >
              <Minimize2 size={14} />
            </button>
            <button
              type="button"
              data-miniplayer-next="true"
              aria-label="مورد بعدی"
              onClick={() => skipNextPlaylistTrack()}
              className="w-8 h-8 rounded-xl flex items-center justify-center text-white bg-white/10 active:scale-90"
            >
              <SkipForward size={14} />
            </button>
            <button
              type="button"
              data-miniplayer-playpause="true"
              aria-label={snap.isPaused ? 'ادامه پخش' : 'مکث'}
              onClick={() => togglePlaylistPlayPause()}
              className="w-9 h-9 rounded-xl flex items-center justify-center text-[#041512] shadow-md active:scale-90"
              style={{ background: 'linear-gradient(135deg, #34D399 0%, #FBBF24 100%)' }}
            >
              {snap.isPaused ? <Play size={16} fill="currentColor" /> : <Pause size={16} fill="currentColor" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}