import { Capacitor, registerPlugin } from '@capacitor/core';

export type OemFamily =
  | 'huawei'
  | 'honor'
  | 'xiaomi'
  | 'oppo'
  | 'vivo'
  | 'oneplus'
  | 'samsung'
  | 'standard';

export interface DeviceReliabilityInfo {
  manufacturer: string;
  brand: string;
  oemFamily: OemFamily;
  needsAutoStart: boolean;
  isIgnoringBatteryOptimizations: boolean;
  canScheduleExactAlarms: boolean;
  apiLevel: number;
}

export interface DeviceReliabilityGuidance {
  action: 'autostart' | 'battery';
  title: string;
  description: string;
  buttonLabel: string;
}

interface ReliabilityPluginBridge {
  getDeviceReliabilityInfo?: () => Promise<DeviceReliabilityInfo>;
  openAutoStartSettings?: () => Promise<void>;
  openBatteryOptimizationSettings?: () => Promise<void>;
}

const NoorAlarmReliability = registerPlugin<ReliabilityPluginBridge>('NoorAlarm');

export function classifyOemManufacturer(manufacturer: string, brand = ''): OemFamily {
  const combined = `${manufacturer || ''} ${brand || ''}`.trim().toLowerCase();
  if (combined.includes('huawei')) return 'huawei';
  if (combined.includes('honor')) return 'honor';
  if (combined.includes('xiaomi') || combined.includes('redmi') || combined.includes('poco')) return 'xiaomi';
  if (combined.includes('oppo') || combined.includes('realme')) return 'oppo';
  if (combined.includes('vivo') || combined.includes('iqoo')) return 'vivo';
  if (combined.includes('oneplus')) return 'oneplus';
  if (combined.includes('samsung')) return 'samsung';
  return 'standard';
}

export function doesOemRequireAutoStart(oemFamily: OemFamily): boolean {
  return (
    oemFamily === 'huawei' ||
    oemFamily === 'honor' ||
    oemFamily === 'xiaomi' ||
    oemFamily === 'oppo' ||
    oemFamily === 'vivo' ||
    oemFamily === 'oneplus'
  );
}

const OEM_LABELS: Record<OemFamily, { fa: string; en: string; es: string }> = {
  huawei: { fa: 'هواوی', en: 'Huawei', es: 'Huawei' },
  honor: { fa: 'آنر', en: 'Honor', es: 'Honor' },
  xiaomi: { fa: 'شیائومی', en: 'Xiaomi', es: 'Xiaomi' },
  oppo: { fa: 'اوپو', en: 'OPPO', es: 'OPPO' },
  vivo: { fa: 'ویوو', en: 'Vivo', es: 'Vivo' },
  oneplus: { fa: 'وان‌پلاس', en: 'OnePlus', es: 'OnePlus' },
  samsung: { fa: 'سامسونگ', en: 'Samsung', es: 'Samsung' },
  standard: { fa: 'اندروید', en: 'Android', es: 'Android' },
};

export function getDeviceReliabilityGuidance(
  info: DeviceReliabilityInfo,
  lang: 'fa' | 'en' | 'es' = 'fa'
): DeviceReliabilityGuidance | null {
  const oemLabel = OEM_LABELS[info.oemFamily]?.[lang] || OEM_LABELS.standard[lang];

  if (info.needsAutoStart) {
    if (info.oemFamily === 'huawei' || info.oemFamily === 'honor') {
      if (lang === 'en') {
        return {
          action: 'autostart',
          title: `Background reliability on ${oemLabel}`,
          description: 'Open App Launch, turn off automatic management, and allow auto-launch and background run so Adhan plays after restart.',
          buttonLabel: 'Device Settings',
        };
      }
      if (lang === 'es') {
        return {
          action: 'autostart',
          title: `Fiabilidad en segundo plano (${oemLabel})`,
          description: 'En Inicio de aplicaciones, desactiva la gestión automática y activa el inicio automático para que el Adhan suene tras reiniciar.',
          buttonLabel: 'Ajustes',
        };
      }
      return {
        action: 'autostart',
        title: `پخش مطمئن اذان در گوشی ${oemLabel}`,
        description: 'در بخش «راه‌اندازی برنامه (App Launch)»، مدیریت خودکار را خاموش و اجرای پس‌زمینه را فعال کنید تا پس از روشن‌شدن گوشی اذان سر وقت پخش شود.',
        buttonLabel: 'تنظیمات گوشی',
      };
    }

    if (lang === 'en') {
      return {
        action: 'autostart',
        title: `Allow Auto-Start on ${oemLabel}`,
        description: 'Enable Auto-Start for this app so scheduled Adhan and Surah alerts resume automatically after phone restart.',
        buttonLabel: 'Auto-Start',
      };
    }
    if (lang === 'es') {
      return {
        action: 'autostart',
        title: `Activar inicio automático en ${oemLabel}`,
        description: 'Permite el inicio automático para que el Adhan y tus alertas continúen funcionando tras reiniciar el teléfono.',
        buttonLabel: 'Ajustes',
      };
    }
    return {
      action: 'autostart',
      title: `اجازهٔ شروع خودکار در گوشی ${oemLabel}`,
      description: 'گزینهٔ «شروع خودکار (Auto-Start)» را برای برنامه روشن کنید تا پس از خاموش‌روشن شدن گوشی، اذان و یادآورها بدون باز کردن برنامه پخش شوند.',
      buttonLabel: 'تنظیمات گوشی',
    };
  }

  // Samsung, Pixel & Standard Android: NEVER show Auto-Start; only show clean Unrestricted Battery helper if restricted.
  if (!info.isIgnoringBatteryOptimizations) {
    if (lang === 'en') {
      return {
        action: 'battery',
        title: info.oemFamily === 'samsung' ? 'Unrestricted battery on Samsung' : 'Keep battery unrestricted',
        description: 'Set battery usage to Unrestricted so the system does not delay Adhan or put reminders to sleep.',
        buttonLabel: 'Battery Settings',
      };
    }
    if (lang === 'es') {
      return {
        action: 'battery',
        title: info.oemFamily === 'samsung' ? 'Batería sin restricciones (Samsung)' : 'Batería sin restricciones',
        description: 'Configura la batería en Sin restricciones para evitar retrasos en el Adhan o las alertas.',
        buttonLabel: 'Batería',
      };
    }
    return {
      action: 'battery',
      title:
        info.oemFamily === 'samsung'
          ? 'حالت باتری بدون محدودیت در سامسونگ'
          : 'پخش دقیق بدون محدودیت باتری',
      description:
        info.oemFamily === 'samsung'
          ? 'باتری برنامه را روی «بدون محدودیت (Unrestricted)» بگذارید تا سامسونگ اذان‌ها را به خواب نبرد.'
          : 'بهینه‌سازی باتری را برای برنامه غیرفعال کنید تا اذان و اعلان‌ها همیشه دقیق و بدون تأخیر اجرا شوند.',
      buttonLabel: 'تنظیمات باتری',
    };
  }

  return null;
}

export async function getDeviceReliabilityInfo(): Promise<DeviceReliabilityInfo> {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') {
    return {
      manufacturer: '',
      brand: '',
      oemFamily: 'standard',
      needsAutoStart: false,
      isIgnoringBatteryOptimizations: true,
      canScheduleExactAlarms: true,
      apiLevel: 34,
    };
  }
  try {
    const res = await NoorAlarmReliability.getDeviceReliabilityInfo?.();
    if (res && typeof res.oemFamily === 'string') {
      return res;
    }
  } catch {
    // fallback below
  }
  return {
    manufacturer: '',
    brand: '',
    oemFamily: 'standard',
    needsAutoStart: false,
    isIgnoringBatteryOptimizations: true,
    canScheduleExactAlarms: true,
    apiLevel: 34,
  };
}

export async function openDeviceAutoStartSettings(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await NoorAlarmReliability.openAutoStartSettings?.();
  } catch {
    try {
      await NoorAlarmReliability.openBatteryOptimizationSettings?.();
    } catch {
      // ignore
    }
  }
}

export async function openDeviceBatterySettings(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await NoorAlarmReliability.openBatteryOptimizationSettings?.();
  } catch {
    // ignore
  }
}