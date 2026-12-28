import {
  downloadAudioToVault,
  getOfflineAudioPath,
  getOfflineAudioPlayableUrl,
  type DownloadProgressInfo,
} from '@/lib/offlineMediaVault';

export const DUA_SAHAR_AUDIO_ASSET_ID = 'dua_sahar_mousavi';
export const DUA_SAHAR_AUDIO_URL = 'https://fa.shafaqna.com/media/2025/03/69_Sahar-Mosavi-Qahar.mp3';
export const DUA_SAHAR_AUDIO_FALLBACK_URL = 'https://fa.shafaqna.com/media/2022/04/69_Sahar-Mosavi-Qahar.mp3';

/**
 * 30 live-verified Ramadan Daily Dua MP3 URLs (Ostad Seyed Ghasem Mousavi Ghahhar)
 * Downloaded strictly on-demand to the device's persistent Offline Vault (0 KB APK bloat).
 */
export const RAMADAN_30_DAILY_DUA_AUDIO_URLS: readonly string[] = [
  'https://fa.shafaqna.com/media/2023/02/1431_1257_D1736471T14159352Web.mp3',
  'https://fa.shafaqna.com/media/2023/02/1432_1258_12_2_Ghaseme_MusaviVijeye_Mah_Ramazan_www.rasekhoon.net_.mp3',
  'https://fa.shafaqna.com/media/2023/02/1433_1259_D1736471T14270724Web.mp3',
  'https://fa.shafaqna.com/media/2023/02/1434_1260_12_4_Ghaseme_MusaviVijeye_Mah_Ramazan_www.rasekhoon.net_.mp3',
  'https://fa.shafaqna.com/media/2023/02/1435_1261_D1736471T14482220Web1.mp3',
  'https://fa.shafaqna.com/media/2023/02/1436_1262_D1736471T14488386Web.mp3',
  'https://fa.shafaqna.com/media/2023/02/1437_7_Ghaseme_Musavi.mp3',
  'https://fa.shafaqna.com/media/2023/02/1438_8_Ghaseme_Musavi.mp3',
  'https://fa.shafaqna.com/media/2023/02/1439_9_Ghaseme_Musavi.mp3',
  'https://fa.shafaqna.com/media/2023/02/1440_10_Ghaseme_Musavi.mp3',
  'https://fa.shafaqna.com/media/2023/02/1441_11_Ghaseme_Musavi.mp3',
  'https://fa.shafaqna.com/media/2023/02/1442_12_Ghaseme_Musavi.mp3',
  'https://fa.shafaqna.com/media/2023/02/1443_13_Ghaseme_Musavi.mp3',
  'https://fa.shafaqna.com/media/2023/02/1444_14_Ghaseme_Musavi.mp3',
  'https://fa.shafaqna.com/media/2023/02/1446_15_Ghaseme_Musavi.mp3',
  'https://fa.shafaqna.com/media/2023/02/1447_16_Ghaseme_Musavi.mp3',
  'https://fa.shafaqna.com/media/2023/02/1448_17_Ghaseme_Musavi.mp3',
  'https://fa.shafaqna.com/media/2023/02/1449_18_Ghaseme_Musavi.mp3',
  'https://fa.shafaqna.com/media/2023/02/1450_19_Ghaseme_Musavi.mp3',
  'https://fa.shafaqna.com/media/2023/02/1451_20_Ghaseme_Musavi.mp3',
  'https://fa.shafaqna.com/media/2023/02/1452_21_Ghaseme_Musavi.mp3',
  'https://fa.shafaqna.com/media/2023/02/1453_22_Ghaseme_Musavi-1.mp3',
  'https://fa.shafaqna.com/media/2023/02/1454_23_Ghaseme_Musavi.mp3',
  'https://fa.shafaqna.com/media/2023/02/1455_24_Ghaseme_Musavi.mp3',
  'https://fa.shafaqna.com/media/2023/02/1456_25_Ghaseme_Musavi.mp3',
  'https://fa.shafaqna.com/media/2023/02/1457_26_Ghaseme_Musavi.mp3',
  'https://fa.shafaqna.com/media/2023/02/1458_27_Ghaseme_Musavi.mp3',
  'https://fa.shafaqna.com/media/2023/02/1459_28_Ghaseme_Musavi.mp3',
  'https://fa.shafaqna.com/media/2023/02/1460_29_Ghaseme_Musavi.mp3',
  'https://fa.shafaqna.com/media/2023/02/1461_30_Ghaseme_Musavi.mp3',
];

export function getRamadanDailyDuaAssetId(day: number): string {
  const safeDay = Math.max(1, Math.min(30, Math.floor(day || 1)));
  return `ramadan_day_${String(safeDay).padStart(2, '0')}`;
}

export function getRamadanDailyDuaAudioUrl(day: number): string {
  const safeDay = Math.max(1, Math.min(30, Math.floor(day || 1)));
  return RAMADAN_30_DAILY_DUA_AUDIO_URLS[safeDay - 1] ?? RAMADAN_30_DAILY_DUA_AUDIO_URLS[0];
}

export function isRamadanDailyDuaDownloaded(day: number): boolean {
  return Boolean(getOfflineAudioPath(getRamadanDailyDuaAssetId(day)));
}

export function isDuaSaharDownloaded(): boolean {
  return Boolean(getOfflineAudioPath(DUA_SAHAR_AUDIO_ASSET_ID));
}

export function getRamadanDailyDuaDownloadedCount(): number {
  let count = 0;
  for (let d = 1; d <= 30; d++) {
    if (isRamadanDailyDuaDownloaded(d)) count += 1;
  }
  return count;
}

export function getRamadanDuaPlayableUrl(assetId: string, remoteUrl: string): string {
  const local = getOfflineAudioPlayableUrl(assetId);
  return local || remoteUrl;
}

export async function downloadRamadanDailyDuaAudio(
  day: number,
  onProgress?: (info: DownloadProgressInfo) => void
): Promise<{ ok: boolean; path?: string; error?: string }> {
  const assetId = getRamadanDailyDuaAssetId(day);
  const url = getRamadanDailyDuaAudioUrl(day);
  return downloadAudioToVault(assetId, url, '', onProgress);
}

export async function downloadDuaSaharAudio(
  onProgress?: (info: DownloadProgressInfo) => void
): Promise<{ ok: boolean; path?: string; error?: string }> {
  return downloadAudioToVault(
    DUA_SAHAR_AUDIO_ASSET_ID,
    DUA_SAHAR_AUDIO_URL,
    DUA_SAHAR_AUDIO_FALLBACK_URL,
    onProgress
  );
}

export async function downloadAllRamadanDailyDuas(
  onProgress?: (done: number, total: number, currentDay: number) => void
): Promise<{ downloaded: number; failed: number; total: number }> {
  const total = 30;
  let downloaded = 0;
  let failed = 0;

  for (let d = 1; d <= total; d++) {
    onProgress?.(d - 1, total, d);
    if (isRamadanDailyDuaDownloaded(d)) {
      downloaded += 1;
      continue;
    }
    const res = await downloadRamadanDailyDuaAudio(d);
    if (res.ok) downloaded += 1;
    else failed += 1;
  }
  onProgress?.(total, total, total);
  return { downloaded, failed, total };
}