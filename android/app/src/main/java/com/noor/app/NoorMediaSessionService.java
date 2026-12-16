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
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import java.io.File;

public class NoorMediaSessionService extends Service {
    public static final String CHANNEL_ID = "noor_playlist_media_v1";
    public static final int NOTIF_ID = 88090;

    public static final String ACTION_PLAY_TRACK = "com.noor.app.MEDIA_PLAY_TRACK";
    public static final String ACTION_PAUSE = "com.noor.app.MEDIA_PAUSE";
    public static final String ACTION_RESUME = "com.noor.app.MEDIA_RESUME";
    public static final String ACTION_TOGGLE = "com.noor.app.MEDIA_TOGGLE";
    public static final String ACTION_NEXT = "com.noor.app.MEDIA_NEXT";
    public static final String ACTION_PREV = "com.noor.app.MEDIA_PREV";
    public static final String ACTION_STOP = "com.noor.app.MEDIA_STOP";
    public static final String ACTION_SET_RATE = "com.noor.app.MEDIA_SET_RATE";
    public static final String ACTION_PLAYLIST_EVENT = "com.noor.app.ACTION_PLAYLIST_EVENT";

    private static volatile boolean serviceRunning = false;

    private MediaPlayer player = null;
    private MediaSession mediaSession = null;
    private AudioManager audioManager = null;
    private AudioFocusRequest focusRequest = null;
    private PowerManager.WakeLock wakeLock = null;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    private String currentTitle = "پلی‌لیست قرآن وقت سحر";
    private String currentSubtitle = "تلاوت قرآن کریم";
    private String currentAlbum = "وقت سحر";
    private String currentFallbackUrl = "";
    private boolean fallbackAttempted = false;
    private float currentRate = 1.0f;
    private boolean isPlayingState = false;
    private boolean isPausedState = false;
    private boolean pausedByTransientFocus = false;
    private boolean noisyRegistered = false;

    private final Runnable progressTickRunnable = new Runnable() {
        @Override
        public void run() {
            if (player != null && isPlayingState && !isPausedState) {
                try {
                    int posMs = Math.max(0, player.getCurrentPosition());
                    int durMs = Math.max(0, player.getDuration());
                    emitEvent("progress", posMs / 1000.0, durMs / 1000.0);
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
        try {
            Intent i = new Intent(ctx, NoorMediaSessionService.class);
            i.setAction(ACTION_PAUSE);
            ctx.startService(i);
        } catch (Exception ignored) {}
    }

    @Override
    public void onCreate() {
        super.onCreate();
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
            public void onPlay() { resumePlayback(); }
            @Override
            public void onPause() { pausePlayback(false); }
            @Override
            public void onSkipToNext() { emitEvent("next", 0, 0); }
            @Override
            public void onSkipToPrevious() { emitEvent("prev", 0, 0); }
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

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) return START_NOT_STICKY;
        String action = intent.getAction();
        if (ACTION_STOP.equals(action)) {
            stopAndRelease(true);
            return START_NOT_STICKY;
        }
        if (ACTION_PAUSE.equals(action)) {
            pausedByTransientFocus = false;
            pausePlayback(false);
            return START_NOT_STICKY;
        }
        if (ACTION_RESUME.equals(action)) {
            resumePlayback();
            return START_NOT_STICKY;
        }
        if (ACTION_TOGGLE.equals(action)) {
            if (isPlayingState && !isPausedState) {
                pausedByTransientFocus = false;
                pausePlayback(false);
            } else {
                resumePlayback();
            }
            return START_NOT_STICKY;
        }
        if (ACTION_NEXT.equals(action)) {
            emitEvent("next", 0, 0);
            return START_NOT_STICKY;
        }
        if (ACTION_PREV.equals(action)) {
            emitEvent("prev", 0, 0);
            return START_NOT_STICKY;
        }
        if (ACTION_SET_RATE.equals(action)) {
            float r = intent.getFloatExtra("playbackRate", 1.0f);
            currentRate = Math.max(0.5f, Math.min(2.5f, r));
            applyPlaybackRate();
            return START_NOT_STICKY;
        }
        if (ACTION_PLAY_TRACK.equals(action)) {
            String t = intent.getStringExtra("title");
            String sub = intent.getStringExtra("subtitle");
            String alb = intent.getStringExtra("album");
            String audioUrl = intent.getStringExtra("audioUrl");
            String assetId = intent.getStringExtra("assetId");
            String fallbackUrl = intent.getStringExtra("fallbackUrl");
            float rate = intent.getFloatExtra("playbackRate", 1.0f);

            if (t != null && !t.isEmpty()) currentTitle = t;
            if (sub != null && !sub.isEmpty()) currentSubtitle = sub;
            if (alb != null && !alb.isEmpty()) currentAlbum = alb;
            currentFallbackUrl = fallbackUrl != null ? fallbackUrl : "";
            fallbackAttempted = false;
            currentRate = Math.max(0.5f, Math.min(2.5f, rate));

            updateMetadata();
            startForegroundWithNotif(true);
            playSource(assetId, audioUrl);
        }
        return START_NOT_STICKY;
    }

    private void playSource(String assetId, String audioUrl) {
        releasePlayerOnly();
        mainHandler.removeCallbacks(progressTickRunnable);
        isPlayingState = true;
        isPausedState = false;
        pausedByTransientFocus = false;
        emitEvent("buffering", 0, 0);

        if (!requestMediaAudioFocus()) {
            pausePlayback(false);
            return;
        }
        acquireWakeLock();

        try {
            MediaPlayer mp = new MediaPlayer();
            player = mp;
            mp.setAudioAttributes(new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build());

            boolean isAsync = false;
            boolean sourceLoaded = false;

            if (assetId != null && !assetId.isEmpty()) {
                String safeId = assetId.replaceAll("[^a-zA-Z0-9_-]", "");
                File cached = new File(new File(getFilesDir(), "adhans"), safeId + ".mp3");
                if (cached.exists() && cached.length() > 16384L) {
                    mp.setDataSource(cached.getAbsolutePath());
                    sourceLoaded = true;
                } else {
                    try {
                        AssetFileDescriptor afd = getAssets().openFd("public/adhans/" + safeId + ".mp3");
                        mp.setDataSource(afd.getFileDescriptor(), afd.getStartOffset(), afd.getLength());
                        afd.close();
                        sourceLoaded = true;
                    } catch (Exception ignored) {}
                }
            }

            if (!sourceLoaded && audioUrl != null && !audioUrl.isEmpty()) {
                if (audioUrl.startsWith("/adhans/") || audioUrl.startsWith("adhans/")) {
                    String clean = audioUrl.startsWith("/") ? audioUrl.substring(1) : audioUrl;
                    AssetFileDescriptor afd = getAssets().openFd("public/" + clean);
                    mp.setDataSource(afd.getFileDescriptor(), afd.getStartOffset(), afd.getLength());
                    afd.close();
                    sourceLoaded = true;
                } else if (audioUrl.startsWith("file://")) {
                    mp.setDataSource(audioUrl.substring(7));
                    sourceLoaded = true;
                } else if (audioUrl.startsWith("http")) {
                    mp.setDataSource(audioUrl);
                    isAsync = true;
                    sourceLoaded = true;
                }
            }

            if (!sourceLoaded) {
                emitEvent("error", 0, 0);
                return;
            }

            mp.setOnCompletionListener(p -> {
                mainHandler.removeCallbacks(progressTickRunnable);
                emitEvent("ended", 0, 0);
            });

            mp.setOnErrorListener((p, what, extra) -> {
                if (!fallbackAttempted && currentFallbackUrl != null && currentFallbackUrl.startsWith("http")) {
                    fallbackAttempted = true;
                    playSource(null, currentFallbackUrl);
                    return true;
                }
                emitEvent("error", 0, 0);
                return true;
            });

            mp.setOnPreparedListener(p -> {
                if (player != mp) return;
                applyPlaybackRate();
                mp.start();
                isPlayingState = true;
                isPausedState = false;
                double durSec = Math.max(0, mp.getDuration()) / 1000.0;
                updateMetadata();
                updateMediaSessionState(PlaybackState.STATE_PLAYING, 0);
                startForegroundWithNotif(true);
                emitEvent("playing", 0, durSec);
                mainHandler.removeCallbacks(progressTickRunnable);
                mainHandler.postDelayed(progressTickRunnable, 1000L);
            });

            if (isAsync) {
                mp.prepareAsync();
            } else {
                mp.prepare();
                applyPlaybackRate();
                mp.start();
                isPlayingState = true;
                isPausedState = false;
                double durSec = Math.max(0, mp.getDuration()) / 1000.0;
                updateMetadata();
                updateMediaSessionState(PlaybackState.STATE_PLAYING, 0);
                startForegroundWithNotif(true);
                emitEvent("playing", 0, durSec);
                mainHandler.removeCallbacks(progressTickRunnable);
                mainHandler.postDelayed(progressTickRunnable, 1000L);
            }
        } catch (Exception e) {
            if (!fallbackAttempted && currentFallbackUrl != null && currentFallbackUrl.startsWith("http")) {
                fallbackAttempted = true;
                playSource(null, currentFallbackUrl);
            } else {
                emitEvent("error", 0, 0);
            }
        }
    }

    private void applyPlaybackRate() {
        if (player == null) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            try {
                PlaybackParams params = player.getPlaybackParams();
                params.setSpeed(currentRate);
                player.setPlaybackParams(params);
            } catch (Exception ignored) {}
        }
    }

    private void pausePlayback(boolean silent) {
        mainHandler.removeCallbacks(progressTickRunnable);
        if (player != null) {
            try {
                if (player.isPlaying()) player.pause();
            } catch (Exception ignored) {}
        }
        isPausedState = true;
        int posMs = 0;
        int durMs = 0;
        if (player != null) {
            try {
                posMs = Math.max(0, player.getCurrentPosition());
                durMs = Math.max(0, player.getDuration());
            } catch (Exception ignored) {}
        }
        updateMediaSessionState(PlaybackState.STATE_PAUSED, posMs);
        startForegroundWithNotif(false);
        releaseWakeLock();
        if (!silent) emitEvent("paused", posMs / 1000.0, durMs / 1000.0);
    }

    private void resumePlayback() {
        if (player == null) return;
        if (!requestMediaAudioFocus()) return;
        acquireWakeLock();
        try {
            applyPlaybackRate();
            player.start();
            isPlayingState = true;
            isPausedState = false;
            int posMs = Math.max(0, player.getCurrentPosition());
            int durMs = Math.max(0, player.getDuration());
            updateMediaSessionState(PlaybackState.STATE_PLAYING, posMs);
            startForegroundWithNotif(true);
            emitEvent("playing", posMs / 1000.0, durMs / 1000.0);
            mainHandler.removeCallbacks(progressTickRunnable);
            mainHandler.postDelayed(progressTickRunnable, 1000L);
        } catch (Exception ignored) {}
    }

    private void stopAndRelease(boolean notifyJs) {
        mainHandler.removeCallbacks(progressTickRunnable);
        isPlayingState = false;
        isPausedState = false;
        pausedByTransientFocus = false;
        releasePlayerOnly();
        abandonMediaAudioFocus();
        releaseWakeLock();
        updateMediaSessionState(PlaybackState.STATE_STOPPED, 0);
        if (notifyJs) emitEvent("stopped", 0, 0);
        try {
            stopForeground(Service.STOP_FOREGROUND_REMOVE);
        } catch (Exception ignored) {}
        stopSelf();
    }

    private void releasePlayerOnly() {
        if (player != null) {
            try {
                if (player.isPlaying()) player.stop();
            } catch (Exception ignored) {}
            try {
                player.reset();
                player.release();
            } catch (Exception ignored) {}
            player = null;
        }
    }

    private boolean requestMediaAudioFocus() {
        if (audioManager == null) return true;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                AudioAttributes attrs = new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                        .build();
                focusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                        .setAudioAttributes(attrs)
                        .setAcceptsDelayedFocusGain(true)
                        .setOnAudioFocusChangeListener(focusListener)
                        .build();
                return audioManager.requestAudioFocus(focusRequest) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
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

    private void acquireWakeLock() {
        releaseWakeLock();
        try {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            if (pm != null) {
                wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "noor:PlaylistMediaWakeLock");
                wakeLock.acquire(60 * 60 * 1000L);
            }
        } catch (Exception ignored) {}
    }

    private void releaseWakeLock() {
        try {
            if (wakeLock != null && wakeLock.isHeld()) wakeLock.release();
        } catch (Exception ignored) {}
        wakeLock = null;
    }

    private void updateMetadata() {
        if (mediaSession == null) return;
        try {
            long dur = (player != null && isPlayingState) ? Math.max(0L, player.getDuration()) : 0L;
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

    private void emitEvent(String eventName, double currentTimeSec, double durationSec) {
        try {
            Intent ev = new Intent(ACTION_PLAYLIST_EVENT);
            ev.setPackage(getPackageName());
            ev.putExtra("event", eventName);
            ev.putExtra("currentTime", currentTimeSec);
            ev.putExtra("duration", durationSec);
            sendBroadcast(ev);
        } catch (Exception ignored) {}
    }

    @Override
    public void onDestroy() {
        serviceRunning = false;
        mainHandler.removeCallbacks(progressTickRunnable);
        unregisterNoisyReceiver();
        releasePlayerOnly();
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