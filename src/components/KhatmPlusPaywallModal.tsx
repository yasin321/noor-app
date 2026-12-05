import { createPortal } from 'react-dom';
import { Crown, X, Check, Sparkles, Shield, ExternalLink } from 'lucide-react';
import { useTheme } from '@/hooks/useTheme';
import { useBackHandler } from '@/lib/backNavigation';
import { toFaDigits } from '@/lib/jalali';
import {
  getStoreChannel,
  isMarketChannel,
  NOOR_SUPPORT_TELEGRAM_URL,
} from '@/lib/storeChannel';
import type { KhatmQuotaStatus } from '@/lib/khatmService';

interface Props {
  quota: KhatmQuotaStatus;
  onClose: () => void;
}

export function KhatmPlusPaywallModal({ quota, onClose }: Props) {
  const { theme } = useTheme();
  useBackHandler(true, onClose);

  const channel = getStoreChannel();
  const isMarket = isMarketChannel(channel);

  const modal = (
    <div
      className="fixed inset-0 z-[1020] flex items-center justify-center p-4 animate-fade-in"
      style={{ background: 'rgba(2, 12, 11, 0.88)', backdropFilter: 'blur(10px)' }}
      dir="rtl"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-[28px] border shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
        style={{
          background: `linear-gradient(180deg, rgba(251, 191, 36, 0.16) 0%, ${theme.surface} 34%)`,
          borderColor: 'rgba(251, 191, 36, 0.5)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 pt-4 pb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className="w-9 h-9 rounded-2xl flex items-center justify-center"
              style={{ background: 'rgba(251, 191, 36, 0.2)', border: '1px solid rgba(251, 191, 36, 0.6)' }}
            >
              <Crown size={18} color="#FBBF24" />
            </span>
            <div>
              <h2 className="text-sm font-black text-app">اشتراک وقت سحر پلاس · حامی وقت سحر</h2>
              <p className="text-[10.5px] text-muted">ساخت نامحدود حلقه‌های ختم خانوادگی و هیئتی</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="w-8 h-8 rounded-xl border flex items-center justify-center"
            style={{ background: theme.bg, borderColor: theme.border, color: theme.textMuted }}
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-4 pt-2 overflow-y-auto space-y-3.5">
          <div
            className="rounded-2xl p-3.5 border space-y-1"
            style={{ background: theme.bg, borderColor: 'rgba(251, 191, 36, 0.35)' }}
          >
            <p className="text-xs font-black" style={{ color: '#FDE68A' }}>
              سهمیه رایگان این ماه شما تکمیل شده است
            </p>
            <p className="text-[11px] text-muted leading-relaxed">
              شما تا این لحظه {toFaDigits(quota.monthlyUsed)} از {toFaDigits(quota.monthlyLimit)} حلقه ختم رایگان ماهانه خود را ساخته‌اید. پیوستن و مشارکت در ختم‌های دیگران همیشه رایگان است؛ برای ساخت حلقه‌های بیشتر می‌توانید وقت سحر پلاس را فعال کنید.
            </p>
          </div>

          <div
            className="rounded-2xl border overflow-hidden text-[11px]"
            style={{ background: theme.bg, borderColor: theme.border }}
          >
            <div
              className="grid grid-cols-3 px-3 py-2 font-black border-b"
              style={{ borderColor: theme.border, background: 'rgba(255,255,255,0.03)' }}
            >
              <span className="text-muted">امکانات</span>
              <span className="text-center text-muted">رایگان</span>
              <span className="text-center" style={{ color: '#FBBF24' }}>✨ وقت سحر پلاس</span>
            </div>
            {[
              { label: 'ساخت ختم در ماه', free: '۲ ختم', plus: 'نامحدود' },
              { label: 'ختم فعال هم‌زمان', free: '۲ حلقه', plus: 'نامحدود' },
              { label: 'ظرفیت اعضای هر حلقه', free: 'تا ۲۵ نفر', plus: 'تا ۲۰۰ نفر' },
              { label: 'مشارکت در ختم دیگران', free: 'نامحدود', plus: 'نامحدود' },
              { label: 'آرشیو و پوستر استوری', free: 'استاندارد', plus: 'دائمی + ویژه' },
            ].map((row) => (
              <div
                key={row.label}
                className="grid grid-cols-3 px-3 py-2 border-b last:border-b-0 items-center"
                style={{ borderColor: theme.border }}
              >
                <span className="font-bold text-app">{row.label}</span>
                <span className="text-center text-muted font-bold">{row.free}</span>
                <span className="text-center font-black text-emerald-300 flex items-center justify-center gap-1">
                  <Check size={11} /> {row.plus}
                </span>
              </div>
            ))}
          </div>

          {isMarket ? (
            <div
              className="rounded-2xl p-3.5 border space-y-2 text-center"
              style={{ background: 'rgba(16, 185, 129, 0.1)', borderColor: theme.primary }}
            >
              <p className="text-xs font-black text-emerald-200 flex items-center justify-center gap-1.5">
                <Sparkles size={14} /> پرداخت امن درون‌برنامه‌ای {channel === 'bazaar' ? 'کافه‌بازار' : 'مایکت'}
              </p>
              <p className="text-[11px] text-muted leading-relaxed">
                بستهٔ وقت سحر پلاس به‌زودی به‌صورت مستقیم از طریق پرداخت امن درون‌برنامه‌ای {channel === 'bazaar' ? 'کافه‌بازار' : 'مایکت'} در دسترس قرار می‌گیرد. سهمیهٔ ۲ ختم رایگان شما هر ۳۰ روز خودکار شارژ می‌شود.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 rounded-xl text-xs font-black"
                style={{ background: theme.primary, color: theme.bg }}
              >
                متوجه شدم
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <a
                href={NOOR_SUPPORT_TELEGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3 rounded-2xl text-xs font-black flex items-center justify-center gap-2 shadow-lg"
                style={{
                  background: 'linear-gradient(135deg, #F59E0B 0%, #FBBF24 100%)',
                  color: '#041311',
                }}
              >
                <Crown size={15} />
                <span>درخواست فعال‌سازی وقت سحر پلاس (پشتیبانی مستقیم)</span>
                <ExternalLink size={13} />
              </a>
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 rounded-2xl text-xs font-bold border"
                style={{ borderColor: theme.border, color: theme.textMuted }}
              >
                ادامه با نسخه رایگان
              </button>
            </div>
          )}

          <p className="text-[10px] text-muted flex items-center justify-center gap-1">
            <Shield size={11} /> حمایت شما صرف نگهداری سرور زنده و توسعه رایگان وقت سحر می‌شود.
          </p>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}