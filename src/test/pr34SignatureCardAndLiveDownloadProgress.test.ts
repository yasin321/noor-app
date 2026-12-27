import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { prioritizeIranFastDownloadUrls } from '@/lib/surahOfflineVault';
import { getReciterSurahUrls } from '@/lib/quranPlaylistStore';

describe('PR #34: 6-Layer Signature About Card & Iran-Fast Live Download Progress', () => {
  it('prioritizes fast Iran-verified CORS=* mirrors (quranicaudio & mp3quran) ahead of slow no-CORS islamic.network', () => {
    const raw = getReciterSurahUrls('afasy', 56);
    const ordered = prioritizeIranFastDownloadUrls(raw);
    expect(ordered[0]).toContain('download.quranicaudio.com');
    expect(ordered[1]).toContain('server8.mp3quran.net/afs/056.mp3');
    expect(ordered[2]).toContain('cdn.islamic.network');
    expect(ordered[ordered.length - 1]).toContain('cdn.alislam.ru');
  });

  it('wires native Android downloadProgress events, identity encoding & live progress bar UI', () => {
    const javaSrc = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/noor/app/NoorAlarmPlugin.java'),
      'utf8'
    );
    expect(javaSrc).toContain('notifyListeners("downloadProgress"');
    expect(javaSrc).toContain('Accept-Encoding", "identity"');

    const omvSrc = fs.readFileSync(path.resolve('src/lib/offlineMediaVault.ts'), 'utf8');
    expect(omvSrc).toContain('subscribeDownloadProgress');
    expect(omvSrc).toContain('res.body.getReader');

    const qplSrc = fs.readFileSync(path.resolve('src/components/QuranPlaylistSection.tsx'), 'utf8');
    expect(qplSrc).toContain('data-playlist-download-progress="true"');
    expect(qplSrc).toContain('data-bulk-download-progress="true"');
  });

  it('renders the 6-layer signature About card with the Imam Zaman dua, Hafez verse, clean Yasin signature & no bottom explanatory paragraph', () => {
    const setSrc = fs.readFileSync(path.resolve('src/components/SettingsScreen.tsx'), 'utf8');
    expect(setSrc).toContain('اللهم بارک لمولانا یا صاحب الزمان');
    expect(setSrc).toContain('دوش وقتِ سحر از غصه نجاتم دادند');
    expect(setSrc).toContain("dir === 'rtl' ? 'یاسین' : 'Yasin Studio'");
    expect(setSrc).toContain('saharShrineTile');
    expect(setSrc).toContain('sahar-gold-shimmer');
    expect(setSrc).not.toContain('نام «وقت سحر» از همین بیت جاودانهٔ حافظ الهام گرفته شده است');
  });
});