import { createPortal } from 'react-dom';
import { Sparkles, X, BookOpen, MoonStar, BellRing, HeartHandshake } from 'lucide-react';
import { useTheme } from '@/hooks/useTheme';
import { useI18n } from '@/i18n';
import { useBackHandler } from '@/lib/backNavigation';

export const APP_WHATS_NEW_VERSION = '3.0.300';
export const WHATS_NEW_SEEN_KEY = 'noor_last_seen_app_version_v1';
const TUTORIAL_SEEN_KEY = 'noor_tutorial_seen_v1';

/**
 * Global UX Standard (1 modal/session, zero modal fatigue):
 * - Fresh installs NEVER see What's New (they see Onboarding, and we stamp the version).
 * - Returning users who just updated from an older version see What's New ONCE.
 */
export function shouldShowWhatsNewAfterUpdate(): boolean {
  try {
    const tutorialSeen =
      localStorage.getItem(TUTORIAL_SEEN_KEY) === '1' ||
      localStorage.getItem(TUTORIAL_SEEN_KEY) === 'true';
    if (!tutorialSeen) return false;
    return localStorage.getItem(WHATS_NEW_SEEN_KEY) !== APP_WHATS_NEW_VERSION;
  } catch {
    return false;
  }
}

export function markWhatsNewVersionSeen(): void {
  try {
    localStorage.setItem(WHATS_NEW_SEEN_KEY, APP_WHATS_NEW_VERSION);
  } catch {}
}

interface Props {
  onClose: () => void;
}

export function WhatsNewModal({ onClose }: Props) {
  const { theme } = useTheme();
  const { lang, dir } = useI18n();

  const handleDismiss = () => {
    markWhatsNewVersionSeen();
    onClose();
  };

  useBackHandler(true, handleDismiss);

  const copy =
    lang === 'en'
      ? {
          badge: `What's New · v${APP_WHATS_NEW_VERSION}`,
          title: 'Sahar Time Updated',
          subtitle: 'Key upgrades designed for effortless daily devotion:',
          cta: 'Got it, let’s begin',
          items: [
            {
              icon: BookOpen,
              title: 'Curated Surahs + Full Hadith al-Kisa',
              desc: 'Added offline Surahs Nuh, Hashr, Shams & Layl plus high-speed 0.75x–2x playback.',
            },
            {
              icon: BellRing,
              title: 'Exact-Duration Adhan & Nightly Rotation',
              desc: 'Precision Adhan duration timer and reboot-proof nightly rotating Surah schedules.',
            },
            {
              icon: HeartHandshake,
              title: '5-Prayer Adhkar & 40-Day Programs',
              desc: 'Dedicated Before/After prayer adhkar with verified sources and 40-day trackers.',
            },
            {
              icon: MoonStar,
              title: 'Ramadan Welcome Horizon',
              desc: 'Daily inspiring Ayah, countdown to Ramadan, and a gentle fasting tracker.',
            },
          ],
        }
      : lang === 'es'
      ? {
          badge: `Novedades · v${APP_WHATS_NEW_VERSION}`,
          title: 'Sahar Time actualizado',
          subtitle: 'Mejoras clave para tu rutina espiritual diaria:',
          cta: 'Entendido, comenzar',
          items: [
            {
              icon: BookOpen,
              title: 'Suras selectas + Hadiz al-Kisa completo',
              desc: 'Suras Nuh, Hashr, Shams y Layl sin conexión con velocidad 0.75x–2x.',
            },
            {
              icon: BellRing,
              title: 'Adhan de duración exacta y rotación nocturna',
              desc: 'Temporizador exacto y reproducción automática persistente tras reiniciar.',
            },
            {
              icon: HeartHandshake,
              title: 'Adhkar de 5 oraciones y programas de 40 días',
              desc: 'Adhkar antes/después de cada oración con fuentes verificadas.',
            },
            {
              icon: MoonStar,
              title: 'Horizonte de Ramadán',
              desc: 'Aleya diaria, cuenta regresiva y seguimiento de ayuno.',
            },
          ],
        }
      : {
          badge: 'تازه‌های نسخه جدید · فصل نور و ماه رجب',
          title: 'ارتقای مهم پخش اذان و امکانات جدید',
          subtitle: 'خلاصه مهم‌ترین بهبودهای این نسخه برای همراهی مطمئن روزانه:',
          cta: 'عالی، شروع کنیم',
          items: [
            {
              icon: BellRing,
              title: 'پخش دقیق اذان ۷روزه + بقا پس از ریستارت گوشی',
              desc: 'محاسبه دقیق نجومی هر روز (بدون زودتر یا دیرتر شدن) و ادامه خودکار اذان‌ها و اعلان هدر پس از خاموش‌روشن شدن گوشی.',
            },
            {
              icon: MoonStar,
              title: 'دعای ماه رجب (۳۰ دقیقه پس از اذان مغرب)',
              desc: 'به مناسبت ماه رجب، پخش دعای رجب ۳۰ دقیقه بعد از مغرب پیش‌فرض فعال شده است؛ هر زمان از بخش تنظیمات می‌توانید تغییر دهید یا خاموش کنید.',
            },
            {
              icon: BookOpen,
              title: 'تفکیک کامل پیش از اذان و سوره‌های کامل پس از اذان',
              desc: 'نواهای کوتاه پیش از اذان، و سوره‌های کامل (واقعه، جمعه، یس، ملک و...) همراه با همگام‌سازی کامل ابری حساب کاربری.',
            },
            {
              icon: HeartHandshake,
              title: 'پوشش کامل شهرهای ایران + مکان‌یاب هوشمند GPS',
              desc: 'افزودن لاهرود، مشگین‌شهر و بیش از ۱۰۰ شهر جدید سراسر ایران با انتخاب خودکار نزدیک‌ترین شهر هنگام استفاده از GPS.',
            },
          ],
        };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      data-whats-new-modal="true"
      className="fixed inset-0 z-[1000] flex items-center justify-center p-4 animate-fade-in"
      style={{ background: 'rgba(0, 0, 0, 0.82)', backdropFilter: 'blur(7px)' }}
      dir={dir}
      onClick={handleDismiss}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="whats-new-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[88dvh] overflow-y-auto rounded-3xl border p-5 space-y-4 shadow-2xl"
        style={{
          background: 'linear-gradient(155deg, rgba(10, 44, 36, 0.98) 0%, rgba(5, 20, 17, 0.99) 100%)',
          borderColor: 'rgba(251, 191, 36, 0.42)',
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <span
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-black border"
              style={{
                background: 'rgba(251, 191, 36, 0.16)',
                borderColor: 'rgba(251, 191, 36, 0.4)',
                color: '#FEF08A',
              }}
            >
              <Sparkles size={11} />
              {copy.badge}
            </span>
            <h2 id="whats-new-title" className="text-base font-black text-white leading-snug">
              {copy.title}
            </h2>
            <p className="text-[11px] text-emerald-100/80 leading-relaxed">{copy.subtitle}</p>
          </div>
          <button
            type="button"
            data-whats-new-close="true"
            aria-label="Close"
            onClick={handleDismiss}
            className="w-9 h-9 rounded-2xl border flex items-center justify-center text-emerald-200/80 shrink-0 active:scale-95"
            style={{ borderColor: 'rgba(255,255,255,0.14)', background: 'rgba(255,255,255,0.05)' }}
          >
            <X size={16} />
          </button>
        </div>

        <div className="space-y-2.5">
          {copy.items.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={idx}
                className="p-3 rounded-2xl border flex items-start gap-3"
                style={{
                  background: 'rgba(255, 255, 255, 0.045)',
                  borderColor: 'rgba(255, 255, 255, 0.09)',
                }}
              >
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border"
                  style={{
                    background: 'rgba(16, 185, 129, 0.18)',
                    borderColor: 'rgba(52, 211, 153, 0.35)',
                  }}
                >
                  <Icon size={17} color="#6EE7B7" />
                </div>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <h3 className="text-xs font-black text-white leading-snug">{item.title}</h3>
                  <p className="text-[11px] text-emerald-100/80 leading-relaxed">{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          data-whats-new-cta="true"
          onClick={handleDismiss}
          className="w-full py-3 rounded-2xl font-black text-xs shadow-lg transition-transform active:scale-[0.98]"
          style={{
            background: `linear-gradient(135deg, ${theme.primary} 0%, #059669 100%)`,
            color: '#041512',
          }}
        >
          {copy.cta}
        </button>
      </div>
    </div>,
    document.body
  );
}