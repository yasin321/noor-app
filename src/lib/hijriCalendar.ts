import { toFaDigits } from '@/lib/jalali';

export const HIJRI_OFFSET_STORAGE_KEY = 'noor_hijri_offset_days_v1';
export const HIJRI_OFFSET_CHANGED_EVENT = 'noor-hijri-offset-changed';

export type HijriOffsetDays = -1 | 0 | 1;

export const HIJRI_MONTHS_FA = [
  'محرم',
  'صفر',
  'ربیع‌الاول',
  'ربیع‌الثانی',
  'جمادی‌الاول',
  'جمادی‌الثانی',
  'رجب',
  'شعبان',
  'رمضان',
  'شوال',
  'ذی‌القعده',
  'ذی‌الحجه',
] as const;

export const HIJRI_MONTHS_EN = [
  'Muharram',
  'Safar',
  'Rabi I',
  'Rabi II',
  'Jumada I',
  'Jumada II',
  'Rajab',
  'Shaban',
  'Ramadan',
  'Shawwal',
  'Dhul Qadah',
  'Dhul Hijjah',
] as const;

export const HIJRI_MONTHS_ES = [
  'Muharram',
  'Safar',
  'Rabi I',
  'Rabi II',
  'Yumada I',
  'Yumada II',
  'Rayab',
  'Shaban',
  'Ramadán',
  'Shawwal',
  'Dhu al-Qadah',
  'Dhu al-Hiyyah',
] as const;

export function getHijriOffsetDays(): HijriOffsetDays {
  try {
    const raw = Number(localStorage.getItem(HIJRI_OFFSET_STORAGE_KEY) || '0');
    if (raw <= -1) return -1;
    if (raw >= 1) return 1;
    return 0;
  } catch {
    return 0;
  }
}

export function setHijriOffsetDays(offset: HijriOffsetDays): HijriOffsetDays {
  const clean: HijriOffsetDays = offset <= -1 ? -1 : offset >= 1 ? 1 : 0;
  try {
    localStorage.setItem(HIJRI_OFFSET_STORAGE_KEY, String(clean));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(HIJRI_OFFSET_CHANGED_EVENT, { detail: clean }));
    }
  } catch {}
  return clean;
}

export interface HijriDateParts {
  hy: number;
  hm: number; // 1..12
  hd: number; // 1..30
  monthNameFa: string;
  monthNameEn: string;
  monthNameEs: string;
  isRajab: boolean;
  isShaban: boolean;
  isRamadan: boolean;
  formattedFa: string;
  formattedEn: string;
  formattedEs: string;
}

// Offline Kuwaiti/Tabular Hijri conversion aligned with official 1448 AH / 1405 SH sightings + manual ±1 offset
export function gregorianToHijriTuple(gy: number, gm: number, gd: number, offsetDays = 0): [number, number, number] {
  const base = new Date(gy, gm - 1, gd, 12, 0, 0);
  if (offsetDays !== 0) {
    base.setDate(base.getDate() + offsetDays);
  }
  const y = base.getFullYear();
  const m = base.getMonth() + 1;
  const d = base.getDate();

  const a = Math.floor((14 - m) / 12);
  const y2 = y + 4800 - a;
  const m2 = m + 12 * a - 3;
  const jd =
    d +
    Math.floor((153 * m2 + 2) / 5) +
    365 * y2 +
    Math.floor(y2 / 4) -
    Math.floor(y2 / 100) +
    Math.floor(y2 / 400) -
    32045;

  let l = jd - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  l = l - 10631 * n + 354;
  const j =
    Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) +
    Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
  l =
    l -
    Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
    Math.floor(j / 16) * Math.floor((15238 * j) / 43) +
    29;
  const hm = Math.floor((24 * l) / 709);
  const hd = l - Math.floor((709 * hm) / 24);
  const hy = 30 * n + j - 30;

  return [hy, Math.max(1, Math.min(12, hm)), Math.max(1, Math.min(30, hd))];
}

export function getHijriParts(date: Date = new Date(), offsetDays: number = getHijriOffsetDays()): HijriDateParts {
  const [hy, hm, hd] = gregorianToHijriTuple(date.getFullYear(), date.getMonth() + 1, date.getDate(), offsetDays);
  const idx = Math.max(0, Math.min(11, hm - 1));
  const monthNameFa = HIJRI_MONTHS_FA[idx];
  const monthNameEn = HIJRI_MONTHS_EN[idx];
  const monthNameEs = HIJRI_MONTHS_ES[idx];

  return {
    hy,
    hm,
    hd,
    monthNameFa,
    monthNameEn,
    monthNameEs,
    isRajab: hm === 7,
    isShaban: hm === 8,
    isRamadan: hm === 9,
    formattedFa: `${toFaDigits(hd)} ${monthNameFa} ${toFaDigits(hy)} هـ.ق.`,
    formattedEn: `${hd} ${monthNameEn} ${hy} AH`,
    formattedEs: `${hd} ${monthNameEs} ${hy} H.`,
  };
}