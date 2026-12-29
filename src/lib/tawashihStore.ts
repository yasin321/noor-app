import { isTrackSavedOffline, resolveTawashihNativeAlarmMedia } from './tawashihMediaPolicy';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { adhans } from '@/lib/adhans';
import { AUTO_ROTATE_ID, loadAudioRotationSettings, pickFromDynamicPool } from '@/lib/audioRotationEngine';
import { getCachedOtaMediaCatalog } from '@/lib/globalSyncService';
import { purgeLegacyPrePostAdhanReminders } from '@/lib/reminderService';
import { calculatePrayerTimes } from '@/lib/prayerTimes';
import { CITIES, getCityById, getGuestCityId, getCustomGpsCoords } from '@/lib/cities';

export interface NativeAlarmBridge {
  scheduleNativeAlarm(opts: {
    id: number;
    triggerAtMillis: number;
    title: string;
    body: string;
    soundType?: string;
    adhanId?: string;
    audioUrl?: string;
    durationSeconds?: number;
    volumePercent?: number;
    playbackRate?: number;
    repeatDaily?: boolean;
  }): Promise<void>;
  cancelNativeAlarm(opts: { id: number }): Promise<void>;
  requestNotificationPermission(): Promise<{ granted: boolean }>;
  openBatteryOptimizationSettings(): Promise<void>;
}

export const NoorAlarm = registerPlugin<NativeAlarmBridge>('NoorAlarm');

export type PrayerTabKey = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export interface TrackOption {
  id: string;
  titleFa: string;
  subtitleFa: string;
  durationFa: string;
  audioFile: string;
  audioAdhanId: string;
}

export const PRE_ADHAN_TRACKS: TrackOption[] = [
  {
    id: 'rabbana_shajarian',
    titleFa: 'ربنای استاد شجریان',
    subtitleFa: 'مناجات سحر و افطار',
    durationFa: '۴:۴۲',
    audioFile: '/adhans/rabbana.mp3',
    audioAdhanId: 'rabbana',
  },
  {
    id: 'nadali_alifani',
    titleFa: 'دعای نادعلی (ع)',
    subtitleFa: 'با نوای علی فانی',
    durationFa: '۵:۱۵',
    audioFile: '/adhans/nadali_alifani.mp3',
    audioAdhanId: 'nadali_alifani',
  },
  {
    id: 'pre_madh_ali_farooq',
    titleFa: 'مدح امیرالمؤمنین (ع) — هوالفاروق و الاعظم',
    subtitleFa: 'مداحی و شور حماسی · ویژه اعیاد (فیلتر خودکار در عزا)',
    durationFa: '۰:۲۲',
    audioFile: 'https://github.com/yasin321/noor-app/releases/download/media-vault-v4/pre_madh_ali_farooq.mp3',
    audioAdhanId: 'pre_madh_ali_farooq',
  },
  {
    id: 'pre_madh_ali_heydar',
    titleFa: 'مدح امیرالمؤمنین (ع) — علی عالی، علی حیدر',
    subtitleFa: 'مداحی حماسی · ویژه اعیاد (فیلتر خودکار در عزا)',
    durationFa: '۰:۳۵',
    audioFile: 'https://github.com/yasin321/noor-app/releases/download/media-vault-v4/pre_madh_ali_heydar.mp3',
    audioAdhanId: 'pre_madh_ali_heydar',
  },
  {
    id: 'pre_madh_abbas_bavafa',
    titleFa: 'مدح حضرت ابوالفضل العباس (ع) — شه باوفا',
    subtitleFa: 'مداحی حماسی · ویژه اعیاد (فیلتر خودکار در عزا)',
    durationFa: '۰:۳۱',
    audioFile: 'https://github.com/yasin321/noor-app/releases/download/media-vault-v4/pre_madh_abbas_bavafa.mp3',
    audioAdhanId: 'pre_madh_abbas_bavafa',
  },
  {
    id: 'pre_quran_ali_imran_1_2',
    titleFa: 'تلاوت مجلسی سوره آل عمران (آیات ۱ و ۲)',
    subtitleFa: 'تلاوت مجلسی پیش از اذان · دانلود آفلاین',
    durationFa: '۰:۴۲',
    audioFile: 'https://github.com/yasin321/noor-app/releases/download/media-vault-v4/pre_quran_ali_imran_1_2.mp3',
    audioAdhanId: 'pre_quran_ali_imran_1_2',
  },
  {
    id: 'pre_quran_qiyamah_36_38',
    titleFa: 'تلاوت مجلسی سوره قیامت (آیات ۳۶ تا ۳۸)',
    subtitleFa: 'تلاوت مجلسی پیش از اذان · دانلود آفلاین',
    durationFa: '۰:۳۴',
    audioFile: 'https://github.com/yasin321/noor-app/releases/download/media-vault-v4/pre_quran_qiyamah_36_38.mp3',
    audioAdhanId: 'pre_quran_qiyamah_36_38',
  },
  {
    id: 'chant_rabbana_salli',
    titleFa: 'صلوات و تواشیح جمعی شاد',
    subtitleFa: 'همخوانی پرانرژی ویژه اعیاد و پیش از اذان',
    durationFa: '۰:۵۴',
    audioFile: '/adhans/chant_rabbana_salli.mp3',
    audioAdhanId: 'chant_rabbana_salli',
  },
  {
    id: 'post_quran_duha_1_5',
    titleFa: 'تلاوت سوره ضحی (آیات ۱ تا ۵)',
    subtitleFa: 'آرامش و امید سحرگاهی',
    durationFa: '۰:۵۱',
    audioFile: '/adhans/post_quran_duha_1_5.mp3',
    audioAdhanId: 'post_quran_duha_1_5',
  },
  {
    id: 'post_quran_sharh_1',
    titleFa: 'تلاوت پایان ضحی و آغاز انشراح',
    subtitleFa: 'گشایش سینه و شکر نعمت',
    durationFa: '۰:۴۱',
    audioFile: '/adhans/post_quran_sharh_1.mp3',
    audioAdhanId: 'post_quran_sharh_1',
  },
  {
    id: 'post_quran_hijr_97_99',
    titleFa: 'تلاوت سوره حجر (آیات ۹۷ تا ۹۹)',
    subtitleFa: 'تسکین دل و آرامش در سختی‌ها',
    durationFa: '۰:۴۰',
    audioFile: '/adhans/post_quran_hijr_97_99.mp3',
    audioAdhanId: 'post_quran_hijr_97_99',
  },
  {
    id: 'post_quran_nur_21',
    titleFa: 'تلاوت سوره نور (آیه ۲۱)',
    subtitleFa: 'فضل و رحمت الهی',
    durationFa: '۰:۴۲',
    audioFile: '/adhans/post_quran_nur_21.mp3',
    audioAdhanId: 'post_quran_nur_21',
  },
  {
    id: 'post_quran_qaf_16',
    titleFa: 'تلاوت سوره ق (آیه ۱۶)',
    subtitleFa: 'نزدیک‌تر از رگ گردن',
    durationFa: '۰:۲۵',
    audioFile: '/adhans/post_quran_qaf_16.mp3',
    audioAdhanId: 'post_quran_qaf_16',
  },
  {
    id: 'post_quran_qasas_16',
    titleFa: 'تلاوت سوره قصص (آیه ۱۶)',
    subtitleFa: 'استغفار و آمرزش الهی',
    durationFa: '۰:۲۴',
    audioFile: '/adhans/post_quran_qasas_16.mp3',
    audioAdhanId: 'post_quran_qasas_16',
  },
  {
    id: 'post_quran_rahman_26',
    titleFa: 'تلاوت سوره الرحمن (آیات ۲۶ و ۲۷)',
    subtitleFa: 'بقای پروردگار ذوالجلال',
    durationFa: '۰:۱۸',
    audioFile: '/adhans/post_quran_rahman_26.mp3',
    audioAdhanId: 'post_quran_rahman_26',
  },
  {
    id: 'pre_ayat_kursi_majlesi',
    titleFa: 'تلاوت مجلسی آیةالکرسی شریف',
    subtitleFa: 'تلاوت کوتاه مجلسی پیش از اذان · آفلاین',
    durationFa: '۰:۴۵',
    audioFile: '/adhans/post_kursi.mp3',
    audioAdhanId: 'post_kursi',
  },
];

export const POST_ADHAN_TRACKS: TrackOption[] = [
  {
    id: 'surah_waqiah',
    titleFa: 'سوره مبارکه واقعه (کامل)',
    subtitleFa: 'برکت و وسعت رزق · پس از مغرب و عشاء',
    durationFa: 'سوره کامل',
    audioFile: '/adhans/post_waqiah.mp3',
    audioAdhanId: 'post_waqiah',
  },
  {
    id: 'surah_jumuah',
    titleFa: 'سوره مبارکه جمعه (کامل)',
    subtitleFa: 'ویژه شب و روز جمعه · تلاوت کامل',
    durationFa: 'سوره کامل',
    audioFile: '/adhans/post_waqiah.mp3',
    audioAdhanId: 'full_surah_062',
  },
  {
    id: 'surah_yasin',
    titleFa: 'سوره مبارکه یس (کامل)',
    subtitleFa: 'قلب قرآن کریم · تلاوت کامل',
    durationFa: 'سوره کامل',
    audioFile: '/adhans/post_yasin.mp3',
    audioAdhanId: 'post_yasin',
  },
  {
    id: 'surah_rahman',
    titleFa: 'سوره مبارکه الرحمن (کامل)',
    subtitleFa: 'عروس قرآن · شکر نعمت و صفای دل',
    durationFa: 'سوره کامل',
    audioFile: '/adhans/post_rahman.mp3',
    audioAdhanId: 'post_rahman',
  },
  {
    id: 'surah_mulk',
    titleFa: 'سوره مبارکه ملک / تبارک (کامل)',
    subtitleFa: 'آرامش شبانگاهی و هدیه به والدین',
    durationFa: 'سوره کامل',
    audioFile: '/adhans/post_mulk.mp3',
    audioAdhanId: 'post_mulk',
  },
  {
    id: 'surah_dhariyat',
    titleFa: 'سوره مبارکه ذاریات (کامل)',
    subtitleFa: 'اصلاح معیشت و برکت کار',
    durationFa: 'سوره کامل',
    audioFile: '/adhans/post_dhariyat.mp3',
    audioAdhanId: 'post_dhariyat',
  },
  {
    id: 'surah_saffat',
    titleFa: 'سوره مبارکه صافات (کامل)',
    subtitleFa: 'ویژه روز جمعه و دفع بلا',
    durationFa: 'سوره کامل',
    audioFile: '/adhans/post_saffat.mp3',
    audioAdhanId: 'post_saffat',
  },
  {
    id: 'surah_hashr',
    titleFa: 'سوره مبارکه حشر (کامل)',
    subtitleFa: 'برآورده شدن حاجات و تسبیح کائنات',
    durationFa: 'سوره کامل',
    audioFile: '/adhans/post_waqiah.mp3',
    audioAdhanId: 'full_surah_059',
  },
  {
    id: 'surah_nuh',
    titleFa: 'سوره مبارکه نوح (کامل)',
    subtitleFa: 'تلاوت کامل سوره مبارکه نوح',
    durationFa: 'سوره کامل',
    audioFile: '/adhans/post_waqiah.mp3',
    audioAdhanId: 'full_surah_071',
  },
  {
    id: 'surah_shams',
    titleFa: 'سوره مبارکه شمس (کامل)',
    subtitleFa: 'روتین شبانه و تزکیه نفس',
    durationFa: 'سوره کامل',
    audioFile: '/adhans/post_waqiah.mp3',
    audioAdhanId: 'full_surah_091',
  },
  {
    id: 'surah_layl',
    titleFa: 'سوره مبارکه لیل (کامل)',
    subtitleFa: 'روتین شبانه و آسانی امور',
    durationFa: 'سوره کامل',
    audioFile: '/adhans/post_waqiah.mp3',
    audioAdhanId: 'full_surah_092',
  },
  {
    id: 'surah_muzzammil',
    titleFa: 'سوره مبارکه مزمل (کامل)',
    subtitleFa: 'صفای زندگی، گشایش روزی و آرامش دل',
    durationFa: 'سوره کامل',
    audioFile: '/adhans/post_waqiah.mp3',
    audioAdhanId: 'full_surah_073',
  },
  {
    id: 'surah_inshirah',
    titleFa: 'سوره مبارکه انشراح (کامل)',
    subtitleFa: 'شرح صدر، آرامش قلب و آسانی کارها',
    durationFa: 'سوره کامل',
    audioFile: '/adhans/post_waqiah.mp3',
    audioAdhanId: 'full_surah_094',
  },
  {
    id: 'surah_duha',
    titleFa: 'سوره مبارکه ضحی (کامل)',
    subtitleFa: 'امید، آرامش قلب و رفع اندوه',
    durationFa: 'سوره کامل',
    audioFile: '/adhans/post_waqiah.mp3',
    audioAdhanId: 'full_surah_093',
  },
  {
    id: 'ayat_kursi',
    titleFa: 'آیةالکرسی شریف و تعقیبات',
    subtitleFa: 'حصار امن الهی پس از نماز',
    durationFa: '۳:۱۲',
    audioFile: '/adhans/post_kursi.mp3',
    audioAdhanId: 'post_kursi',
  },
  {
    id: 'salawat_zarrab_esfahani',
    titleFa: 'صلوات ابوالحسن ضراب اصفهانی (کامل)',
    subtitleFa: 'ویژه عصر جمعه · استاد محسن فرهمند آزاد',
    durationFa: 'دعای کامل',
    audioFile: '/adhans/post_zarrab_esfahani.mp3',
    audioAdhanId: 'post_zarrab_esfahani',
  },
  {
    id: 'dua_rajab_mousavi',
    titleFa: 'دعای پرفیض ماه رجب (کامل)',
    subtitleFa: 'تعقیب نمازهای ماه رجب · پخش آفلاین',
    durationFa: 'دعای کامل',
    audioFile: '/adhans/dua_rajab_mousavi.mp3',
    audioAdhanId: 'dua_rajab_mousavi',
  },
  {
    id: 'dua_shaban_salawat',
    titleFa: 'صلوات شعبانیه (کامل)',
    subtitleFa: 'تعقیب ظهرهای ماه شعبان · پخش آفلاین',
    durationFa: 'دعای کامل',
    audioFile: '/adhans/dua_shaban_salawat.mp3',
    audioAdhanId: 'dua_shaban_salawat',
  },
  {
    id: 'hadith_kisa_farahmand',
    titleFa: 'حدیث شریف کساء (کامل)',
    subtitleFa: 'استاد محسن فرهمند آزاد · برکت خانه و خانواده',
    durationFa: 'دعای کامل',
    audioFile: 'https://media.tebyan.net/old3/1400/07/hadith_360584.mp3',
    audioAdhanId: 'hadith_kisa_farahmand',
  },
  {
    id: 'dua_noor_fatima',
    titleFa: 'دعای نور حضرت فاطمه زهرا (س) (کامل)',
    subtitleFa: 'مفاتیح‌الجنان · شفا و گشایش امور',
    durationFa: 'دعای کامل',
    audioFile: 'https://fa.shafaqna.com/media/2025/11/%D9%86%D9%88%D8%B1.mp3',
    audioAdhanId: 'dua_noor_fatima',
  },
];
/**
 * Domain rule: Short/majlesi recitations, partial ayah clips & declamations belong strictly
 * to Pre-Adhan. Post-Adhan exclusively hosts complete Surahs and complete Duas.
 */
export function isShortRecitationOrExcerptOta(m: {
  title_fa?: string | null;
  subtitle_fa?: string | null;
  reciter_fa?: string | null;
  duration_fa?: string | null;
}): boolean {
  const title = String(m.title_fa || '').trim();
  const sub = String(m.subtitle_fa || m.reciter_fa || '').trim();
  const combined = title + ' ' + sub;
  if (/(?:\(کامل\)|سوره کامل|دعای کامل|حدیث.*کسا|دعای نور)/.test(combined)) {
    return false;
  }
  if (/(?:تلاوت مجلسی|تلاوت آیه|تلاوت همنوایی|تلاوت آرام|آیه\s|آیات\s|دکلمه|کوتاه|همنوایی|مناجات حضرت)/.test(combined)) {
    return true;
  }
  return false;
}

export function getEffectivePreAdhanTracks(): TrackOption[] {
  const remotePre: TrackOption[] = getCachedOtaMediaCatalog()
    .filter(
      (m) =>
        Boolean(m.audio_url) &&
        (m.category === 'pre_adhan' ||
          m.category === 'dua' ||
          ((m.category === 'post_adhan' || m.category === 'surah') && isShortRecitationOrExcerptOta(m)))
    )
    .map((m) => ({
      id: m.id,
      titleFa: '✨ ' + m.title_fa,
      subtitleFa: m.reciter_fa || m.subtitle_fa || 'نوای جدید آنلاین',
      durationFa: m.duration_fa || 'آنلاین',
      audioFile: m.audio_url,
      audioAdhanId: m.id,
    }));
  const builtIds = new Set(PRE_ADHAN_TRACKS.map((t) => t.id));
  return [...remotePre.filter((r) => !builtIds.has(r.id)), ...PRE_ADHAN_TRACKS];
}

export function getEffectivePostAdhanTracks(): TrackOption[] {
  const remotePost: TrackOption[] = getCachedOtaMediaCatalog()
    .filter(
      (m) =>
        (m.category === 'post_adhan' || m.category === 'surah') &&
        Boolean(m.audio_url) &&
        !isShortRecitationOrExcerptOta(m)
    )
    .map((m) => ({
      id: m.id,
      titleFa: '✨ ' + m.title_fa,
      subtitleFa: m.reciter_fa || m.subtitle_fa || 'تلاوت جدید آنلاین',
      durationFa: m.duration_fa || 'آنلاین',
      audioFile: m.audio_url,
      audioAdhanId: m.id,
    }));
  const builtIds = new Set(POST_ADHAN_TRACKS.map((t) => t.id));
  return [...remotePost.filter((r) => !builtIds.has(r.id)), ...POST_ADHAN_TRACKS];
}

export interface SlotConfig {
  enabled: boolean;
  minutesOffset: number;
  mode: 'audio' | 'notification_only';
  trackId: string;
  speed: number;
}

export interface PrayerTawashihConfig {
  before: SlotConfig;
  after: SlotConfig;
}

export type AllPrayersTawashihMap = Record<PrayerTabKey, PrayerTawashihConfig>;

const STORAGE_KEY = 'noor_tawashih_redesign_config_v2';
export const SYNC_EVENT_NAME = 'noor-tawashih-config-synced';

export const DEFAULT_CONFIG: AllPrayersTawashihMap = {
  fajr: {
    before: { enabled: false, minutesOffset: 15, mode: 'audio', trackId: 'rabbana_shajarian', speed: 1.0 },
    after: { enabled: false, minutesOffset: 10, mode: 'audio', trackId: 'surah_waqiah', speed: 1.0 },
  },
  dhuhr: {
    before: { enabled: false, minutesOffset: 10, mode: 'audio', trackId: 'nadali_alifani', speed: 1.0 },
    after: { enabled: false, minutesOffset: 10, mode: 'audio', trackId: 'surah_yasin', speed: 1.0 },
  },
  asr: {
    before: { enabled: false, minutesOffset: 10, mode: 'audio', trackId: 'post_quran_duha_1_5', speed: 1.0 },
    after: { enabled: false, minutesOffset: 10, mode: 'audio', trackId: 'ayat_kursi', speed: 1.0 },
  },
  maghrib: {
    before: { enabled: false, minutesOffset: 15, mode: 'audio', trackId: 'rabbana_shajarian', speed: 1.0 },
    after: { enabled: false, minutesOffset: 10, mode: 'audio', trackId: 'surah_rahman', speed: 1.0 },
  },
  isha: {
    before: { enabled: false, minutesOffset: 10, mode: 'audio', trackId: 'post_quran_hijr_97_99', speed: 1.0 },
    after: { enabled: false, minutesOffset: 15, mode: 'audio', trackId: 'surah_mulk', speed: 1.0 },
  },
};

export function normalizeTrackId(id: string, isAfter: boolean): string {
  const s = (id || '').trim().toLowerCase();
  if (!s) return isAfter ? 'surah_waqiah' : 'rabbana_shajarian';
  if (s === AUTO_ROTATE_ID) return AUTO_ROTATE_ID;

  // اولویت اول: تطابق دقیق شناسه (تا صوت‌های جدید مثل post_quran_rahman_26 و chant_rabbana_salli حفظ شوند)
  const pool = isAfter ? getEffectivePostAdhanTracks() : getEffectivePreAdhanTracks();
  const exact = pool.find((t) => t.id === id || t.audioAdhanId === id);
  if (exact) return exact.id;

  if (isAfter) {
    if (s.includes('zarrab') || s.includes('zarab')) return 'salawat_zarrab_esfahani';
    if (s.includes('rajab')) return 'dua_rajab_mousavi';
    if (s.includes('shaban')) return 'dua_shaban_salawat';
    if (s.includes('jumuah') || s.includes('062')) return 'surah_jumuah';
    if (s.includes('dhariyat') || s.includes('051')) return 'surah_dhariyat';
    if (s.includes('saffat') || s.includes('037')) return 'surah_saffat';
    if (s.includes('hashr') || s.includes('059')) return 'surah_hashr';
    if (s.includes('nuh') || s.includes('071')) return 'surah_nuh';
    if (s.includes('shams') || s.includes('091')) return 'surah_shams';
    if (s.includes('layl') || s.includes('092')) return 'surah_layl';
    if (s.includes('waqiah')) return 'surah_waqiah';
    if (s.includes('yasin')) return 'surah_yasin';
    if (s.includes('rahman')) return 'surah_rahman';
    if (s.includes('mulk')) return 'surah_mulk';
    if (s.includes('kursi') || s.includes('tasbih') || s.includes('bahjat') || s.includes('fatima')) return 'ayat_kursi';
    return POST_ADHAN_TRACKS[0].id;
  } else {
    if (s.includes('rab')) return 'rabbana_shajarian';
    if (s.includes('nad')) return 'nadali_alifani';
    // Legacy removed tracks (salawat_reza, tasbihat_pre, munajat_sahar) cleanly fall back to bundled default
    return PRE_ADHAN_TRACKS[0].id;
  }
}

export function getOfflineReadyPreAdhanTracks(): TrackOption[] {
  const ready = getEffectivePreAdhanTracks().filter((t) => isTrackSavedOffline(t));
  if (ready.length > 0) return ready;
  const fallback = PRE_ADHAN_TRACKS.filter((t) => isTrackSavedOffline(t));
  return fallback.length > 0 ? fallback : [PRE_ADHAN_TRACKS[0]];
}

export function getOfflineReadyPostAdhanTracks(): TrackOption[] {
  const ready = getEffectivePostAdhanTracks().filter((t) => isTrackSavedOffline(t));
  if (ready.length > 0) return ready;
  const fallback = POST_ADHAN_TRACKS.filter((t) => isTrackSavedOffline(t));
  return fallback.length > 0 ? fallback : [POST_ADHAN_TRACKS[0]];
}

export function resolveTawashihTrackForOccurrence(
  trackId: string,
  isAfter: boolean,
  prayerKey: PrayerTabKey,
  targetDate: Date = new Date()
): TrackOption {
  const fullPool = isAfter ? getEffectivePostAdhanTracks() : getEffectivePreAdhanTracks();
  if (trackId === AUTO_ROTATE_ID) {
    const offlinePool = isAfter ? getOfflineReadyPostAdhanTracks() : getOfflineReadyPreAdhanTracks();
    const rot = loadAudioRotationSettings();
    const ch = isAfter ? rot.post_adhan : rot.pre_adhan;
    const picked = pickFromDynamicPool(isAfter ? 'post_adhan' : 'pre_adhan', offlinePool, ch, targetDate, prayerKey);
    if (picked) return picked;
  }
  return fullPool.find((t) => t.id === trackId) || (isAfter ? POST_ADHAN_TRACKS[0] : PRE_ADHAN_TRACKS[0]);
}

export function loadTawashihConfig(): AllPrayersTawashihMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        const keys: PrayerTabKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
        const normalized = {} as AllPrayersTawashihMap;
        for (const k of keys) {
          const item = parsed[k] || DEFAULT_CONFIG[k];
          normalized[k] = {
            before: {
              ...DEFAULT_CONFIG[k].before,
              ...(item.before || {}),
              trackId: normalizeTrackId(item.before?.trackId, false),
            },
            after: {
              ...DEFAULT_CONFIG[k].after,
              ...(item.after || {}),
              trackId: normalizeTrackId(item.after?.trackId, true),
            },
          };
        }
        return normalized;
      }
    }
  } catch {}
  return DEFAULT_CONFIG;
}

export function saveTawashihConfig(cfg: AllPrayersTawashihMap) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(SYNC_EVENT_NAME, { detail: cfg }));
    }
  } catch {}
}

export const PRAYER_META: { key: PrayerTabKey; labelFa: string; adhanTitleFa: string }[] = [
  { key: 'fajr', labelFa: 'صبح', adhanTitleFa: 'اذان صبح' },
  { key: 'dhuhr', labelFa: 'ظهر', adhanTitleFa: 'اذان ظهر' },
  { key: 'asr', labelFa: 'عصر', adhanTitleFa: 'اذان عصر' },
  { key: 'maghrib', labelFa: 'مغرب', adhanTitleFa: 'اذان مغرب' },
  { key: 'isha', labelFa: 'عشاء', adhanTitleFa: 'اذان عشاء' },
];

/**
 * Single Source of Truth (SSOT):
 * Dynamically reflects the user's own prayer visibility choices.
 * - If Asr/Isha are enabled by the user -> they are shown and scheduled normally.
 * - If Asr/Isha are disabled by the user -> they are hidden from Pre/Post menus and cancelled natively.
 */
export function getVisibleAdhanPrayerKeys(): PrayerTabKey[] {
  const all: PrayerTabKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  try {
    const rawVis = localStorage.getItem('noor_home_modules_visibility_v1');
    if (rawVis) {
      const vis = JSON.parse(rawVis) as Record<string, unknown>;
      const filtered = all.filter((k) => {
        if (k === 'fajr') return vis.showFajrPrayer !== false;
        if (k === 'dhuhr') return vis.showDhuhrPrayer !== false;
        if (k === 'asr') return vis.showAsrPrayer !== false;
        if (k === 'maghrib') return vis.showMaghribPrayer !== false;
        if (k === 'isha') return vis.showIshaPrayer !== false;
        return true;
      });
      return filtered.length > 0 ? filtered : ['fajr', 'dhuhr', 'maghrib'];
    }
  } catch {}
  return all;
}

export function isPrayerVisibleInAdhanMenus(prayer: PrayerTabKey): boolean {
  return getVisibleAdhanPrayerKeys().includes(prayer);
}

export const QUICK_OFFSET_PILLS = [2, 5, 10, 15, 20, 30];
export const SPEED_OPTIONS = [1.0, 1.25, 1.5, 2.0];

export function toEnDigits(str: string): string {
  if (!str) return '';
  return String(str)
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632));
}

export function toFaDigits(n: number | string): string {
  if (n === undefined || n === null) return '';
  const map: Record<string, string> = { '0': '۰', '1': '۱', '2': '۲', '3': '۳', '4': '۴', '5': '۵', '6': '۶', '7': '۷', '8': '۸', '9': '۹' };
  return String(n).replace(/[0-9]/g, (d) => map[d] || d);
}

export function addMinutesToTimeStr(timeStr: string, minutes: number): string {
  const clean = toEnDigits(timeStr).trim();
  if (!clean || !clean.includes(':')) return '12:00';
  const [hStr, mStr] = clean.split(':');
  let h = parseInt(hStr, 10);
  let m = parseInt(mStr, 10);
  if (isNaN(h)) h = 12;
  if (isNaN(m)) m = 0;
  m += minutes;
  while (m < 0) { m += 60; h = (h - 1 + 24) % 24; }
  while (m >= 60) { m -= 60; h = (h + 1) % 24; }
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function resolveEffectivePrayerTimes(
  passedTimes?: Record<string, string>,
  targetDate: Date = new Date()
): Record<string, string> {
  if (passedTimes && passedTimes.fajr && passedTimes.dhuhr) {
    return passedTimes;
  }
  try {
    const city = getCityById(getGuestCityId());
    const exactGps = getCustomGpsCoords();
    const lat = exactGps ? exactGps.lat : city.lat;
    const lng = exactGps ? exactGps.lng : city.lng;
    const method = localStorage.getItem('noor_guest_calc_method') || 'tehran';
    return calculatePrayerTimes(targetDate, lat, lng, city.timezone, method) as unknown as Record<string, string>;
  } catch {
    return { fajr: '04:52', dhuhr: '11:19', asr: '14:03', maghrib: '16:40', isha: '17:32' };
  }
}

// صف ترتیبی (Serialized Queue) با شماره نسخه تا تغییرات سریع پشت‌سرهم هیچ‌وقت تداخل نکنند و همیشه فقط آخرین انتخاب بماند
let latestSyncTicket = 0;
let syncQueueChain: Promise<void> = Promise.resolve();

export async function syncAllTawashihNativeAlarms(
  nextCfg: AllPrayersTawashihMap,
  passedTimes?: Record<string, string>,
  cityNameFa?: string
): Promise<void> {
  const myTicket = ++latestSyncTicket;

  syncQueueChain = syncQueueChain
    .catch(() => {})
    .then(async () => {
      if (myTicket !== latestSyncTicket) return;

      // ۱. پاک‌سازی قطعی هرگونه یادآور قدیمی و تکراری pre_adhan_* و post_adhan_*
      await purgeLegacyPrePostAdhanReminders().catch(() => {});

      if (!Capacitor.isNativePlatform()) return;
      if (myTicket !== latestSyncTicket) return;

      const activeCity = getCityById(getGuestCityId());
      const exactGps = getCustomGpsCoords();
      const resolvedCityName = (cityNameFa || exactGps?.labelFa || activeCity.nameFa || 'تهران').replace('📍', '').trim();
      const globalNotifOn = (() => {
        try { return localStorage.getItem('noor_guest_notif_enabled') !== 'false'; } catch { return true; }
      })();

      const baseIds: Record<PrayerTabKey, { before: number; after: number }> = {
        fajr: { before: 72101, after: 72201 },
        dhuhr: { before: 72102, after: 72202 },
        asr: { before: 72103, after: 72203 },
        maghrib: { before: 72104, after: 72204 },
        isha: { before: 72105, after: 72205 },
      };

      const HORIZON_DAYS = 7;
      const nowMs = Date.now();
      const todayBase = new Date(nowMs);
      todayBase.setHours(0, 0, 0, 0);

      const visiblePrayerSet = new Set<PrayerTabKey>(getVisibleAdhanPrayerKeys());

      for (const pMeta of PRAYER_META) {
        if (myTicket !== latestSyncTicket) return;
        const pKey = pMeta.key;
        const pCfg = nextCfg[pKey];
        if (!pCfg) continue;
        const isPrayerVisible = visiblePrayerSet.has(pKey);

        // الف) قبل از اذان: ثبت اتمیک ۷ روز نجومی اول (فقط برای نمازهای فعال کاربر)، سپس پاک‌سازی شناسه‌های غیرفعال
        const activeBeforeIds = new Set<number>();
        if (globalNotifOn && isPrayerVisible && pCfg.before.enabled) {
          let scheduledSlot = 0;
          for (let offsetDay = 0; offsetDay <= HORIZON_DAYS + 1 && scheduledSlot < HORIZON_DAYS; offsetDay++) {
            if (myTicket !== latestSyncTicket) return;
            const dayDate = new Date(todayBase.getTime());
            dayDate.setDate(todayBase.getDate() + offsetDay);
            const dayTimes = resolveEffectivePrayerTimes(offsetDay === 0 ? passedTimes : undefined, dayDate);
            const baseTime = toEnDigits(dayTimes[pKey] || '04:52');
            const targetClock = addMinutesToTimeStr(baseTime, -pCfg.before.minutesOffset);
            const [hh, mm] = targetClock.split(':').map((n) => parseInt(n, 10));
            if (isNaN(hh) || isNaN(mm)) continue;

            const occDate = new Date(dayDate.getFullYear(), dayDate.getMonth(), dayDate.getDate(), hh, mm, 0, 0);
            if (occDate.getTime() <= nowMs) continue;

            const alarmId = baseIds[pKey].before + scheduledSlot * 10;
            const track = resolveTawashihTrackForOccurrence(pCfg.before.trackId, false, pKey, occDate);
            await NoorAlarm.scheduleNativeAlarm({
              id: alarmId,
              triggerAtMillis: occDate.getTime(),
              title: `🌙 ${toFaDigits(pCfg.before.minutesOffset)} دقیقه تا ${pMeta.adhanTitleFa} (${resolvedCityName})`,
              body: pCfg.before.mode === 'notification_only'
                ? `یادآور پیش از ${pMeta.adhanTitleFa}`
                : `پخش ${track.titleFa} — ${track.subtitleFa}`,
              soundType: pCfg.before.mode === 'notification_only' ? 'notification_only' : 'surah_chant',
              ...resolveTawashihNativeAlarmMedia(track),
              durationSeconds: 0,
              volumePercent: pCfg.before.mode === 'notification_only' ? 0 : 100,
              playbackRate: pCfg.before.speed || 1.0,
              repeatDaily: scheduledSlot === HORIZON_DAYS - 1,
            }).catch(() => {});
            activeBeforeIds.add(alarmId);
            scheduledSlot++;
          }
        }
        for (let dayIdx = 0; dayIdx < HORIZON_DAYS; dayIdx++) {
          const cid = baseIds[pKey].before + dayIdx * 10;
          if (!activeBeforeIds.has(cid)) {
            await NoorAlarm.cancelNativeAlarm({ id: cid }).catch(() => {});
          }
        }

        // ب) بعد از اذان: ثبت اتمیک ۷ روز نجومی اول (فقط برای نمازهای فعال کاربر)، سپس پاک‌سازی شناسه‌های غیرفعال
        const activeAfterIds = new Set<number>();
        if (globalNotifOn && isPrayerVisible && pCfg.after.enabled) {
          let scheduledSlot = 0;
          for (let offsetDay = 0; offsetDay <= HORIZON_DAYS + 1 && scheduledSlot < HORIZON_DAYS; offsetDay++) {
            if (myTicket !== latestSyncTicket) return;
            const dayDate = new Date(todayBase.getTime());
            dayDate.setDate(todayBase.getDate() + offsetDay);
            const dayTimes = resolveEffectivePrayerTimes(offsetDay === 0 ? passedTimes : undefined, dayDate);
            const baseTime = toEnDigits(dayTimes[pKey] || '04:52');
            const targetClock = addMinutesToTimeStr(baseTime, pCfg.after.minutesOffset);
            const [hh, mm] = targetClock.split(':').map((n) => parseInt(n, 10));
            if (isNaN(hh) || isNaN(mm)) continue;

            const occDate = new Date(dayDate.getFullYear(), dayDate.getMonth(), dayDate.getDate(), hh, mm, 0, 0);
            if (occDate.getTime() <= nowMs) continue;

            const alarmId = baseIds[pKey].after + scheduledSlot * 10;
            const track = resolveTawashihTrackForOccurrence(pCfg.after.trackId, true, pKey, occDate);
            await NoorAlarm.scheduleNativeAlarm({
              id: alarmId,
              triggerAtMillis: occDate.getTime(),
              title: `📖 ${pMeta.adhanTitleFa} — ${track.titleFa}`,
              body: pCfg.after.mode === 'notification_only'
                ? `یادآور تعقیبات ${pMeta.adhanTitleFa}`
                : `${track.subtitleFa} · سرعت ${toFaDigits(pCfg.after.speed || 1)}x`,
              soundType: pCfg.after.mode === 'notification_only' ? 'notification_only' : 'surah_chant',
              ...resolveTawashihNativeAlarmMedia(track),
              durationSeconds: 0,
              volumePercent: pCfg.after.mode === 'notification_only' ? 0 : 100,
              playbackRate: pCfg.after.speed || 1.0,
              repeatDaily: scheduledSlot === HORIZON_DAYS - 1,
            }).catch(() => {});
            activeAfterIds.add(alarmId);
            scheduledSlot++;
          }
        }
        for (let dayIdx = 0; dayIdx < HORIZON_DAYS; dayIdx++) {
          const cid = baseIds[pKey].after + dayIdx * 10;
          if (!activeAfterIds.has(cid)) {
            await NoorAlarm.cancelNativeAlarm({ id: cid }).catch(() => {});
          }
        }
      }
    });

  return syncQueueChain;
}

// پل یکپارچه برای آپدیت از سایر بخش‌های برنامه (مثل مودال استودیو اذان) بدون ساخت آلارم تکراری
export function applyExternalTawashihSelection(
  prayer: PrayerTabKey,
  slot: 'before' | 'after',
  patch: Partial<SlotConfig>,
  cityNameFa?: string
): AllPrayersTawashihMap {
  const current = loadTawashihConfig();
  const nextSlot: SlotConfig = {
    ...current[prayer][slot],
    ...patch,
    trackId: patch.trackId ? normalizeTrackId(patch.trackId, slot === 'after') : current[prayer][slot].trackId,
  };
  const nextCfg: AllPrayersTawashihMap = {
    ...current,
    [prayer]: {
      ...current[prayer],
      [slot]: nextSlot,
    },
  };
  saveTawashihConfig(nextCfg);
  void syncAllTawashihNativeAlarms(nextCfg, undefined, cityNameFa);
  return nextCfg;
}

