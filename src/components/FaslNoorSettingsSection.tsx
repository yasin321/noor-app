import { useState, useRef, useEffect } from 'react';
import { ArrowRight, Check, Play, Square, Sparkles, Moon, Image as ImageIcon } from 'lucide-react';
import { useTheme } from '@/hooks/useTheme';
import { toFaDigits } from '@/lib/jalali';
import { getHijriParts } from '@/lib/hijriCalendar';
import {
  FASL_DELAY_OPTIONS,
  FASL_PRAYER_OPTIONS,
  SUHOOR_OFFSET_OPTIONS,
  DUA_SAHAR_PREVIEW,
  loadFaslNoorConfig,
  saveFaslNoorConfig,
  updateFaslMonthConfig,
  type FaslMonthKey,
  type FaslNoorConfig,
  type FaslPrayerKey,
} from '@/lib/faslNoorStore';
import {
  RAJAB_POST_PRAYER_DUA,
  SHABAN_SALAWAT_DUA,
  getRamadanDailyDua,
} from '@/data/shiaIranCalendarData';
import { loadHeroConfig, saveHeroConfig } from '@/components/HeroHorizon30Gallery';
import { rescheduleAllReminders } from '@/lib/reminderService';

interface Props {
  onBack: () => void;
  notifEnabled: boolean;
}

export function FaslNoorSettingsSection({ onBack, notifEnabled }: Props) {
  const { theme } = useTheme();
  const todayHijri = getHijriParts(new Date());
  const defaultTab: FaslMonthKey = todayHijri.isRamadan
    ? 'ramadan'
    : todayHijri.isShaban
    ? 'shaban'
    : 'rajab';

  const [cfg, setCfg] = useState<FaslNoorConfig>(() => loadFaslNoorConfig());
  const [activeTab, setActiveTab] = useState<FaslMonthKey>(defaultTab);
  const [ramadanDayPreview, setRamadanDayPreview] = useState<number>(todayHijri.isRamadan ? todayHijri.hd : 1);
  const [occasionWallpaperOn, setOccasionWallpaperOn] = useState<boolean>(
    () => loadHeroConfig().mode === 'auto_occasion'
  );
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stopPreview = () => {
    if (audioRef.current) {
      try {
        audioRef.current.pause();
        audioRef.current.src = '';
      } catch {}
      audioRef.current = null;
    }
    setIsPreviewPlaying(false);
  };

  useEffect(() => () => stopPreview(), []);

  const commitConfig = (next: FaslNoorConfig, msg: string) => {
    setCfg(next);
    setFeedback(msg);
    void rescheduleAllReminders(notifEnabled);
  };

  const activeMonthCfg = cfg[activeTab];
  const activeDua =
    activeTab === 'rajab'
      ? RAJAB_POST_PRAYER_DUA
      : activeTab === 'shaban'
      ? SHABAN_SALAWAT_DUA
      : getRamadanDailyDua(ramadanDayPreview);

  const togglePrayer = (pk: FaslPrayerKey) => {
    const exists = activeMonthCfg.prayers.includes(pk);
    if (exists && activeMonthCfg.prayers.length === 1) {
      setFeedback('حداقل یک نماز باید برای پخش انتخاب باشد (یا کل ماه را خاموش کنید).');
      return;
    }
    const nextPrayers = exists
      ? activeMonthCfg.prayers.filter((x) => x !== pk)
      : [...activeMonthCfg.prayers, pk];
    const next = updateFaslMonthConfig(activeTab, { prayers: nextPrayers });
    commitConfig(next, '✨ نمازهای هدف با موفقیت ذخیره شد.');
  };

  const toggleAudioPreview = () => {
    if (isPreviewPlaying) {
      stopPreview();
      return;
    }
    try {
      const el = new Audio(activeDua.audioUrl);
      audioRef.current = el;
      el.onended = () => setIsPreviewPlaying(false);
      el.onerror = () => setIsPreviewPlaying(false);
      setIsPreviewPlaying(true);
      void el.play().catch(() => setIsPreviewPlaying(false));
    } catch {
      setIsPreviewPlaying(false);
    }
  };

  const monthMeta: { id: FaslMonthKey; titleFa: string; subFa: string }[] = [
    { id: 'rajab', titleFa: 'ماه رجب', subFa: 'دعای بعد نماز' },
    { id: 'shaban', titleFa: 'ماه شعبان', subFa: 'صلوات شعبانیه' },
    { id: 'ramadan', titleFa: 'ماه رمضان', subFa: '۳۰ دعای روزانه' },
  ];

  return (
    <div data-fasl-noor-settings="true" className="max-w-lg mx-auto px-4 pt-4 pb-36 space-y-4" dir="rtl">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            stopPreview();
            onBack();
          }}
          className="px-3 py-1.5 rounded-full border text-xs font-black flex items-center gap-1.5 active:scale-95"
          style={{ borderColor: theme.border, color: theme.text, background: theme.surface }}
        >
          <ArrowRight size={14} /> بازگشت
        </button>
        <div className="flex items-center gap-1.5">
          <Moon size={16} color="#FBBF24" />
          <h1 className="text-sm font-black text-app">فصل نور (رجب، شعبان، رمضان)</h1>
        </div>
      </div>

      {feedback && (
        <div
          className="px-3.5 py-2.5 rounded-2xl border text-xs font-bold text-center"
          style={{ background: 'rgba(16, 185, 129, 0.14)', borderColor: '#34D399', color: theme.text }}
        >
          {feedback}
        </div>
      )}

      {/* ۱. کنترل‌های اصلی (کاملاً اختیاری و ذخیره‌شونده) */}
      <div
        className="p-4 rounded-3xl border space-y-3"
        style={{
          background: 'linear-gradient(155deg, rgba(10, 48, 39, 0.8) 0%, rgba(5, 22, 18, 0.94) 100%)',
          borderColor: cfg.masterEnabled ? '#FBBF24' : 'rgba(52, 211, 153, 0.35)',
        }}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-black text-white">🌙 پخش خودکار دعاهای فصل نور</p>
            <p className="text-[10.5px] text-emerald-100/80 mt-0.5 leading-relaxed">
              کاملاً اختیاری — با فعال‌سازی، دعای مخصوص ماه رجب، شعبان و ۳۰ روز رمضان در زمان انتخابی پس از اذان پخش می‌شود.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-label="پخش خودکار فصل نور"
            aria-checked={cfg.masterEnabled}
            data-fasl-master-toggle="true"
            onClick={() => {
              const next = saveFaslNoorConfig({ masterEnabled: !cfg.masterEnabled });
              commitConfig(
                next,
                next.masterEnabled
                  ? '✨ پخش خودکار دعاهای فصل نور فعال و زمان‌بندی شد.'
                  : 'پخش خودکار فصل نور خاموش شد.'
              );
            }}
            className="w-11 h-6 rounded-full p-0.5 flex items-center shrink-0 transition-all"
            style={{
              background: cfg.masterEnabled ? '#10B981' : 'rgba(255,255,255,0.2)',
              justifyContent: cfg.masterEnabled ? 'flex-start' : 'flex-end',
            }}
          >
            <span className="w-5 h-5 rounded-full bg-white shadow flex items-center justify-center">
              {cfg.masterEnabled && <Check size={11} color="#065F46" strokeWidth={3} />}
            </span>
          </button>
        </div>

        {/* سوییچ نمایش نوار مسیر فصل نور در صفحه خانه */}
        <div className="pt-2.5 border-t flex items-center justify-between gap-3" style={{ borderColor: 'rgba(255,255,255,0.12)' }}>
          <div className="min-w-0">
            <p className="text-[11.5px] font-bold text-white">نوار خط ممتد مسیر ماه در صفحه خانه</p>
            <p className="text-[10px] text-emerald-100/70">نمایش هلال ماه، شمارش تا رمضان و دسترسی یک‌لمسی به دعای امروز</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-label="نوار مسیر فصل نور در صفحه خانه"
            aria-checked={cfg.showHomeStrip}
            data-fasl-strip-toggle="true"
            onClick={() => {
              const next = saveFaslNoorConfig({ showHomeStrip: !cfg.showHomeStrip });
              setCfg(next);
              setFeedback(next.showHomeStrip ? 'نوار مسیر فصل نور روی صفحه خانه فعال شد.' : 'نوار مسیر فصل نور از صفحه خانه مخفی شد.');
            }}
            className="w-11 h-6 rounded-full p-0.5 flex items-center shrink-0 transition-all"
            style={{
              background: cfg.showHomeStrip ? '#10B981' : 'rgba(255,255,255,0.2)',
              justifyContent: cfg.showHomeStrip ? 'flex-start' : 'flex-end',
            }}
          >
            <span className="w-5 h-5 rounded-full bg-white shadow block" />
          </button>
        </div>

        {/* سوییچ والپیپر خودکار مناسبتی */}
        <div className="pt-2.5 border-t flex items-center justify-between gap-3" style={{ borderColor: 'rgba(255,255,255,0.12)' }}>
          <div className="min-w-0">
            <p className="text-[11.5px] font-bold text-white flex items-center gap-1.5">
              <ImageIcon size={13} color="#FBBF24" /> تغییر خودکار والپیپر با مناسبت‌ها
            </p>
            <p className="text-[10px] text-emerald-100/70">
              در شهادت‌ها، اعیاد، رمضان و نوروز افق خانه خودکار عوض می‌شود (خاموش = والپیپر دستی شما)
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-label="تغییر خودکار والپیپر با مناسبت‌ها"
            aria-checked={occasionWallpaperOn}
            data-occasion-wallpaper-toggle="true"
            onClick={() => {
              const nextOn = !occasionWallpaperOn;
              const prevHero = loadHeroConfig();
              saveHeroConfig({
                ...prevHero,
                mode: nextOn ? 'auto_occasion' : 'manual',
              });
              setOccasionWallpaperOn(nextOn);
              setFeedback(
                nextOn
                  ? '✨ تغییر خودکار والپیپر هدر بر اساس مناسبت‌های تقویم فعال شد.'
                  : 'والپیپر هدر روی حالت دستی شما قفل شد.'
              );
            }}
            className="w-11 h-6 rounded-full p-0.5 flex items-center shrink-0 transition-all"
            style={{
              background: occasionWallpaperOn ? '#FBBF24' : 'rgba(255,255,255,0.2)',
              justifyContent: occasionWallpaperOn ? 'flex-start' : 'flex-end',
            }}
          >
            <span className="w-5 h-5 rounded-full bg-white shadow block" />
          </button>
        </div>
      </div>

      {/* ۲. انتخاب ماه (رجب / شعبان / رمضان) */}
      <div className="grid grid-cols-3 gap-2">
        {monthMeta.map((m) => {
          const active = activeTab === m.id;
          const isCurrentHijri =
            (m.id === 'rajab' && todayHijri.isRajab) ||
            (m.id === 'shaban' && todayHijri.isShaban) ||
            (m.id === 'ramadan' && todayHijri.isRamadan);
          return (
            <button
              key={m.id}
              type="button"
              data-fasl-month-tab={m.id}
              onClick={() => {
                stopPreview();
                setActiveTab(m.id);
              }}
              className="p-2.5 rounded-2xl border text-center transition-all active:scale-95"
              style={{
                background: active ? theme.primary : theme.surface,
                borderColor: active ? theme.primary : isCurrentHijri ? '#FBBF24' : theme.border,
                color: active ? theme.bg : theme.text,
              }}
            >
              <span className="text-xs font-black block">{m.titleFa}</span>
              <span className="text-[9.5px] block mt-0.5 opacity-80">{isCurrentHijri ? '✨ ماه جاری' : m.subFa}</span>
            </button>
          );
        })}
      </div>

      {/* ۳. تنظیمات اختصاصی ماه انتخاب‌شده */}
      <div
        className={`p-4 rounded-3xl border space-y-3.5 transition-opacity ${cfg.masterEnabled ? 'opacity-100' : 'opacity-55'}`}
        style={{ background: theme.surface, borderColor: theme.border }}
      >
        {!cfg.masterEnabled && (
          <div
            className="px-3 py-1.5 rounded-xl border text-[10.5px] font-bold text-center"
            style={{ background: 'rgba(251, 191, 36, 0.1)', borderColor: 'rgba(251, 191, 36, 0.35)', color: '#FEF08A' }}
          >
            برای فعال شدن زمان‌بندی خودکار، ابتدا سوییچ «پخش خودکار دعاهای فصل نور» را در بالا روشن کنید.
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-black text-app">وضعیت {monthMeta.find((x) => x.id === activeTab)?.titleFa}</p>
            <p className="text-[10px] text-muted">خاموش یا روشن کردن مستقل برای همین ماه</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={activeMonthCfg.enabled}
            onClick={() => {
              const next = updateFaslMonthConfig(activeTab, { enabled: !activeMonthCfg.enabled });
              commitConfig(next, 'تنظیمات این ماه ذخیره شد.');
            }}
            className="w-11 h-6 rounded-full p-0.5 flex items-center shrink-0 transition-all"
            style={{
              background: activeMonthCfg.enabled ? '#10B981' : 'rgba(255,255,255,0.18)',
              justifyContent: activeMonthCfg.enabled ? 'flex-start' : 'flex-end',
            }}
          >
            <span className="w-5 h-5 rounded-full bg-white shadow block" />
          </button>
        </div>

        {/* انتخاب نمازهای هدف */}
        <div className="space-y-1.5">
          <p className="text-[11px] font-bold text-app">بعد از کدام نمازها پخش شود؟</p>
          <div className="grid grid-cols-5 gap-1.5">
            {FASL_PRAYER_OPTIONS.map((p) => {
              const selected = activeMonthCfg.prayers.includes(p.key);
              return (
                <button
                  key={p.key}
                  type="button"
                  data-fasl-prayer={p.key}
                  aria-pressed={selected}
                  onClick={() => togglePrayer(p.key)}
                  className="py-2 rounded-xl border text-[11px] font-black text-center transition-all active:scale-95"
                  style={{
                    background: selected ? theme.primary : theme.bg,
                    borderColor: selected ? theme.primary : theme.border,
                    color: selected ? theme.bg : theme.textMuted,
                  }}
                >
                  {p.labelFa}
                </button>
              );
            })}
          </div>
        </div>

        {/* انتخاب فاصله زمانی پس از اذان */}
        <div className="space-y-1.5">
          <p className="text-[11px] font-bold text-app">چند دقیقه بعد از اذان پخش شود؟</p>
          <div className="grid grid-cols-5 gap-1.5">
            {FASL_DELAY_OPTIONS.map((min) => {
              const selected = activeMonthCfg.delayMinutes === min;
              return (
                <button
                  key={min}
                  type="button"
                  data-fasl-delay={String(min)}
                  aria-pressed={selected}
                  onClick={() => {
                    const next = updateFaslMonthConfig(activeTab, { delayMinutes: min });
                    commitConfig(next, `زمان پخش روی ${toFaDigits(min)} دقیقه بعد از اذان ذخیره شد.`);
                  }}
                  className="py-2 rounded-xl border text-[10.5px] font-black text-center transition-all active:scale-95"
                  style={{
                    background: selected ? 'rgba(251, 191, 36, 0.22)' : theme.bg,
                    borderColor: selected ? '#FBBF24' : theme.border,
                    color: selected ? '#FEF08A' : theme.textMuted,
                  }}
                >
                  +{toFaDigits(min)} دق
                </button>
              );
            })}
          </div>
        </div>

        {/* نوع اجرا */}
        <div className="grid grid-cols-2 gap-1.5">
          {(
            [
              { id: 'audio_and_text', lbl: '🔊 صوتی + متن قفل صفحه' },
              { id: 'silent_notif', lbl: '🔕 فقط اعلان متنی بی‌صدا' },
            ] as const
          ).map((opt) => {
            const active = activeMonthCfg.deliveryMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  const next = updateFaslMonthConfig(activeTab, { deliveryMode: opt.id });
                  commitConfig(next, 'نوع اجرای یادآور ذخیره شد.');
                }}
                className="py-2 px-2 rounded-xl border text-[10.5px] font-black text-center"
                style={{
                  background: active ? 'rgba(16, 185, 129, 0.2)' : theme.bg,
                  borderColor: active ? '#34D399' : theme.border,
                  color: active ? theme.text : theme.textMuted,
                }}
              >
                {opt.lbl}
              </button>
            );
          })}
        </div>

        {/* ویژه ماه رمضان: یادآور ۵ دقیقه پیش از افطار + بیدارباش سحرگاه و دعای سحر */}
        {activeTab === 'ramadan' && (
          <div className="space-y-3 pt-2 border-t" style={{ borderColor: theme.border }}>
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold text-app">نوای ربنا ۵ دقیقه پیش از افطار</p>
                <p className="text-[10px] text-muted">پخش خودکار پیش از اذان مغرب در ۳۰ روز رمضان</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(cfg.ramadan.preIftarRabbana)}
                onClick={() => {
                  const next = updateFaslMonthConfig('ramadan', { preIftarRabbana: !cfg.ramadan.preIftarRabbana });
                  commitConfig(next, 'تنظیم ربنای پیش از افطار ذخیره شد.');
                }}
                className="w-11 h-6 rounded-full p-0.5 flex items-center shrink-0"
                style={{
                  background: cfg.ramadan.preIftarRabbana ? '#10B981' : 'rgba(255,255,255,0.18)',
                  justifyContent: cfg.ramadan.preIftarRabbana ? 'flex-start' : 'flex-end',
                }}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow block" />
              </button>
            </div>

            {/* بخش مستقل بیدارباش سحرگاه و دعای سحر ماه رمضان */}
            <div
              data-ramadan-suhoor-card="true"
              className="p-3.5 rounded-2xl border space-y-2.5"
              style={{
                background: 'linear-gradient(155deg, rgba(16, 185, 129, 0.12), rgba(251, 191, 36, 0.06))',
                borderColor: cfg.ramadan.suhoorEnabled ? 'rgba(251, 191, 36, 0.45)' : theme.border,
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="text-[11.5px] font-black text-app">🌙 بیدارباش سحرگاه و دعای سحر</p>
                    <span
                      className="px-2 py-0.5 rounded-full text-[9.5px] font-black"
                      style={{
                        background: todayHijri.isRamadan ? 'rgba(16,185,129,0.22)' : 'rgba(251,191,36,0.16)',
                        color: todayHijri.isRamadan ? '#6EE7B7' : '#FDE68A',
                      }}
                    >
                      {todayHijri.isRamadan ? '✨ فعال در رمضان' : 'پیش‌نمایش · خودکار در رمضان'}
                    </span>
                  </div>
                  <p className="text-[10px] text-muted mt-0.5 leading-relaxed">
                    فقط در ۳۰ شب ماه مبارک رمضان، نسبت به اذان صبح همان روز بیدارتان می‌کند (خارج از رمضان زنگ نمی‌زند).
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-label="بیدارباش سحرگاه و دعای سحر"
                  aria-checked={Boolean(cfg.ramadan.suhoorEnabled)}
                  data-ramadan-suhoor-toggle="true"
                  onClick={() => {
                    const next = updateFaslMonthConfig('ramadan', { suhoorEnabled: !cfg.ramadan.suhoorEnabled });
                    commitConfig(
                      next,
                      next.ramadan.suhoorEnabled
                        ? '🌙 بیدارباش سحرگاه و دعای سحر برای ماه رمضان فعال شد.'
                        : 'بیدارباش سحرگاه ماه رمضان خاموش شد.'
                    );
                  }}
                  className="w-11 h-6 rounded-full p-0.5 flex items-center shrink-0"
                  style={{
                    background: cfg.ramadan.suhoorEnabled ? '#FBBF24' : 'rgba(255,255,255,0.18)',
                    justifyContent: cfg.ramadan.suhoorEnabled ? 'flex-start' : 'flex-end',
                  }}
                >
                  <span className="w-5 h-5 rounded-full bg-white shadow block" />
                </button>
              </div>

              {cfg.ramadan.suhoorEnabled && (
                <div className="space-y-2.5 pt-1">
                  <div className="space-y-1">
                    <p className="text-[10.5px] font-bold text-app">چند دقیقه پیش از اذان صبح بیدار شوید؟</p>
                    <div className="grid grid-cols-4 gap-1.5">
                      {SUHOOR_OFFSET_OPTIONS.map((min) => {
                        const sel = (cfg.ramadan.suhoorMinutesBeforeFajr ?? 45) === min;
                        return (
                          <button
                            key={min}
                            type="button"
                            data-ramadan-suhoor-offset={String(min)}
                            aria-pressed={sel}
                            onClick={() => {
                              const next = updateFaslMonthConfig('ramadan', { suhoorMinutesBeforeFajr: min });
                              commitConfig(next, `بیدارباش سحرگاه روی ${toFaDigits(min)} دقیقه پیش از اذان صبح ذخیره شد.`);
                            }}
                            className="py-1.5 rounded-xl border text-[10.5px] font-black text-center transition-all active:scale-95"
                            style={{
                              background: sel ? 'rgba(251, 191, 36, 0.24)' : theme.bg,
                              borderColor: sel ? '#FBBF24' : theme.border,
                              color: sel ? '#FEF08A' : theme.textMuted,
                            }}
                          >
                            {toFaDigits(min)} دق قبل
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[10.5px] font-bold text-app">⏳ یادآور ملایم ۱۰ دقیقه تا امساک</span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={Boolean(cfg.ramadan.suhoorImsakReminder)}
                      data-ramadan-imsak-toggle="true"
                      onClick={() => {
                        const next = updateFaslMonthConfig('ramadan', {
                          suhoorImsakReminder: !cfg.ramadan.suhoorImsakReminder,
                        });
                        commitConfig(next, 'تنظیم یادآور امساک سحرگاه ذخیره شد.');
                      }}
                      className="w-10 h-5 rounded-full p-0.5 flex items-center shrink-0"
                      style={{
                        background: cfg.ramadan.suhoorImsakReminder ? '#10B981' : 'rgba(255,255,255,0.18)',
                        justifyContent: cfg.ramadan.suhoorImsakReminder ? 'flex-start' : 'flex-end',
                      }}
                    >
                      <span className="w-4 h-4 rounded-full bg-white shadow block" />
                    </button>
                  </div>

                  <p className="text-[10.5px] text-amber-100/90 leading-relaxed pt-1.5 border-t border-white/10">
                    {DUA_SAHAR_PREVIEW.arabic}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ۴. پیش‌نمایش آفلاین متن و صوت دعای این ماه (با انتخاب روز ۱ تا ۳۰ برای رمضان) */}
      <div className="p-4 rounded-3xl border space-y-2.5" style={{ background: theme.surface, borderColor: theme.border }}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="text-[10px] font-black text-primary flex items-center gap-1">
              <Sparkles size={11} /> {activeDua.badgeFa}
            </span>
            <h2 className="text-xs font-black text-app mt-0.5">{activeDua.titleFa}</h2>
          </div>
          {activeDua.audioUrl ? (
            <button
              type="button"
              onClick={toggleAudioPreview}
              className="px-3 py-1.5 rounded-full border text-[11px] font-black flex items-center gap-1 shrink-0 active:scale-95"
              style={{
                background: isPreviewPlaying ? 'rgba(239,68,68,0.18)' : 'rgba(16,185,129,0.16)',
                borderColor: isPreviewPlaying ? '#F87171' : '#34D399',
                color: theme.text,
              }}
            >
              {isPreviewPlaying ? <Square size={11} fill="currentColor" /> : <Play size={11} fill="currentColor" />}
              <span>{isPreviewPlaying ? 'توقف' : 'پخش صوت دقیق'}</span>
            </button>
          ) : (
            <span className="px-2.5 py-1 rounded-full border text-[10px] font-bold text-muted shrink-0" style={{ borderColor: theme.border }}>
              متن کامل آفلاین
            </span>
          )}
        </div>

        {activeTab === 'ramadan' && (
          <div className="flex items-center gap-1 overflow-x-auto pb-1">
            {Array.from({ length: 30 }, (_, i) => i + 1).map((d) => {
              const sel = ramadanDayPreview === d;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => setRamadanDayPreview(d)}
                  className="w-7 h-7 rounded-lg border text-[10px] font-black shrink-0"
                  style={{
                    background: sel ? theme.primary : theme.bg,
                    borderColor: sel ? theme.primary : theme.border,
                    color: sel ? theme.bg : theme.textMuted,
                  }}
                >
                  {toFaDigits(d)}
                </button>
              );
            })}
          </div>
        )}

        <p className="text-sm font-bold text-app leading-loose">{activeDua.arabic}</p>
        <p className="text-[11px] text-muted leading-relaxed pt-2 border-t" style={{ borderColor: theme.border }}>
          {activeDua.persian}
        </p>
      </div>
    </div>
  );
}