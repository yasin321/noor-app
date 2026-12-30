package com.noor.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ServiceInfo;
import android.content.res.AssetFileDescriptor;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaMetadata;
import android.media.MediaPlayer;
import android.media.PlaybackParams;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.net.wifi.WifiManager;
import android.os.PowerManager;
import java.util.ArrayList;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.File;
import java.io.FileInputStream;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

public class NoorMediaSessionService extends Service {
    public static final String CHANNEL_ID = "noor_playlist_media_v1";
    public static final int NOTIF_ID = 88090;

    public static final String ACTION_PLAY_TRACK = "com.noor.app.MEDIA_PLAY_TRACK";
    public static final String ACTION_WEB_KEEPALIVE = "com.noor.app.MEDIA_WEB_KEEPALIVE";
    public static final String ACTION_PAUSE = "com.noor.app.MEDIA_PAUSE";
    public static final String ACTION_RESUME = "com.noor.app.MEDIA_RESUME";
    public static final String ACTION_TOGGLE = "com.noor.app.MEDIA_TOGGLE";
    public static final String ACTION_NEXT = "com.noor.app.MEDIA_NEXT";
    public static final String ACTION_PREV = "com.noor.app.MEDIA_PREV";
    public static final String ACTION_STOP = "com.noor.app.MEDIA_STOP";
    public static final String ACTION_SET_RATE = "com.noor.app.MEDIA_SET_RATE";
    public static final String ACTION_SEEK = "com.noor.app.MEDIA_SEEK";
    public static final String ACTION_PLAYLIST_EVENT = "com.noor.app.ACTION_PLAYLIST_EVENT";

    public interface DirectEventListener {
        void onPlaylistEvent(Intent eventIntent);
    }

    private static volatile boolean serviceRunning = false;
    private static volatile boolean hasActivePlayer = false;
    private static volatile NoorMediaSessionService activeInstance = null;
    private static volatile DirectEventListener directEventListener = null;
    private static final AtomicInteger playRequestSeqCounter = new AtomicInteger(0);
    private static volatile int cancelledUpToSeq = 0;
    private static volatile boolean pendingPauseBeforeStart = false;

    private MediaPlayer player = null;
    private MediaSession mediaSession = null;
    private AudioManager audioManager = null;
    private AudioFocusRequest focusRequest = null;
    private static final class NativeQueueItem {
        int trackIndex;
        int repeatIndex;
        int trackId;
        String title;
        String subtitle;
        String audioUrl;
        String assetId;
        String fallbackUrl;
    }

    private PowerManager.WakeLock wakeLock = null;
    private WifiManager.WifiLock wifiLock = null;
    private final ArrayList<NativeQueueItem> nativeQueue = new ArrayList<>();
    private int nativeQueueCursor = 0;
    private int nativeGapSeconds = 0;
    private Runnable nativeGapRunnable = null;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final ExecutorService prepareExecutor = Executors.newCachedThreadPool();
    private final ExecutorService releaseExecutor = Executors.newCachedThreadPool();

    private String currentTitle = "پلی‌لیست قرآن وقت سحر";
    private String currentSubtitle = "تلاوت قرآن کریم";
    private String currentAlbum = "وقت سحر";
    private String currentAssetId = "";
    private String currentFallbackUrl = "";
    private File activeLocalVaultFile = null;
    private boolean fallbackAttempted = false;
    private float currentRate = 1.0f;
    private float appliedRate = 1.0f;
    private int lastStartId = -1;
    private int pendingSeekMs = 0;
    private int activePlayToken = 0;
    private boolean isPrepared = false;
    private volatile boolean isPlayingState = false;
    private volatile boolean isPausedState = false;
    private boolean webKeepAliveMode = false;
    private boolean pausedByTransientFocus = false;
    private boolean noisyRegistered = false;
    private boolean currentSourceIsRemote = false;
    private long clockCheckGen = 0L;
    private int clockCheckBaselineMs = 0;
    private volatile long activeTrackGen = 0L;

    public static boolean isServiceRunning() {
        return serviceRunning;
    }

    public static boolean isActivelyPlaying() {
        NoorMediaSessionService inst = activeInstance;
        return serviceRunning && inst != null && inst.isPlayingState && !inst.isPausedState;
    }

    public static boolean canResumeDirectly() {
        return serviceRunning && hasActivePlayer;
    }

    public static void setDirectEventListener(DirectEventListener listener) {
        directEventListener = listener;
    }

    public static int nextPlayRequestSeq() {
        pendingPauseBeforeStart = false;
        return playRequestSeqCounter.incrementAndGet();
    }

    public static boolean cancelPlaybackImmediately(boolean notifyJs) {
        int latestSeq = playRequestSeqCounter.get();
        if (latestSeq > cancelledUpToSeq) {
            cancelledUpToSeq = latestSeq;
        }
        pendingPauseBeforeStart = false;
        NoorMediaSessionService inst = activeInstance;
        if (inst != null) {
            inst.mainHandler.post(() -> inst.stopAndRelease(notifyJs));
            return true;
        }
        return false;
    }

    public static boolean enterWebKeepAliveImmediately(String title, String subtitle, String album, boolean playing) {
        NoorMediaSessionService inst = activeInstance;
        if (inst != null) {
            inst.mainHandler.post(() -> {
                if (title != null && !title.isEmpty()) inst.currentTitle = title;
                if (subtitle != null && !subtitle.isEmpty()) inst.currentSubtitle = subtitle;
                if (album != null && !album.isEmpty()) inst.currentAlbum = album;
                inst.enterWebKeepAliveInternal(playing);
            });
            return true;
        }
        return false;
    }

    public static boolean requestPauseImmediately() {
        NoorMediaSessionService inst = activeInstance;
        if (inst != null) {
            inst.mainHandler.post(() -> {
                inst.pausedByTransientFocus = false;
                inst.pausePlayback(false);
            });
            return true;
        }
        pendingPauseBeforeStart = true;
        return false;
    }

    public static boolean requestSeekImmediately(int posMs) {
        NoorMediaSessionService inst = activeInstance;
        if (inst != null) {
            final int safePos = Math.max(0, posMs);
            inst.mainHandler.post(() -> inst.seekToMs(safePos));
            return true;
        }
        return false;
    }

    public static boolean requestRateImmediately(float rate) {
        NoorMediaSessionService inst = activeInstance;
        if (inst != null) {
            final float safeR = (Float.isNaN(rate) || Float.isInfinite(rate)) ? 1.0f : Math.max(0.5f, Math.min(2.5f, rate));
            inst.mainHandler.post(() -> {
                inst.currentRate = safeR;
                if (inst.player != null && inst.isPrepared && inst.isPlayingState && !inst.isPausedState && !inst.webKeepAliveMode) {
                    if (Math.abs(inst.currentRate - inst.appliedRate) > 0.01f) {
                        inst.applyPlaybackRate();
                    }
                }
            });
            return true;
        }
        return false;
    }

    private final Runnable prepareTimeoutRunnable = new Runnable() {
        @Override
        public void run() {
            if (!isPrepared && isPlayingState && !webKeepAliveMode) {
                handleSourceFailure(activeTrackGen, "PREPARE_TIMEOUT");
            }
        }
    };

    // Detects Huawei EMUI 9 / Kirin NuPlayer silent 00:00 clock freeze (especially at 2.0x)
    private final Runnable clockCheckRunnable = new Runnable() {
        @Override
        public void run() {
            if (webKeepAliveMode || player == null || !isPrepared || !isPlayingState || isPausedState) return;
            if (clockCheckGen != activeTrackGen) return;
            try {
                int nowMs = Math.max(0, player.getCurrentPosition());
                int durMs = Math.max(0, player.getDuration());
                boolean playingNow = player.isPlaying();
                if (!playingNow || nowMs <= clockCheckBaselineMs + 120) {
                    String reason = (Math.abs(appliedRate - 1.0f) > 0.01f)
                            ? ("NATIVE_RATE_CLOCK_FROZEN_" + appliedRate)
                            : "NATIVE_CLOCK_FROZEN";
                    mainHandler.removeCallbacks(progressTickRunnable);
                    emitEvent("clock_stalled", nowMs / 1000.0, durMs / 1000.0, null, reason);
                }
            } catch (Exception e) {
                emitEvent("clock_stalled", 0, 0, null, "CLOCK_CHECK_EX");
            }
        }
    };

    private final Runnable progressTickRunnable = new Runnable() {
        @Override
        public void run() {
            if (!webKeepAliveMode && player != null && isPrepared && isPlayingState && !isPausedState) {
                try {
                    int posMs = Math.max(0, player.getCurrentPosition());
                    int durMs = Math.max(0, player.getDuration());
                    emitEvent("progress", posMs / 1000.0, durMs / 1000.0, null, null);
                    updateMediaSessionState(PlaybackState.STATE_PLAYING, posMs);
                } catch (Exception ignored) {}
                mainHandler.postDelayed(this, 1000L);
            }
        }
    };

    private final BroadcastReceiver noisyReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            if (intent != null && AudioManager.ACTION_AUDIO_BECOMING_NOISY.equals(intent.getAction())) {
                pausePlayback(false);
            }
        }
    };

    private final AudioManager.OnAudioFocusChangeListener focusListener = focusChange -> {
        if (webKeepAliveMode) return;
        if (focusChange == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT
                || focusChange == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK) {
            if (isPlayingState && !isPausedState) {
                pausedByTransientFocus = true;
                pausePlayback(false);
            }
        } else if (focusChange == AudioManager.AUDIOFOCUS_GAIN) {
            if (pausedByTransientFocus && isPausedState) {
                pausedByTransientFocus = false;
                resumePlayback();
            }
        } else if (focusChange == AudioManager.AUDIOFOCUS_LOSS) {
            pausedByTransientFocus = false;
            pausePlayback(false);
        }
    };

    public static void pauseIfPlaying(Context ctx) {
        if (!serviceRunning || ctx == null) return;
        if (requestPauseImmediately()) return;
        try {
            Intent i = new Intent(ctx, NoorMediaSessionService.class);
            i.setAction(ACTION_PAUSE);
            ctx.startService(i);
        } catch (Exception ignored) {}
    }

    @Override
    public void onCreate() {
        super.onCreate();
        activeInstance = this;
        serviceRunning = true;
        audioManager = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
        createMediaChannel();
        initMediaSession();
        registerNoisyReceiver();
    }

    private void initMediaSession() {
        mediaSession = new MediaSession(this, "NoorQuranPlaylistSession");
        mediaSession.setCallback(new MediaSession.Callback() {
            @Override
            public void onPlay() {
                if (webKeepAliveMode) emitEvent("web_resume", 0, 0, null, null);
                else resumePlayback();
            }
            @Override
            public void onPause() {
                if (webKeepAliveMode) pausePlayback(false);
                else pausePlayback(false);
            }
            @Override
            public void onSkipToNext() { emitEvent("next", 0, 0, null, null); }
            @Override
            public void onSkipToPrevious() { emitEvent("prev", 0, 0, null, null); }
            @Override
            public void onSeekTo(long pos) {
                if (!webKeepAliveMode) seekToMs((int) Math.max(0L, pos));
            }
            @Override
            public void onStop() { stopAndRelease(true); }
        });
        mediaSession.setActive(true);
    }

    private void registerNoisyReceiver() {
        if (noisyRegistered) return;
        try {
            IntentFilter filter = new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                registerReceiver(noisyReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
            } else {
                registerReceiver(noisyReceiver, filter);
            }
            noisyRegistered = true;
        } catch (Exception ignored) {}
    }

    private void unregisterNoisyReceiver() {
        if (!noisyRegistered) return;
        try {
            unregisterReceiver(noisyReceiver);
        } catch (Exception ignored) {}
        noisyRegistered = false;
    }

    private void enterWebKeepAliveInternal(boolean playing) {
        activeTrackGen += 1L;
        webKeepAliveMode = true;
        serviceRunning = true;
        isPlayingState = true;
        isPausedState = !playing;
        cancelNativeGap();
        nativeQueue.clear();
        nativeQueueCursor = 0;
        mainHandler.removeCallbacks(progressTickRunnable);
        mainHandler.removeCallbacks(prepareTimeoutRunnable);
        mainHandler.removeCallbacks(clockCheckRunnable);
        // Release native MediaPlayer & abandon native AudioFocus so Chromium WebView <audio> owns sound cleanly
        releasePlayerOnly();
        abandonMediaAudioFocus();
        if (playing) {
            acquireWakeLock();
        } else {
            releaseWakeLock();
        }
        updateMetadata();
        updateMediaSessionState(playing ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED, 0);
        startForegroundWithNotif(playing);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) return START_NOT_STICKY;
        lastStartId = startId;
        String action = intent.getAction();
        if (ACTION_STOP.equals(action)) {
            boolean notifyJs = intent.getBooleanExtra("notifyJs", true);
            stopAndRelease(notifyJs, startId);
            return START_NOT_STICKY;
        }
        if (ACTION_WEB_KEEPALIVE.equals(action)) {
            activeInstance = this;
            String t = intent.getStringExtra("title");
            String sub = intent.getStringExtra("subtitle");
            String alb = intent.getStringExtra("album");
            boolean playing = intent.getBooleanExtra("playing", true);
            if (t != null && !t.isEmpty()) currentTitle = t;
            if (sub != null && !sub.isEmpty()) currentSubtitle = sub;
            if (alb != null && !alb.isEmpty()) currentAlbum = alb;
            enterWebKeepAliveInternal(playing);
            return START_NOT_STICKY;
        }
        if (ACTION_PAUSE.equals(action)) {
            pausedByTransientFocus = false;
            pausePlayback(false);
            return START_NOT_STICKY;
        }
        if (ACTION_RESUME.equals(action)) {
            if (webKeepAliveMode) {
                emitEvent("web_resume", 0, 0, null, null);
            } else {
                resumePlayback();
            }
            return START_NOT_STICKY;
        }
        if (ACTION_TOGGLE.equals(action)) {
            if (webKeepAliveMode) {
                emitEvent("web_toggle", 0, 0, null, null);
            } else if (isPlayingState && !isPausedState) {
                pausedByTransientFocus = false;
                pausePlayback(false);
            } else {
                resumePlayback();
            }
            return START_NOT_STICKY;
        }
        if (ACTION_NEXT.equals(action)) {
            emitEvent("next", 0, 0, null, null);
            return START_NOT_STICKY;
        }
        if (ACTION_PREV.equals(action)) {
            emitEvent("prev", 0, 0, null, null);
            return START_NOT_STICKY;
        }
        if (ACTION_SEEK.equals(action)) {
            int posMs = intent.getIntExtra("positionMs", 0);
            if (!webKeepAliveMode) seekToMs(Math.max(0, posMs));
            return START_NOT_STICKY;
        }
        if (ACTION_SET_RATE.equals(action)) {
            float r = intent.getFloatExtra("playbackRate", 1.0f);
            if (Float.isNaN(r) || Float.isInfinite(r)) r = 1.0f;
            currentRate = Math.max(0.5f, Math.min(2.5f, r));
            if (!webKeepAliveMode && player != null && isPrepared && isPlayingState && !isPausedState) {
                if (Math.abs(currentRate - appliedRate) > 0.01f) {
                    applyPlaybackRate();
                }
            }
            return START_NOT_STICKY;
        }
        if (ACTION_PLAY_TRACK.equals(action)) {
            int playToken = intent.getIntExtra("playToken", 0);
            int reqSeq = intent.getIntExtra("nativeReqSeq", 0);
            // Guard against Play -> rapid Stop race before onCreate/onStartCommand ran (immune to WebView reloads)
            if (reqSeq > 0 && reqSeq <= cancelledUpToSeq) {
                if (playRequestSeqCounter.get() > cancelledUpToSeq) {
                    startForegroundWithNotif(true);
                } else {
                    startForegroundWithNotif(false);
                    stopAndRelease(false, startId);
                }
                return START_NOT_STICKY;
            }
            activeInstance = this;
            webKeepAliveMode = false;
            serviceRunning = true;
            String t = intent.getStringExtra("title");
            String sub = intent.getStringExtra("subtitle");
            String alb = intent.getStringExtra("album");
            String audioUrl = intent.getStringExtra("audioUrl");
            String assetId = intent.getStringExtra("assetId");
            String fallbackUrl = intent.getStringExtra("fallbackUrl");
            String queueJson = intent.getStringExtra("queueJson");
            int gapSec = intent.getIntExtra("gapSeconds", 0);
            float rate = intent.getFloatExtra("playbackRate", 1.0f);
            int startPosMs = intent.getIntExtra("startPositionMs", 0);
            if (Float.isNaN(rate) || Float.isInfinite(rate)) rate = 1.0f;

            if (t != null && !t.isEmpty()) currentTitle = t;
            if (sub != null && !sub.isEmpty()) currentSubtitle = sub;
            if (alb != null && !alb.isEmpty()) currentAlbum = alb;
            currentAssetId = assetId != null ? assetId : "";
            currentFallbackUrl = fallbackUrl != null ? fallbackUrl : "";
            fallbackAttempted = false;
            currentRate = Math.max(0.5f, Math.min(2.5f, rate));
            pendingSeekMs = Math.max(0, startPosMs);
            if (playToken > 0) activePlayToken = playToken;

            boolean startPaused = pendingPauseBeforeStart;
            pendingPauseBeforeStart = false;
            loadNativeQueueFromJson(queueJson, gapSec);
            updateMetadata();
            startForegroundWithNotif(!startPaused);
            playSource(assetId, audioUrl);
            if (startPaused) {
                isPausedState = true;
            }
        }
        return START_NOT_STICKY;
    }

    private boolean isLikelyValidAudioFile(File file) {
        if (file == null || !file.exists() || !file.isFile() || file.length() <= 2048L) return false;
        FileInputStream fis = null;
        try {
            fis = new FileInputStream(file);
            byte[] header = new byte[16];
            int n = fis.read(header);
            if (n < 4) return false;
            String ascii = new String(header, 0, Math.min(n, 16), java.nio.charset.StandardCharsets.US_ASCII)
                    .trim()
                    .toLowerCase(java.util.Locale.US);
            if (ascii.startsWith("<!doc") || ascii.startsWith("<html") || ascii.startsWith("<?xml")
                    || ascii.startsWith("{") || ascii.startsWith("[") || ascii.startsWith("error")) {
                return false;
            }
            return true;
        } catch (Exception e) {
            return false;
        } finally {
            if (fis != null) {
                try { fis.close(); } catch (Exception ignored) {}
            }
        }
    }

    private File resolveCachedVaultFile(String assetId) {
        if (assetId == null || assetId.trim().isEmpty()) return null;
        String safeId = assetId.replaceAll("[^a-zA-Z0-9_-]", "");
        if (safeId.isEmpty()) return null;
        File dir = new File(getFilesDir(), "adhans");
        String[] exts = new String[] { ".mp3", ".m4a", ".ogg" };
        for (String ext : exts) {
            File f = new File(dir, safeId + ext);
            if (f.exists() && f.isFile()) {
                if (isLikelyValidAudioFile(f)) {
                    return f;
                } else {
                    //noinspection ResultOfMethodCallIgnored
                    f.delete();
                    emitEvent("corrupt_local", 0, 0, safeId, "CORRUPT_HEADER");
                }
            }
        }
        return null;
    }

    private boolean setFileDataSourceSafely(MediaPlayer mp, File file) {
        if (!isLikelyValidAudioFile(file)) return false;
        FileInputStream fis = null;
        try {
            fis = new FileInputStream(file);
            mp.setDataSource(fis.getFD());
            return true;
        } catch (Exception e) {
            try { mp.reset(); applyPlayerAttributes(mp); } catch (Exception ignored) {}
            return false;
        } finally {
            if (fis != null) {
                try { fis.close(); } catch (Exception ignored) {}
            }
        }
    }

    private void applyPlayerAttributes(MediaPlayer mp) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            // CONTENT_TYPE_SPEECH avoids broken Kirin/Qualcomm MP3 hardware offload when variable speed != 1.0x is requested
            int contentType = (Math.abs(currentRate - 1.0f) > 0.01f)
                    ? AudioAttributes.CONTENT_TYPE_SPEECH
                    : AudioAttributes.CONTENT_TYPE_MUSIC;
            mp.setAudioAttributes(new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(contentType)
                    .build());
        } else {
            //noinspection deprecation
            mp.setAudioStreamType(AudioManager.STREAM_MUSIC);
        }
        try {
            mp.setVolume(1.0f, 1.0f);
        } catch (Exception ignored) {}
    }

    private File decodeCapacitorLocalPath(String audioUrl) {
        if (audioUrl == null) return null;
        int idx = audioUrl.indexOf("/_capacitor_file_/");
        if (idx < 0) return null;
        String encoded = audioUrl.substring(idx + "/_capacitor_file_".length());
        int q = encoded.indexOf('?');
        if (q >= 0) encoded = encoded.substring(0, q);
        String decoded = Uri.decode(encoded);
        if (decoded == null || decoded.isEmpty()) return null;
        File f = new File(decoded);
        return isLikelyValidAudioFile(f) ? f : null;
    }

    private String stripFileScheme(String raw) {
        if (raw == null) return "";
        String s = raw.trim();
        while (s.startsWith("file://")) {
            s = s.substring(7);
        }
        return Uri.decode(s);
    }

    private void scheduleClockAdvanceCheck(long gen, int baselineMs) {
        mainHandler.removeCallbacks(clockCheckRunnable);
        clockCheckGen = gen;
        clockCheckBaselineMs = Math.max(0, baselineMs);
        long delayMs = currentSourceIsRemote ? 2200L : 1400L;
        mainHandler.postDelayed(clockCheckRunnable, delayMs);
    }

    private void handleSourceFailure(long gen, String reason) {
        if (gen != activeTrackGen || webKeepAliveMode) return;
        mainHandler.removeCallbacks(prepareTimeoutRunnable);
        mainHandler.removeCallbacks(clockCheckRunnable);

        if (activeLocalVaultFile != null && activeLocalVaultFile.exists()) {
            try {
                //noinspection ResultOfMethodCallIgnored
                activeLocalVaultFile.delete();
            } catch (Exception ignored) {}
            activeLocalVaultFile = null;
            if (currentAssetId != null && !currentAssetId.isEmpty()) {
                emitEvent("corrupt_local", 0, 0, currentAssetId, reason);
            }
        }

        if (!fallbackAttempted && currentFallbackUrl != null
                && currentFallbackUrl.startsWith("http")
                && !currentFallbackUrl.contains("_capacitor_file_")) {
            fallbackAttempted = true;
            playSource(null, currentFallbackUrl);
            return;
        }
        emitEvent("error", 0, 0, null, reason);
    }

    private void onPlayerReadyOnMain(final MediaPlayer mp, final long myGen) {
        if (webKeepAliveMode || player != mp || myGen != activeTrackGen) return;
        mainHandler.removeCallbacks(prepareTimeoutRunnable);
        isPrepared = true;
        try {
            mp.setVolume(1.0f, 1.0f);
            int durMs = Math.max(0, mp.getDuration());
            if (pendingSeekMs > 0 && (durMs <= 0 || pendingSeekMs < durMs - 1000)) {
                try { mp.seekTo(pendingSeekMs); } catch (Exception ignored) {}
            }
            int startPos = Math.max(0, pendingSeekMs);
            pendingSeekMs = 0;

            if (isPausedState) {
                updateMetadata();
                updateMediaSessionState(PlaybackState.STATE_PAUSED, startPos);
                startForegroundWithNotif(false);
                emitEvent("paused", startPos / 1000.0, durMs / 1000.0, null, null);
                return;
            }
            mp.start();
            isPlayingState = true;
            isPausedState = false;
            if (Math.abs(currentRate - appliedRate) > 0.01f) {
                applyPlaybackRate();
            }
            if (!mp.isPlaying()) {
                mp.start();
            }
            int actualPos = Math.max(0, mp.getCurrentPosition());
            updateMetadata();
            updateMediaSessionState(PlaybackState.STATE_PLAYING, actualPos);
            startForegroundWithNotif(true);
            emitEvent("playing", actualPos / 1000.0, durMs / 1000.0, null, null);
            mainHandler.removeCallbacks(progressTickRunnable);
            mainHandler.postDelayed(progressTickRunnable, 1000L);
            scheduleClockAdvanceCheck(myGen, actualPos);
        } catch (Exception e) {
            handleSourceFailure(myGen, "START_EX:" + e.getClass().getSimpleName());
        }
    }

    private void playSource(final String assetId, final String audioUrl) {
        activeTrackGen += 1L;
        final long myGen = activeTrackGen;

        releasePlayerOnly();
        mainHandler.removeCallbacks(progressTickRunnable);
        mainHandler.removeCallbacks(prepareTimeoutRunnable);
        mainHandler.removeCallbacks(clockCheckRunnable);
        activeLocalVaultFile = null;
        currentSourceIsRemote = false;
        isPrepared = false;
        isPlayingState = true;
        isPausedState = false;
        pausedByTransientFocus = false;
        emitEvent("buffering", 0, 0, null, null);

        requestMediaAudioFocus();
        acquireWakeLock();

        cancelNativeGap();
        final MediaPlayer mp = new MediaPlayer();
        player = mp;
        hasActivePlayer = true;
        appliedRate = 1.0f;
        applyPlayerAttributes(mp);
        try {
            mp.setWakeMode(getApplicationContext(), PowerManager.PARTIAL_WAKE_LOCK);
        } catch (Exception ignored) {}

        mp.setOnCompletionListener(p -> {
            if (webKeepAliveMode || player != mp || myGen != activeTrackGen) return;
            mainHandler.removeCallbacks(progressTickRunnable);
            mainHandler.removeCallbacks(clockCheckRunnable);
            if (!nativeQueue.isEmpty()) {
                if (nativeQueueCursor + 1 < nativeQueue.size()) {
                    nativeQueueCursor += 1;
                    final NativeQueueItem nextItem = nativeQueue.get(nativeQueueCursor);
                    final long scheduledGen = activeTrackGen;
                    if (nativeGapSeconds > 0) {
                        cancelNativeGap();
                        nativeGapRunnable = () -> {
                            nativeGapRunnable = null;
                            if (webKeepAliveMode || isPausedState || !isPlayingState || scheduledGen != activeTrackGen) return;
                            startNativeQueueStep(nextItem);
                        };
                        mainHandler.postDelayed(nativeGapRunnable, nativeGapSeconds * 1000L);
                    } else {
                        startNativeQueueStep(nextItem);
                    }
                    return;
                } else {
                    nativeQueue.clear();
                    nativeQueueCursor = 0;
                    emitEvent("queue_finished", 0, 0, null, null);
                    stopAndRelease(false);
                    return;
                }
            }
            emitEvent("ended", 0, 0, null, null);
        });

        mp.setOnErrorListener((p, what, extra) -> {
            if (webKeepAliveMode || player != mp || myGen != activeTrackGen) return true;
            handleSourceFailure(myGen, "MP_ERR_" + what + "_" + extra);
            return true;
        });

        mp.setOnPreparedListener(p -> mainHandler.post(() -> onPlayerReadyOnMain(mp, myGen)));

        prepareExecutor.execute(() -> {
            if (myGen != activeTrackGen || player != mp || webKeepAliveMode) return;
            AssetFileDescriptor afd = null;
            try {
                boolean loaded = false;
                boolean isRemoteStream = false;

                // 1. Downloaded vault file on internal storage -> exact path first, FD fallback second
                File cached = resolveCachedVaultFile(assetId);
                if (cached != null) {
                    try {
                        mp.setDataSource(cached.getAbsolutePath());
                        activeLocalVaultFile = cached;
                        loaded = true;
                    } catch (Exception pathEx) {
                        try { mp.reset(); applyPlayerAttributes(mp); } catch (Exception ignored) {}
                        if (setFileDataSourceSafely(mp, cached)) {
                            activeLocalVaultFile = cached;
                            loaded = true;
                        }
                    }
                }

                // 2. Bundled APK asset (public/adhans/<assetId>.mp3)
                if (!loaded && assetId != null && !assetId.isEmpty()) {
                    String safeId = assetId.replaceAll("[^a-zA-Z0-9_-]", "");
                    try {
                        afd = getAssets().openFd("public/adhans/" + safeId + ".mp3");
                        mp.setDataSource(afd.getFileDescriptor(), afd.getStartOffset(), afd.getLength());
                        loaded = true;
                    } catch (Exception ignored) {
                        try { mp.reset(); applyPlayerAttributes(mp); } catch (Exception ignored2) {}
                    }
                }

                // 3. Explicit audioUrl (bundled /adhans/, file://, _capacitor_file_, or remote HTTPS)
                if (!loaded && audioUrl != null && !audioUrl.isEmpty()) {
                    String trimmedUrl = audioUrl.trim();
                    if (trimmedUrl.startsWith("/adhans/") || trimmedUrl.startsWith("adhans/")) {
                        String clean = trimmedUrl.startsWith("/") ? trimmedUrl.substring(1) : trimmedUrl;
                        afd = getAssets().openFd("public/" + clean);
                        mp.setDataSource(afd.getFileDescriptor(), afd.getStartOffset(), afd.getLength());
                        loaded = true;
                    } else if (trimmedUrl.contains("/_capacitor_file_/")) {
                        File capFile = decodeCapacitorLocalPath(trimmedUrl);
                        if (capFile != null) {
                            mp.setDataSource(capFile.getAbsolutePath());
                            activeLocalVaultFile = capFile;
                            loaded = true;
                        }
                    } else if (trimmedUrl.startsWith("file://") || trimmedUrl.startsWith("/data/") || trimmedUrl.startsWith("/storage/")) {
                        File local = new File(stripFileScheme(trimmedUrl));
                        if (isLikelyValidAudioFile(local)) {
                            mp.setDataSource(local.getAbsolutePath());
                            activeLocalVaultFile = local;
                            loaded = true;
                        }
                    } else if (trimmedUrl.startsWith("http://") || trimmedUrl.startsWith("https://")) {
                        mp.setDataSource(trimmedUrl);
                        isRemoteStream = true;
                        loaded = true;
                    }
                }

                if (!loaded) {
                    mainHandler.post(() -> handleSourceFailure(myGen, "NO_VALID_SOURCE"));
                    return;
                }

                if (myGen != activeTrackGen || player != mp || webKeepAliveMode) return;

                currentSourceIsRemote = isRemoteStream;
                final long timeoutMs = isRemoteStream ? 10000L : 5000L;
                mainHandler.post(() -> {
                    if (myGen == activeTrackGen && player == mp && !webKeepAliveMode) {
                        mainHandler.postDelayed(prepareTimeoutRunnable, timeoutMs);
                    }
                });
                mp.prepareAsync();
            } catch (Exception e) {
                final String reason = "PREP_EX:" + e.getClass().getSimpleName();
                mainHandler.post(() -> handleSourceFailure(myGen, reason));
            } finally {
                if (afd != null) {
                    try { afd.close(); } catch (Exception ignored) {}
                }
            }
        });
    }

    private void applyPlaybackRate() {
        if (webKeepAliveMode || player == null || !isPrepared || isPausedState) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            float target = Math.max(0.5f, Math.min(2.5f, currentRate));
            float[] candidates = (target > 1.85f)
                    ? new float[] { target, 1.95f, 1.5f, 1.0f }
                    : new float[] { target, 1.0f };
            for (float rateTry : candidates) {
                try {
                    PlaybackParams params;
                    try {
                        params = player.getPlaybackParams();
                    } catch (Exception ignored) {
                        params = new PlaybackParams();
                    }
                    params.setAudioFallbackMode(PlaybackParams.AUDIO_FALLBACK_MODE_FAIL);
                    params.setPitch(1.0f);
                    params.setSpeed(rateTry);
                    player.setPlaybackParams(params);
                    currentRate = rateTry;
                    appliedRate = rateTry;
                    if (!player.isPlaying() && !isPausedState) {
                        player.start();
                    }
                    int posMs = Math.max(0, player.getCurrentPosition());
                    updateMediaSessionState(PlaybackState.STATE_PLAYING, posMs);
                    scheduleClockAdvanceCheck(activeTrackGen, posMs);
                    return;
                } catch (Exception ignored) {
                    // Gracefully try next supported speed
                }
            }
        }
    }

    private void seekToMs(int posMs) {
        if (webKeepAliveMode || player == null) return;
        if (!isPrepared) {
            pendingSeekMs = Math.max(0, posMs);
            return;
        }
        try {
            int durMs = Math.max(0, player.getDuration());
            int clamped = durMs > 0 ? Math.max(0, Math.min(durMs - 300, posMs)) : Math.max(0, posMs);
            player.seekTo(clamped);
            int state = isPausedState ? PlaybackState.STATE_PAUSED : PlaybackState.STATE_PLAYING;
            updateMediaSessionState(state, clamped);
            emitEvent("progress", clamped / 1000.0, durMs / 1000.0, null, null);
        } catch (Exception ignored) {}
    }

    private void pausePlayback(boolean silent) {
        cancelNativeGap();
        mainHandler.removeCallbacks(progressTickRunnable);
        mainHandler.removeCallbacks(clockCheckRunnable);
        isPausedState = true;
        if (webKeepAliveMode) {
            updateMediaSessionState(PlaybackState.STATE_PAUSED, 0);
            startForegroundWithNotif(false);
            releaseWakeLock();
            if (!silent) emitEvent("web_pause", 0, 0, null, null);
            return;
        }
        if (player != null && isPrepared) {
            try {
                if (player.isPlaying()) player.pause();
            } catch (Exception ignored) {}
        }
        int posMs = 0;
        int durMs = 0;
        if (player != null && isPrepared) {
            try {
                posMs = Math.max(0, player.getCurrentPosition());
                durMs = Math.max(0, player.getDuration());
            } catch (Exception ignored) {}
        }
        updateMediaSessionState(PlaybackState.STATE_PAUSED, posMs);
        startForegroundWithNotif(false);
        releaseWakeLock();
        if (!silent) emitEvent("paused", posMs / 1000.0, durMs / 1000.0, null, null);
    }

    private void resumePlayback() {
        if (webKeepAliveMode) {
            emitEvent("web_resume", 0, 0, null, null);
            return;
        }
        if (player == null) {
            emitEvent("need_reload", 0, 0, null, null);
            return;
        }
        requestMediaAudioFocus();
        acquireWakeLock();
        isPlayingState = true;
        isPausedState = false;
        if (!isPrepared) {
            startForegroundWithNotif(true);
            return;
        }
        try {
            player.setVolume(1.0f, 1.0f);
            player.start();
            if (Math.abs(currentRate - appliedRate) > 0.01f) {
                applyPlaybackRate();
            }
            if (!player.isPlaying()) {
                player.start();
            }
            int posMs = Math.max(0, player.getCurrentPosition());
            int durMs = Math.max(0, player.getDuration());
            updateMediaSessionState(PlaybackState.STATE_PLAYING, posMs);
            startForegroundWithNotif(true);
            emitEvent("playing", posMs / 1000.0, durMs / 1000.0, null, null);
            mainHandler.removeCallbacks(progressTickRunnable);
            mainHandler.postDelayed(progressTickRunnable, 1000L);
            scheduleClockAdvanceCheck(activeTrackGen, posMs);
        } catch (Exception e) {
            emitEvent("need_reload", 0, 0, null, null);
        }
    }

    private void stopAndRelease(boolean notifyJs) {
        stopAndRelease(notifyJs, lastStartId);
    }

    private void stopAndRelease(boolean notifyJs, int stopStartId) {
        activeTrackGen += 1L;
        cancelNativeGap();
        nativeQueue.clear();
        nativeQueueCursor = 0;
        mainHandler.removeCallbacks(progressTickRunnable);
        mainHandler.removeCallbacks(prepareTimeoutRunnable);
        mainHandler.removeCallbacks(clockCheckRunnable);
        webKeepAliveMode = false;
        isPrepared = false;
        isPlayingState = false;
        isPausedState = false;
        pausedByTransientFocus = false;
        pendingSeekMs = 0;
        appliedRate = 1.0f;
        activeLocalVaultFile = null;
        releasePlayerOnly();
        abandonMediaAudioFocus();
        releaseWakeLock();
        updateMediaSessionState(PlaybackState.STATE_STOPPED, 0);
        if (notifyJs) emitEvent("stopped", 0, 0, null, null);
        try {
            stopForeground(Service.STOP_FOREGROUND_REMOVE);
        } catch (Exception ignored) {}
        serviceRunning = false;
        if (stopStartId > 0) {
            stopSelf(stopStartId);
        } else {
            stopSelf();
        }
    }

    private void releasePlayerOnly() {
        final boolean wasPrepared = isPrepared;
        isPrepared = false;
        hasActivePlayer = false;
        if (player != null) {
            final MediaPlayer old = player;
            player = null;
            try {
                old.setOnPreparedListener(null);
                old.setOnCompletionListener(null);
                old.setOnErrorListener(null);
                if (wasPrepared) {
                    try { old.setVolume(0f, 0f); } catch (Exception ignored) {}
                    try { if (old.isPlaying()) old.pause(); } catch (Exception ignored) {}
                }
            } catch (Exception ignored) {}
            try {
                releaseExecutor.execute(() -> {
                    try { if (wasPrepared && old.isPlaying()) old.stop(); } catch (Exception ignored) {}
                    try { old.reset(); } catch (Exception ignored) {}
                    try { old.release(); } catch (Exception ignored) {}
                });
            } catch (Exception rejected) {
                try { old.reset(); old.release(); } catch (Exception ignored) {}
            }
        }
    }

    private boolean requestMediaAudioFocus() {
        if (audioManager == null) return true;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                if (focusRequest != null) {
                    try { audioManager.abandonAudioFocusRequest(focusRequest); } catch (Exception ignored) {}
                    focusRequest = null;
                }
                AudioAttributes attrs = new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                        .build();
                focusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                        .setAudioAttributes(attrs)
                        .setAcceptsDelayedFocusGain(true)
                        .setOnAudioFocusChangeListener(focusListener)
                        .build();
                int res = audioManager.requestAudioFocus(focusRequest);
                return res == AudioManager.AUDIOFOCUS_REQUEST_GRANTED || res == AudioManager.AUDIOFOCUS_REQUEST_DELAYED;
            } else {
                //noinspection deprecation
                return audioManager.requestAudioFocus(
                        focusListener,
                        AudioManager.STREAM_MUSIC,
                        AudioManager.AUDIOFOCUS_GAIN
                ) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
            }
        } catch (Exception e) {
            return true;
        }
    }

    private void abandonMediaAudioFocus() {
        if (audioManager == null) return;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                if (focusRequest != null) {
                    audioManager.abandonAudioFocusRequest(focusRequest);
                    focusRequest = null;
                }
            } else {
                //noinspection deprecation
                audioManager.abandonAudioFocus(focusListener);
            }
        } catch (Exception ignored) {}
    }

    private void cancelNativeGap() {
        if (nativeGapRunnable != null) {
            mainHandler.removeCallbacks(nativeGapRunnable);
            nativeGapRunnable = null;
        }
    }

    private void loadNativeQueueFromJson(String queueJson, int gapSec) {
        cancelNativeGap();
        nativeQueue.clear();
        nativeQueueCursor = 0;
        nativeGapSeconds = Math.max(0, Math.min(60, gapSec));
        if (queueJson == null || queueJson.trim().isEmpty()) return;
        try {
            JSONArray arr = new JSONArray(queueJson);
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.optJSONObject(i);
                if (o == null) continue;
                NativeQueueItem item = new NativeQueueItem();
                item.trackIndex = o.optInt("trackIndex", 0);
                item.repeatIndex = o.optInt("repeatIndex", 1);
                item.trackId = o.optInt("trackId", 0);
                item.title = o.optString("title", "");
                item.subtitle = o.optString("subtitle", "");
                item.audioUrl = o.optString("audioUrl", "");
                item.assetId = o.optString("assetId", "");
                item.fallbackUrl = o.optString("fallbackUrl", "");
                nativeQueue.add(item);
            }
        } catch (Exception ignored) {
            nativeQueue.clear();
        }
    }

    private void startNativeQueueStep(NativeQueueItem item) {
        if (webKeepAliveMode || item == null) return;
        if (item.title != null && !item.title.isEmpty()) currentTitle = item.title;
        if (item.subtitle != null && !item.subtitle.isEmpty()) currentSubtitle = item.subtitle;
        currentAssetId = item.assetId != null ? item.assetId : "";
        currentFallbackUrl = item.fallbackUrl != null ? item.fallbackUrl : "";
        fallbackAttempted = false;
        pendingSeekMs = 0;
        updateMetadata();
        startForegroundWithNotif(true);
        emitEvent("queue_advanced", 0, 0, currentAssetId, item.trackIndex + ":" + item.repeatIndex + ":" + item.trackId);
        playSource(currentAssetId, item.audioUrl);
    }

    private void acquireWakeLock() {
        releaseWakeLock();
        try {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            if (pm != null) {
                wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "noor:PlaylistMediaWakeLock");
                wakeLock.setReferenceCounted(false);
                wakeLock.acquire(3 * 60 * 60 * 1000L);
            }
        } catch (Exception ignored) {}
        try {
            WifiManager wm = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE);
            if (wm != null) {
                int wifiMode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
                        ? WifiManager.WIFI_MODE_FULL_LOW_LATENCY
                        : WifiManager.WIFI_MODE_FULL_HIGH_PERF;
                wifiLock = wm.createWifiLock(wifiMode, "noor:PlaylistWifiLock");
                wifiLock.setReferenceCounted(false);
                wifiLock.acquire();
            }
        } catch (Exception ignored) {}
    }

    private void releaseWakeLock() {
        try {
            if (wakeLock != null && wakeLock.isHeld()) wakeLock.release();
        } catch (Exception ignored) {}
        wakeLock = null;
        try {
            if (wifiLock != null && wifiLock.isHeld()) wifiLock.release();
        } catch (Exception ignored) {}
        wifiLock = null;
    }

    private void updateMetadata() {
        if (mediaSession == null) return;
        try {
            long dur = (!webKeepAliveMode && player != null && isPrepared && isPlayingState) ? Math.max(0L, player.getDuration()) : 0L;
            MediaMetadata.Builder mb = new MediaMetadata.Builder()
                    .putString(MediaMetadata.METADATA_KEY_TITLE, currentTitle)
                    .putString(MediaMetadata.METADATA_KEY_ARTIST, currentSubtitle)
                    .putString(MediaMetadata.METADATA_KEY_ALBUM, currentAlbum);
            if (dur > 0L) mb.putLong(MediaMetadata.METADATA_KEY_DURATION, dur);
            mediaSession.setMetadata(mb.build());
        } catch (Exception ignored) {}
    }

    private void updateMediaSessionState(int state, long positionMs) {
        if (mediaSession == null) return;
        try {
            long actions = PlaybackState.ACTION_PLAY
                    | PlaybackState.ACTION_PAUSE
                    | PlaybackState.ACTION_PLAY_PAUSE
                    | PlaybackState.ACTION_SKIP_TO_NEXT
                    | PlaybackState.ACTION_SKIP_TO_PREVIOUS
                    | PlaybackState.ACTION_SEEK_TO
                    | PlaybackState.ACTION_STOP;
            PlaybackState ps = new PlaybackState.Builder()
                    .setActions(actions)
                    .setState(state, positionMs, state == PlaybackState.STATE_PLAYING ? currentRate : 0f)
                    .build();
            mediaSession.setPlaybackState(ps);
        } catch (Exception ignored) {}
    }

    private PendingIntent serviceActionIntent(String action, int reqCode) {
        Intent i = new Intent(this, NoorMediaSessionService.class);
        i.setAction(action);
        if (ACTION_STOP.equals(action)) {
            i.putExtra("notifyJs", true);
        }
        return PendingIntent.getService(this, reqCode, i, PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0));
    }

    private void startForegroundWithNotif(boolean playing) {
        int smallIcon = getResources().getIdentifier("ic_stat_noor", "drawable", getPackageName());
        if (smallIcon == 0) smallIcon = getApplicationInfo().icon;

        Intent openApp = new Intent(this, MainActivity.class);
        openApp.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent contentPi = PendingIntent.getActivity(this, 88091, openApp, PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0));

        Notification.Builder nb = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? new Notification.Builder(this, CHANNEL_ID)
                : new Notification.Builder(this);

        //noinspection deprecation
        Notification.Action prevAction = new Notification.Action.Builder(
                android.R.drawable.ic_media_previous, "قبلی", serviceActionIntent(ACTION_PREV, 88092)
        ).build();
        //noinspection deprecation
        Notification.Action toggleAction = new Notification.Action.Builder(
                playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play,
                playing ? "مکث" : "پخش",
                serviceActionIntent(ACTION_TOGGLE, 88093)
        ).build();
        //noinspection deprecation
        Notification.Action nextAction = new Notification.Action.Builder(
                android.R.drawable.ic_media_next, "بعدی", serviceActionIntent(ACTION_NEXT, 88094)
        ).build();
        //noinspection deprecation
        Notification.Action stopAction = new Notification.Action.Builder(
                android.R.drawable.ic_menu_close_clear_cancel, "بستن", serviceActionIntent(ACTION_STOP, 88095)
        ).build();

        Notification.MediaStyle style = new Notification.MediaStyle()
                .setShowActionsInCompactView(0, 1, 2);
        if (mediaSession != null) {
            style.setMediaSession(mediaSession.getSessionToken());
        }

        nb.setSmallIcon(smallIcon)
                .setContentTitle(currentTitle)
                .setContentText(currentSubtitle)
                .setSubText(currentAlbum)
                .setContentIntent(contentPi)
                .setOngoing(playing)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .addAction(prevAction)
                .addAction(toggleAction)
                .addAction(nextAction)
                .addAction(stopAction)
                .setStyle(style);

        Notification notif = nb.build();
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(NOTIF_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            } else {
                startForeground(NOTIF_ID, notif);
            }
        } catch (Exception ignored) {}
    }

    private void createMediaChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(
                    CHANNEL_ID,
                    "پخش پس‌زمینه پلی‌لیست قرآن",
                    NotificationManager.IMPORTANCE_LOW
            );
            ch.setDescription("کنترل پخش پلی‌لیست قرآن و دعا در پس‌زمینه و صفحه قفل");
            ch.setShowBadge(false);
            ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) nm.createNotificationChannel(ch);
        }
    }

    private void emitEvent(String eventName, double currentTimeSec, double durationSec, String assetId, String reason) {
        try {
            Intent ev = new Intent(ACTION_PLAYLIST_EVENT);
            ev.setPackage(getPackageName());
            ev.putExtra("event", eventName);
            ev.putExtra("token", activePlayToken);
            ev.putExtra("currentTime", currentTimeSec);
            ev.putExtra("duration", durationSec);
            if (assetId != null) ev.putExtra("assetId", assetId);
            if (reason != null) ev.putExtra("reason", reason);
            DirectEventListener dl = directEventListener;
            if (dl != null) {
                mainHandler.post(() -> {
                    try { dl.onPlaylistEvent(ev); } catch (Exception ignored) {}
                });
            } else {
                sendBroadcast(ev);
            }
        } catch (Exception ignored) {}
    }

    @Override
    public void onDestroy() {
        if (activeInstance == this) {
            activeInstance = null;
        }
        serviceRunning = false;
        hasActivePlayer = false;
        webKeepAliveMode = false;
        activeTrackGen += 1L;
        cancelNativeGap();
        nativeQueue.clear();
        nativeQueueCursor = 0;
        mainHandler.removeCallbacks(progressTickRunnable);
        mainHandler.removeCallbacks(prepareTimeoutRunnable);
        mainHandler.removeCallbacks(clockCheckRunnable);
        prepareExecutor.shutdownNow();
        unregisterNoisyReceiver();
        releasePlayerOnly();
        releaseExecutor.shutdown();
        abandonMediaAudioFocus();
        releaseWakeLock();
        if (mediaSession != null) {
            try {
                mediaSession.setActive(false);
                mediaSession.release();
            } catch (Exception ignored) {}
            mediaSession = null;
        }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}