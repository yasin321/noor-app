export interface KhatmGlobalSettings {
  defaultDisplayName: string;
  hideMyCountByDefault: boolean;
  showActiveStripOnHome: boolean;
  milestoneNotifications: boolean;
  tasbihHapticInKhatm: boolean;
}

export const KHATM_SETTINGS_STORAGE_KEY = 'noor_khatm_settings_v1';

export const DEFAULT_KHATM_SETTINGS: KhatmGlobalSettings = {
  defaultDisplayName: '',
  hideMyCountByDefault: false,
  showActiveStripOnHome: true,
  milestoneNotifications: true,
  tasbihHapticInKhatm: true,
};

export function sanitizeKhatmSettings(raw: unknown): KhatmGlobalSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_KHATM_SETTINGS };
  const obj = raw as Record<string, unknown>;
  return {
    defaultDisplayName:
      typeof obj.defaultDisplayName === 'string' ? obj.defaultDisplayName.trim().slice(0, 40) : '',
    hideMyCountByDefault:
      typeof obj.hideMyCountByDefault === 'boolean'
        ? obj.hideMyCountByDefault
        : DEFAULT_KHATM_SETTINGS.hideMyCountByDefault,
    showActiveStripOnHome:
      typeof obj.showActiveStripOnHome === 'boolean'
        ? obj.showActiveStripOnHome
        : DEFAULT_KHATM_SETTINGS.showActiveStripOnHome,
    milestoneNotifications:
      typeof obj.milestoneNotifications === 'boolean'
        ? obj.milestoneNotifications
        : DEFAULT_KHATM_SETTINGS.milestoneNotifications,
    tasbihHapticInKhatm:
      typeof obj.tasbihHapticInKhatm === 'boolean'
        ? obj.tasbihHapticInKhatm
        : DEFAULT_KHATM_SETTINGS.tasbihHapticInKhatm,
  };
}

export function loadKhatmSettings(): KhatmGlobalSettings {
  try {
    const raw = localStorage.getItem(KHATM_SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_KHATM_SETTINGS };
    return sanitizeKhatmSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_KHATM_SETTINGS };
  }
}

export function saveKhatmSettings(next: Partial<KhatmGlobalSettings>): KhatmGlobalSettings {
  const merged = sanitizeKhatmSettings({ ...loadKhatmSettings(), ...next });
  try {
    localStorage.setItem(KHATM_SETTINGS_STORAGE_KEY, JSON.stringify(merged));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('noor-khatm-settings-updated', { detail: merged }));
    }
  } catch {}
  return merged;
}