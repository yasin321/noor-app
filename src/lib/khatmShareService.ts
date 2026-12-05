import { Capacitor, registerPlugin } from '@capacitor/core';
import { toFaDigits } from '@/lib/jalali';
import { getKhatmProgressPercent, type KhatmCircleSnapshot } from '@/lib/khatmService';

interface NativeShareBridge {
  shareContent(options: {
    title?: string;
    text?: string;
    imageBase64?: string;
    fileName?: string;
  }): Promise<{ shared: boolean }>;
}

const NoorNativeShare = registerPlugin<NativeShareBridge>('NoorAlarm');

export const CANONICAL_NOOR_WEB_BASE_URL = 'https://yasin321.github.io/noor-app/';

export type ClientPlatformKind = 'android-app' | 'android-web' | 'ios-web' | 'desktop-web';

export function detectClientPlatform(): ClientPlatformKind {
  if (Capacitor.isNativePlatform()) return 'android-app';
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios-web';
  if (/Android/i.test(ua)) return 'android-web';
  return 'desktop-web';
}

export function getPublicWebBaseUrl(): string {
  const envUrl = (import.meta as unknown as { env?: Record<string, string | undefined> })?.env?.VITE_PUBLIC_WEB_URL?.trim();
  if (envUrl && /^https?:\/\//i.test(envUrl)) {
    return envUrl.endsWith('/') ? envUrl : envUrl + '/';
  }
  if (
    typeof window !== 'undefined' &&
    !Capacitor.isNativePlatform() &&
    /^https?:$/i.test(window.location.protocol) &&
    !/^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname)
  ) {
    const path = window.location.pathname.endsWith('/')
      ? window.location.pathname
      : window.location.pathname.replace(/\/[^/]*$/, '/');
    return window.location.origin + path;
  }
  return CANONICAL_NOOR_WEB_BASE_URL;
}

export function buildKhatmInviteUrl(inviteCode: string): string {
  const clean = encodeURIComponent(inviteCode.trim().toUpperCase());
  return `${getPublicWebBaseUrl()}?khatm=${clean}`;
}

export function extractKhatmCodeFromUrl(href?: string): string | null {
  const raw = href ?? (typeof window !== 'undefined' ? window.location.href : '');
  if (!raw) return null;
  try {
    const parsed = new URL(raw, CANONICAL_NOOR_WEB_BASE_URL);
    const q = parsed.searchParams.get('khatm');
    if (q && /^[A-Za-z0-9_-]{4,24}$/.test(q.trim())) return q.trim().toUpperCase();

    const hashMatch = parsed.hash.match(/khatm[=/]([A-Za-z0-9_-]{4,24})/i);
    if (hashMatch?.[1]) return hashMatch[1].toUpperCase();

    const pathMatch = parsed.pathname.match(/\/join\/([A-Za-z0-9_-]{4,24})/i);
    if (pathMatch?.[1]) return pathMatch[1].toUpperCase();

    if (parsed.protocol === 'noor:' && parsed.hostname.toLowerCase() === 'khatm') {
      const seg = parsed.pathname.replace(/^\/+/, '').split('/')[0];
      if (seg && /^[A-Za-z0-9_-]{4,24}$/.test(seg)) return seg.toUpperCase();
    }
  } catch {
    const fallback = raw.match(/[?&]khatm=([A-Za-z0-9_-]{4,24})/i);
    if (fallback?.[1]) return fallback[1].toUpperCase();
  }
  return null;
}

export function buildKhatmShareText(
  khatm: KhatmCircleSnapshot,
  mode: 'invite' | 'completion' = 'invite'
): string {
  const pct = toFaDigits(getKhatmProgressPercent(khatm.currentCount, khatm.targetCount));
  const cur = toFaDigits(khatm.currentCount.toLocaleString('en-US'));
  const target = toFaDigits(khatm.targetCount.toLocaleString('en-US'));
  const members = toFaDigits(khatm.memberCount);
  const url = buildKhatmInviteUrl(khatm.inviteCode);

  if (mode === 'completion') {
    return [
      `✨ الحمدلله! «${khatm.title}» با موفقیت به پایان رسید`,
      khatm.intention ? `🤲 به نیت: ${khatm.intention}` : '',
      `📿 ثبت نهایی: ${cur} ${khatm.unitLabel} با همراهی ${members} نفر`,
      '',
      `🌙 مشاهده یادگاری ختم و همراهی در اپلیکیشن وقت سحر:`,
      url,
    ]
      .filter(Boolean)
      .join('\n');
  }

  return [
    `🌙 دعوت به حلقه ختم «${khatm.title}»`,
    khatm.intention ? `🤲 به نیت: ${khatm.intention}` : '',
    `📊 پیشرفت تا این لحظه: ${pct}٪ (${cur} از ${target} ${khatm.unitLabel} · ${members} همراه)`,
    '',
    `برای ثبت سهم خود وارد شوید (قابل اجرا در اپ وقت سحر و مرورگر آیفون/اندروید بدون نیاز به نصب):`,
    url,
  ]
    .filter(Boolean)
    .join('\n');
}

export function getQuickMessengerShareUrls(khatm: KhatmCircleSnapshot, mode: 'invite' | 'completion' = 'invite') {
  const text = buildKhatmShareText(khatm, mode);
  const url = buildKhatmInviteUrl(khatm.inviteCode);
  const encText = encodeURIComponent(text);
  const encUrl = encodeURIComponent(url);
  return {
    eitaa: `https://eitaa.com/share/url?url=${encUrl}&text=${encText}`,
    bale: `https://ble.ir/share/url?url=${encUrl}&text=${encText}`,
    telegram: `https://t.me/share/url?url=${encUrl}&text=${encText}`,
    whatsapp: `https://wa.me/?text=${encText}`,
    sms: `sms:?body=${encText}`,
    inviteUrl: url,
    shareText: text,
  };
}

export async function copyToClipboardSafe(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {}
  try {
    if (typeof document !== 'undefined') {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    }
  } catch {}
  return false;
}

export async function shareKhatmText(
  khatm: KhatmCircleSnapshot,
  mode: 'invite' | 'completion' = 'invite'
): Promise<'native' | 'web-share' | 'copied'> {
  const title = mode === 'completion' ? `تکمیل ${khatm.title}` : `دعوت به ${khatm.title}`;
  const text = buildKhatmShareText(khatm, mode);

  if (Capacitor.isNativePlatform()) {
    try {
      await NoorNativeShare.shareContent({ title, text });
      return 'native';
    } catch {}
  }

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text });
      return 'web-share';
    } catch {}
  }

  await copyToClipboardSafe(text);
  return 'copied';
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = w;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines;
}

export function renderKhatmStoryPosterDataUrl(
  khatm: KhatmCircleSnapshot,
  mode: 'invite' | 'completion' = 'invite'
): string | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const pct = getKhatmProgressPercent(khatm.currentCount, khatm.targetCount);
  const fontStack = '"Vazirmatn", "Tahoma", sans-serif';

  const bg = ctx.createLinearGradient(0, 0, 1080, 1920);
  bg.addColorStop(0, '#04121E');
  bg.addColorStop(0.45, '#072C2A');
  bg.addColorStop(1, '#031715');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1920);

  const aura = ctx.createRadialGradient(540, 760, 40, 540, 760, 520);
  aura.addColorStop(0, 'rgba(249, 204, 89, 0.24)');
  aura.addColorStop(0.55, 'rgba(56, 217, 169, 0.12)');
  aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, 1080, 1920);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(86, 1790);
  ctx.lineTo(86, 540);
  ctx.bezierCurveTo(86, 260, 260, 160, 420, 130);
  ctx.bezierCurveTo(485, 118, 520, 92, 540, 68);
  ctx.bezierCurveTo(560, 92, 595, 118, 660, 130);
  ctx.bezierCurveTo(820, 160, 994, 260, 994, 540);
  ctx.lineTo(994, 1790);
  ctx.closePath();
  ctx.strokeStyle = 'rgba(249, 204, 89, 0.58)';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.fillStyle = 'rgba(6, 58, 48, 0.85)';
  ctx.strokeStyle = 'rgba(82, 230, 188, 0.65)';
  ctx.lineWidth = 2.5;
  drawRoundedRect(ctx, 330, 188, 420, 68, 34);
  ctx.fill();
  ctx.stroke();

  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#6BF2C7';
  ctx.font = `800 30px ${fontStack}`;
  ctx.fillText(
    mode === 'completion' ? '✨ الحمدلله · ختم تکمیل شد' : '🌙 حلقه ختم خانوادگی وقت سحر',
    540,
    233
  );
  ctx.restore();

  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 58px ${fontStack}`;
  const titleLines = wrapCanvasLines(ctx, khatm.title, 820, 2);
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, 540, 355 + idx * 74);
  });

  if (khatm.intention) {
    ctx.fillStyle = '#FFE299';
    ctx.font = `700 34px ${fontStack}`;
    const intentLines = wrapCanvasLines(ctx, `به نیت: ${khatm.intention}`, 820, 2);
    intentLines.forEach((line, idx) => {
      ctx.fillText(line, 540, 510 + idx * 48);
    });
  }

  const cx = 540;
  const cy = 870;
  const radius = 225;

  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 28;
  ctx.stroke();

  const ringGrad = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
  ringGrad.addColorStop(0, '#36D7A8');
  ringGrad.addColorStop(0.55, '#F8CC5B');
  ringGrad.addColorStop(1, '#FFF3B8');

  ctx.beginPath();
  ctx.arc(cx, cy, radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.02, pct / 100));
  ctx.strokeStyle = ringGrad;
  ctx.lineWidth = 28;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.fillStyle = '#F9CC59';
  ctx.font = `900 108px ${fontStack}`;
  ctx.fillText(`${toFaDigits(pct)}٪`, cx, cy + 20);

  ctx.fillStyle = 'rgba(236, 253, 245, 0.85)';
  ctx.font = `700 32px ${fontStack}`;
  ctx.fillText(mode === 'completion' ? 'تکمیل شده با خیر و برکت' : 'پیشرفت زنده حلقه', cx, cy + 88);

  ctx.save();
  ctx.fillStyle = 'rgba(5, 34, 30, 0.78)';
  ctx.strokeStyle = 'rgba(82, 227, 182, 0.34)';
  ctx.lineWidth = 2.5;
  drawRoundedRect(ctx, 140, 1185, 800, 220, 40);
  ctx.fill();
  ctx.stroke();

  const curFa = toFaDigits(khatm.currentCount.toLocaleString('en-US'));
  const targetFa = toFaDigits(khatm.targetCount.toLocaleString('en-US'));
  const memFa = toFaDigits(khatm.memberCount);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 46px ${fontStack}`;
  ctx.fillText(`${curFa} از ${targetFa} ${khatm.unitLabel}`, 540, 1272);

  ctx.fillStyle = '#6BF2C7';
  ctx.font = `700 34px ${fontStack}`;
  ctx.fillText(`با همراهی ${memFa} نفر از خانواده و دوستان`, 540, 1348);
  ctx.restore();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.font = `700 32px ${fontStack}`;
  ctx.fillText(
    mode === 'completion'
      ? 'خداوند این همراهی معنوی را از همه عزیزان قبول فرماید 🤲'
      : 'برای ثبت سهم خود روی لینک دعوت بزنید (اپ وقت سحر و مرورگر)',
    540,
    1525
  );

  ctx.fillStyle = '#F8CC5B';
  ctx.font = `900 40px ${fontStack}`;
  ctx.fillText('وقت سحر · استودیو یاسین', 540, 1685);

  ctx.direction = 'ltr';
  ctx.fillStyle = 'rgba(167, 243, 208, 0.72)';
  ctx.font = `700 26px ${fontStack}`;
  ctx.fillText(`Invite Code: ${khatm.inviteCode}`, 540, 1738);

  return canvas.toDataURL('image/png');
}

export async function shareKhatmStoryPoster(
  khatm: KhatmCircleSnapshot,
  mode: 'invite' | 'completion' = 'invite'
): Promise<'native-image' | 'web-image' | 'downloaded' | 'text-fallback'> {
  const dataUrl = renderKhatmStoryPosterDataUrl(khatm, mode);
  const text = buildKhatmShareText(khatm, mode);
  const title = mode === 'completion' ? `یادگاری ${khatm.title}` : `پوستر ${khatm.title}`;
  const fileName = `noor_khatm_${khatm.inviteCode.toLowerCase()}.png`;

  if (!dataUrl) {
    await shareKhatmText(khatm, mode);
    return 'text-fallback';
  }

  if (Capacitor.isNativePlatform()) {
    try {
      await NoorNativeShare.shareContent({
        title,
        text,
        imageBase64: dataUrl,
        fileName,
      });
      return 'native-image';
    } catch {}
  }

  try {
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    const file = new File([blob], fileName, { type: 'image/png' });
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      (!navigator.canShare || navigator.canShare({ files: [file] }))
    ) {
      await navigator.share({ title, text, files: [file] });
      return 'web-image';
    }
  } catch {}

  try {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    await copyToClipboardSafe(text);
    return 'downloaded';
  } catch {}

  await shareKhatmText(khatm, mode);
  return 'text-fallback';
}