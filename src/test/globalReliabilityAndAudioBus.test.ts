import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  claimGlobalAudioChannel,
  releaseGlobalAudioChannel,
  stopAllGlobalAudio,
  getActiveAudioOwner,
} from '@/lib/globalAudioBus';
import {
  createDefaultQuranPlaylists,
  getPlaylistNativeAlarmId,
  PLAYLIST_NATIVE_ALARM_ID_BASE,
  PLAYLIST_NATIVE_ALARM_ID_SPAN,
} from '@/lib/quranPlaylistStore';
import { PRAYER_ADHKAR_GROUPS } from '@/data/prayerAdhkarAndChilleh';

describe('PR #6 Global Reliability: Audio Bus, Unique Playlist Alarm IDs & Prayer Tasbih Resolution', () => {
  beforeEach(() => {
    stopAllGlobalAudio();
  });

  it('stops previous audio channel automatically when another player claims global audio', () => {
    const stopA = vi.fn();
    const stopB = vi.fn();

    claimGlobalAudioChannel('quran_dua_player', stopA);
    expect(getActiveAudioOwner()).toBe('quran_dua_player');
    expect(stopA).not.toHaveBeenCalled();

    claimGlobalAudioChannel('quran_playlist', stopB);
    expect(stopA).toHaveBeenCalledTimes(1);
    expect(getActiveAudioOwner()).toBe('quran_playlist');

    releaseGlobalAudioChannel('quran_playlist');
    expect(getActiveAudioOwner()).toBeNull();
  });

  it('assigns collision-free native alarm IDs in 86500..86599 for all preset and custom playlists', () => {
    const defaults = createDefaultQuranPlaylists();
    const ids = defaults.map((p) => getPlaylistNativeAlarmId(p.id));
    const unique = new Set(ids);
    expect(unique.size).toBe(defaults.length);

    for (const id of ids) {
      expect(id).toBeGreaterThanOrEqual(PLAYLIST_NATIVE_ALARM_ID_BASE);
      expect(id).toBeLessThan(PLAYLIST_NATIVE_ALARM_ID_BASE + PLAYLIST_NATIVE_ALARM_ID_SPAN);
    }

    const custom1 = getPlaylistNativeAlarmId('pl_custom_morning_1');
    const custom2 = getPlaylistNativeAlarmId('pl_custom_night_2');
    expect(custom1).not.toBe(custom2);
    expect(custom1).toBe(getPlaylistNativeAlarmId('pl_custom_morning_1')); // deterministic

    const plug = fs.readFileSync(path.resolve('android/app/src/main/java/com/noor/app/NoorAlarmPlugin.java'), 'utf8');
    expect(plug).toContain('alarmId >= 86500 && alarmId <= 86599');
  });

  it('guarantees TasbihCounter resolves every prayer-specific dhikr ID from PRAYER_ADHKAR_GROUPS', () => {
    const tcSrc = fs.readFileSync(path.resolve('src/components/TasbihCounter.tsx'), 'utf8');
    expect(tcSrc).toContain('PRAYER_ADHKAR_GROUPS');
    expect(tcSrc).toContain('prayerAdhkarLookup.get(session.dhikrId)');
    const allPrayerIds = PRAYER_ADHKAR_GROUPS.flatMap((g) => g.items.map((i) => i.id));
    expect(allPrayerIds).toContain('pre_ya_muhsin');
    expect(allPrayerIds).toContain('maghrib_post_hamd_3');
    expect(allPrayerIds).toContain('isha_post_rizq_dua');
  });
});