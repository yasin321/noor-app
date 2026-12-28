import {
  loadAdhanStudio } from '@/lib/deenIntelligenceStore';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import {
  loadReminders,
  saveReminder,
  deleteReminderFromStorage,
  generateReminderId,
  reminderIdToNotifId,
  type LocalReminder,
} from './reminderStorage';
import { dhikrLibrary } from './dhikrLibrary';
import { logEvent } from './logger';
import { adhans, getAdhanDurationMode, getAdhanDurationSeconds, getAdhanFadeOutEnabled } from './adhans';
import { resolveEffectiveAdhanForOccurrence } from './audioRotationEngine';
import { calculatePrayerTimes, getNightPrayerConfig, calculateNightPrayerWindow } from './prayerTimes';
import { getCityById, getGuestCityId, getCustomGpsCoords } from './cities';
import { addMinutesToTimeStr, PRE_ADHAN_CHANT_OPTIONS, POST_ADHAN_OPTIONS } from './deenIntelligenceStore';
import { buildFaslNoorScheduledOccurrences, FASL_ALARM_ID_MAX, FASL_ALARM_ID_START, loadFaslNoorConfig,
  buildRamadanSuhoorOccurrences,
  SUHOOR_ALARM_ID_START,
  SUHOOR_ALARM_ID_MAX,
} from './faslNoorStore';
import { resolvePostTrackKeyNativeMedia } from './tawashihMediaPolicy';

export { loadReminders, type LocalReminder };

export interface NoorAlarmPluginInterface {
  scheduleNativeAlarm(options: {
    id: number;
    triggerAtMillis: number;
    title: string;
    body: string;
    soundType: string;
    adhanId?: string;
    durationSeconds?: number;
    fadeOutEnabled?: boolean;
    volumePercent?: number;
    playbackRate?: number;
    audioUrl?: string;
    repeatDaily?: boolean;
  }): Promise<{ scheduled: boolean }>;
  cancelNativeAlarm(options: { id: number }): Promise<void>;
  stopActiveAlarm(): Promise<void>;
  openBatteryOptimizationSettings(): Promise<void>;
  requestAndGetLocation(): Promise<{ hasCoords: boolean; lat?: number; lng?: number; provider?: string; accuracy?: number; nativeAddress?: string; locationDisabled?: boolean; permissionDenied?: boolean }>;
  openLocationSettings?(): Promise<void>;
  updatePrayerWidget(options: { nextPrayerText: string; subtitleText: string; titleText?: string; fajr?: string; sunrise?: string; dhuhr?: string; maghrib?: string; midnight?: string; lang?: string; dateText?: string }): Promise<void>;
  setAppLanguage?(options: { lang: 'fa' | 'en' | 'es' }): Promise<{ lang: string }>;
  configurePersistentHeaderNotification?(options: {
    badgeMode?: string;
    fadeOutEnabled?: boolean;
    hijriOffsetDays?: number;
    enabled: boolean;
    showWeather: boolean;
    cityName?: string;
    weatherBadge?: string;
    hijriText?: string;
    fajr?: string;
    sunrise?: string;
    dhuhr?: string;
    asr?: string;
    maghrib?: string;
    isha?: string;
    midnight?: string;
    lang?: string;
  }): Promise<void>;
}

export const NoorAlarm = registerPlugin<NoorAlarmPluginInterface>('NoorAlarm');

const DAY_LABELS_FA: Record<number, string> = {
  6: 'شنبه',
  0: 'یکشنبه',
  1: 'دوشنبه',
  2: 'سه‌شنبه',
  3: 'چهارشنبه',
  4: 'پنجشنبه',
  5: 'جمعه',
};

export function getDayLabel(day: number): string {
  return DAY_LABELS_FA[day] ?? '';
}

function resolvePrayerAlarmParams(
  reminderId: string,
  reminderTitle: string,
  occurrenceDate: Date = new Date()
): { soundType: string; adhanId: string; audioUrl?: string; durationSeconds: number; volumePercent: number; playbackRate?: number; fadeOutEnabled: boolean } {
  const studio = loadAdhanStudio();
  const prof = studio.profiles[studio.activeProfile];
  const prayerKeyForRotation = reminderId.startsWith('prayer_auto_')
    ? reminderId.replace('prayer_auto_', '')
    : 'dhuhr';
  const resolvedAdhanObj = resolveEffectiveAdhanForOccurrence(prayerKeyForRotation, occurrenceDate);
  const selectedAdhan = resolvedAdhanObj?.id || localStorage.getItem('noor_guest_adhan_id') || 'ahlolbait_21';
  const matchedAdhanObj = resolvedAdhanObj ?? adhans.find((a) => a.id === selectedAdhan);
  const selectedAdhanAudioUrl = (matchedAdhanObj?.audioUrl || '');
  const globalDurSec = getAdhanDurationSeconds(getAdhanDurationMode());
  const userSpeed = typeof getAlarmPlaybackSpeed === 'function' ? getAlarmPlaybackSpeed() : 1.0;

  const lowerTitle = (reminderTitle || '').toLowerCase();
  const lowerId = (reminderId || '').toLowerCase();

  const isPreAdhan =
    lowerId.startsWith('pre_adhan_') ||
    lowerId.includes('before') ||
    reminderTitle.includes('مانده تا اذان') ||
    reminderTitle.includes('دقیقه تا اذان') ||
    reminderTitle.includes('قبل از اذان') ||
    reminderTitle.includes('پیش از اذان');

  const isPostAdhan =
    lowerId.startsWith('post_adhan_') ||
    lowerId.includes('after') ||
    reminderTitle.includes('پس از اذان') ||
    reminderTitle.includes('بعد از اذان') ||
    reminderTitle.includes('تعقیبات') ||
    reminderTitle.includes('سوره');

  if (isPreAdhan || isPostAdhan) {
    let trackKey = isPreAdhan ? 'chant_salawat' : 'post_waqiah';

    if (lowerTitle.includes('واقعه') || lowerId.includes('waqiah')) trackKey = 'post_waqiah';
    else if (lowerTitle.includes('یس') || lowerTitle.includes('یاسین') || lowerId.includes('yasin')) trackKey = 'post_yasin';
    else if (lowerTitle.includes('رحمن') || lowerId.includes('rahman')) trackKey = 'post_rahman';
    else if (lowerTitle.includes('ملک') || lowerId.includes('mulk')) trackKey = 'post_mulk';
    else if (lowerTitle.includes('صافات') || lowerId.includes('saffat')) trackKey = 'post_saffat';
    else if (lowerTitle.includes('فرقان') || lowerTitle.includes('عبادالرحمن') || lowerId.includes('furqan')) trackKey = 'post_furqan';
    else if (lowerTitle.includes('ذاریات') || lowerId.includes('dhariyat')) trackKey = 'post_dhariyat';
    else if (lowerTitle.includes('کرسی') || lowerId.includes('kursi')) trackKey = 'post_kursi';
    else if (lowerTitle.includes('صلوات') || lowerId.includes('salawat')) trackKey = 'chant_salawat';
    else if (lowerTitle.includes('استغفار') || lowerId.includes('istighfar')) trackKey = 'chant_istighfar';
    else if (lowerTitle.includes('اقم') || lowerTitle.includes('مناجات') || lowerId.includes('aqim')) trackKey = 'chant_aqim';
    else if (lowerTitle.includes('تسبیح') || lowerId.includes('tasbihat')) trackKey = 'chant_tasbihat';
    else if (lowerTitle.includes('نادعلی') || lowerId.includes('nadali')) trackKey = 'nadali_alifani';
    else if (lowerTitle.includes('ربنا') || lowerId.includes('rabbana')) trackKey = 'rabbana';

    const resolvedPost = resolvePostTrackKeyNativeMedia(trackKey);
    return {
      soundType: 'surah_chant',
      adhanId: resolvedPost.adhanId,
      audioUrl: resolvedPost.audioUrl,
      durationSeconds: 0,
      volumePercent: 100,
      playbackRate: userSpeed,
      fadeOutEnabled: false,
    };
  }

  if (reminderId === 'prayer_auto_tahajjud') {
    const mode = (prof?.prayers as any)?.tahajjud?.mode ?? 'short_10s';
    if (mode === 'silent') {
      return { soundType: 'silent', adhanId: 'chant_rabbanaghfir', durationSeconds: 0, volumePercent: 0, fadeOutEnabled: false };
    }
    return {
      soundType: 'surah_chant',
      adhanId: 'chant_rabbanaghfir',
      durationSeconds: 0,
      volumePercent: 100,
      playbackRate: userSpeed,
      fadeOutEnabled: false,
    };
  }

  if (!reminderId.startsWith('prayer_auto_')) {
    return {
      soundType: 'surah_chant',
      adhanId: 'chant_rabbanaghfir',
      durationSeconds: 0,
      volumePercent: 95,
      playbackRate: userSpeed,
      fadeOutEnabled: false,
    };
  }

  const key = reminderId.replace('prayer_auto_', '') as 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
  const cfg = prof?.prayers[key];
  const mode = cfg?.mode ?? (getAdhanDurationMode() === '10s' ? 'short_10s' : 'full_adhan');
  const vol = cfg?.volumePercent ?? 95;

  if (mode === 'silent') {
    return { soundType: 'silent', adhanId: selectedAdhan, durationSeconds: 0, volumePercent: 0, fadeOutEnabled: false };
  }
  if (mode === 'short_10s') {
    return { soundType: 'short_10s', adhanId: selectedAdhan, audioUrl: selectedAdhanAudioUrl, durationSeconds: 10, volumePercent: vol, fadeOutEnabled: getAdhanFadeOutEnabled() };
  }
  return {
    soundType: 'adhan',
    adhanId: selectedAdhan,
    audioUrl: selectedAdhanAudioUrl,
    durationSeconds: globalDurSec,
    volumePercent: vol,
    playbackRate: 1.0,
    fadeOutEnabled: getAdhanFadeOutEnabled(),
  };
}

function computeDynamicPrayerDate(reminder: LocalReminder, baseCandidate: Date): Date {
  try {
    const isAutoPrayer = reminder.id.startsWith('prayer_auto_');
    const isPreAdhan =
      reminder.id.startsWith('pre_adhan_') ||
      reminder.title.includes('دقیقه تا اذان') ||
      reminder.title.includes('مانده تا اذان');
    if (!isAutoPrayer && !isPreAdhan) return baseCandidate;

    const city = getCityById(getGuestCityId());
    const exactGps = getCustomGpsCoords();
    const lat = exactGps ? exactGps.lat : city.lat;
    const lng = exactGps ? exactGps.lng : city.lng;
    const method = localStorage.getItem('noor_guest_calc_method') || 'tehran';
    const dayTimes = calculatePrayerTimes(baseCandidate, lat, lng, city.timezone, method);

    if (reminder.id === 'prayer_auto_tahajjud') {
          const npWin = calculateNightPrayerWindow(dayTimes, getNightPrayerConfig());
          const [nh, nm] = npWin.recommendedAlarmTime.split(':').map(Number);
          if (!isNaN(nh) && !isNaN(nm)) {
            const shifted = new Date(baseCandidate);
            shifted.setHours(nh, nm, 0, 0);
            return shifted;
          }
        }
        let pKey: 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha' | null = null;
    if (reminder.id.includes('fajr') || reminder.title.includes('صبح')) pKey = 'fajr';
    else if (reminder.id.includes('dhuhr') || reminder.title.includes('ظهر')) pKey = 'dhuhr';
    else if (reminder.id.includes('asr') || reminder.title.includes('عصر')) pKey = 'asr';
    else if (reminder.id.includes('maghrib') || reminder.title.includes('مغرب')) pKey = 'maghrib';
    else if (reminder.id.includes('isha') || reminder.title.includes('عشاء')) pKey = 'isha';

    if (!pKey) return baseCandidate;

    let targetHHMM = dayTimes[pKey];
    if (isPreAdhan) {
      const mMatch = reminder.id.match(/pre_adhan_[a-z]+_(\d+)/);
      const offsetMin = mMatch ? Number(mMatch[1]) : 10;
      targetHHMM = addMinutesToTimeStr(targetHHMM, -offsetMin);
    }

    const [h, m] = targetHHMM.split(':').map(Number);
    if (!isNaN(h) && !isNaN(m)) {
      const shifted = new Date(baseCandidate);
      shifted.setHours(h, m, 0, 0);
      return shifted;
    }
  } catch {
    // ignore
  }
  return baseCandidate;
}

let channelReady = false;

export const ADHAN_CHANNEL_ID = 'noor_adhan_channel_v4';
export const REMINDER_CHANNEL_ID = 'noor_reminders_v4';

export async function ensureChannel(): Promise<void> {
  if (channelReady) return;
  try {
    await LocalNotifications.createChannel({
      id: REMINDER_CHANNEL_ID,
      name: 'یادآوری‌های اذکار و نیایش',
      description: 'اعلان و هشدار صوتی یادآوری اذکار روزانه با صدای زنگ',
      importance: 5,
      visibility: 1,
      vibration: true,
      lights: true,
    });
    await LocalNotifications.createChannel({
      id: ADHAN_CHANNEL_ID,
      name: 'پخش اذان و اوقات شرعی',
      description: 'اعلان با اولویت بالا و پخش صدای اذان در اوقات شرعی',
      importance: 5,
      visibility: 1,
      sound: undefined,
      vibration: true,
      lights: true,
    });
    channelReady = true;
  } catch {
    // ignore on web
  }
}

export type PermissionStatus = 'granted' | 'denied' | 'prompt';

export async function checkPermission(): Promise<PermissionStatus> {
  try {
    const { display } = await LocalNotifications.checkPermissions();
    if (display === 'granted') return 'granted';
    if (display === 'denied') return 'denied';
    return 'prompt';
  } catch {
    if (typeof Notification !== 'undefined') {
      if (Notification.permission === 'granted') return 'granted';
      if (Notification.permission === 'denied') return 'denied';
      return 'prompt';
    }
    return 'denied';
  }
}

export async function requestPermission(): Promise<PermissionStatus> {
  try {
    const { display } = await LocalNotifications.requestPermissions();
    if (display === 'granted') return 'granted';
    if (display === 'denied') return 'denied';
    return 'prompt';
  } catch {
    if (typeof Notification !== 'undefined') {
      const res = await Notification.requestPermission();
      return res === 'granted' ? 'granted' : res === 'denied' ? 'denied' : 'prompt';
    }
    return 'denied';
  }
}

export function buildNotificationBody(reminder: LocalReminder): string {
  if (reminder.body.trim()) return reminder.body.trim();
  if (reminder.dhikrId) {
    const d = dhikrLibrary.find((x) => x.id === reminder.dhikrId);
    if (d) return `${d.arabic} — ${d.translation} (${d.count} بار)`;
  }
  return 'وقت یادآوری ذکر و نیایش است';
}

export function getUpcomingOccurrences(
  timeStr: string,
  days: number[],
  fromDate: Date = new Date(),
  horizonDays = 14
): Date[] {
  const parts = timeStr.split(':');
  if (parts.length !== 2) return [];
  const hour = Number(parts[0]);
  const minute = Number(parts[1]);
  if (isNaN(hour) || isNaN(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    return [];
  }

  const results: Date[] = [];
  for (let offset = 0; offset <= horizonDays; offset++) {
    const candidate = new Date(
      fromDate.getFullYear(),
      fromDate.getMonth(),
      fromDate.getDate() + offset,
      hour,
      minute,
      0,
      0
    );
    if (candidate <= fromDate) continue;
    if (days.length === 0 || days.includes(candidate.getDay())) {
      results.push(candidate);
    }
  }
  return results;
}

export function computeNextOccurrences(
  timeStr: string,
  days: number[],
  horizonDays = 14
): Date[] {
  return getUpcomingOccurrences(timeStr, days, new Date(), horizonDays);
}

export function computeSingleOccurrence(dateStr: string | null, timeStr: string): Date | null {
  if (!dateStr) return null;
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, minute] = timeStr.split(':').map(Number);
  if ([year, month, day, hour, minute].some(isNaN)) return null;

  const target = new Date(year, month - 1, day, hour, minute, 0, 0);
  if (target <= new Date()) return null;
  return target;
}

const scheduledSlotMap = new Map<string, number[]>();

export async function cancelReminder(reminderId: string): Promise<void> {
  const existingIds = scheduledSlotMap.get(reminderId) ?? [];
  const fallbackIds = Array.from({ length: 15 }, (_, i) => reminderIdToNotifId(reminderId, i));
  const allIds = Array.from(new Set([...existingIds, ...fallbackIds]));

  try {
    await LocalNotifications.cancel({
      notifications: allIds.map((id) => ({ id })),
    });
  } catch {
    // ignore
  }

  if (Capacitor.getPlatform() === 'android') {
    for (const id of allIds.slice(0, 15)) {
      try {
        await NoorAlarm.cancelNativeAlarm({ id });
      } catch {
        // ignore
      }
    }
  }
  scheduledSlotMap.delete(reminderId);
}


export function isLegacyPrePostAdhanReminder(r: Pick<LocalReminder, 'id' | 'title'>): boolean {
  const id = (r.id || '').toLowerCase();
  const title = r.title || '';
  return (
    id.startsWith('pre_adhan_') ||
    id.startsWith('post_adhan_') ||
    title.includes('مانده تا اذان') ||
    title.includes('پس از اذان') ||
    title.includes('بعد از اذان') ||
    title.includes('قبل از اذان')
  );
}

export async function purgeLegacyPrePostAdhanReminders(): Promise<number> {
  const all = loadReminders();
  const legacy = all.filter((r) => isLegacyPrePostAdhanReminder(r));
  for (const old of legacy) {
    await cancelReminder(old.id);
    deleteReminderFromStorage(old.id);
  }
  return legacy.length;
}

export async function scheduleReminder(
  reminder: LocalReminder,
  globalNotifEnabled = true
): Promise<{ success: boolean; scheduledCount: number; scheduledIds: number[]; error?: string }> {
  if (isLegacyPrePostAdhanReminder(reminder)) {
    await cancelReminder(reminder.id);
    deleteReminderFromStorage(reminder.id);
    return { success: true, scheduledCount: 0, scheduledIds: [] };
  }

  if (!reminder.enabled || !globalNotifEnabled) {
    await cancelReminder(reminder.id);
    return { success: true, scheduledCount: 0, scheduledIds: [] };
  }

  const perm = await checkPermission();
  if (perm !== 'granted') {
    const requested = await requestPermission();
    if (requested !== 'granted') {
      return {
        success: false,
        scheduledCount: 0,
        scheduledIds: [],
        error: 'مجوز اعلان داده نشده است. لطفاً از تنظیمات گوشی، اعلان‌های برنامه وقت سحر را فعال کنید.',
      };
    }
  }

  if (typeof LocalNotifications.checkExactNotificationSetting === 'function') {
    try {
      const exactRes = await LocalNotifications.checkExactNotificationSetting();
      if (exactRes && exactRes.exact_alarm && exactRes.exact_alarm !== 'granted') {
        return {
          success: false,
          scheduledCount: 0,
          scheduledIds: [],
          error: 'برای پخش دقیق اذان و یادآوری در زمان قفل بودن صفحه، دسترسی «آلارم‌ها و یادآوری‌ها» را فعال کنید.',
        };
      }
    } catch {
      // ignore if unsupported on web
    }
  }

  await cancelReminder(reminder.id);
  await ensureChannel();
  const body = buildNotificationBody(reminder);
  const isPrayerAdhan = reminder.id.startsWith('prayer_auto_') || reminder.title.includes('اذان');
  const targetChannelId = isPrayerAdhan ? ADHAN_CHANNEL_ID : REMINDER_CHANNEL_ID;
  const skipDuplicateLocalOnAndroid = Capacitor.getPlatform() === 'android' && isPrayerAdhan;

  if (reminder.type === 'once') {
    const target = computeSingleOccurrence(reminder.date, reminder.time);
    if (!target) {
      return {
        success: false,
        scheduledCount: 0,
        scheduledIds: [],
        error: 'تاریخ و ساعت انتخاب‌شده در گذشته است. لطفاً زمان آینده انتخاب کنید.',
      };
    }

    const notifId = reminderIdToNotifId(reminder.id, 0);
    try {
      if (!skipDuplicateLocalOnAndroid) {
        await LocalNotifications.schedule({
          notifications: [
            {
              id: notifId,
              title: reminder.title,
              body,
              channelId: targetChannelId,
              sound: Capacitor.getPlatform() === 'android' ? undefined : (isPrayerAdhan ? 'adhan_mahur' : undefined),
              schedule: { at: target, allowWhileIdle: true },
              extra: { reminderId: reminder.id, dhikrId: reminder.dhikrId ?? '' },
            },
          ],
        });
      }
      if (Capacitor.getPlatform() === 'android') {
        try {
          const p = resolvePrayerAlarmParams(reminder.id, reminder.title, target);
          await NoorAlarm.scheduleNativeAlarm({
            id: notifId,
            triggerAtMillis: target.getTime(),
            title: reminder.title,
            body,
            ...p,
          });
        } catch {
          // ignore
        }
      }
      scheduledSlotMap.set(reminder.id, [notifId]);
      logEvent('info', 'ReminderService', `آلارم یک‌باره زمان‌بندی شد: ${reminder.title}`, {
        at: target.toISOString(),
      });
      return { success: true, scheduledCount: 1, scheduledIds: [notifId] };
    } catch (err) {
      logEvent('error', 'ReminderService', 'خطا در زمان‌بندی آلارم یک‌باره', { error: String(err) });
      return { success: false, scheduledCount: 0, scheduledIds: [], error: 'خطا در ثبت اعلان در سیستم‌عامل.' };
    }
  }

  const occurrences = getUpcomingOccurrences(reminder.time, reminder.days, new Date(), 14);
  if (occurrences.length === 0) {
    return { success: true, scheduledCount: 0, scheduledIds: [] };
  }

  const scheduledIds: number[] = [];
  try {
    for (let idx = 0; idx < occurrences.length; idx++) {
      const atDate = computeDynamicPrayerDate(reminder, occurrences[idx]);
      if (atDate.getTime() <= Date.now()) continue;
      const notifId = reminderIdToNotifId(reminder.id, idx);
      scheduledIds.push(notifId);
      if (!skipDuplicateLocalOnAndroid) {
        await LocalNotifications.schedule({
          notifications: [
            {
              id: notifId,
              title: reminder.title,
              body,
              channelId: targetChannelId,
              sound: Capacitor.getPlatform() === 'android' ? undefined : (isPrayerAdhan ? 'adhan_mahur' : undefined),
              schedule: { at: atDate, allowWhileIdle: true },
              extra: { reminderId: reminder.id, dhikrId: reminder.dhikrId ?? '' },
            },
          ],
        });
      }
      if (Capacitor.getPlatform() === 'android') {
        try {
          const p = resolvePrayerAlarmParams(reminder.id, reminder.title, atDate);
          await NoorAlarm.scheduleNativeAlarm({
            id: notifId,
            triggerAtMillis: atDate.getTime(),
            title: reminder.title,
            body,
            ...p,
          });
        } catch {
          // ignore
        }
      }
    }
    scheduledSlotMap.set(reminder.id, scheduledIds);
    logEvent('info', 'ReminderService', `یادآور تکرارشونده زمان‌بندی شد: ${reminder.title}`, {
      count: scheduledIds.length,
      time: reminder.time,
    });
    return { success: true, scheduledCount: scheduledIds.length, scheduledIds };
  } catch (err) {
    logEvent('error', 'ReminderService', 'خطا در زمان‌بندی یادآور تکرارشونده', { error: String(err) });
    return { success: false, scheduledCount: 0, scheduledIds: [], error: 'خطا در زمان‌بندی اعلان.' };
  }
}

export const PRAYER_ADHAN_BASE_IDS: Record<'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha', number> = {
  fajr: 70101,
  dhuhr: 70102,
  asr: 70103,
  maghrib: 70104,
  isha: 70105,
};

export const PRAYER_ADHAN_HORIZON_DAYS = 7;

export interface PlannedPrayerAdhanSlot {
  alarmId: number;
  prayerKey: 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
  daySlotIndex: number;
  triggerAtMillis: number;
  clockHHMM: string;
  title: string;
  body: string;
  soundType: string;
  adhanId: string;
  audioUrl: string;
  durationSeconds: number;
  fadeOutEnabled: boolean;
  volumePercent: number;
  repeatDaily: boolean;
}

const PRAYER_LABELS_MAP: Record<'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha', { fa: string; en: string; es: string }> = {
  fajr: { fa: 'صبح', en: 'Fajr', es: 'Fajr' },
  dhuhr: { fa: 'ظهر', en: 'Dhuhr', es: 'Dhuhr' },
  asr: { fa: 'عصر', en: 'Asr', es: 'Asr' },
  maghrib: { fa: 'مغرب', en: 'Maghrib', es: 'Maghrib' },
  isha: { fa: 'عشاء', en: 'Isha', es: 'Isha' },
};

function readAdhanBellsForScheduling(): Record<'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha', boolean> {
  const defaults = { fajr: true, dhuhr: true, asr: false, maghrib: true, isha: false };
  try {
    const raw = localStorage.getItem('noor_adhan_bells_v1');
    if (raw) {
      const p = JSON.parse(raw) as Partial<typeof defaults>;
      return {
        fajr: p.fajr !== undefined ? Boolean(p.fajr) : defaults.fajr,
        dhuhr: p.dhuhr !== undefined ? Boolean(p.dhuhr) : defaults.dhuhr,
        asr: p.asr !== undefined ? Boolean(p.asr) : defaults.asr,
        maghrib: p.maghrib !== undefined ? Boolean(p.maghrib) : defaults.maghrib,
        isha: p.isha !== undefined ? Boolean(p.isha) : defaults.isha,
      };
    }
  } catch {}
  return defaults;
}

/**
 * Pure 7-day exact astronomical planner for all 5 daily Adhan alarms:
 * - Calculates exact prayer times separately for EACH day (0 minutes early/late drift).
 * - Schedules 7 future occurrences per enabled prayer (IDs 70101..70165).
 * - Marks the 7th slot with repeatDaily=true so Adhan never stops even if app stays closed for weeks.
 */
export function buildPrayerAdhan7DaySchedule(
  now: Date = new Date(),
  options?: {
    globalNotifEnabled?: boolean;
    bells?: Partial<Record<'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha', boolean>>;
    lang?: 'fa' | 'en' | 'es';
    horizonDays?: number;
  }
): {
  toSchedule: PlannedPrayerAdhanSlot[];
  toCancelIds: number[];
} {
  const globalOn = options?.globalNotifEnabled !== false;
  const horizon = Math.max(1, Math.min(7, options?.horizonDays ?? PRAYER_ADHAN_HORIZON_DAYS));
  const savedBells = readAdhanBellsForScheduling();
  const bells: Record<'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha', boolean> = {
    fajr: options?.bells?.fajr !== undefined ? Boolean(options.bells.fajr) : savedBells.fajr,
    dhuhr: options?.bells?.dhuhr !== undefined ? Boolean(options.bells.dhuhr) : savedBells.dhuhr,
    asr: options?.bells?.asr !== undefined ? Boolean(options.bells.asr) : savedBells.asr,
    maghrib: options?.bells?.maghrib !== undefined ? Boolean(options.bells.maghrib) : savedBells.maghrib,
    isha: options?.bells?.isha !== undefined ? Boolean(options.bells.isha) : savedBells.isha,
  };

  const lang: 'fa' | 'en' | 'es' =
    options?.lang ||
    (typeof document !== 'undefined' && (document.documentElement.lang === 'en' || document.documentElement.lang === 'es')
      ? (document.documentElement.lang as 'en' | 'es')
      : 'fa');

  const city = getCityById(getGuestCityId());
  const exactGps = getCustomGpsCoords();
  const lat = exactGps ? exactGps.lat : city.lat;
  const lng = exactGps ? exactGps.lng : city.lng;
  const timezone = city.timezone || 'Asia/Tehran';
  const method = (typeof localStorage !== 'undefined' && localStorage.getItem('noor_guest_calc_method')) || 'tehran';
  const cityLabel = (
    exactGps?.labelFa ||
    (lang === 'fa' ? city.nameFa : lang === 'es' ? city.nameEs || city.name : city.name)
  )
    .replace('📍', '')
    .trim();

  const studio = loadAdhanStudio();
  const prof = studio.profiles[studio.activeProfile];
  const globalDurSec = getAdhanDurationSeconds(getAdhanDurationMode());
  const fadeOutEnabled = getAdhanFadeOutEnabled();

  const toSchedule: PlannedPrayerAdhanSlot[] = [];
  const toCancelIds: number[] = [];
  const nowMs = now.getTime();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);

  const prayerKeys: ('fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha')[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  for (const prayerKey of prayerKeys) {
    const baseId = PRAYER_ADHAN_BASE_IDS[prayerKey];
    for (let slot = 0; slot < PRAYER_ADHAN_HORIZON_DAYS; slot++) {
      toCancelIds.push(baseId + slot * 10);
    }

    let prayerAlertMode: 'adhan' | 'notif_only' | 'off' = 'adhan';
    try {
      const rawModes = localStorage.getItem('noor_adhan_alert_modes_v1');
      if (rawModes) {
        const parsedModes = JSON.parse(rawModes) as Record<string, string>;
        if (parsedModes[prayerKey] === 'notif_only') prayerAlertMode = 'notif_only';
        else if (parsedModes[prayerKey] === 'off') prayerAlertMode = 'off';
      }
    } catch {}

    const explicitBellOverride = options?.bells?.[prayerKey];
    const isNotifOnly = prayerAlertMode === 'notif_only' && explicitBellOverride !== false;
    if (!globalOn) continue;
    if (!bells[prayerKey] && !isNotifOnly) continue;

    const pCfg = prof?.prayers?.[prayerKey];
    const mode = pCfg?.mode === 'short_10s' ? 'short_10s' : 'full_adhan';
    const volumePercent = isNotifOnly ? 0 : (pCfg && pCfg.volumePercent > 0 ? pCfg.volumePercent : 100);
    const durSec = isNotifOnly ? 0 : (mode === 'short_10s' ? 10 : globalDurSec);
    const soundType = isNotifOnly ? 'notif_only' : (mode === 'short_10s' ? 'short_10s' : 'adhan');
    const label = PRAYER_LABELS_MAP[prayerKey][lang];

    let slotIdx = 0;
    for (let offsetDay = 0; offsetDay <= horizon + 1 && slotIdx < horizon; offsetDay++) {
      const dayDate = new Date(todayMidnight.getTime());
      dayDate.setDate(todayMidnight.getDate() + offsetDay);
      const dayTimes = calculatePrayerTimes(dayDate, lat, lng, timezone, method);
      const clock = dayTimes[prayerKey];
      if (!clock || !clock.includes(':')) continue;
      const [hh, mm] = clock.split(':').map((n) => parseInt(n, 10));
      if (isNaN(hh) || isNaN(mm)) continue;

      const triggerDate = new Date(dayDate.getFullYear(), dayDate.getMonth(), dayDate.getDate(), hh, mm, 0, 0);
      if (triggerDate.getTime() <= nowMs) continue;

      const effectiveAdhan = resolveEffectiveAdhanForOccurrence(prayerKey, triggerDate);
      const selectedAdhanId =
        effectiveAdhan?.id ||
        (typeof localStorage !== 'undefined' && localStorage.getItem('noor_guest_adhan_id')) ||
        'ahlolbait_21';
      const matchedAdhan = effectiveAdhan ?? adhans.find((a) => a.id === selectedAdhanId);

      toSchedule.push({
        alarmId: baseId + slotIdx * 10,
        prayerKey,
        daySlotIndex: slotIdx,
        triggerAtMillis: triggerDate.getTime(),
        clockHHMM: clock,
        title:
          lang === 'fa'
            ? (isNotifOnly ? `🕌 اذان ${label} شد (${cityLabel})` : `🕌 اذان ${label} به افق ${cityLabel}`)
            : lang === 'es'
            ? `🕌 Adhan ${label} · ${cityLabel}`
            : `🕌 ${label} Adhan · ${cityLabel}`,
        body:
          lang === 'fa'
            ? (isNotifOnly ? `وقت نماز ${label} به افق ${cityLabel} وارد شد (حالت فقط اعلان)` : `حي على الصلاة — وقت نماز ${label} فرا رسیده است`)
            : lang === 'es'
            ? `Hayya ala as-Salah — Hora de la oración ${label}`
            : `Hayya ala as-Salah — Time for ${label} prayer`,
        soundType,
        adhanId: selectedAdhanId,
        audioUrl: matchedAdhan?.audioUrl || '',
        durationSeconds: durSec,
        fadeOutEnabled,
        volumePercent,
        repeatDaily: slotIdx === horizon - 1,
      });
      slotIdx++;
    }
  }

  return { toSchedule, toCancelIds };
}

let prayerAdhanSyncTicket = 0;
let prayerAdhanSyncChain: Promise<void> = Promise.resolve();

export async function syncAllPrayerAdhanNativeAlarms(
  globalNotifEnabled = true,
  options?: {
    bells?: Partial<Record<'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha', boolean>>;
    lang?: 'fa' | 'en' | 'es';
  }
): Promise<{ scheduled: number; cancelled: number }> {
  if (!Capacitor.isNativePlatform()) {
    return { scheduled: 0, cancelled: 0 };
  }
  const myTicket = ++prayerAdhanSyncTicket;
  let scheduled = 0;
  let cancelled = 0;

  prayerAdhanSyncChain = prayerAdhanSyncChain
    .catch(() => {})
    .then(async () => {
      if (myTicket !== prayerAdhanSyncTicket) return;
      const plan = buildPrayerAdhan7DaySchedule(new Date(), {
        globalNotifEnabled,
        bells: options?.bells,
        lang: options?.lang,
      });

      // ثبت اتمیک: ابتدا تمام اسلات‌های فعال ثبت/به‌روزرسانی می‌شوند تا حتی اگر اپ وسط کار بسته شود، هیچ اذانی پاک نماند
      const activeIds = new Set<number>();
      for (const slot of plan.toSchedule) {
        if (myTicket !== prayerAdhanSyncTicket) return;
        try {
          await NoorAlarm.scheduleNativeAlarm({
            id: slot.alarmId,
            triggerAtMillis: slot.triggerAtMillis,
            title: slot.title,
            body: slot.body,
            soundType: slot.soundType,
            adhanId: slot.adhanId,
            audioUrl: slot.audioUrl,
            durationSeconds: slot.durationSeconds,
            fadeOutEnabled: slot.fadeOutEnabled,
            volumePercent: slot.volumePercent,
            playbackRate: 1.0,
            repeatDaily: slot.repeatDaily,
          });
          activeIds.add(slot.alarmId);
          scheduled++;
        } catch {}
      }

      // سپس فقط اسلات‌های غیرفعال یا خاموش‌شده لغو می‌شوند
      for (const id of plan.toCancelIds) {
        if (myTicket !== prayerAdhanSyncTicket) return;
        if (activeIds.has(id)) continue;
        try {
          await NoorAlarm.cancelNativeAlarm({ id });
          cancelled++;
        } catch {}
      }
    });

  await prayerAdhanSyncChain;
  return { scheduled, cancelled };
}

let faslNoorSyncTicket = 0;
let faslNoorSyncChain: Promise<void> = Promise.resolve();

export async function syncFaslNoorNativeAlarms(globalNotifEnabled = true): Promise<void> {
  if (Capacitor.getPlatform() !== 'android') return;
  const myTicket = ++faslNoorSyncTicket;

  faslNoorSyncChain = faslNoorSyncChain
    .catch(() => {})
    .then(async () => {
      if (myTicket !== faslNoorSyncTicket) return;
      const activeIds = new Set<number>();
      const faslCfg = loadFaslNoorConfig();

      if (globalNotifEnabled && faslCfg.masterEnabled) {
        try {
          const city = getCityById(getGuestCityId());
          const exactGps = getCustomGpsCoords();
          const lat = exactGps?.lat ?? city.lat;
          const lng = exactGps?.lng ?? city.lng;
          const method = localStorage.getItem('noor_guest_calc_method') || 'tehran';
          const getDayTimes = (d: Date) => {
            const pt = calculatePrayerTimes(d, lat, lng, city.timezone, method);
            return { fajr: pt.fajr, dhuhr: pt.dhuhr, asr: pt.asr, maghrib: pt.maghrib, isha: pt.isha };
          };
          const nowRef = new Date();
          const items = [
            ...buildFaslNoorScheduledOccurrences(nowRef, getDayTimes, faslCfg),
            ...buildRamadanSuhoorOccurrences(nowRef, getDayTimes, faslCfg),
          ];
          for (const item of items) {
            if (myTicket !== faslNoorSyncTicket) return;
            await NoorAlarm.scheduleNativeAlarm({
              id: item.alarmId,
              triggerAtMillis: item.triggerAtMillis,
              title: item.title,
              body: item.body,
              soundType: item.soundType,
              adhanId: item.adhanId,
              audioUrl: item.audioUrl || undefined,
              durationSeconds: item.durationSeconds,
              fadeOutEnabled: false,
              volumePercent: item.volumePercent,
              playbackRate: 1.0,
            }).catch(() => {});
            activeIds.add(item.alarmId);
          }
        } catch {}
      }

      const cancelFn = (NoorAlarm as unknown as { cancelNativeAlarm?: (o: { id: number }) => Promise<void> }).cancelNativeAlarm;
      if (typeof cancelFn === 'function') {
        for (let id = FASL_ALARM_ID_START; id <= FASL_ALARM_ID_MAX; id++) {
          if (myTicket !== faslNoorSyncTicket) return;
          if (activeIds.has(id)) continue;
          try { await cancelFn({ id }); } catch {}
        }
        for (let id = SUHOOR_ALARM_ID_START; id <= SUHOOR_ALARM_ID_MAX; id++) {
          if (myTicket !== faslNoorSyncTicket) return;
          if (activeIds.has(id)) continue;
          try { await cancelFn({ id }); } catch {}
        }
      }
    });

  await faslNoorSyncChain;
}

export async function rescheduleAllReminders(
  globalNotifEnabled = true
): Promise<{ total: number; succeeded: number; failed: string[] }> {
  await purgeLegacyPrePostAdhanReminders();
  // Always keep all 5 daily Prayer Adhans scheduled across a 7-day astronomical horizon
  await syncAllPrayerAdhanNativeAlarms(globalNotifEnabled).catch(() => {});
  const reminders = loadReminders();
  let succeeded = 0;
  const failed: string[] = [];
  for (const r of reminders) {
    const res = await scheduleReminder(r, globalNotifEnabled);
    if (res.success) {
      succeeded++;
    } else if (res.error) {
      failed.push(res.error);
    }
  }

  // Schedule Fasl-e-Noor (Rajab / Shaban / Ramadan) atomically via serialized queue (zero race condition)
  await syncFaslNoorNativeAlarms(globalNotifEnabled).catch(() => {});

  return { total: reminders.length, succeeded, failed };
}

export const rescheduleAll = rescheduleAllReminders;

export async function cancelAllScheduledNotifications(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length > 0) {
      await LocalNotifications.cancel({
        notifications: pending.notifications.map((n) => ({ id: n.id })),
      });
    }
    scheduledSlotMap.clear();
  } catch (err) {
    console.warn('[ReminderService] cancelAll failed:', err);
  }
}

export interface ReminderMutationResult {
  reminder: LocalReminder;
  schedule: { success: boolean; error?: string };
  scheduleResult: { success: boolean; error?: string };
}

export async function createReminder(params: {
  title: string;
  body?: string;
  time: string;
  days: number[];
  dhikrId?: string | null;
  type?: 'once' | 'recurring';
  date?: string | null;
  notifEnabled?: boolean;
}): Promise<ReminderMutationResult> {
  const now = new Date().toISOString();
  const rType = params.type ?? 'recurring';
  const reminder: LocalReminder = {
    id: generateReminderId(),
    title: params.title.trim(),
    body: (params.body ?? '').trim(),
    time: params.time,
    days: rType === 'recurring' ? params.days : [],
    enabled: true,
    dhikrId: params.dhikrId ?? null,
    type: rType,
    date: rType === 'once' ? (params.date ?? null) : null,
    createdAt: now,
    updatedAt: now,
  };

  saveReminder(reminder);
  const res = await scheduleReminder(reminder, params.notifEnabled ?? true);
  const statusObj = { success: res.success, error: res.error };
  return { reminder, schedule: statusObj, scheduleResult: statusObj };
}

export async function updateReminder(
  id: string,
  patch: Partial<Omit<LocalReminder, 'id' | 'createdAt'>>,
  notifEnabled = true
): Promise<{ reminder: LocalReminder | null; schedule: { success: boolean; error?: string }; scheduleResult: { success: boolean; error?: string } }> {
  const all = loadReminders();
  const existing = all.find((r) => r.id === id);
  if (!existing) {
    const errObj = { success: false, error: 'یادآوری یافت نشد' };
    return { reminder: null, schedule: errObj, scheduleResult: errObj };
  }

  const updated: LocalReminder = {
    ...existing,
    ...patch,
    updatedAt: new Date().toISOString(),
  };

  saveReminder(updated);
  const res = await scheduleReminder(updated, notifEnabled);
  const statusObj = { success: res.success, error: res.error };
  return { reminder: updated, schedule: statusObj, scheduleResult: statusObj };
}

export async function toggleReminder(
  id: string,
  notifEnabled = true
): Promise<{ reminder: LocalReminder | null; schedule: { success: boolean; error?: string }; scheduleResult: { success: boolean; error?: string } }> {
  const all = loadReminders();
  const existing = all.find((r) => r.id === id);
  if (!existing) {
    const errObj = { success: false, error: 'یادآوری یافت نشد' };
    return { reminder: null, schedule: errObj, scheduleResult: errObj };
  }
  return updateReminder(id, { enabled: !existing.enabled }, notifEnabled);
}

export async function deleteReminder(id: string): Promise<void> {
  await cancelReminder(id);
  deleteReminderFromStorage(id);
}

export async function snoozeReminderByMinutes(title: string, body: string, minutes = 10): Promise<void> {
  const triggerAt = new Date(Date.now() + minutes * 60 * 1000);
  const snoozeId = 890000 + (Date.now() % 9000);
  if (Capacitor.getPlatform() === 'android') {
    try {
      await NoorAlarm.scheduleNativeAlarm({
        id: snoozeId,
        triggerAtMillis: triggerAt.getTime(),
        title: '💤 یادآور مجدد: ' + title,
        body,
        soundType: 'short_10s',
        adhanId: 'chant_rabbanaghfir',
        durationSeconds: 15,
        fadeOutEnabled: getAdhanFadeOutEnabled(),
        volumePercent: 95,
      });
      return;
    } catch {}
  }
  try {
    await LocalNotifications.schedule({
      notifications: [
        {
          id: snoozeId,
          title: '💤 یادآور مجدد: ' + title,
          body,
          channelId: REMINDER_CHANNEL_ID,
          schedule: { at: triggerAt, allowWhileIdle: true },
        },
      ],
    });
  } catch {}
}


const ALARM_SPEED_KEY = 'noor_alarm_playback_speed_v1';

export function getAlarmPlaybackSpeed(): number {
  try {
    const raw = localStorage.getItem(ALARM_SPEED_KEY);
    const parsed = raw ? parseFloat(raw) : 1.0;
    return [0.85, 1.0, 1.25, 1.5, 2.0].includes(parsed) ? parsed : 1.0;
  } catch {
    return 1.0;
  }
}

export function setAlarmPlaybackSpeed(speed: number): void {
  try {
    localStorage.setItem(ALARM_SPEED_KEY, String(speed));
  } catch {}
}

export const resolveAdhanAudioForReminder = resolvePrayerAlarmParams;
