package com.noor.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.PowerManager;
import androidx.core.app.NotificationCompat;

public class AdhanAlarmReceiver extends BroadcastReceiver {
    public static final String ACTION_TRIGGER = "com.noor.app.ACTION_TRIGGER_ADHAN_ALARM";
    public static final String ACTION_STOP = "com.noor.app.ACTION_STOP_ADHAN_ALARM";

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
            serviceIntent.putExtra("title", intent.getStringExtra("title"));
            serviceIntent.putExtra("body", intent.getStringExtra("body"));
            serviceIntent.putExtra("soundType", soundType);
            serviceIntent.putExtra("adhanId", intent.getStringExtra("adhanId"));
            serviceIntent.putExtra("audioUrl", intent.getStringExtra("audioUrl"));
            serviceIntent.putExtra("durationSeconds", intent.getIntExtra("durationSeconds", 0));
            serviceIntent.putExtra("playbackRate", intent.getFloatExtra("playbackRate", 1.0f));
            serviceIntent.putExtra("volumePercent", intent.getIntExtra("volumePercent", 100));

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(serviceIntent);
            } else {
                context.startService(serviceIntent);
            }
        }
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
                    .setAutoCancel(true)
                    .setContentIntent(pi);

            nm.notify(notifId, builder.build());
        } catch (Exception ignored) {}
    }
}
