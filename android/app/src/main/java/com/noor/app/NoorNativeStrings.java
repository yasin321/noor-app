package com.noor.app;

import android.content.Context;
import android.content.SharedPreferences;
import java.util.Locale;

public final class NoorNativeStrings {
    private static final String PREFS_NAME = "noor_widget_prefs";
    private static final String KEY_LANG = "lang";

    private NoorNativeStrings() {}

    public static String normalizeLang(String raw) {
        if (raw == null) return "fa";
        String lower = raw.trim().toLowerCase(Locale.US);
        if (lower.startsWith("en")) return "en";
        if (lower.startsWith("es")) return "es";
        if (lower.startsWith("fa")) return "fa";
        return "en";
    }

    public static String resolveLang(Context ctx) {
        try {
            if (ctx != null) {
                SharedPreferences prefs = NoorAlarmPlugin.getReadablePrefs(ctx, PREFS_NAME);
                String saved = prefs.getString(KEY_LANG, null);
                if (saved != null && !saved.trim().isEmpty()) {
                    return normalizeLang(saved);
                }
            }
        } catch (Exception ignored) {}
        String sysLang = Locale.getDefault() != null ? Locale.getDefault().getLanguage() : "fa";
        return normalizeLang(sysLang);
    }

    public static String saveLang(Context ctx, String rawLang) {
        String clean = normalizeLang(rawLang);
        try {
            if (ctx != null) {
                ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                    .edit()
                    .putString(KEY_LANG, clean)
                    .commit();
                NoorAlarmPlugin.mirrorPrefsToDeviceProtected(ctx, PREFS_NAME);
                NoorPrayerWidgetProvider.pushWidgetUpdate(ctx, null, null, null);
            }
        } catch (Exception ignored) {}
        return clean;
    }

    public static boolean isFa(Context ctx) {
        return "fa".equals(resolveLang(ctx));
    }

    public static Locale getLocale(Context ctx) {
        String lang = resolveLang(ctx);
        if ("en".equals(lang)) return Locale.US;
        if ("es".equals(lang)) return new Locale("es", "ES");
        return new Locale("fa", "IR");
    }

    public static String pick(Context ctx, String fa, String en, String es) {
        String lang = resolveLang(ctx);
        if ("en".equals(lang)) return en;
        if ("es".equals(lang)) return es;
        return fa;
    }

    public static String toPersianDigits(String input) {
        if (input == null) return "";
        StringBuilder sb = new StringBuilder(input.length());
        for (int i = 0; i < input.length(); i++) {
            char c = input.charAt(i);
            if (c >= '0' && c <= '9') {
                sb.append((char) ('\u06F0' + (c - '0')));
            } else {
                sb.append(c);
            }
        }
        return sb.toString();
    }

    public static String appTitle(Context ctx) {
        return pick(ctx, "وقت سحر", "Sahar Time", "Sahar Time");
    }

    public static String splashSubtitle(Context ctx) {
        return pick(
            ctx,
            "اوقات شرعی دقیق · مصحف عثمان‌طه · قبله‌نمای هوشمند · مسجدیاب",
            "Accurate Prayer Times · Quran · Smart Qibla · Mosque Finder",
            "Horarios de Oración · Corán · Qibla Inteligente · Mezquitas"
        );
    }

    public static String splashStudio(Context ctx) {
        return pick(
            ctx,
            "استودیو یاسین  •  Yasin Studio",
            "Crafted by Yasin Studio",
            "Creado por Yasin Studio"
        );
    }

    public static String splashDuaTranslation(Context ctx) {
        return pick(
            ctx,
            "خدایا برای مولای ما حضرت صاحب‌الزمان (عج) برکت و گشایش قرار ده",
            "O Allah, bless and grant peace to our Master, Imam al-Mahdi (AJ)",
            "Oh Allah, bendice y concede paz a nuestro Maestro (AJ)"
        );
    }

    public static String backExitToast(Context ctx) {
        return pick(
            ctx,
            "برای خروج از وقت سحر، یک بار دیگر بازگشت را بزنید",
            "Press Back again to exit Sahar Time",
            "Pulsa Atrás de nuevo para salir de Sahar Time"
        );
    }

    public static String defaultAlarmTitle(Context ctx) {
        return pick(ctx, "وقت اذان و نیایش", "Time for Prayer", "Hora de la Oración");
    }

    public static String defaultAlarmBody(Context ctx) {
        return pick(ctx, "حَیَّ عَلَی الصَّلَاة", "Hayya 'ala al-Salah — Come to Prayer", "Hayya 'ala al-Salah — Ven a la Oración");
    }

    public static String defaultFullAlarmBody(Context ctx) {
        return pick(
            ctx,
            "حَیَّ عَلَی الصَّلَاة — وقت فضیلت نماز فرا رسیده است",
            "Hayya 'ala al-Salah — It is time for prayer",
            "Hayya 'ala al-Salah — Ha llegado la hora de la oración"
        );
    }

    public static String defaultSurahTitle(Context ctx) {
        return pick(ctx, "تلاوت قرآن کریم", "Holy Quran Recitation", "Recitación del Sagrado Corán");
    }

    public static String defaultSurahBody(Context ctx) {
        return pick(ctx, "وقت تلاوت روزانه سوره", "Time for your daily Surah recitation", "Hora de tu recitación diaria");
    }

    public static String notifQuickStopHint(Context ctx) {
        return pick(
            ctx,
            "(فشردن ولوم یا قفل گوشی = توقف فوری)",
            "(Press Volume or Power button to stop)",
            "(Pulsa Volumen o Encendido para detener)"
        );
    }

    public static String notifStopAction(Context ctx) {
        return pick(ctx, "⏹️ توقف کامل صدا", "⏹️ Stop Audio", "⏹️ Detener Audio");
    }

    public static String channelName(Context ctx) {
        return pick(
            ctx,
            "پخش تمام‌صفحه اذان و سوره · وقت سحر",
            "Full-Screen Adhan & Quran · Sahar Time",
            "Adhan y Corán en Pantalla Completa · Sahar Time"
        );
    }

    public static String channelDesc(Context ctx) {
        return pick(
            ctx,
            "نمایش تمام‌صفحه روی قفل گوشی و پخش اذان، تواشیح و تلاوت سوره‌ها",
            "Full-screen lockscreen display for Adhan, pre-Adhan chants, and Quran recitations",
            "Pantalla completa en bloqueo para Adhan, súplicas y recitaciones del Corán"
        );
    }

    public static String alarmFooter(Context ctx) {
        return pick(
            ctx,
            "توقف سریع: فشردن دکمه‌های صدا (ولوم) یا قفل گوشی  •  وقت سحر",
            "Quick stop: Press Volume or Power button  •  Sahar Time",
            "Detener rápido: Pulsa Volumen o Encendido  •  Sahar Time"
        );
    }

    public static String openAppBtn(Context ctx) {
        return pick(ctx, "ورود به وقت سحر", "Open Sahar Time", "Abrir Sahar Time");
    }

    public static String speedNote(Context ctx, float playbackRate) {
        if (Math.abs(playbackRate - 1.0f) <= 0.04f) return "";
        String rateStr = String.format(Locale.US, "%.2gx", playbackRate);
        if (isFa(ctx)) {
            return "  •  سرعت " + toPersianDigits(rateStr);
        }
        return pick(ctx, "", "  •  Speed " + rateStr, "  •  Velocidad " + rateStr);
    }

    public static String widgetDefaultCity(Context ctx) {
        return pick(ctx, "📍 افق شهر شما", "📍 Your City", "📍 Tu Ciudad");
    }

    public static String widgetDefaultSubtitle(Context ctx) {
        return pick(ctx, "اوقات شرعی و ذکر روزانه", "Prayer Times & Daily Dhikr", "Horarios y Dhikr Diario");
    }

    public static String previewAudioTitle(Context ctx) {
        return pick(ctx, "پیش‌نمایش صوتی وقت سحر", "Sahar Time Audio Preview", "Vista Previa de Audio · Sahar Time");
    }

    public static String previewAudioBody(Context ctx) {
        return pick(ctx, "در حال پخش نمونه صوتی...", "Playing audio sample...", "Reproduciendo muestra de audio...");
    }

    public static String shareChooserTitle(Context ctx) {
        return pick(ctx, "اشتراک‌گذاری", "Share", "Compartir");
    }

    public static String errInvalidFileId(Context ctx) {
        return pick(ctx, "شناسه فایل معتبر نیست.", "Invalid file identifier.", "Identificador de archivo no válido.");
    }

    public static String errEmptyDownloadUrl(Context ctx) {
        return pick(ctx, "نشانی دانلود خالی است.", "Download URL is empty.", "La URL de descarga está vacía.");
    }

    public static String errDownloadIncomplete(Context ctx) {
        return pick(
            ctx,
            "دانلود کامل نشد؛ لطفاً اتصال اینترنت را بررسی کنید.",
            "Download incomplete; please check your internet connection.",
            "Descarga incompleta; verifica tu conexión a internet."
        );
    }
}