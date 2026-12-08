package com.noor.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.graphics.drawable.Icon;
import android.os.Build;
import java.util.Calendar;
import java.util.Locale;

public final class NoorPersistentHeaderManager {
    private static final String PREFS_NAME = "noor_widget_prefs";
    public static final String CHANNEL_ID = "noor_persistent_header_v1";
    public static final int NOTIF_ID = 77401;
    public static final String ACTION_REFRESH = "com.noor.app.ACTION_HEADER_NOTIF_REFRESH";
    private static final int REFRESH_REQ_CODE = 94128;
    private static final long ADHAN_ARRIVAL_WINDOW_MS = 3L * 60L * 1000L;

    private static final String[] JALALI_MONTHS = new String[] {
        "فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور",
        "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"
    };
    private static final String[] WEEKDAYS_FA = new String[] {
        "", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه", "شنبه"
    };
    private static final String[] MONTHS_EN = new String[] {
        "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
    };
    private static final String[] WEEKDAYS_EN = new String[] {
        "", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"
    };
    private static final String[] MONTHS_ES = new String[] {
        "Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"
    };
    private static final String[] WEEKDAYS_ES = new String[] {
        "", "Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"
    };

    private static final String[] LABELS_FA_FULL = new String[] { "اذان صبح", "طلوع آفتاب", "اذان ظهر", "اذان مغرب", "نیمه‌شب شرعی" };
    private static final String[] LABELS_FA_SHORT = new String[] { "صبح", "طلوع", "ظهر", "مغرب", "نیمه‌شب" };
    private static final String[] LABELS_EN_FULL = new String[] { "Fajr", "Sunrise", "Dhuhr", "Maghrib", "Midnight" };
    private static final String[] LABELS_ES_FULL = new String[] { "Fajr", "Alba", "Dhuhr", "Magrib", "Medianoche" };

    private NoorPersistentHeaderManager() {}

    public static int[] gregorianToJalali(int gy, int gm, int gd) {
        int[] gdm = {0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334};
        int gy2 = (gm > 2) ? (gy + 1) : gy;
        int days = 355666 + (365 * gy) + ((gy2 + 3) / 4) - ((gy2 + 99) / 100) + ((gy2 + 399) / 400) + gd + gdm[gm - 1];
        int jy = -1595 + (33 * (days / 12053));
        days %= 12053;
        jy += 4 * (days / 1461);
        days %= 1461;
        if (days > 365) {
            jy += (days - 1) / 365;
            days = (days - 1) % 365;
        }
        int jm;
        int jd;
        if (days < 186) {
            jm = 1 + (days / 31);
            jd = 1 + (days % 31);
        } else {
            jm = 7 + ((days - 186) / 30);
            jd = 1 + ((days - 186) % 30);
        }
        return new int[] { jy, jm, jd };
    }

    private static String normalizeDigitsToEn(String raw) {
        if (raw == null) return "";
        StringBuilder sb = new StringBuilder(raw.length());
        for (int i = 0; i < raw.length(); i++) {
            char c = raw.charAt(i);
            if (c >= '\u06F0' && c <= '\u06F9') {
                sb.append((char) ('0' + (c - '\u06F0')));
            } else if (c >= '\u0660' && c <= '\u0669') {
                sb.append((char) ('0' + (c - '\u0660')));
            } else {
                sb.append(c);
            }
        }
        return sb.toString();
    }

    private static int parseTimeToMinutes(String raw) {
        String clean = normalizeDigitsToEn(raw).trim();
        int colon = clean.indexOf(':');
        if (colon <= 0 || colon >= clean.length() - 1) return -1;
        try {
            String hStr = clean.substring(0, colon).replaceAll("[^0-9]", "");
            String mStr = clean.substring(colon + 1).replaceAll("[^0-9]", "");
            if (hStr.isEmpty() || mStr.isEmpty()) return -1;
            int h = Integer.parseInt(hStr);
            int m = Integer.parseInt(mStr.length() > 2 ? mStr.substring(0, 2) : mStr);
            if (h < 0 || h > 23 || m < 0 || m > 59) return -1;
            return h * 60 + m;
        } catch (Exception ignored) {
            return -1;
        }
    }

    private static long makeSlotMillis(Calendar baseDay, int dayOffset, int minutesOfDay) {
        Calendar c = (Calendar) baseDay.clone();
        c.add(Calendar.DAY_OF_MONTH, dayOffset);
        c.set(Calendar.HOUR_OF_DAY, minutesOfDay / 60);
        c.set(Calendar.MINUTE, minutesOfDay % 60);
        c.set(Calendar.SECOND, 0);
        c.set(Calendar.MILLISECOND, 0);
        return c.getTimeInMillis();
    }

    private static boolean isMainAdhanSlot(int idx) {
        return idx == 0 || idx == 2 || idx == 3;
    }

    private static Bitmap createDayBadgeBitmap(String dayText) {
        int size = 96;
        Bitmap bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bmp);
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        paint.setColor(Color.WHITE);
        paint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        paint.setTextAlign(Paint.Align.CENTER);
        paint.setTextSize(dayText.length() >= 2 ? 64f : 72f);

        Paint.FontMetrics fm = paint.getFontMetrics();
        float x = size / 2f;
        float y = (size / 2f) - ((fm.ascent + fm.descent) / 2f);
        canvas.drawText(dayText, x, y, paint);
        return bmp;
    }

    private static void ensureSilentChannel(Context context, NotificationManager nm) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(
                CHANNEL_ID,
                NoorNativeStrings.pick(
                    context,
                    "نوار وضعیت تاریخ و اذان · وقت سحر",
                    "Date & Next Prayer Status Bar · Sahar Time",
                    "Barra de Fecha y Próxima Oración · Sahar Time"
                ),
                NotificationManager.IMPORTANCE_LOW
            );
            ch.setDescription(NoorNativeStrings.pick(
                context,
                "نمایش دائمی و بی‌صدای تاریخ شمسی و شمارش معکوس تا اذان بعدی در هدر گوشی",
                "Silent persistent status bar notification showing date and live countdown to the next prayer",
                "Notificación silenciosa persistente con la fecha y cuenta regresiva para la próxima oración"
            ));
            ch.setSound(null, null);
            ch.enableVibration(false);
            ch.setShowBadge(false);
            ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(ch);
        }
    }

    private static void scheduleSilentRefresh(Context context, long triggerAtMillis) {
        try {
            if (triggerAtMillis <= System.currentTimeMillis() + 500L) return;
            AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            Intent intent = new Intent(context, NoorHeaderNotificationReceiver.class);
            intent.setAction(ACTION_REFRESH);
            PendingIntent pi = PendingIntent.getBroadcast(
                context,
                REFRESH_REQ_CODE,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            boolean canExact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || am.canScheduleExactAlarms();
            if (canExact) {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC, triggerAtMillis, pi);
            } else {
                am.setAndAllowWhileIdle(AlarmManager.RTC, triggerAtMillis, pi);
            }
        } catch (Exception ignored) {}
    }

    private static void cancelSilentRefresh(Context context) {
        try {
            AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            Intent intent = new Intent(context, NoorHeaderNotificationReceiver.class);
            intent.setAction(ACTION_REFRESH);
            PendingIntent pi = PendingIntent.getBroadcast(
                context,
                REFRESH_REQ_CODE,
                intent,
                PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE
            );
            if (pi != null) {
                am.cancel(pi);
                pi.cancel();
            }
        } catch (Exception ignored) {}
    }

    public static void cancelHeaderNotification(Context context) {
        try {
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.cancel(NOTIF_ID);
            cancelSilentRefresh(context);
        } catch (Exception ignored) {}
    }

    public static void refreshHeaderNotification(Context context) {
        try {
            if (context == null) return;
            SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            boolean enabled = prefs.getBoolean("header_notif_enabled", false);
            if (!enabled) {
                cancelHeaderNotification(context);
                return;
            }

            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N && !nm.areNotificationsEnabled()) {
                return;
            }

            ensureSilentChannel(context, nm);

            String lang = NoorNativeStrings.resolveLang(context);
            boolean isFa = "fa".equals(lang);
            boolean isEs = "es".equals(lang);

            long nowMs = System.currentTimeMillis();
            Calendar cal = Calendar.getInstance();
            cal.setTimeInMillis(nowMs);

            int gy = cal.get(Calendar.YEAR);
            int gm = cal.get(Calendar.MONTH) + 1;
            int gd = cal.get(Calendar.DAY_OF_MONTH);
            int dow = cal.get(Calendar.DAY_OF_WEEK);

            String badgeDayText;
            String dateHeader;
            if (isFa) {
                int[] jal = gregorianToJalali(gy, gm, gd);
                int jMonth = Math.max(1, Math.min(12, jal[1]));
                String jDayFa = NoorNativeStrings.toPersianDigits(String.valueOf(jal[2]));
                badgeDayText = jDayFa;
                String wd = (dow >= 1 && dow <= 7) ? WEEKDAYS_FA[dow] : "";
                dateHeader = wd + " " + jDayFa + " " + JALALI_MONTHS[jMonth - 1];
            } else if (isEs) {
                badgeDayText = String.valueOf(gd);
                String wd = (dow >= 1 && dow <= 7) ? WEEKDAYS_ES[dow] : "";
                dateHeader = wd + ", " + gd + " " + MONTHS_ES[Math.max(0, Math.min(11, gm - 1))];
            } else {
                badgeDayText = String.valueOf(gd);
                String wd = (dow >= 1 && dow <= 7) ? WEEKDAYS_EN[dow] : "";
                dateHeader = wd + ", " + MONTHS_EN[Math.max(0, Math.min(11, gm - 1))] + " " + gd;
            }

            String[] rawTimes = new String[] {
                prefs.getString("fajr", "04:55"),
                prefs.getString("sunrise", "06:20"),
                prefs.getString("dhuhr", "11:50"),
                prefs.getString("maghrib", "17:25"),
                prefs.getString("midnight", "23:05")
            };

            String[] displayTimes = new String[5];
            int[] mins = new int[5];
            for (int i = 0; i < 5; i++) {
                String cleanEn = normalizeDigitsToEn(rawTimes[i]).trim();
                displayTimes[i] = isFa ? NoorNativeStrings.toPersianDigits(cleanEn) : cleanEn;
                mins[i] = parseTimeToMinutes(cleanEn);
            }

            boolean inArrivalWindow = false;
            int activeIdx = -1;
            long nextEventMillis = -1L;
            long nextRefreshAt = -1L;

            for (int i = 0; i < 5; i++) {
                if (!isMainAdhanSlot(i) || mins[i] < 0) continue;
                for (int dayOffset = -1; dayOffset <= 0; dayOffset++) {
                    long slotMs = makeSlotMillis(cal, dayOffset, mins[i]);
                    long elapsed = nowMs - slotMs;
                    if (elapsed >= 0L && elapsed < ADHAN_ARRIVAL_WINDOW_MS) {
                        inArrivalWindow = true;
                        activeIdx = i;
                        nextRefreshAt = slotMs + ADHAN_ARRIVAL_WINDOW_MS + 1000L;
                        break;
                    }
                }
                if (inArrivalWindow) break;
            }

            if (!inArrivalWindow) {
                long bestMillis = Long.MAX_VALUE;
                int bestIdx = -1;
                for (int i = 0; i < 5; i++) {
                    if (mins[i] < 0) continue;
                    for (int dayOffset = 0; dayOffset <= 1; dayOffset++) {
                        long slotMs = makeSlotMillis(cal, dayOffset, mins[i]);
                        if (slotMs > nowMs && slotMs < bestMillis) {
                            bestMillis = slotMs;
                            bestIdx = i;
                        }
                    }
                }
                if (bestIdx >= 0) {
                    activeIdx = bestIdx;
                    nextEventMillis = bestMillis;
                    nextRefreshAt = bestMillis + 1500L;
                }
            }

            // Always ensure a refresh right after local midnight so the Status Bar day icon flips accurately
            Calendar midnightCal = (Calendar) cal.clone();
            midnightCal.add(Calendar.DAY_OF_MONTH, 1);
            midnightCal.set(Calendar.HOUR_OF_DAY, 0);
            midnightCal.set(Calendar.MINUTE, 0);
            midnightCal.set(Calendar.SECOND, 5);
            midnightCal.set(Calendar.MILLISECOND, 0);
            long midnightRefreshMs = midnightCal.getTimeInMillis();
            if (nextRefreshAt <= nowMs || midnightRefreshMs < nextRefreshAt) {
                nextRefreshAt = midnightRefreshMs;
            }

            String[] fullLabels = isFa ? LABELS_FA_FULL : (isEs ? LABELS_ES_FULL : LABELS_EN_FULL);
            String[] shortLabels = isFa ? LABELS_FA_SHORT : (isEs ? LABELS_ES_FULL : LABELS_EN_FULL);

            String cityPlain = prefs.getString("city_plain", "").trim();
            if (cityPlain.isEmpty()) {
                String savedTitle = prefs.getString("title", "").replace("📍", "").trim();
                cityPlain = savedTitle.isEmpty() ? NoorNativeStrings.appTitle(context) : savedTitle;
            }

            boolean showWeather = prefs.getBoolean("header_notif_weather_enabled", true);
            String weatherBadge = showWeather ? prefs.getString("weather_badge", "").trim() : "";
            String hijriText = prefs.getString("hijri_text", "").trim();

            String contentTitle;
            String compactLine;
            if (activeIdx >= 0) {
                if (inArrivalWindow) {
                    contentTitle = isFa
                        ? ("✨ وقت " + fullLabels[activeIdx] + " رسید  ·  " + dateHeader)
                        : (isEs ? ("✨ Hora de " + fullLabels[activeIdx] + " · " + dateHeader) : ("✨ Time for " + fullLabels[activeIdx] + " · " + dateHeader));
                } else {
                    contentTitle = isFa
                        ? (dateHeader + "  ·  تا " + fullLabels[activeIdx])
                        : (isEs ? (dateHeader + " · Próxima: " + fullLabels[activeIdx]) : (dateHeader + " · Next: " + fullLabels[activeIdx]));
                }
                compactLine = shortLabels[activeIdx] + " " + displayTimes[activeIdx] + "  ·  " + cityPlain;
            } else {
                contentTitle = dateHeader + "  ·  " + NoorNativeStrings.appTitle(context);
                compactLine = cityPlain;
            }

            if (!weatherBadge.isEmpty()) {
                compactLine = compactLine + "  ·  " + weatherBadge;
            }

            String prayerRow = shortLabels[0] + " " + displayTimes[0]
                + "  |  " + shortLabels[1] + " " + displayTimes[1]
                + "  |  " + shortLabels[2] + " " + displayTimes[2]
                + "  |  " + shortLabels[3] + " " + displayTimes[3]
                + "  |  " + shortLabels[4] + " " + displayTimes[4];

            StringBuilder expanded = new StringBuilder();
            expanded.append(compactLine).append("\n").append(prayerRow);
            if (!hijriText.isEmpty()) {
                expanded.append("\n🌙 ").append(hijriText);
            }

            Intent launchIntent = new Intent(context, MainActivity.class);
            launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent contentPi = PendingIntent.getActivity(
                context,
                77402,
                launchIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );

            Notification.Builder builder = (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O)
                ? new Notification.Builder(context, CHANNEL_ID)
                : new Notification.Builder(context);

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                Bitmap dayBmp = createDayBadgeBitmap(badgeDayText);
                builder.setSmallIcon(Icon.createWithBitmap(dayBmp));
            } else {
                builder.setSmallIcon(android.R.drawable.ic_menu_my_calendar);
            }

            builder.setContentTitle(contentTitle)
                .setContentText(compactLine)
                .setStyle(new Notification.BigTextStyle().bigText(expanded.toString()))
                .setContentIntent(contentPi)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setAutoCancel(false);

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                builder.setVisibility(Notification.VISIBILITY_PUBLIC);
                builder.setCategory(Notification.CATEGORY_STATUS);
                builder.setColor(Color.parseColor("#10B981"));
            }
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
                //noinspection deprecation
                builder.setPriority(Notification.PRIORITY_LOW);
            }

            if (!inArrivalWindow && nextEventMillis > nowMs) {
                builder.setShowWhen(true);
                builder.setWhen(nextEventMillis);
                builder.setUsesChronometer(true);
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                    builder.setChronometerCountDown(true);
                }
            } else {
                builder.setShowWhen(false);
                builder.setUsesChronometer(false);
            }

            nm.notify(NOTIF_ID, builder.build());
            scheduleSilentRefresh(context, nextRefreshAt);
        } catch (Exception ignored) {}
    }
}