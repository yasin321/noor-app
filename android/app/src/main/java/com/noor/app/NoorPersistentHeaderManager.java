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
import android.graphics.Rect;
import android.graphics.Typeface;
import android.graphics.drawable.Icon;
import android.os.Build;
import android.os.SystemClock;
import android.view.View;
import android.widget.RemoteViews;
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
    private static final String[] HIJRI_MONTHS_FA = new String[] {
        "محرم", "صفر", "ربیع‌الاول", "ربیع‌الثانی", "جمادی‌الاول", "جمادی‌الثانی",
        "رجب", "شعبان", "رمضان", "شوال", "ذی‌القعده", "ذی‌الحجه"
    };
    private static final String[] HIJRI_MONTHS_SHORT_FA = new String[] {
        "محرم", "صفر", "ربیع۱", "ربیع۲", "جمادی۱", "جمادی۲",
        "رجب", "شعبان", "رمضان", "شوال", "ذی‌قعده", "ذی‌حجه"
    };
    private static final String[] HIJRI_MONTHS_EN = new String[] {
        "Muharram", "Safar", "Rabi I", "Rabi II", "Jumada I", "Jumada II",
        "Rajab", "Shaban", "Ramadan", "Shawwal", "Dhul Q.", "Dhul H."
    };
    private static final String[] HIJRI_MONTHS_ES = new String[] {
        "Muharram", "Safar", "Rabi I", "Rabi II", "Yumada I", "Yumada II",
        "Rayab", "Shaban", "Ramadán", "Shawwal", "Dhu Q.", "Dhu H."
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
    private static final String[] LABELS_FA_COMPACT = new String[] { "اذان صبح", "طلوع", "اذان ظهر", "اذان مغرب", "نیمه‌شب" };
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

    public static int[] gregorianToHijri(int gy, int gm, int gd, int offsetDays) {
        Calendar c = Calendar.getInstance();
        c.set(gy, gm - 1, gd, 12, 0, 0);
        c.set(Calendar.MILLISECOND, 0);
        if (offsetDays != 0) {
            c.add(Calendar.DAY_OF_MONTH, offsetDays);
        }
        int y = c.get(Calendar.YEAR);
        int m = c.get(Calendar.MONTH) + 1;
        int d = c.get(Calendar.DAY_OF_MONTH);
        int a = (14 - m) / 12;
        int y2 = y + 4800 - a;
        int m2 = m + 12 * a - 3;
        long jd = d + ((153L * m2 + 2) / 5) + 365L * y2 + (y2 / 4) - (y2 / 100) + (y2 / 400) - 32045;
        long l = jd - 1948440 + 10632;
        long n = (l - 1) / 10631;
        l = l - 10631 * n + 354;
        long j = ((10985 - l) / 5316) * ((50 * l) / 17719) + (l / 5670) * ((43 * l) / 15238);
        l = l - ((30 - j) / 15) * ((17719 * j) / 50) - (j / 16) * ((15238 * j) / 43) + 29;
        int hm = (int) ((24 * l) / 709);
        int hd = (int) (l - (709 * hm) / 24);
        int hy = (int) (30 * n + j - 30);
        return new int[] { hy, Math.max(1, Math.min(12, hm)), Math.max(1, Math.min(30, hd)) };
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
        paint.setTypeface(Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD));
        paint.setStyle(Paint.Style.FILL_AND_STROKE);
        paint.setStrokeWidth(3.4f);
        paint.setTextAlign(Paint.Align.LEFT);

        float probeSize = 100f;
        paint.setTextSize(probeSize);
        Rect bounds = new Rect();
        paint.getTextBounds(dayText, 0, dayText.length(), bounds);

        float targetW = size * 0.88f;
        float targetH = size * 0.84f;
        float bw = Math.max(1f, bounds.width());
        float bh = Math.max(1f, bounds.height());
        float scale = Math.min(targetW / bw, targetH / bh);

        paint.setTextSize(probeSize * scale);
        paint.getTextBounds(dayText, 0, dayText.length(), bounds);

        float x = (size - bounds.width()) / 2f - bounds.left;
        float y = (size + bounds.height()) / 2f - bounds.bottom;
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
                "نمایش دائمی و بی‌صدای تاریخ شمسی/رمضان و شمارش معکوس تا اذان بعدی در هدر گوشی",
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
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi);
            } else {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi);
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

    private static void bindCountdown(
        RemoteViews views,
        int chronoId,
        int statusId,
        boolean inArrivalWindow,
        long nextEventMillis,
        long nowMs,
        String arrivalText,
        String remainingLabel,
        String fallbackLabel
    ) {
        if (inArrivalWindow) {
            views.setViewVisibility(chronoId, View.GONE);
            views.setTextViewText(statusId, arrivalText);
            views.setTextColor(statusId, Color.parseColor("#FEF08A"));
        } else if (nextEventMillis > nowMs) {
            long remainingMs = nextEventMillis - nowMs;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                long baseElapsed = SystemClock.elapsedRealtime() + remainingMs;
                views.setViewVisibility(chronoId, View.VISIBLE);
                views.setChronometer(chronoId, baseElapsed, "%s", true);
                views.setChronometerCountDown(chronoId, true);
                views.setTextViewText(statusId, remainingLabel);
                views.setTextColor(statusId, Color.parseColor("#FDE68A"));
            } else {
                long totalMin = Math.max(1L, remainingMs / 60000L);
                long hh = totalMin / 60L;
                long mm = totalMin % 60L;
                views.setViewVisibility(chronoId, View.GONE);
                views.setTextViewText(statusId, String.format(Locale.US, "%02d:%02d", hh, mm));
                views.setTextColor(statusId, Color.parseColor("#FEF08A"));
            }
        } else {
            views.setViewVisibility(chronoId, View.GONE);
            views.setTextViewText(statusId, fallbackLabel);
            views.setTextColor(statusId, Color.parseColor("#A7F3D0"));
        }
    }

    public static void refreshHeaderNotification(Context context) {
        try {
            if (context == null) return;
            SharedPreferences prefs = NoorAlarmPlugin.getReadablePrefs(context, PREFS_NAME);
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

            int hijriOffset = Math.max(-1, Math.min(1, prefs.getInt("hijri_offset_days", 0)));
            int[] hij = gregorianToHijri(gy, gm, gd, hijriOffset);
            int hYear = hij[0];
            int hMonth = Math.max(1, Math.min(12, hij[1]));
            int hDay = Math.max(1, Math.min(30, hij[2]));
            boolean isRamadanNow = (hMonth == 9);

            String badgeMode = prefs.getString("header_notif_badge_mode", "ramadan_smart");
            boolean showHijriBadge = "hijri".equals(badgeMode) || ("ramadan_smart".equals(badgeMode) && isRamadanNow);

            String badgeDayText;
            String shortMonthText;
            String weekdayOnly;
            String dateHeader;
            String hijriComputed;

            if (isFa) {
                int[] jal = gregorianToJalali(gy, gm, gd);
                int jMonth = Math.max(1, Math.min(12, jal[1]));
                String jDayFa = NoorNativeStrings.toPersianDigits(String.valueOf(jal[2]));
                String hDayFa = NoorNativeStrings.toPersianDigits(String.valueOf(hDay));
                weekdayOnly = (dow >= 1 && dow <= 7) ? WEEKDAYS_FA[dow] : "";
                dateHeader = weekdayOnly + " " + jDayFa + " " + JALALI_MONTHS[jMonth - 1];
                hijriComputed = hDayFa + " " + HIJRI_MONTHS_FA[hMonth - 1] + " " + NoorNativeStrings.toPersianDigits(String.valueOf(hYear)) + " هـ.ق.";

                if (showHijriBadge) {
                    badgeDayText = hDayFa;
                    shortMonthText = HIJRI_MONTHS_SHORT_FA[hMonth - 1];
                } else {
                    badgeDayText = jDayFa;
                    shortMonthText = JALALI_MONTHS[jMonth - 1];
                }
            } else if (isEs) {
                weekdayOnly = (dow >= 1 && dow <= 7) ? WEEKDAYS_ES[dow] : "";
                dateHeader = weekdayOnly + ", " + gd + " " + MONTHS_ES[Math.max(0, Math.min(11, gm - 1))];
                hijriComputed = hDay + " " + HIJRI_MONTHS_ES[hMonth - 1] + " " + hYear + " H.";
                badgeDayText = showHijriBadge ? String.valueOf(hDay) : String.valueOf(gd);
                shortMonthText = showHijriBadge ? HIJRI_MONTHS_ES[hMonth - 1] : MONTHS_ES[Math.max(0, Math.min(11, gm - 1))];
            } else {
                weekdayOnly = (dow >= 1 && dow <= 7) ? WEEKDAYS_EN[dow] : "";
                dateHeader = weekdayOnly + ", " + MONTHS_EN[Math.max(0, Math.min(11, gm - 1))] + " " + gd;
                hijriComputed = hDay + " " + HIJRI_MONTHS_EN[hMonth - 1] + " " + hYear + " AH";
                badgeDayText = showHijriBadge ? String.valueOf(hDay) : String.valueOf(gd);
                shortMonthText = showHijriBadge ? HIJRI_MONTHS_EN[hMonth - 1] : MONTHS_EN[Math.max(0, Math.min(11, gm - 1))];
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

            // 7-slot countdown timeline (includes Asr & Isha when enabled) so header matches Home screen 100%
            boolean showAsr = prefs.getBoolean("show_asr_prayer", true);
            boolean showIsha = prefs.getBoolean("show_isha_prayer", true);
            String asrClean = normalizeDigitsToEn(prefs.getString("asr", "")).trim();
            String ishaClean = normalizeDigitsToEn(prefs.getString("isha", "")).trim();
            int asrMin = showAsr ? parseTimeToMinutes(asrClean) : -1;
            int ishaMin = showIsha ? parseTimeToMinutes(ishaClean) : -1;

            int[] tlMins = new int[] { mins[0], mins[1], mins[2], asrMin, mins[3], ishaMin, mins[4] };
            String[] tlDisplay = new String[] {
                displayTimes[0],
                displayTimes[1],
                displayTimes[2],
                isFa ? NoorNativeStrings.toPersianDigits(asrClean) : asrClean,
                displayTimes[3],
                isFa ? NoorNativeStrings.toPersianDigits(ishaClean) : ishaClean,
                displayTimes[4]
            };
            boolean[] tlIsAdhan = new boolean[] { true, false, true, true, true, true, false };
            int[] tlGridIdx = new int[] { 0, 1, 2, -1, 3, -1, 4 };
            String[] tlFullLabels = isFa
                ? new String[] { "اذان صبح", "طلوع آفتاب", "اذان ظهر", "اذان عصر", "اذان مغرب", "اذان عشاء", "نیمه‌شب شرعی" }
                : (isEs
                    ? new String[] { "Fajr", "Alba", "Dhuhr", "Asr", "Magrib", "Isha", "Medianoche" }
                    : new String[] { "Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha", "Midnight" });
            String[] tlCompactLabels = isFa
                ? new String[] { "اذان صبح", "طلوع", "اذان ظهر", "اذان عصر", "اذان مغرب", "اذان عشاء", "نیمه‌شب" }
                : tlFullLabels;

            boolean inArrivalWindow = false;
            int activeTlIdx = -1;
            long nextEventMillis = -1L;
            long nextRefreshAt = -1L;

            for (int i = 0; i < tlMins.length; i++) {
                if (!tlIsAdhan[i] || tlMins[i] < 0) continue;
                for (int dayOffset = -1; dayOffset <= 0; dayOffset++) {
                    long slotMs = makeSlotMillis(cal, dayOffset, tlMins[i]);
                    long elapsed = nowMs - slotMs;
                    if (elapsed >= 0L && elapsed < ADHAN_ARRIVAL_WINDOW_MS) {
                        inArrivalWindow = true;
                        activeTlIdx = i;
                        nextRefreshAt = slotMs + ADHAN_ARRIVAL_WINDOW_MS + 1000L;
                        break;
                    }
                }
                if (inArrivalWindow) break;
            }

            if (!inArrivalWindow) {
                long bestMillis = Long.MAX_VALUE;
                int bestIdx = -1;
                for (int i = 0; i < tlMins.length; i++) {
                    if (tlMins[i] < 0) continue;
                    for (int dayOffset = 0; dayOffset <= 1; dayOffset++) {
                        long slotMs = makeSlotMillis(cal, dayOffset, tlMins[i]);
                        if (slotMs > nowMs && slotMs < bestMillis) {
                            bestMillis = slotMs;
                            bestIdx = i;
                        }
                    }
                }
                if (bestIdx >= 0) {
                    activeTlIdx = bestIdx;
                    nextEventMillis = bestMillis;
                    nextRefreshAt = bestMillis + 1500L;
                }
            }

            int activeIdx = (activeTlIdx >= 0) ? tlGridIdx[activeTlIdx] : -1;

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

            String[] shortLabels = isFa ? LABELS_FA_SHORT : (isEs ? LABELS_ES_FULL : LABELS_EN_FULL);

            String cityPlain = prefs.getString("city_plain", "").trim();
            if (cityPlain.isEmpty()) {
                String savedTitle = prefs.getString("title", "").replace("📍", "").trim();
                cityPlain = savedTitle.isEmpty() ? NoorNativeStrings.appTitle(context) : savedTitle;
            }

            boolean showWeather = prefs.getBoolean("header_notif_weather_enabled", true);
            long weatherUpdatedAt = prefs.getLong("weather_updated_at", 0L);
            boolean weatherIsStale = (weatherUpdatedAt > 0L) && (nowMs - weatherUpdatedAt > 4L * 60L * 60L * 1000L);
            String weatherRaw = (showWeather && !weatherIsStale) ? prefs.getString("weather_badge", "").trim() : "";
            String weatherBadge = weatherRaw.isEmpty() ? "" : ("\u2066" + weatherRaw + "\u2069");
            if (showWeather && (weatherUpdatedAt == 0L || nowMs - weatherUpdatedAt > 30L * 60L * 1000L)) {
                maybeRefreshNativeWeatherAsync(context.getApplicationContext(), prefs, lang, nowMs);
            }
            if (showWeather) {
                long weatherNextRefresh = nowMs + 45L * 60L * 1000L;
                if (nextRefreshAt <= nowMs || weatherNextRefresh < nextRefreshAt) {
                    nextRefreshAt = weatherNextRefresh;
                }
            }

            String nextLabelPrefix = inArrivalWindow
                ? NoorNativeStrings.pick(context, "✨ وقت رسید", "✨ Time Now", "✨ Es hora")
                : (isRamadanNow && activeTlIdx == 4
                    ? NoorNativeStrings.pick(context, "🌙 تا اذان افطار", "🌙 Until Iftar", "🌙 Hasta Iftar")
                    : (isRamadanNow && activeTlIdx == 0
                        ? NoorNativeStrings.pick(context, "🌙 تا اذان سحر", "🌙 Until Suhoor", "🌙 Hasta Fajr")
                        : NoorNativeStrings.pick(context, "تا وقت بعدی", "Next Prayer", "Próxima oración")));

            String nextPrayerMain = (activeTlIdx >= 0)
                ? (tlFullLabels[activeTlIdx] + " · " + tlDisplay[activeTlIdx])
                : NoorNativeStrings.appTitle(context);

            String collapsedTitle = (activeTlIdx >= 0)
                ? (inArrivalWindow
                    ? ("✨ " + tlCompactLabels[activeTlIdx] + " · " + tlDisplay[activeTlIdx])
                    : (isRamadanNow && activeTlIdx == 4
                        ? (NoorNativeStrings.pick(context, "افطار · ", "Iftar · ", "Iftar · ") + tlDisplay[activeTlIdx])
                        : (tlCompactLabels[activeTlIdx] + " · " + tlDisplay[activeTlIdx])))
                : NoorNativeStrings.appTitle(context);

            String collapsedSubtitle = (isRamadanNow && showHijriBadge)
                ? (NoorNativeStrings.pick(context, "روز " + NoorNativeStrings.toPersianDigits(String.valueOf(hDay)) + " رمضان · ", "Ramadan " + hDay + " · ", "Ramadán " + hDay + " · ") + cityPlain)
                : ((weekdayOnly.isEmpty() ? "" : (weekdayOnly + " · ")) + cityPlain);
            String expandedDateCity = dateHeader + " · " + cityPlain;

            String arrivalChip = NoorNativeStrings.pick(context, "✨ وقت رسید", "✨ Now", "✨ Ahora");
            String remainingChip = NoorNativeStrings.pick(context, "مانده", "left", "restante");
            String openChip = NoorNativeStrings.pick(context, "وقت سحر", "Sahar", "Sahar");

            RemoteViews collapsedViews = new RemoteViews(context.getPackageName(), R.layout.noor_header_notif_collapsed);
            collapsedViews.setTextViewText(R.id.hn_col_day_num, badgeDayText);
            collapsedViews.setTextViewText(R.id.hn_col_day_month, shortMonthText);
            collapsedViews.setTextViewText(R.id.hn_col_title, collapsedTitle);
            collapsedViews.setTextViewText(R.id.hn_col_subtitle, collapsedSubtitle);
            if (!weatherBadge.isEmpty()) {
                collapsedViews.setViewVisibility(R.id.hn_col_weather, View.VISIBLE);
                collapsedViews.setTextViewText(R.id.hn_col_weather, weatherBadge);
            } else {
                collapsedViews.setViewVisibility(R.id.hn_col_weather, View.GONE);
            }
            bindCountdown(
                collapsedViews,
                R.id.hn_col_chrono,
                R.id.hn_col_status,
                inArrivalWindow,
                nextEventMillis,
                nowMs,
                arrivalChip,
                remainingChip,
                openChip
            );

            RemoteViews expandedViews = new RemoteViews(context.getPackageName(), R.layout.noor_header_notif_expanded);
            expandedViews.setTextViewText(R.id.hn_exp_date_city, expandedDateCity);
            if (!weatherBadge.isEmpty()) {
                expandedViews.setViewVisibility(R.id.hn_exp_weather, View.VISIBLE);
                expandedViews.setTextViewText(R.id.hn_exp_weather, weatherBadge);
            } else {
                expandedViews.setViewVisibility(R.id.hn_exp_weather, View.GONE);
            }
            expandedViews.setTextViewText(R.id.hn_exp_next_label, nextLabelPrefix);
            expandedViews.setTextViewText(R.id.hn_exp_next_prayer, nextPrayerMain);
            bindCountdown(
                expandedViews,
                R.id.hn_exp_chrono,
                R.id.hn_exp_status,
                inArrivalWindow,
                nextEventMillis,
                nowMs,
                arrivalChip,
                remainingChip,
                openChip
            );

            int[] slotBoxIds = new int[] {
                R.id.hn_slot_fajr, R.id.hn_slot_sunrise, R.id.hn_slot_dhuhr, R.id.hn_slot_maghrib, R.id.hn_slot_midnight
            };
            int[] slotLblIds = new int[] {
                R.id.hn_lbl_fajr, R.id.hn_lbl_sunrise, R.id.hn_lbl_dhuhr, R.id.hn_lbl_maghrib, R.id.hn_lbl_midnight
            };
            int[] slotTimeIds = new int[] {
                R.id.hn_time_fajr, R.id.hn_time_sunrise, R.id.hn_time_dhuhr, R.id.hn_time_maghrib, R.id.hn_time_midnight
            };

            for (int i = 0; i < 5; i++) {
                boolean isHighlighted = (i == activeIdx);
                expandedViews.setTextViewText(slotLblIds[i], shortLabels[i]);
                expandedViews.setTextViewText(slotTimeIds[i], displayTimes[i]);
                expandedViews.setInt(
                    slotBoxIds[i],
                    "setBackgroundResource",
                    isHighlighted ? R.drawable.noor_widget_active_slot_bg : R.drawable.noor_widget_idle_slot_bg
                );
                expandedViews.setTextColor(slotLblIds[i], Color.parseColor(isHighlighted ? "#FEF08A" : "#A7F3D0"));
                expandedViews.setTextColor(slotTimeIds[i], Color.parseColor(isHighlighted ? "#FFFFFF" : "#ECFDF5"));
            }

            expandedViews.setViewVisibility(R.id.hn_exp_hijri, View.VISIBLE);
            expandedViews.setTextViewText(R.id.hn_exp_hijri, "🌙 " + hijriComputed);
            expandedViews.setTextViewText(R.id.hn_exp_brand, NoorNativeStrings.appTitle(context));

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

            builder.setContentTitle(collapsedTitle)
                .setContentText(expandedDateCity)
                .setContentIntent(contentPi)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setAutoCancel(false)
                .setShowWhen(false)
                .setUsesChronometer(false);

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                builder.setCustomContentView(collapsedViews);
                builder.setCustomBigContentView(expandedViews);
            } else {
                //noinspection deprecation
                builder.setContent(collapsedViews);
            }

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                builder.setVisibility(Notification.VISIBILITY_PUBLIC);
                builder.setCategory(Notification.CATEGORY_STATUS);
                builder.setColor(Color.parseColor("#06211B"));
            }
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
                //noinspection deprecation
                builder.setPriority(Notification.PRIORITY_LOW);
            }

            String lastRenderedBadge = prefs.getString("last_rendered_badge_day", "");
            if (!badgeDayText.equals(lastRenderedBadge)) {
                try { nm.cancel(NOTIF_ID); } catch (Exception ignored) {}
                prefs.edit().putString("last_rendered_badge_day", badgeDayText).apply();
            }
            nm.notify(NOTIF_ID, builder.build());
            scheduleSilentRefresh(context, nextRefreshAt);
        } catch (Exception ignored) {}
    }

    private static volatile long lastNativeWeatherAttemptMs = 0L;

    private static void maybeRefreshNativeWeatherAsync(
        final Context appCtx,
        final SharedPreferences prefs,
        final String lang,
        final long nowMs
    ) {
        if (appCtx == null || prefs == null) return;
        if (nowMs - lastNativeWeatherAttemptMs < 10L * 60L * 1000L) return;
        final String latStr = prefs.getString("header_lat", "").trim();
        final String lngStr = prefs.getString("header_lng", "").trim();
        if (latStr.isEmpty() || lngStr.isEmpty()) return;
        final String unit = prefs.getString("header_temp_unit", "C");
        lastNativeWeatherAttemptMs = nowMs;

        new Thread(() -> {
            java.net.HttpURLConnection conn = null;
            try {
                String urlStr = "https://api.open-meteo.com/v1/forecast?latitude=" + latStr
                    + "&longitude=" + lngStr
                    + "&current=temperature_2m,weather_code,is_day&timezone=auto";
                java.net.URL url = new java.net.URL(urlStr);
                conn = (java.net.HttpURLConnection) url.openConnection();
                conn.setConnectTimeout(7000);
                conn.setReadTimeout(7000);
                conn.setRequestProperty("User-Agent", "SaharTime-Android/3.6");
                if (conn.getResponseCode() != 200) return;

                java.io.BufferedReader br = new java.io.BufferedReader(
                    new java.io.InputStreamReader(conn.getInputStream(), "UTF-8")
                );
                StringBuilder sb = new StringBuilder();
                String line;
                while ((line = br.readLine()) != null) sb.append(line);
                br.close();

                org.json.JSONObject root = new org.json.JSONObject(sb.toString());
                org.json.JSONObject cur = root.optJSONObject("current");
                if (cur == null || !cur.has("temperature_2m")) return;
                double tempC = cur.getDouble("temperature_2m");
                int code = cur.optInt("weather_code", 0);
                boolean isDay = cur.optInt("is_day", 1) == 1;

                int displayVal = "F".equals(unit)
                    ? (int) Math.round((tempC * 9.0) / 5.0 + 32.0)
                    : (int) Math.round(tempC);
                String emoji;
                if (code >= 95) emoji = "⛈️";
                else if ((code >= 71 && code <= 77) || code == 85 || code == 86) emoji = "❄️";
                else if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) emoji = "🌧️";
                else if (code == 3 || code == 45 || code == 48) emoji = "☁️";
                else if (code == 1 || code == 2) emoji = isDay ? "⛅" : "🌙";
                else emoji = isDay ? "☀️" : "🌙";

                String numStr = "fa".equals(lang)
                    ? NoorNativeStrings.toPersianDigits(String.valueOf(displayVal))
                    : String.valueOf(displayVal);
                String freshBadge = emoji + " " + numStr + "°";

                SharedPreferences writable = appCtx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                writable.edit()
                    .putString("weather_badge", freshBadge)
                    .putLong("weather_updated_at", System.currentTimeMillis())
                    .apply();
                refreshHeaderNotification(appCtx);
            } catch (Exception ignored) {
            } finally {
                if (conn != null) conn.disconnect();
            }
        }, "NoorHeaderWeatherRefresh").start();
    }
}