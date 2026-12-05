package com.noor.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.View;
import android.widget.RemoteViews;
import java.util.Calendar;

public class NoorPrayerWidgetProvider extends AppWidgetProvider {
    private static final String PREFS_NAME = "noor_widget_prefs";
    public static final String ACTION_AUTO_REFRESH = "com.noor.app.ACTION_WIDGET_AUTO_REFRESH";
    private static final int AUTO_REFRESH_REQ_CODE = 94127;
    private static final long ADHAN_ARRIVAL_WINDOW_MS = 3L * 60L * 1000L; // ۳ دقیقه پس از رسیدن اذان

    private static final int[] SLOT_CONTAINER_IDS = new int[] {
        R.id.widget_slot_fajr,
        R.id.widget_slot_sunrise,
        R.id.widget_slot_dhuhr,
        R.id.widget_slot_maghrib,
        R.id.widget_slot_midnight
    };

    private static final int[] SLOT_LABEL_IDS = new int[] {
        R.id.widget_label_fajr,
        R.id.widget_label_sunrise,
        R.id.widget_label_dhuhr,
        R.id.widget_label_maghrib,
        R.id.widget_label_midnight
    };

    private static final int[] SLOT_TIME_IDS = new int[] {
        R.id.widget_time_fajr,
        R.id.widget_time_sunrise,
        R.id.widget_time_dhuhr,
        R.id.widget_time_maghrib,
        R.id.widget_time_midnight
    };

    private static final String[] LABELS_FA_SHORT = new String[] { "صبح", "طلوع", "ظهر", "مغرب", "نیمه‌شب" };
    private static final String[] LABELS_FA_FULL = new String[] { "اذان صبح", "طلوع آفتاب", "اذان ظهر", "اذان مغرب", "نیمه‌شب شرعی" };
    private static final String[] LABELS_EN_SHORT = new String[] { "Fajr", "Sunrise", "Dhuhr", "Maghrib", "Midnight" };
    private static final String[] LABELS_EN_FULL = new String[] { "Fajr Adhan", "Sunrise", "Dhuhr Adhan", "Maghrib Adhan", "Midnight" };
    private static final String[] LABELS_ES_SHORT = new String[] { "Fajr", "Alba", "Dhuhr", "Magrib", "Noche" };
    private static final String[] LABELS_ES_FULL = new String[] { "Adhan Fajr", "Salida del sol", "Adhan Dhuhr", "Adhan Magrib", "Medianoche" };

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

    public static String getDynamicHourlyAndDailyDhikr(String lang) {
        Calendar cal = Calendar.getInstance();
        int dayOfWeek = cal.get(Calendar.DAY_OF_WEEK);
        int hour = cal.get(Calendar.HOUR_OF_DAY);

        if ("en".equals(lang)) {
            if (hour >= 3 && hour < 6) return "🌌 Dawn Dhikr: SubhanAllah wa bihamdih";
            if (hour >= 6 && hour < 12) return "☀️ Morning Dhikr: Alhamdulillah Rabbil Alamin";
            if (hour >= 12 && hour < 17) return "🕌 Midday Dhikr: La hawla wa la quwwata illa billah";
            if (hour >= 17 && hour < 21) return "🌙 Evening Dhikr: Astaghfirullah wa atubu ilayh";
            return "✨ Night Peace: Allahumma salli ala Muhammad wa Ali Muhammad";
        }
        if ("es".equals(lang)) {
            if (hour >= 3 && hour < 6) return "🌌 Dhikr del Alba: SubhanAllah wa bihamdih";
            if (hour >= 6 && hour < 12) return "☀️ Mañana: Alhamdulillah Rabbil Alamin";
            if (hour >= 12 && hour < 17) return "🕌 Mediodía: La hawla wa la quwwata illa billah";
            if (hour >= 17 && hour < 21) return "🌙 Atardecer: Astaghfirullah wa atubu ilayh";
            return "✨ Paz Nocturna: Allahumma salli ala Muhammad";
        }

        String dayDhikr;
        String dayName;
        switch (dayOfWeek) {
            case Calendar.SATURDAY:
                dayName = "شنبه";
                dayDhikr = "يَا رَبَّ الْعَالَمِينَ";
                break;
            case Calendar.SUNDAY:
                dayName = "یکشنبه";
                dayDhikr = "يَا ذَا الْجَلَالِ وَالْإِكْرَامِ";
                break;
            case Calendar.MONDAY:
                dayName = "دوشنبه";
                dayDhikr = "يَا قَاضِيَ الْحَاجَاتِ";
                break;
            case Calendar.TUESDAY:
                dayName = "سه‌شنبه";
                dayDhikr = "يَا أَرْحَمَ الرَّاحِمِينَ";
                break;
            case Calendar.WEDNESDAY:
                dayName = "چهارشنبه";
                dayDhikr = "يَا حَيُّ يَا قَيُّومُ";
                break;
            case Calendar.THURSDAY:
                dayName = "پنجشنبه";
                dayDhikr = "لَا إِلَهَ إِلَّا اللَّهُ الْمَلِكُ الْحَقُّ الْمُبِينُ";
                break;
            case Calendar.FRIDAY:
            default:
                dayName = "جمعه";
                dayDhikr = "اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَآلِ مُحَمَّدٍ وَعَجِّلْ فَرَجَهُمْ";
                break;
        }

        if (hour >= 3 && hour < 6) {
            return "🌌 ذکر سحر: اللَّهُمَّ بَارِكْ لِمَوْلَانَا صَاحِبِ الزَّمَانِ";
        } else if (hour >= 6 && hour < 11) {
            return "☀️ ذکر " + dayName + ": " + dayDhikr;
        } else if (hour >= 11 && hour < 15) {
            return "🕌 وقت ظهر (" + dayName + "): " + dayDhikr;
        } else if (hour >= 15 && hour < 18) {
            return "🌿 ذکر عصر: أَسْتَغْفِرُ اللَّهَ رَبِّي وَأَتُوبُ إِلَيْهِ";
        } else if (hour >= 18 && hour < 21) {
            return "🌙 ذکر شامگاه (" + dayName + "): " + dayDhikr;
        } else {
            return "✨ پیش از خواب: سوره واقعه و تسبیحات حضرت زهرا (س)";
        }
    }

    private static void scheduleSilentWidgetRefresh(Context context, long triggerAtMillis) {
        try {
            if (triggerAtMillis <= System.currentTimeMillis() + 500L) return;
            AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            Intent intent = new Intent(context, NoorPrayerWidgetProvider.class);
            intent.setAction(ACTION_AUTO_REFRESH);
            PendingIntent pi = PendingIntent.getBroadcast(
                context,
                AUTO_REFRESH_REQ_CODE,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            boolean canExact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || am.canScheduleExactAlarms();
            if (canExact) {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC, triggerAtMillis, pi);
            } else {
                am.setAndAllowWhileIdle(AlarmManager.RTC, triggerAtMillis, pi);
            }
        } catch (Exception ignored) {
        }
    }

    private static void cancelSilentWidgetRefresh(Context context) {
        try {
            AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            Intent intent = new Intent(context, NoorPrayerWidgetProvider.class);
            intent.setAction(ACTION_AUTO_REFRESH);
            PendingIntent pi = PendingIntent.getBroadcast(
                context,
                AUTO_REFRESH_REQ_CODE,
                intent,
                PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE
            );
            if (pi != null) {
                am.cancel(pi);
                pi.cancel();
            }
        } catch (Exception ignored) {
        }
    }

    public static void pushWidgetUpdate(Context context, String title, String nextPrayer, String subtitle) {
        try {
            SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            if (title != null || nextPrayer != null || subtitle != null) {
                SharedPreferences.Editor ed = prefs.edit();
                if (title != null) ed.putString("title", title);
                if (nextPrayer != null) ed.putString("nextPrayer", nextPrayer);
                if (subtitle != null) ed.putString("subtitle", subtitle);
                ed.commit();
            }

            String lang = NoorNativeStrings.resolveLang(context);
            boolean isFa = "fa".equals(lang);
            boolean isEs = "es".equals(lang);

            String appBrand = NoorNativeStrings.appTitle(context);
            String savedTitle = prefs.getString("title", NoorNativeStrings.widgetDefaultCity(context));
            String savedDate = prefs.getString("dateText", "");
            String savedSub = prefs.getString("subtitle", appBrand);
            String headerRight = (savedDate != null && !savedDate.trim().isEmpty())
                ? (appBrand + " · " + savedDate.trim())
                : savedSub;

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

            long nowMs = System.currentTimeMillis();
            Calendar todayCal = Calendar.getInstance();
            todayCal.setTimeInMillis(nowMs);

            boolean inArrivalWindow = false;
            int activeIdx = -1;
            long nextEventMillis = -1L;
            long nextRefreshAt = -1L;

            for (int i = 0; i < 5; i++) {
                if (!isMainAdhanSlot(i) || mins[i] < 0) continue;
                for (int dayOffset = -1; dayOffset <= 0; dayOffset++) {
                    long slotMs = makeSlotMillis(todayCal, dayOffset, mins[i]);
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
                        long slotMs = makeSlotMillis(todayCal, dayOffset, mins[i]);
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

            AppWidgetManager gm = AppWidgetManager.getInstance(context);
            ComponentName cn = new ComponentName(context, NoorPrayerWidgetProvider.class);
            int[] ids = gm.getAppWidgetIds(cn);
            if (ids == null || ids.length == 0) {
                cancelSilentWidgetRefresh(context);
                return;
            }

            if (nextRefreshAt > nowMs) {
                scheduleSilentWidgetRefresh(context, nextRefreshAt);
            }

            Intent launchIntent = new Intent(context, MainActivity.class);
            PendingIntent pendingIntent = PendingIntent.getActivity(
                context, 0, launchIntent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );

            String[] shortLabels = isFa ? LABELS_FA_SHORT : (isEs ? LABELS_ES_SHORT : LABELS_EN_SHORT);
            String[] fullLabels = isFa ? LABELS_FA_FULL : (isEs ? LABELS_ES_FULL : LABELS_EN_FULL);
            String dynamicDhikr = getDynamicHourlyAndDailyDhikr(lang);

            String heroTopLabel;
            String heroMainText;
            if (activeIdx >= 0) {
                if (inArrivalWindow) {
                    heroTopLabel = NoorNativeStrings.pick(context, "وقت فضیلت نماز", "Prayer Time", "Hora de Oración");
                    heroMainText = fullLabels[activeIdx] + " · " + displayTimes[activeIdx];
                } else {
                    heroTopLabel = NoorNativeStrings.pick(context, "تا اذان بعدی", "Next Prayer", "Próxima Oración");
                    heroMainText = fullLabels[activeIdx] + " · " + displayTimes[activeIdx];
                }
            } else {
                heroTopLabel = NoorNativeStrings.pick(context, "تا اذان بعدی", "Next Prayer", "Próxima Oración");
                heroMainText = prefs.getString("nextPrayer", appBrand);
            }

            for (int appWidgetId : ids) {
                RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.noor_prayer_widget);
                views.setTextViewText(R.id.widget_title, savedTitle);
                views.setTextViewText(R.id.widget_subtitle, headerRight);
                views.setTextViewText(R.id.widget_next_label, heroTopLabel);
                views.setTextViewText(R.id.widget_next_prayer, heroMainText);

                if (inArrivalWindow) {
                    views.setViewVisibility(R.id.widget_countdown_chronometer, View.GONE);
                    views.setTextViewText(
                        R.id.widget_countdown_status,
                        NoorNativeStrings.pick(context, "✨ وقت اذان رسید", "✨ Time Now", "✨ Es hora")
                    );
                    views.setTextColor(R.id.widget_countdown_status, Color.parseColor("#FEF08A"));
                } else if (nextEventMillis > nowMs) {
                    long remainingMs = nextEventMillis - nowMs;
                    long baseElapsed = SystemClock.elapsedRealtime() + remainingMs;
                    views.setViewVisibility(R.id.widget_countdown_chronometer, View.VISIBLE);
                    views.setChronometer(R.id.widget_countdown_chronometer, baseElapsed, "%s", true);
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                        views.setChronometerCountDown(R.id.widget_countdown_chronometer, true);
                    }
                    views.setTextViewText(
                        R.id.widget_countdown_status,
                        NoorNativeStrings.pick(context, "مانده", "remaining", "restante")
                    );
                    views.setTextColor(R.id.widget_countdown_status, Color.parseColor("#FDE68A"));
                } else {
                    views.setViewVisibility(R.id.widget_countdown_chronometer, View.GONE);
                    views.setTextViewText(
                        R.id.widget_countdown_status,
                        NoorNativeStrings.pick(context, "مشاهده", "Open app", "Abrir")
                    );
                }

                for (int i = 0; i < 5; i++) {
                    boolean isActive = (i == activeIdx);
                    views.setTextViewText(SLOT_LABEL_IDS[i], shortLabels[i]);
                    views.setTextViewText(SLOT_TIME_IDS[i], displayTimes[i]);
                    views.setInt(
                        SLOT_CONTAINER_IDS[i],
                        "setBackgroundResource",
                        isActive ? R.drawable.noor_widget_active_slot_bg : R.drawable.noor_widget_idle_slot_bg
                    );
                    views.setTextColor(SLOT_LABEL_IDS[i], Color.parseColor(isActive ? "#FEF08A" : "#A7F3D0"));
                    views.setTextColor(SLOT_TIME_IDS[i], Color.parseColor(isActive ? "#FBBF24" : "#FFFFFF"));
                }

                Bundle opts = gm.getAppWidgetOptions(appWidgetId);
                int minH = opts != null ? opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 0) : 0;
                boolean showDhikr = (minH == 0 || minH >= 150);
                views.setViewVisibility(R.id.widget_dhikr_box, showDhikr ? View.VISIBLE : View.GONE);
                views.setTextViewText(R.id.widget_dynamic_dhikr, dynamicDhikr);

                views.setOnClickPendingIntent(R.id.widget_root, pendingIntent);
                gm.updateAppWidget(appWidgetId, views);
            }
        } catch (Exception ignored) {
        }
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (intent == null || intent.getAction() == null) return;
        String act = intent.getAction();
        if (ACTION_AUTO_REFRESH.equals(act)
            || Intent.ACTION_TIME_CHANGED.equals(act)
            || Intent.ACTION_TIMEZONE_CHANGED.equals(act)
            || Intent.ACTION_DATE_CHANGED.equals(act)
            || Intent.ACTION_MY_PACKAGE_REPLACED.equals(act)) {
            pushWidgetUpdate(context, null, null, null);
        }
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        pushWidgetUpdate(context, null, null, null);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager appWidgetManager, int appWidgetId, Bundle newOptions) {
        super.onAppWidgetOptionsChanged(context, appWidgetManager, appWidgetId, newOptions);
        pushWidgetUpdate(context, null, null, null);
    }

    @Override
    public void onDisabled(Context context) {
        super.onDisabled(context);
        cancelSilentWidgetRefresh(context);
    }
}