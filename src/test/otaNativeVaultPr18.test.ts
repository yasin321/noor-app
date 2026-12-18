import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as offlineMediaVault from '@/lib/offlineMediaVault';
import { isTrackSavedOffline, saveTrackToPermanentVault } from '@/lib/tawashihMediaPolicy';

describe('PR #18 Native Android OTA Offline Audio Vault Persistence', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('delegates OTA track saving to canonical downloadAudioToVault for native Android offline lock-screen playback', () => {
    const src = fs.readFileSync(path.resolve('src/lib/tawashihMediaPolicy.ts'), 'utf8');
    expect(src).toContain("from './offlineMediaVault'");
    expect(src).toContain('downloadAudioToVault(trackKey, file');
    expect(src).toContain('markRemoteTrackSaved(trackKey, file)');
  });

  it('never marks an OTA track offline when downloadAudioToVault fails, and unlocks it immediately on success', async () => {
    const sampleOta = {
      id: 'ota_pre_abuhamzah',
      audioAdhanId: 'ota_pre_abuhamzah',
      audioFile: 'https://cdn.jsdelivr.net/gh/yasin321/noor-media@pack-2026-12-18-v2/tracks/ota_pre_abuhamzah.mp3',
    };

    expect(isTrackSavedOffline(sampleOta)).toBe(false);

    // Failed native/network download must NOT mark track offline
    const failSpy = vi.spyOn(offlineMediaVault, 'downloadAudioToVault').mockResolvedValueOnce({
      ok: false,
      error: 'network error',
    });
    const failed = await saveTrackToPermanentVault(sampleOta);
    expect(failSpy).toHaveBeenCalledWith('ota_pre_abuhamzah', sampleOta.audioFile, '');
    expect(failed.ok).toBe(false);
    expect(isTrackSavedOffline(sampleOta)).toBe(false);

    // Successful native Android vault save immediately enables offline-only shuffle pool
    vi.spyOn(offlineMediaVault, 'downloadAudioToVault').mockResolvedValueOnce({
      ok: true,
      path: '/data/user/0/app.noor/files/adhans/ota_pre_abuhamzah.mp3',
    });
    vi.spyOn(offlineMediaVault, 'getWebCachedBlobUrl').mockResolvedValueOnce(null);
    const saved = await saveTrackToPermanentVault(sampleOta);
    expect(saved.ok).toBe(true);
    expect(isTrackSavedOffline(sampleOta)).toBe(true);
  });
});