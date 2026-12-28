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
import android.media.MediaPlayer;
import android.media.PlaybackParams;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.os.VibrationEffect;
import android.os.Vibrator;
import androidx.core.app.NotificationCompat;
import java.io.File;

public class AdhanForegroundService extends Service {
    public static final String CHANNEL_ID = "noor_fullscreen_alarm_v8";
    public static final String ACTION_STOP = "com.noor.app.ACTION_STOP_ADHAN";
    private static final int NOTIF_ID = 88001;

    private static final Object PLAYER_LOCK = new Object();
    private static MediaPlayer activePlayer = null;
    private static final Handler stopHandler = new Handler(Looper.getMainLooper());
    private static Runnable stopRunnable = null;
    private boolean activeFadeOutEnabled = true;
    private PowerManager.WakeLock wakeLock;
    private BroadcastReceiver hardwareStopReceiver = null;
    private static volatile boolean explicitStopRequested = false;
    private long alarmStartElapsedMs = 0L;
    private int currentAlarmId = -1;
    private String currentAlarmTitle = "";
    private String currentAlarmBody = "";
    private String currentSoundType = "adhan";
    private long alarmArrivalEpochMs = 0L;
    private boolean arrivalReceiptPosted = false;
    private AudioManager audioManager = null;
    private AudioFocusRequest audioFocusRequest = null;

    public static void markExplicitUserStop() {
        explicitStopRequested = true;
    }

    private boolean isPrayerAdhanAlarm() {
        return "adhan".equals(currentSoundType) || "short_10s".equals(currentSoundType);
    }

    private void maybePostStickyArrivalReceipt() {
        // Post Lock-Screen prayer arrival receipt for EVERY prayer (Fajr, Dhuhr, Asr, Maghrib, Isha)
        // whether the Adhan finished naturally OR was manually stopped by the user.
        if (!arrivalReceiptPosted && isPrayerAdhanAlarm() && alarmArrivalEpochMs > 0L) {
            arrivalReceiptPosted = true;
            AdhanAlarmReceiver.postStickyPrayerArrivalReceipt(
                    this,
                    currentAlarmId,
                    currentAlarmTitle,
                    currentAlarmBody,
                    alarmArrivalEpochMs
            );
        }
    }
    private boolean isPhoneCallActive() {
        try {
            if (audioManager == null) {
                audioManager = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
            }
            if (audioManager == null) return false;
            int mode = audioManager.getMode();
            return mode == AudioManager.MODE_RINGTONE
                    || mode == AudioManager.MODE_IN_CALL
                    || mode == AudioManager.MODE_IN_COMMUNICATION;
        } catch (Exception ignored) {
            return false;
        }
    }

    private final AudioManager.OnAudioFocusChangeListener audioFocusChangeListener = focusChange -> {
        if (focusChange == AudioManager.AUDIOFOCUS_LOSS) {
            long elapsed = SystemClock.elapsedRealtime() - alarmStartElapsedMs;
            if (elapsed >= 2000L || isPhoneCallActive()) {
                stopAlarmAndCloseUi();
            }
        } else if (focusChange == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) {
            // پیامک یا نوتیفیکیشن معمولی نباید اذان را وسط کار قطع کند؛ فقط تماس تلفنی واقعی متوقفش می‌کند
            if (isPhoneCallActive()) {
                stopAlarmAndCloseUi();
            }
        }
    };

    public static void killActivePlayer(Context ctx) {
        synchronized (PLAYER_LOCK) {
            stopHandler.removeCallbacksAndMessages(null);
            stopRunnable = null;
            if (activePlayer != null) {
                try {
                    if (activePlayer.isPlaying()) {
                        activePlayer.stop();
                    }
                } catch (Exception ignored) {}
                try {
                    activePlayer.reset();
                    activePlayer.release();
                } catch (Exception ignored) {}
                activePlayer = null;
            }
            if (ctx != null) {
                try {
                    Vibrator vib = (Vibrator) ctx.getSystemService(Context.VIBRATOR_SERVICE);
                    if (vib != null) vib.cancel();
                } catch (Exception ignored) {}
                try {
                    NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
                    if (nm != null) nm.cancel(NOTIF_ID);
                } catch (Exception ignored) {}
            }
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        createAlarmChannel();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && "ACTION_RESTORE_ALARMS".equals(intent.getAction())) {
            NoorAlarmPlugin.restorePersistedAlarms(this);
            stopSelf();
            return START_NOT_STICKY;
        }

        if (intent != null && (ACTION_STOP.equals(intent.getAction()) || AdhanAlarmReceiver.ACTION_STOP.equals(intent.getAction()))) {
            explicitStopRequested = true;
            stopAlarmAndCloseUi();
            return START_NOT_STICKY;
        }

        killActivePlayer(this);

        String title = intent != null && intent.getStringExtra("title") != null
                ? intent.getStringExtra("title")
                : NoorNativeStrings.defaultAlarmTitle(this);
        String body = intent != null && intent.getStringExtra("body") != null
                ? intent.getStringExtra("body")
                : NoorNativeStrings.defaultAlarmBody(this);
        String soundType = intent != null && intent.getStringExtra("soundType") != null
                ? intent.getStringExtra("soundType")
                : "adhan";
        String adhanId = intent != null && intent.getStringExtra("adhanId") != null
                ? intent.getStringExtra("adhanId")
                : "ahlolbait_21";
        int durationSeconds = intent != null ? intent.getIntExtra("durationSeconds", 0) : 0;
        boolean savedFadePref = true;
        try {
            savedFadePref = NoorAlarmPlugin.getReadablePrefs(this, "noor_widget_prefs").getBoolean("adhan_fadeout_enabled", true);
        } catch (Exception ignored) {}
        activeFadeOutEnabled = (intent != null && intent.hasExtra("fadeOutEnabled"))
                ? intent.getBooleanExtra("fadeOutEnabled", savedFadePref)
                : savedFadePref;
        float playbackRate = intent != null ? intent.getFloatExtra("playbackRate", 1.0f) : 1.0f;
        int volumePercent = intent != null ? intent.getIntExtra("volumePercent", 100) : 100;
        String audioUrl = intent != null ? intent.getStringExtra("audioUrl") : "";
        explicitStopRequested = false;
        currentAlarmId = intent != null ? intent.getIntExtra("alarmId", -1) : -1;
        currentAlarmTitle = title;
        currentAlarmBody = body;
        currentSoundType = soundType;
        alarmArrivalEpochMs = System.currentTimeMillis();
        arrivalReceiptPosted = false;
        if ("adhan".equals(soundType) || "short_10s".equals(soundType)) {
            try {
                NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm != null) nm.cancel(AdhanAlarmReceiver.STICKY_ARRIVAL_RECEIPT_NOTIF_ID);
            } catch (Exception ignored) {}
        }

        boolean isLongSurah = "surah_chant".equals(soundType) || adhanId.startsWith("full_surah_");
        // فقط PARTIAL_WAKE_LOCK می‌گیریم تا پیش از ثبت FullScreenIntent نمایشگر روشن نشود و اندروید ۱۵ صفحه آلارم را بالا بیاورد
        acquireCpuWakeLock(isLongSurah);

        Intent fullScreenIntent = new Intent(this, AdhanAlarmActivity.class);
        fullScreenIntent.putExtra("title", title);
        fullScreenIntent.putExtra("body", body);
        fullScreenIntent.putExtra("soundType", soundType);
        fullScreenIntent.putExtra("adhanId", adhanId);
        fullScreenIntent.putExtra("playbackRate", playbackRate);
        fullScreenIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent fullScreenPi = PendingIntent.getActivity(
                this, 201, fullScreenIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        // استفاده از Broadcast برای دکمه توقف نوتیفیکیشن (۱۰۰٪ پایدار در اندروید ۱۴، ۱۵ و ۱۶)
        Intent stopIntent = new Intent(this, AdhanAlarmReceiver.class);
        stopIntent.setAction(AdhanAlarmReceiver.ACTION_STOP);
        PendingIntent stopPi = PendingIntent.getBroadcast(
                this, 202, stopIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Notification notification = new NotificationCompat.Builder(this, CHANNEL_ID)
                .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(body + "\n" + NoorNativeStrings.notifQuickStopHint(this)))
                .setPriority(NotificationCompat.PRIORITY_MAX)
                .setCategory(NotificationCompat.CATEGORY_ALARM)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setOngoing(true)
                .setAutoCancel(false)
                .setFullScreenIntent(fullScreenPi, true)
                .setContentIntent(fullScreenPi)
                .setDeleteIntent(stopPi)
                .addAction(android.R.drawable.ic_media_pause, NoorNativeStrings.notifStopAction(this), stopPi)
                .build();

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(NOTIF_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            } else {
                startForeground(NOTIF_ID, notification);
            }
        } catch (Exception e) {
            try {
                NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm != null) nm.notify(NOTIF_ID, notification);
            } catch (Exception ignored) {}
        }

        if ("silent".equals(soundType) || "notification_only".equals(soundType) || volumePercent <= 0) {
            triggerShortVibration();
            try {
                Notification alertNotif = new NotificationCompat.Builder(this, CHANNEL_ID)
                        .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                        .setContentTitle(title)
                        .setContentText(body)
                        .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
                        .setPriority(NotificationCompat.PRIORITY_MAX)
                        .setCategory(NotificationCompat.CATEGORY_REMINDER)
                        .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                        .setAutoCancel(true)
                        .setContentIntent(fullScreenPi)
                        .build();
                NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm != null) nm.notify(NOTIF_ID + 1, alertNotif);
            } catch (Exception ignored) {}
            releaseWakeLocks();
            stopForeground(Service.STOP_FOREGROUND_REMOVE);
            stopSelf();
            return START_NOT_STICKY;
        }

        // در اندروید ۹ و پایین‌تر باز کردن مستقیم اکتیویتی؛ در اندروید ۱۰ تا ۱۶ خود FullScreenIntent پس از startForeground آن را باز می‌کند
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            try {
                startActivity(fullScreenIntent);
            } catch (Exception ignored) {}
        }

        alarmStartElapsedMs = SystemClock.elapsedRealtime();
        registerHardwareStopReceiver(isLongSurah);
        triggerShortVibration();
        NoorAlarmPlugin.recordAlarmExecutionEvent(this, -1, title, "playback_started");
        startAudioPlayback(soundType, adhanId, audioUrl, durationSeconds, volumePercent, playbackRate);

        return START_NOT_STICKY;
    }

    // جلوگیری از قطع زودهنگام اذان هنگام خاموش شدن خودکار صفحه قفل (10-15s) یا تغییر ولوم صدا
    // توقف اذان فقط از طریق دکمه توقف صفحه آلارم یا دکمه توقف نوتیفیکیشن انجام می‌شود
    private void registerHardwareStopReceiver(final boolean isLongSurah) {
        unregisterHardwareStopReceiver();
    }

    private void unregisterHardwareStopReceiver() {
        if (hardwareStopReceiver != null) {
            try {
                unregisterReceiver(hardwareStopReceiver);
            } catch (Exception ignored) {}
            hardwareStopReceiver = null;
        }
    }

    private int resolveEffectiveAudioUsage() {
        try {
            if (audioManager == null) {
                audioManager = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
            }
            if (audioManager != null) {
                int alarmVol = audioManager.getStreamVolume(AudioManager.STREAM_ALARM);
                int mediaVol = audioManager.getStreamVolume(AudioManager.STREAM_MUSIC);
                // اگر ولوم زنگ ساعت (Alarm) روی صفر باشد اما ولوم رسانه باز باشد، برای جلوگیری از اذان بی‌صدا روی کانال رسانه پخش می‌شود
                if (alarmVol <= 0 && mediaVol > 0) {
                    return AudioAttributes.USAGE_MEDIA;
                }
            }
        } catch (Exception ignored) {}
        return AudioAttributes.USAGE_ALARM;
    }

    private AudioAttributes buildEffectiveAlarmAudioAttributes() {
        return new AudioAttributes.Builder()
                .setUsage(resolveEffectiveAudioUsage())
                .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                .build();
    }

    private void startAudioPlayback(
            String soundType,
            String adhanId,
            String audioUrl,
            int durationSeconds,
            int volumePercent,
            float playbackRate
    ) {
        if ("silent".equals(soundType) || volumePercent <= 0) {
            return;
        }
        if (adhanId == null || adhanId.trim().isEmpty()) {
            adhanId = "ahlolbait_21";
        }
        adhanId = adhanId
                .replace("/adhans/", "")
                .replace("public/adhans/", "")
                .replace(".mp3", "")
                .replace(".ogg", "")
                .trim();

        String bundledShortFallbackAsset = null;
        String defaultFullRemoteUrl = null;
        if (adhanId.equals("salawat_zarrab_esfahani") || adhanId.equals("zarrab_esfahani") || adhanId.equals("zarrab")) adhanId = "post_zarrab_esfahani";
        else if (adhanId.equals("post_surah_waqiah") || adhanId.equals("surah_waqiah") || adhanId.equals("waqiah") || adhanId.equals("post_waqiah") || adhanId.equals("full_surah_056")) {
            adhanId = "full_surah_056";
            bundledShortFallbackAsset = "public/adhans/post_waqiah.mp3";
            defaultFullRemoteUrl = "https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy/56.mp3";
        } else if (adhanId.equals("post_surah_yasin") || adhanId.equals("surah_yasin") || adhanId.equals("yasin") || adhanId.equals("post_yasin") || adhanId.equals("full_surah_036")) {
            adhanId = "full_surah_036";
            bundledShortFallbackAsset = "public/adhans/post_yasin.mp3";
            defaultFullRemoteUrl = "https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy/36.mp3";
        } else if (adhanId.equals("post_surah_mulk") || adhanId.equals("surah_mulk") || adhanId.equals("mulk") || adhanId.equals("post_mulk") || adhanId.equals("full_surah_067")) {
            adhanId = "full_surah_067";
            bundledShortFallbackAsset = "public/adhans/post_mulk.mp3";
            defaultFullRemoteUrl = "https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy/67.mp3";
        } else if (adhanId.equals("post_surah_dhariyat") || adhanId.equals("surah_dhariyat") || adhanId.equals("dhariyat") || adhanId.equals("post_dhariyat") || adhanId.equals("full_surah_051")) {
            adhanId = "full_surah_051";
            bundledShortFallbackAsset = "public/adhans/post_dhariyat.mp3";
            defaultFullRemoteUrl = "https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy/51.mp3";
        } else if (adhanId.equals("post_surah_rahman") || adhanId.equals("surah_rahman") || adhanId.equals("rahman") || adhanId.equals("post_rahman") || adhanId.equals("full_surah_055")) {
            adhanId = "full_surah_055";
            bundledShortFallbackAsset = "public/adhans/post_rahman.mp3";
            defaultFullRemoteUrl = "https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy/55.mp3";
        } else if (adhanId.equals("post_surah_saffat") || adhanId.equals("surah_saffat") || adhanId.equals("saffat")) adhanId = "post_saffat";
        else if (adhanId.equals("post_ayat_kursi") || adhanId.equals("ayatul_kursi") || adhanId.equals("kursi")) adhanId = "post_kursi";
        else if (adhanId.equals("post_dhuhr_bahjat_rizq") || adhanId.equals("dua_after_adhan") || adhanId.equals("furqan")) adhanId = "post_furqan";
        else if (adhanId.equals("post_all_tasbihat_zahra") || adhanId.equals("tasbihat_pre") || adhanId.equals("tasbihat")) adhanId = "chant_tasbihat";
        else if (adhanId.equals("post_fajr_ya_fatima") || adhanId.equals("salawat_reza") || adhanId.equals("salawat")) adhanId = "chant_salawat";
        else if (adhanId.equals("post_asr_istighfar_qadi") || adhanId.equals("istighfar_pre") || adhanId.equals("istighfar")) adhanId = "chant_istighfar";
        else if (adhanId.equals("munajat_sahar") || adhanId.equals("aqim")) adhanId = "chant_aqim";
        else if (adhanId.equals("rabbana_shajarian") || adhanId.equals("rabbana") || adhanId.equals("chant_fatiha") || adhanId.equals("rabbanaghfir")) adhanId = "rabbana";
        else if (adhanId.equals("nadali_alifani") || adhanId.equals("nadali") || adhanId.equals("nad_ali")) adhanId = "nadali_alifani";

        if ((audioUrl == null || !audioUrl.trim().startsWith("http")) && defaultFullRemoteUrl != null) {
            audioUrl = defaultFullRemoteUrl;
        }
        final String finalBundledShortFallback = bundledShortFallbackAsset;

        boolean isPreOrPostChantOrSurah =
                adhanId.startsWith("full_surah_") ||
                adhanId.startsWith("post_") ||
                adhanId.startsWith("chant_") ||
                adhanId.startsWith("surah_") ||
                adhanId.startsWith("dua_") ||
                "surah_chant".equals(soundType);

        synchronized (PLAYER_LOCK) {
            try {
                MediaPlayer mp = new MediaPlayer();
                activePlayer = mp;
                mp.setWakeMode(getApplicationContext(), PowerManager.PARTIAL_WAKE_LOCK);
                mp.setAudioAttributes(buildEffectiveAlarmAudioAttributes());

                boolean loaded = false;
                if (NoorAlarmPlugin.isUserStorageUnlocked(this)) {
                    try {
                        File downloadedDir = new File(getFilesDir(), "adhans");
                        File[] localCandidates = new File[] {
                                new File(downloadedDir, adhanId + ".mp3"),
                                new File(downloadedDir, adhanId + ".ogg"),
                                new File(downloadedDir, adhanId + ".m4a")
                        };
                        for (File localFile : localCandidates) {
                            if (localFile.exists() && localFile.length() > 1024) {
                                try {
                                    mp.setDataSource(localFile.getAbsolutePath());
                                    loaded = true;
                                    break;
                                } catch (Exception corrupt) {
                                    try { mp.reset(); } catch (Exception ignored) {}
                                    try {
                                        mp.setAudioAttributes(buildEffectiveAlarmAudioAttributes());
                                    } catch (Exception ignored) {}
                                    //noinspection ResultOfMethodCallIgnored
                                    localFile.delete();
                                }
                            }
                        }
                    } catch (Exception ignored) {}
                }

                if (!loaded) {
                    String mappedAssetPath = null;
                    if ("post_zarrab_esfahani".equals(adhanId)) mappedAssetPath = "public/adhans/post_zarrab_esfahani.mp3";
                    if ("dua_rajab_mousavi".equals(adhanId)) mappedAssetPath = "public/adhans/dua_rajab_mousavi.mp3";
                    if ("dua_shaban_salawat".equals(adhanId)) mappedAssetPath = "public/adhans/dua_shaban_salawat.mp3";
                    if ("ahlolbait_30".equals(adhanId)) mappedAssetPath = "public/adhans/ahlolbait_30.mp3";
                    if ("moazenzadeh_ardabili".equals(adhanId)) mappedAssetPath = "public/adhans/ahlolbait_01.mp3";
                    if ("ahlolbait_2".equals(adhanId)) mappedAssetPath = "public/adhans/ahlolbait_02.mp3";
                    if ("ahlolbait_3".equals(adhanId)) mappedAssetPath = "public/adhans/ahlolbait_03.mp3";
                    if ("ahlolbait_4".equals(adhanId)) mappedAssetPath = "public/adhans/ahlolbait_04.mp3";
                    if ("ahlolbait_5".equals(adhanId)) mappedAssetPath = "public/adhans/ahlolbait_05.mp3";
                    if ("ahlolbait_6".equals(adhanId)) mappedAssetPath = "public/adhans/ahlolbait_06.mp3";
                    if ("ahlolbait_7".equals(adhanId)) mappedAssetPath = "public/adhans/ahlolbait_07.mp3";
                    if ("ahlolbait_24".equals(adhanId)) mappedAssetPath = "public/adhans/ahlolbait_24.mp3";
                    if ("ahlolbait_31".equals(adhanId)) mappedAssetPath = "public/adhans/ahlolbait_31.mp3";
                    if ("mahur_saeed".equals(adhanId)) mappedAssetPath = "public/adhans/ahlolbait_01.mp3";
                    if (mappedAssetPath == null && adhanId.startsWith("ahlolbait_")) {
                        String numPart = adhanId.replace("ahlolbait_", "").trim();
                        if (numPart.length() == 1) mappedAssetPath = "public/adhans/ahlolbait_0" + numPart + ".mp3";
                    }

                    String directAssetPath = null;
                    if (audioUrl != null && !audioUrl.trim().isEmpty()) {
                        String cleanUrl = audioUrl.trim();
                        if (cleanUrl.startsWith("/")) cleanUrl = cleanUrl.substring(1);
                        if (!cleanUrl.startsWith("http://") && !cleanUrl.startsWith("https://")) {
                            directAssetPath = cleanUrl.startsWith("public/") ? cleanUrl : ("public/" + cleanUrl);
                        }
                    }

                    String[] candidates = new String[] {
                            directAssetPath != null ? directAssetPath : "",
                            mappedAssetPath != null ? mappedAssetPath : "",
                            "public/adhans/" + adhanId + ".mp3",
                            "public/adhans/" + adhanId + ".ogg"
                    };

                    for (String assetPath : candidates) {
                        if (assetPath == null || assetPath.isEmpty()) continue;
                        try {
                            AssetFileDescriptor afd = getAssets().openFd(assetPath);
                            mp.setDataSource(afd.getFileDescriptor(), afd.getStartOffset(), afd.getLength());
                            afd.close();
                            loaded = true;
                            break;
                        } catch (Exception ignored) {}
                    }
                }

                boolean usingRemoteStream = false;
                if (!loaded && audioUrl != null && (audioUrl.startsWith("http://") || audioUrl.startsWith("https://"))) {
                    try {
                        String remoteUrl = audioUrl.trim();
                        if (remoteUrl.contains("shafaqna.com")) {
                            java.util.Map<String, String> reqHeaders = new java.util.HashMap<>();
                            reqHeaders.put("Referer", "https://fa.shafaqna.com/");
                            reqHeaders.put("User-Agent", "Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36");
                            mp.setDataSource(this, Uri.parse(remoteUrl), reqHeaders);
                        } else {
                            mp.setDataSource(remoteUrl);
                        }
                        loaded = true;
                        usingRemoteStream = true;
                        cacheRemoteAudioInBackground(adhanId, remoteUrl);
                    } catch (Exception ignored) {}
                }

                if (!loaded) {
                    String emergencyAsset = isPreOrPostChantOrSurah
                            ? "public/adhans/rabbana.mp3"
                            : "public/adhans/ahlolbait_01.mp3";
                    try {
                        AssetFileDescriptor afd = getAssets().openFd(emergencyAsset);
                        mp.setDataSource(afd.getFileDescriptor(), afd.getStartOffset(), afd.getLength());
                        afd.close();
                        loaded = true;
                    } catch (Exception ignored) {}
                }

                if (!loaded) {
                    int rawId = getResources().getIdentifier("adhan_mahur", "raw", getPackageName());
                    if (rawId != 0) {
                        AssetFileDescriptor afd = getResources().openRawResourceFd(rawId);
                        mp.setDataSource(afd.getFileDescriptor(), afd.getStartOffset(), afd.getLength());
                        afd.close();
                        loaded = true;
                    }
                }

                if (!loaded) {
                    Uri fallbackUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
                    mp.setDataSource(this, fallbackUri);
                }

                float vol = Math.max(0.05f, Math.min(1.0f, volumePercent / 100.0f));
                mp.setVolume(vol, vol);
                mp.setLooping(false);
                mp.setOnCompletionListener(player -> stopAlarmAndCloseUi());

                final float safeRate = isPreOrPostChantOrSurah ? playbackRate : 1.0f;
                final float safeVol = vol;
                final int targetDurationSec = durationSeconds;
                final Runnable applyRateAndStart = () -> {
                    synchronized (PLAYER_LOCK) {
                        if (activePlayer != mp) {
                            try { mp.release(); } catch (Exception ignored) {}
                            return;
                        }
                        try {
                            mp.start();
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && safeRate >= 0.5f && safeRate <= 3.0f && Math.abs(safeRate - 1.0f) > 0.04f) {
                                PlaybackParams params = mp.getPlaybackParams();
                                params.setSpeed(safeRate);
                                params.setPitch(1.0f);
                                mp.setPlaybackParams(params);
                            }
                            if (!isPreOrPostChantOrSurah && targetDurationSec > 0) {
                                final long totalMs = targetDurationSec * 1000L;
                                final long fadeMs = (activeFadeOutEnabled && totalMs >= 6000L) ? 2000L : 0L;
                                if (fadeMs > 0L) {
                                    final int steps = 10;
                                    final long stepDelay = fadeMs / steps;
                                    final int[] stepIdx = new int[]{0};
                                    final Runnable fadeTick = new Runnable() {
                                        @Override
                                        public void run() {
                                            synchronized (PLAYER_LOCK) {
                                                if (activePlayer != mp) return;
                                                stepIdx[0]++;
                                                float ratio = Math.max(0.02f, 1.0f - (stepIdx[0] / (float) steps));
                                                try {
                                                    float v = safeVol * ratio;
                                                    mp.setVolume(v, v);
                                                } catch (Exception ignored) {}
                                                if (stepIdx[0] < steps) {
                                                    stopHandler.postDelayed(this, stepDelay);
                                                }
                                            }
                                        }
                                    };
                                    stopHandler.postDelayed(fadeTick, totalMs - fadeMs);
                                }
                                stopRunnable = () -> stopAlarmAndCloseUi();
                                stopHandler.postDelayed(stopRunnable, totalMs);
                            }
                        } catch (Exception ignored) {}
                    }
                };

                final String offlineEmergencyAsset = finalBundledShortFallback != null
                        ? finalBundledShortFallback
                        : (isPreOrPostChantOrSurah
                                ? "public/adhans/rabbana.mp3"
                                : "public/adhans/ahlolbait_01.mp3");

                if (usingRemoteStream) {
                    final boolean[] streamHandled = new boolean[]{false};
                    final Runnable fallbackToOfflineAsset = () -> {
                        synchronized (PLAYER_LOCK) {
                            if (activePlayer != mp || streamHandled[0]) return;
                            streamHandled[0] = true;
                            try {
                                mp.reset();
                                mp.setAudioAttributes(buildEffectiveAlarmAudioAttributes());
                                mp.setVolume(safeVol, safeVol);
                                mp.setLooping(false);
                                mp.setOnCompletionListener(player -> stopAlarmAndCloseUi());
                                AssetFileDescriptor afd = getAssets().openFd(offlineEmergencyAsset);
                                mp.setDataSource(afd.getFileDescriptor(), afd.getStartOffset(), afd.getLength());
                                afd.close();
                                mp.prepare();
                                applyRateAndStart.run();
                            } catch (Exception ignored) {
                                stopAlarmAndCloseUi();
                            }
                        }
                    };

                    mp.setOnPreparedListener(player -> {
                        synchronized (PLAYER_LOCK) {
                            if (activePlayer != mp || streamHandled[0]) return;
                            streamHandled[0] = true;
                        }
                        applyRateAndStart.run();
                    });
                    mp.setOnErrorListener((player, what, extra) -> {
                        fallbackToOfflineAsset.run();
                        return true;
                    });
                    NoorMediaSessionService.pauseIfPlaying(this);
        requestAlarmAudioFocus();
                    // نگهبان ۱۰ ثانیه‌ای: اگر اینترنت ضعیف یا قطع بود، آلارم بی‌صدا نماند
                    stopHandler.postDelayed(fallbackToOfflineAsset, 10000L);
                    mp.prepareAsync();
                } else {
                    NoorMediaSessionService.pauseIfPlaying(this);
        requestAlarmAudioFocus();
                    mp.prepare();
                    applyRateAndStart.run();
                }

                // Duration cutoff & fade-out are armed strictly inside applyRateAndStart upon real mp.start()
            } catch (Exception e) {
                stopAlarmAndCloseUi();
            }
        }
    }

    private void cacheRemoteAudioInBackground(final String assetId, final String remoteUrl) {
        if (assetId == null || remoteUrl == null) return;
        final String safeId = assetId.replaceAll("[^a-zA-Z0-9_-]", "");
        if (safeId.isEmpty() || !remoteUrl.startsWith("http")) return;
        if (!NoorAlarmPlugin.isUserStorageUnlocked(this)) return;
        final File downloadedDir;
        try {
            downloadedDir = new File(getFilesDir(), "adhans");
        } catch (Exception ignored) {
            return;
        }
        final File targetFile = new File(downloadedDir, safeId + ".mp3");
        if (targetFile.exists() && targetFile.length() > 16384L) return;

        Thread t = new Thread(() -> {
            java.net.HttpURLConnection conn = null;
            File tmpFile = null;
            try {
                if (!downloadedDir.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    downloadedDir.mkdirs();
                }
                tmpFile = new File(downloadedDir, safeId + ".mp3.dl");
                conn = (java.net.HttpURLConnection) new java.net.URL(remoteUrl).openConnection();
                conn.setInstanceFollowRedirects(true);
                conn.setConnectTimeout(10000);
                conn.setReadTimeout(45000);
                conn.setRequestProperty("User-Agent", "Mozilla/5.0");
                int code = conn.getResponseCode();
                if (code >= 200 && code < 300) {
                    long total = 0L;
                    try (java.io.InputStream in = conn.getInputStream();
                         java.io.FileOutputStream out = new java.io.FileOutputStream(tmpFile)) {
                        byte[] buf = new byte[16384];
                        int n;
                        while ((n = in.read(buf)) > 0) {
                            out.write(buf, 0, n);
                            total += n;
                        }
                        out.flush();
                    }
                    if (total > 16384L) {
                        if (targetFile.exists()) {
                            //noinspection ResultOfMethodCallIgnored
                            targetFile.delete();
                        }
                        //noinspection ResultOfMethodCallIgnored
                        tmpFile.renameTo(targetFile);
                    } else if (tmpFile.exists()) {
                        //noinspection ResultOfMethodCallIgnored
                        tmpFile.delete();
                    }
                } else if (tmpFile.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    tmpFile.delete();
                }
            } catch (Exception ignored) {
                if (tmpFile != null && tmpFile.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    tmpFile.delete();
                }
            } finally {
                if (conn != null) {
                    try { conn.disconnect(); } catch (Exception ignored) {}
                }
            }
        }, "NoorAudioAutoCache-" + safeId);
        t.setDaemon(true);
        t.start();
    }

    private void triggerShortVibration() {
        try {
            Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
            if (v != null && v.hasVibrator()) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    v.vibrate(VibrationEffect.createWaveform(new long[]{0, 400, 250, 400}, -1));
                } else {
                    v.vibrate(600);
                }
            }
        } catch (Exception ignored) {}
    }

    private void requestAlarmAudioFocus() {
        try {
            if (audioManager == null) {
                audioManager = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
            }
            if (audioManager == null) return;
            int effectiveUsage = resolveEffectiveAudioUsage();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                AudioAttributes attrs = new AudioAttributes.Builder()
                        .setUsage(effectiveUsage)
                        .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                        .build();
                audioFocusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
                        .setAudioAttributes(attrs)
                        .setAcceptsDelayedFocusGain(false)
                        .setOnAudioFocusChangeListener(audioFocusChangeListener)
                        .build();
                audioManager.requestAudioFocus(audioFocusRequest);
            } else {
                int legacyStream = (effectiveUsage == AudioAttributes.USAGE_MEDIA)
                        ? AudioManager.STREAM_MUSIC
                        : AudioManager.STREAM_ALARM;
                //noinspection deprecation
                audioManager.requestAudioFocus(
                        audioFocusChangeListener,
                        legacyStream,
                        AudioManager.AUDIOFOCUS_GAIN_TRANSIENT
                );
            }
        } catch (Exception ignored) {}
    }

    private void abandonAlarmAudioFocus() {
        try {
            if (audioManager == null) return;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                if (audioFocusRequest != null) {
                    audioManager.abandonAudioFocusRequest(audioFocusRequest);
                    audioFocusRequest = null;
                }
            } else {
                //noinspection deprecation
                audioManager.abandonAudioFocus(audioFocusChangeListener);
            }
        } catch (Exception ignored) {}
    }

    private void stopAlarmAndCloseUi() {
        maybePostStickyArrivalReceipt();
        unregisterHardwareStopReceiver();
        abandonAlarmAudioFocus();
        killActivePlayer(this);
        releaseWakeLocks();
        try {
            Intent closeUi = new Intent(AdhanAlarmActivity.ACTION_CLOSE_UI);
            closeUi.setPackage(getPackageName());
            sendBroadcast(closeUi);
        } catch (Exception ignored) {}
        try {
            stopForeground(Service.STOP_FOREGROUND_REMOVE);
        } catch (Exception ignored) {}
        stopSelf();
    }

    private void releaseWakeLocks() {
        try {
            if (wakeLock != null && wakeLock.isHeld()) wakeLock.release();
        } catch (Exception ignored) {}
        wakeLock = null;
    }

    private void acquireCpuWakeLock(boolean isLongSurah) {
        releaseWakeLocks();
        try {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            if (pm != null) {
                long cpuDurationMs = isLongSurah ? (35 * 60 * 1000L) : (6 * 60 * 1000L);
                wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "noor:AdhanAudioCpuWakeLock");
                wakeLock.acquire(cpuDurationMs);
            }
        } catch (Exception ignored) {}
    }

    private void createAlarmChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    NoorNativeStrings.channelName(this),
                    NotificationManager.IMPORTANCE_HIGH
            );
            channel.setDescription(NoorNativeStrings.channelDesc(this));
            channel.setSound(null, null);
            channel.enableVibration(true);
            channel.setBypassDnd(true);
            channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) nm.createNotificationChannel(channel);
        }
    }

    @Override
    public void onDestroy() {
        maybePostStickyArrivalReceipt();
        unregisterHardwareStopReceiver();
        abandonAlarmAudioFocus();
        killActivePlayer(this);
        releaseWakeLocks();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
