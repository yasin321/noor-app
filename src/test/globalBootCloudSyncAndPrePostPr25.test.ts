import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import {
  classifyOemManufacturer,
  doesOemRequireAutoStart,
  getDeviceReliabilityGuidance,
} from '@/lib/deviceReliability';
import {
  mergeRemindersFromCloud,
  mergeChillehProgressFromCloud,
} from '@/lib/cloudSyncService';
import { loadReminders, isReminderCompletedOnDate } from '@/lib/reminderStorage';
import { resolveTawashihNativeAlarmMedia } from '@/lib/tawashihMediaPolicy';
import { POST_ADHAN_TRACKS } from '@/lib/tawashihStore';

describe('PR #25 Global Android 9-16+ Boot Survival, Brand-Aware Reliability, Full Cloud Sync & Pre/Post Split', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('enforces Direct Boot Device-Protected Storage mirroring, USER_UNLOCKED, sorted restore & brand-aware OEM detection', () => {
    const manifest = fs.readFileSync(path.resolve('android/app/src/main/AndroidManifest.xml'), 'utf8');
    const bootJava = fs.readFileSync(path.resolve('android/app/src/main/java/com/noor/app/BootReceiver.java'), 'utf8');
    const pluginJava = fs.readFileSync(path.resolve('android/app/src/main/java/com/noor/app/NoorAlarmPlugin.java'), 'utf8');
    const headerJava = fs.readFileSync(path.resolve('android/app/src/main/java/com/noor/app/NoorPersistentHeaderManager.java'), 'utf8');
    const settingsTsx = fs.readFileSync(path.resolve('src/components/SettingsScreen.tsx'), 'utf8');

    expect(manifest).toContain('android.intent.action.USER_UNLOCKED');
    expect(manifest).toContain('android.app.action.SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED');
    expect(manifest).toContain('com.htc.intent.action.QUICKBOOT_POWERON');
    expect((manifest.match(/android\.intent\.action\.BOOT_COMPLETED/g) || []).length).toBe(1);
    expect((manifest.match(/android\.intent\.action\.LOCKED_BOOT_COMPLETED/g) || []).length).toBe(1);

    expect(bootJava).toContain('USER_UNLOCKED');
    expect(bootJava).toContain('SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED');
    expect(bootJava).not.toContain('startForegroundService');

    expect(pluginJava).toContain('createDeviceProtectedStorageContext');
    expect(pluginJava).toContain('mirrorPrefsToDeviceProtected');
    expect(pluginJava).toContain('getReadablePrefs');
    expect(pluginJava).toContain('getDeviceReliabilityInfo');
    expect(pluginJava).toContain('openAutoStartSettings');

    expect(headerJava).toContain('NoorAlarmPlugin.getReadablePrefs');
    expect(settingsTsx).toContain('data-device-reliability-guide="true"');
    expect(settingsTsx).not.toContain('تنظیمات بوت');
  });

  it('applies Global UX OEM rules: Huawei/Xiaomi show brand-specific Auto-Start, Samsung/Pixel stay clean & never show Auto-Start', () => {
    expect(classifyOemManufacturer('HUAWEI')).toBe('huawei');
    expect(classifyOemManufacturer('Xiaomi', 'Redmi')).toBe('xiaomi');
    expect(classifyOemManufacturer('samsung')).toBe('samsung');
    expect(classifyOemManufacturer('Google')).toBe('standard');

    expect(doesOemRequireAutoStart('huawei')).toBe(true);
    expect(doesOemRequireAutoStart('xiaomi')).toBe(true);
    expect(doesOemRequireAutoStart('samsung')).toBe(false);
    expect(doesOemRequireAutoStart('standard')).toBe(false);

    const huaweiGuide = getDeviceReliabilityGuidance(
      {
        manufacturer: 'huawei',
        brand: 'huawei',
        oemFamily: 'huawei',
        needsAutoStart: true,
        isIgnoringBatteryOptimizations: true,
        canScheduleExactAlarms: true,
        apiLevel: 29,
      },
      'fa'
    );
    expect(huaweiGuide?.action).toBe('autostart');
    expect(huaweiGuide?.title).toContain('هواوی');
    expect(huaweiGuide?.description).not.toContain('شیائومی');
    expect(huaweiGuide?.title).not.toContain('بوت');

    const samsungClean = getDeviceReliabilityGuidance(
      {
        manufacturer: 'samsung',
        brand: 'samsung',
        oemFamily: 'samsung',
        needsAutoStart: false,
        isIgnoringBatteryOptimizations: true,
        canScheduleExactAlarms: true,
        apiLevel: 35,
      },
      'fa'
    );
    expect(samsungClean).toBeNull();

    const samsungRestricted = getDeviceReliabilityGuidance(
      {
        manufacturer: 'samsung',
        brand: 'samsung',
        oemFamily: 'samsung',
        needsAutoStart: false,
        isIgnoringBatteryOptimizations: false,
        canScheduleExactAlarms: true,
        apiLevel: 35,
      },
      'en'
    );
    expect(samsungRestricted?.action).toBe('battery');
    expect(samsungRestricted?.title).toContain('Samsung');

    const pixelClean = getDeviceReliabilityGuidance(
      {
        manufacturer: 'google',
        brand: 'google',
        oemFamily: 'standard',
        needsAutoStart: false,
        isIgnoringBatteryOptimizations: true,
        canScheduleExactAlarms: true,
        apiLevel: 36,
      },
      'es'
    );
    expect(pixelClean).toBeNull();
  });

  it('merges cloud reminders, completion logs & 40-day Chilleh progress without losing local data', () => {
    localStorage.setItem(
      'noor_reminders_store',
      JSON.stringify({
        version: 2,
        reminders: {
          r_local: {
            id: 'r_local',
            title: 'ذکر صبحگاهی',
            body: '',
            time: '06:30',
            days: [0, 1, 2, 3, 4, 5, 6],
            enabled: true,
            dhikrId: null,
            type: 'recurring',
            date: null,
            createdAt: '2026-12-01T08:00:00.000Z',
            updatedAt: '2026-12-10T08:00:00.000Z',
          },
        },
      })
    );

    const todayKey = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`;
    const res = mergeRemindersFromCloud({
      reminders: [
        {
          id: 'r_local',
          title: 'ذکر صبحگاهی (آپدیت کلود)',
          body: '',
          time: '06:45',
          days: [0, 1, 2, 3, 4, 5, 6],
          enabled: true,
          dhikrId: null,
          type: 'recurring',
          date: null,
          createdAt: '2026-12-01T08:00:00.000Z',
          updatedAt: '2026-12-18T12:00:00.000Z',
        },
        {
          id: 'r_cloud_only',
          title: 'تلاوت سوره جمعه',
          body: '',
          time: '20:00',
          days: [5],
          enabled: true,
          dhikrId: null,
          type: 'recurring',
          date: null,
          createdAt: '2026-12-15T08:00:00.000Z',
          updatedAt: '2026-12-15T08:00:00.000Z',
        },
      ],
      completionLog: {
        [todayKey]: ['r_cloud_only'],
      },
    });

    expect(res.changed).toBe(true);
    expect(res.mergedCount).toBe(2);
    const all = loadReminders();
    expect(all.find((r) => r.id === 'r_local')?.title).toBe('ذکر صبحگاهی (آپدیت کلود)');
    expect(all.find((r) => r.id === 'r_cloud_only')?.time).toBe('20:00');
    expect(isReminderCompletedOnDate('r_cloud_only')).toBe(true);

    localStorage.setItem(
      'noor_chilleh_40_progress_v1',
      JSON.stringify({ chilleh_hashr_hajat: { startedAt: '2026-12-01T00:00:00.000Z', completedDates: ['2026-12-01'] } })
    );
    const chMerged = mergeChillehProgressFromCloud(
      JSON.stringify({ chilleh_hashr_hajat: { startedAt: '2026-12-01T00:00:00.000Z', completedDates: ['2026-12-01', '2026-12-02'] } })
    );
    expect(chMerged).toBe(true);
    const chAfter = JSON.parse(localStorage.getItem('noor_chilleh_40_progress_v1') || '{}');
    expect(chAfter.chilleh_hashr_hajat.completedDates).toEqual(['2026-12-01', '2026-12-02']);

    const csSrc = fs.readFileSync(path.resolve('src/lib/cloudSyncService.ts'), 'utf8');
    expect(csSrc).toContain('isApplyingCloudPull');
    expect(csSrc).toContain("'noor-reminders-changed'");
    expect(csSrc).toContain("'noor-chilleh-progress-changed'");
    expect(csSrc).toContain("k.includes('muhasaba')");
  });

  it('resolves Surah Jumuah (62) and Surah Saffat (37) as full Surah audio in Post-Adhan', () => {
    const jumuah = POST_ADHAN_TRACKS.find((t) => t.id === 'surah_jumuah');
    expect(jumuah).toBeDefined();
    const media62 = resolveTawashihNativeAlarmMedia(jumuah!);
    expect(media62.adhanId).toBe('full_surah_062');
    expect(media62.audioUrl).toContain('/62.mp3');

    const saffat = POST_ADHAN_TRACKS.find((t) => t.id === 'surah_saffat');
    expect(saffat).toBeDefined();
    const media37 = resolveTawashihNativeAlarmMedia(saffat!);
    expect(media37.adhanId).toBe('full_surah_037');
    expect(media37.audioUrl).toContain('/37.mp3');
  });
});