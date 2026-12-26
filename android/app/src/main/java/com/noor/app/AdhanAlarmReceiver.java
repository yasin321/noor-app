package com.noor.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.PowerManager;
import androidx.core.app.NotificationCompat;

public class AdhanAlarmReceiver extends BroadcastReceiver {
    public static final String ACTION_TRIGGER = "com.noor.app.ACTION_TRIGGER_ADHAN_ALARM";
    public static final String ACTION_STOP = "com.noor.app.ACTION_STOP_ADHAN_ALARM";
    // Global Android UX standard: single rolling slot (no stacked clutter) + automatic 3-hour timeout
    public static final int STICKY_ARRIVAL_RECEIPT_NOTIF_ID = 88301;
    public static final long PRAYER_RECEIPT_TIMEOUT_MS = 3L * 60L * 60L * 1000L;

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();

        // ۱. بازیابی تمام آلارم‌های آینده پس از ریستارت گوشی، آپدیت برنامه یا تغییر ساعت
        if (Intent.ACTION_BOOT_COMPLETED.equals(action) ||
                Intent.ACTION_LOCKED_BOOT_COMPLETED.equals(action) ||
                "android.intent.action.QUICKBOOT_POWERON".equals(action) ||
                Intent.ACTION_MY_PACKAGE_REPLACED.equals(action) ||
                "android.intent.action.TIME_SET".equals(action) ||
                Intent.ACTION_TIMEZONE_CHANGED.equals(action)) {
            NoorAlarmPlugin.restorePersistedAlarms(context);
            return;
        }

        // ۲. توقف فوری اذان/سوره و بستن صفحه آلارم (از دکمه نوتیفیکیشن یا کلیدهای سخت‌افزاری)
        if (ACTION_STOP.equals(action) || AdhanForegroundService.ACTION_STOP.equals(action)) {
            AdhanForegroundService.markExplicitUserStop();
            AdhanForegroundService.killActivePlayer(context);
            Intent stopService = new Intent(context, AdhanForegroundService.class);
            stopService.setAction(AdhanForegroundService.ACTION_STOP);
            try {
                context.stopService(stopService);
            } catch (Exception ignored) {}
            Intent closeUi = new Intent(AdhanAlarmActivity.ACTION_CLOSE_UI);
            closeUi.setPackage(context.getPackageName());
            context.sendBroadcast(closeUi);
            return;
        }

        // ۳. اجرای آلارم اذان، تواشیح یا تلاوت سوره
        if (ACTION_TRIGGER.equals(action) || intent.hasExtra("title") || intent.hasExtra("id")) {
            // نکته حیاتی اندروید ۱۴ و ۱۵: فقط PARTIAL_WAKE_LOCK می‌گیریم تا نمایشگر پیش از ثبت FullScreenIntent روشن نشود
            try {
                PowerManager pm = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
                if (pm != null) {
                    PowerManager.WakeLock wl = pm.newWakeLock(
                            PowerManager.PARTIAL_WAKE_LOCK,
                            "noor:ReceiverTransitionWakeLock"
                    );
                    wl.acquire(10_000L);
                }
            } catch (Exception ignored) {}

            int alarmId = intent.getIntExtra("id", -1);
            NoorAlarmPlugin.recordAlarmExecutionEvent(context, alarmId, intent.getStringExtra("title"), "receiver_triggered");
            if (alarmId != -1 && NoorAlarmPlugin.isDailyRepeatingAlarm(context, alarmId)) {
                NoorAlarmPlugin.rescheduleDailyAlarmTomorrow(context, alarmId);
            } else if (alarmId != -1) {
                NoorAlarmPlugin.removePersistedAlarm(context, alarmId);
            }

            String soundType = intent.getStringExtra("soundType");
            if ("notif_only".equals(soundType) || "notification_only".equals(soundType)) {
                postPrayerAlertOnlyNotification(
                        context,
                        alarmId > 0 ? alarmId : 88198,
                        intent.getStringExtra("title"),
                        intent.getStringExtra("body")
                );
                return;
            }
            if ("silent".equals(soundType)) {
                postQuietBigTextDuaNotification(
                        context,
                        alarmId > 0 ? alarmId : 88199,
                        intent.getStringExtra("title"),
                        intent.getStringExtra("body")
                );
                return;
            }

            Intent serviceIntent = new Intent(context, AdhanForegroundService.class);
            serviceIntent.putExtra("alarmId", alarmId);
            serviceIntent.putExtra("title", intent.getStringExtra("title"));
            serviceIntent.putExtra("body", intent.getStringExtra("body"));
            serviceIntent.putExtra("soundType", soundType);
            serviceIntent.putExtra("adhanId", intent.getStringExtra("adhanId"));
            serviceIntent.putExtra("audioUrl", intent.getStringExtra("audioUrl"));
            serviceIntent.putExtra("durationSeconds", intent.getIntExtra("durationSeconds", 0));
            serviceIntent.putExtra("playbackRate", intent.getFloatExtra("playbackRate", 1.0f));
            serviceIntent.putExtra("volumePercent", intent.getIntExtra("volumePercent", 100));

            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    context.startForegroundService(serviceIntent);
                } else {
                    context.startService(serviceIntent);
                }
            } catch (Exception fgsError) {
                NoorAlarmPlugin.recordAlarmExecutionEvent(context, alarmId, intent.getStringExtra("title"), "fgs_start_fallback");
                postEmergencyAlarmNotification(
                        context,
                        alarmId > 0 ? alarmId : 88009,
                        intent.getStringExtra("title"),
                        intent.getStringExtra("body")
                );
            }
        }
    }

    private void postPrayerAlertOnlyNotification(Context context, int notifId, String title, String body) {
        try {
            String channelId = "noor_prayer_alert_v1";
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                NotificationChannel ch = new NotificationChannel(
                        channelId,
                        "اعلان متنی وقت اذان (بدون پخش صوت)",
                        NotificationManager.IMPORTANCE_HIGH
                );
                ch.setDescription("نمایش اعلان متنی هنگام ورود وقت نماز بدون پخش صوت اذان");
                ch.enableVibration(true);
                ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
                nm.createNotificationChannel(ch);
            }

            int smallIcon = context.getResources().getIdentifier("ic_stat_noor", "drawable", context.getPackageName());
            if (smallIcon == 0) smallIcon = context.getApplicationInfo().icon;

            Intent openIntent = new Intent(context, MainActivity.class);
            openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent pi = PendingIntent.getActivity(
                    context,
                    notifId,
                    openIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0)
            );

            String safeTitle = (title != null && !title.isEmpty()) ? title : "🕌 وقت اذان فرا رسید";
            String safeBody = (body != null && !body.isEmpty()) ? body : "حي على الصلاة";

            NotificationCompat.Builder builder = new NotificationCompat.Builder(context, channelId)
                    .setSmallIcon(smallIcon)
                    .setContentTitle(safeTitle)
                    .setContentText(safeBody)
                    .setStyle(new NotificationCompat.BigTextStyle().bigText(safeBody))
                    .setPriority(NotificationCompat.PRIORITY_HIGH)
                    .setCategory(NotificationCompat.CATEGORY_REMINDER)
                    .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                    .setWhen(System.currentTimeMillis())
                    .setShowWhen(true)
                    .setTimeoutAfter(PRAYER_RECEIPT_TIMEOUT_MS)
                    .setDefaults(NotificationCompat.DEFAULT_VIBRATE | NotificationCompat.DEFAULT_LIGHTS)
                    .setAutoCancel(true)
                    .setContentIntent(pi);

            nm.notify(STICKY_ARRIVAL_RECEIPT_NOTIF_ID, builder.build());
        } catch (Exception ignored) {}
    }

    /**
     * Global-standard Prayer Arrival Receipt:
     * - Leaves a clean, silent, timestamped notification after Adhan completes (or if user was asleep/away).
     * - Uses a single rolling ID (STICKY_ARRIVAL_RECEIPT_NOTIF_ID = 88301) so notifications never stack across the day.
     * - Auto-dismisses cleanly after 3 hours via setTimeoutAfter(PRAYER_RECEIPT_TIMEOUT_MS) on Android 8-16.
     */
    public static void postStickyPrayerArrivalReceipt(
            Context context,
            int alarmId,
            String title,
            String body,
            long arrivalEpochMs
    ) {
        if (context == null) return;
        try {
            String channelId = "noor_prayer_arrival_receipt_v1";
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                NotificationChannel ch = new NotificationChannel(
                        channelId,
                        "یادآور ورود وقت اذان (پاک‌سازی خودکار ۳ ساعته)",
                        NotificationManager.IMPORTANCE_DEFAULT
                );
                ch.setDescription("پس از پایان اذان یا در زمان عدم حضور، اعلان ورود وقت نماز تا ۳ ساعت در نوار اعلان باقی می‌ماند و سپس خودکار پاک می‌شود.");
                ch.setSound(null, null);
                ch.enableVibration(false);
                ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
                nm.createNotificationChannel(ch);
            }

            int smallIcon = context.getResources().getIdentifier("ic_stat_noor", "drawable", context.getPackageName());
            if (smallIcon == 0) smallIcon = context.getApplicationInfo().icon;

            Intent openIntent = new Intent(context, MainActivity.class);
            openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent pi = PendingIntent.getActivity(
                    context,
                    STICKY_ARRIVAL_RECEIPT_NOTIF_ID,
                    openIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0)
            );

            String safeTitle = (title != null && !title.trim().isEmpty()) ? title : "🕌 وقت اذان فرا رسید";
            String safeBody = (body != null && !body.trim().isEmpty()) ? body : "وقت نماز وارد شد — برای مشاهده اوقات شرعی لمس کنید";

            NotificationCompat.Builder builder = new NotificationCompat.Builder(context, channelId)
                    .setSmallIcon(smallIcon)
                    .setContentTitle(safeTitle)
                    .setContentText(safeBody)
                    .setStyle(new NotificationCompat.BigTextStyle().bigText(safeBody))
                    .setPriority(NotificationCompat.PRIORITY_DEFAULT)
                    .setCategory(NotificationCompat.CATEGORY_REMINDER)
                    .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                    .setSilent(true)
                    .setWhen(arrivalEpochMs > 0L ? arrivalEpochMs : System.currentTimeMillis())
                    .setShowWhen(true)
                    .setTimeoutAfter(PRAYER_RECEIPT_TIMEOUT_MS)
                    .setAutoCancel(true)
                    .setContentIntent(pi);

            nm.notify(STICKY_ARRIVAL_RECEIPT_NOTIF_ID, builder.build());
        } catch (Exception ignored) {}
    }

    private void postQuietBigTextDuaNotification(Context context, int notifId, String title, String body) {
        try {
            String channelId = "noor_daily_dua_v1";
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                NotificationChannel ch = new NotificationChannel(
                        channelId,
                        "دعای روزانه ماه رمضان و اعمال روز",
                        NotificationManager.IMPORTANCE_DEFAULT
                );
                ch.setDescription("اعلان متنی آرام دعای روزهای ماه مبارک رمضان با نمایش کامل متن");
                ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
                nm.createNotificationChannel(ch);
            }

            int smallIcon = context.getResources().getIdentifier("ic_stat_noor", "drawable", context.getPackageName());
            if (smallIcon == 0) smallIcon = context.getApplicationInfo().icon;

            Intent openIntent = new Intent(context, MainActivity.class);
            openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent pi = PendingIntent.getActivity(context, notifId, openIntent, PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0));

            String safeTitle = (title != null && !title.isEmpty()) ? title : "🌙 دعای امروز ماه مبارک رمضان";
            String safeBody = body != null ? body : "";

            NotificationCompat.Builder builder = new NotificationCompat.Builder(context, channelId)
                    .setSmallIcon(smallIcon)
                    .setContentTitle(safeTitle)
                    .setContentText(safeBody)
                    .setStyle(new NotificationCompat.BigTextStyle()
                            .setBigContentTitle(safeTitle)
                            .bigText(safeBody))
                    .setPriority(NotificationCompat.PRIORITY_DEFAULT)
                    .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                    .setWhen(System.currentTimeMillis())
                    .setShowWhen(true)
                    .setTimeoutAfter(PRAYER_RECEIPT_TIMEOUT_MS)
                    .setDefaults(NotificationCompat.DEFAULT_VIBRATE | NotificationCompat.DEFAULT_LIGHTS)
                    .setAutoCancel(true)
                    .setContentIntent(pi);

            nm.notify(STICKY_ARRIVAL_RECEIPT_NOTIF_ID, builder.build());
        } catch (Exception ignored) {}
    }

    /**
     * Global-standard Prayer Arrival Receipt:
     * - Leaves a clean, silent, timestamped notification after Adhan completes (or if user was asleep/away).
     * - Uses a single rolling ID (STICKY_ARRIVAL_RECEIPT_NOTIF_ID = 88301) so notifications never stack across the day.
     * - Auto-dismisses cleanly after 3 hours via setTimeoutAfter(PRAYER_RECEIPT_TIMEOUT_MS) on Android 8-16.
     */
    public static void postStickyPrayerArrivalReceipt(
            Context context,
            int alarmId,
            String title,
            String body,
            long arrivalEpochMs
    ) {
        if (context == null) return;
        try {
            String channelId = "noor_prayer_arrival_receipt_v1";
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                NotificationChannel ch = new NotificationChannel(
                        channelId,
                        "یادآور ورود وقت اذان (پاک‌سازی خودکار ۳ ساعته)",
                        NotificationManager.IMPORTANCE_DEFAULT
                );
                ch.setDescription("پس از پایان اذان یا در زمان عدم حضور، اعلان ورود وقت نماز تا ۳ ساعت در نوار اعلان باقی می‌ماند و سپس خودکار پاک می‌شود.");
                ch.setSound(null, null);
                ch.enableVibration(false);
                ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
                nm.createNotificationChannel(ch);
            }

            int smallIcon = context.getResources().getIdentifier("ic_stat_noor", "drawable", context.getPackageName());
            if (smallIcon == 0) smallIcon = context.getApplicationInfo().icon;

            Intent openIntent = new Intent(context, MainActivity.class);
            openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent pi = PendingIntent.getActivity(
                    context,
                    STICKY_ARRIVAL_RECEIPT_NOTIF_ID,
                    openIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0)
            );

            String safeTitle = (title != null && !title.trim().isEmpty()) ? title : "🕌 وقت اذان فرا رسید";
            String safeBody = (body != null && !body.trim().isEmpty()) ? body : "وقت نماز وارد شد — برای مشاهده اوقات شرعی لمس کنید";

            NotificationCompat.Builder builder = new NotificationCompat.Builder(context, channelId)
                    .setSmallIcon(smallIcon)
                    .setContentTitle(safeTitle)
                    .setContentText(safeBody)
                    .setStyle(new NotificationCompat.BigTextStyle().bigText(safeBody))
                    .setPriority(NotificationCompat.PRIORITY_DEFAULT)
                    .setCategory(NotificationCompat.CATEGORY_REMINDER)
                    .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                    .setSilent(true)
                    .setWhen(arrivalEpochMs > 0L ? arrivalEpochMs : System.currentTimeMillis())
                    .setShowWhen(true)
                    .setTimeoutAfter(PRAYER_RECEIPT_TIMEOUT_MS)
                    .setAutoCancel(true)
                    .setContentIntent(pi);

            nm.notify(STICKY_ARRIVAL_RECEIPT_NOTIF_ID, builder.build());
        } catch (Exception ignored) {}
    }

    private void postEmergencyAlarmNotification(Context context, int notifId, String title, String body) {
        try {
            String channelId = "noor_emergency_alarm_fallback_v1";
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            Uri alarmSound = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
            if (alarmSound == null) alarmSound = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                NotificationChannel ch = new NotificationChannel(
                        channelId,
                        NoorNativeStrings.channelName(context),
                        NotificationManager.IMPORTANCE_HIGH
                );
                AudioAttributes attrs = new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ALARM)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build();
                ch.setSound(alarmSound, attrs);
                ch.enableVibration(true);
                ch.setBypassDnd(true);
                ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
                nm.createNotificationChannel(ch);
            }

            int smallIcon = context.getResources().getIdentifier("ic_stat_noor", "drawable", context.getPackageName());
            if (smallIcon == 0) smallIcon = android.R.drawable.ic_lock_idle_alarm;

            String safeTitle = (title != null && !title.isEmpty()) ? title : NoorNativeStrings.defaultAlarmTitle(context);
            String safeBody = (body != null && !body.isEmpty()) ? body : NoorNativeStrings.defaultAlarmBody(context);

            Intent fsIntent = new Intent(context, AdhanAlarmActivity.class);
            fsIntent.putExtra("title", safeTitle);
            fsIntent.putExtra("body", safeBody);
            fsIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            PendingIntent fsPi = PendingIntent.getActivity(
                    context,
                    notifId,
                    fsIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0)
            );

            NotificationCompat.Builder builder = new NotificationCompat.Builder(context, channelId)
                    .setSmallIcon(smallIcon)
                    .setContentTitle(safeTitle)
                    .setContentText(safeBody)
                    .setPriority(NotificationCompat.PRIORITY_MAX)
                    .setCategory(NotificationCompat.CATEGORY_ALARM)
                    .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                    .setSound(alarmSound)
                    .setFullScreenIntent(fsPi, true)
                    .setContentIntent(fsPi)
                    .setAutoCancel(true);

            nm.notify(notifId, builder.build());
        } catch (Exception ignored) {}
    }
}
