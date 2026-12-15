import { Capacitor, registerPlugin } from '@capacitor/core';
import { getStoreChannel } from '@/lib/storeChannel';
import { CANONICAL_NOOR_WEB_BASE_URL } from '@/lib/khatmShareService';

interface NativeSharePlugin {
  shareContent(opts: { title?: string; text?: string; imageBase64?: string; fileName?: string }): Promise<void>;
}

const NoorNativeShare = registerPlugin<NativeSharePlugin>('NoorAlarm');

function wrapCanvasLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = w;
      if (lines.length >= maxLines - 1) break;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

export function renderRamadanStoryCardDataUrl(opts: {
  eyebrowFa: string;
  badgeFa: string;
  arabic: string;
  translationFa: string;
  reflectionFa?: string;
}): string | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const bgGrad = ctx.createLinearGradient(0, 0, 1080, 1350);
  bgGrad.addColorStop(0, '#041A16');
  bgGrad.addColorStop(0.55, '#09342B');
  bgGrad.addColorStop(1, '#041512');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 1080, 1350);

  const glow = ctx.createRadialGradient(540, 340, 30, 540, 340, 520);
  glow.addColorStop(0, 'rgba(251, 191, 36, 0.24)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1080, 1350);

  // Mihrab golden arch frame
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.56)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(68, 1265);
  ctx.lineTo(68, 330);
  ctx.bezierCurveTo(68, 150, 250, 86, 540, 56);
  ctx.bezierCurveTo(830, 86, 1012, 150, 1012, 330);
  ctx.lineTo(1012, 1265);
  ctx.closePath();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(52, 211, 153, 0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(90, 1244);
  ctx.lineTo(90, 340);
  ctx.bezierCurveTo(90, 174, 264, 110, 540, 82);
  ctx.bezierCurveTo(816, 110, 990, 174, 990, 340);
  ctx.lineTo(990, 1244);
  ctx.closePath();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.direction = 'rtl';
  const fontFa = 'Vazirmatn, Tahoma, system-ui, sans-serif';

  ctx.fillStyle = '#FDE68A';
  ctx.font = `700 32px ${fontFa}`;
  ctx.fillText(`🌙  ${opts.eyebrowFa}`, 540, 205);

  ctx.fillStyle = '#6EE7B7';
  ctx.font = `700 28px ${fontFa}`;
  ctx.fillText(opts.badgeFa, 540, 260);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 44px ${fontFa}`;
  const arLines = wrapCanvasLines(ctx, opts.arabic, 840, 5);
  let y = 390;
  for (const line of arLines) {
    ctx.fillText(line, 540, y);
    y += 74;
  }

  ctx.fillStyle = 'rgba(209, 250, 229, 0.92)';
  ctx.font = `500 30px ${fontFa}`;
  const trLines = wrapCanvasLines(ctx, opts.translationFa, 820, 4);
  y += 38;
  for (const line of trLines) {
    ctx.fillText(line, 540, y);
    y += 52;
  }

  if (opts.reflectionFa) {
    ctx.fillStyle = 'rgba(253, 230, 138, 0.88)';
    ctx.font = `600 26px ${fontFa}`;
    const refLines = wrapCanvasLines(ctx, `✨ ${opts.reflectionFa}`, 800, 2);
    y += 28;
    for (const line of refLines) {
      ctx.fillText(line, 540, y);
      y += 44;
    }
  }

  // Subtle respectful brand signature
  ctx.fillStyle = 'rgba(251, 191, 36, 0.85)';
  ctx.font = `800 28px ${fontFa}`;
  ctx.fillText('وقت سحر · همراه رایگان نماز، قرآن و ماه رمضان', 540, 1185);
  ctx.fillStyle = 'rgba(167, 243, 208, 0.72)';
  ctx.font = `500 22px ${fontFa}`;
  ctx.fillText('کاملاً رایگان و بدون تبلیغ · کافه‌بازار · مایکت · وب', 540, 1226);

  return canvas.toDataURL('image/png');
}

export function buildNoorGiftInviteText(): string {
  const ch = getStoreChannel();
  const storeUrl = ch === 'bazaar' ? 'https://cafebazaar.ir/app/ir.noorcompanion.app' : ch === 'myket' ? 'https://myket.ir/app/ir.noorcompanion.app' : CANONICAL_NOOR_WEB_BASE_URL;
  return [
    '🌙 هدیه‌ای آرام برای نماز، قرآن و ماه مبارک رمضان',
    'یه اپلیکیشن کاملاً رایگان و بدون تبلیغ به اسم «وقت سحر» پیدا کردم که اذان دقیق، تلاوت آفلاین سوره‌ها و عادت روزانهٔ «فقط ۱ آیه» داره؛ دوست داشتم تو هم داشته باشی ✨',
    '',
    `لینک نصب رایگان (اندروید و وب/آیفون): ${storeUrl}`,
  ].join('\n');
}

export async function shareRamadanStoryCard(opts: {
  eyebrowFa: string;
  badgeFa: string;
  arabic: string;
  translationFa: string;
  reflectionFa?: string;
}): Promise<'shared' | 'downloaded' | 'copied'> {
  const dataUrl = renderRamadanStoryCardDataUrl(opts);
  const caption = `${opts.eyebrowFa} (${opts.badgeFa})\n${opts.arabic}\n${opts.translationFa}\n\n🌙 وقت سحر · همراه رایگان نماز و قرآن`;

  if (dataUrl && Capacitor.isNativePlatform()) {
    try {
      await NoorNativeShare.shareContent({
        title: opts.eyebrowFa,
        text: caption,
        imageBase64: dataUrl,
        fileName: 'sahar-time-ramadan-story.png',
      });
      return 'shared';
    } catch {}
  }

  if (dataUrl && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const resp = await fetch(dataUrl);
      const blob = await resp.blob();
      const file = new File([blob], 'sahar-time-ramadan-story.png', { type: 'image/png' });
      const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
      if (!nav.canShare || nav.canShare({ files: [file] })) {
        await navigator.share({ title: opts.eyebrowFa, text: caption, files: [file] });
        return 'shared';
      }
      await navigator.share({ title: opts.eyebrowFa, text: caption });
      return 'shared';
    } catch {}
  }

  if (dataUrl && typeof document !== 'undefined') {
    try {
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = 'sahar-time-ramadan-story.png';
      a.click();
      return 'downloaded';
    } catch {}
  }

  try {
    await navigator.clipboard?.writeText(caption);
  } catch {}
  return 'copied';
}

export async function shareNoorGiftInvite(): Promise<'shared' | 'copied'> {
  const text = buildNoorGiftInviteText();
  if (Capacitor.isNativePlatform()) {
    try {
      await NoorNativeShare.shareContent({ title: 'هدیه اپلیکیشن رایگان وقت سحر', text });
      return 'shared';
    } catch {}
  }
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: 'هدیه اپلیکیشن رایگان وقت سحر', text });
      return 'shared';
    } catch {}
  }
  try {
    await navigator.clipboard?.writeText(text);
  } catch {}
  return 'copied';
}