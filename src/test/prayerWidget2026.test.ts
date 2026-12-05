import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';

describe('2026 Standard Material Prayer Widget (Live Countdown + Before/At/After Adhan)', () => {
  const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), 'utf8');

  it('implements Android 12-16 dynamic corner radii with Android 7-11 fallback and 4x2 preview info', () => {
    const dimensBase = read('android/app/src/main/res/values/dimens.xml');
    const dimensV31 = read('android/app/src/main/res/values-v31/dimens.xml');
    const infoXml = read('android/app/src/main/res/xml/noor_prayer_widget_info.xml');

    expect(dimensBase).toContain('noor_widget_radius');
    expect(dimensV31).toContain('@android:dimen/system_app_widget_background_radius');
    expect(dimensV31).toContain('@android:dimen/system_app_widget_inner_radius');

    expect(infoXml).toContain('android:targetCellWidth="4"');
    expect(infoXml).toContain('android:targetCellHeight="2"');
    expect(infoXml).toContain('android:previewLayout="@layout/noor_prayer_widget"');
    expect(infoXml).toContain('android:description="@string/widget_description"');
  });

  it('uses standard sp typography, native Chronometer countdown & 5 balanced prayer slots', () => {
    const layout = read('android/app/src/main/res/layout/noor_prayer_widget.xml');

    expect(layout).toContain('<Chronometer');
    expect(layout).toContain('android:id="@+id/widget_countdown_chronometer"');
    expect(layout).toContain('android:id="@+id/widget_countdown_status"');
    expect(layout).toContain('android:id="@+id/widget_slot_fajr"');
    expect(layout).toContain('android:id="@+id/widget_slot_sunrise"');
    expect(layout).toContain('android:id="@+id/widget_slot_dhuhr"');
    expect(layout).toContain('android:id="@+id/widget_slot_maghrib"');
    expect(layout).toContain('android:id="@+id/widget_slot_midnight"');
    expect(layout).not.toContain('android:textSize="28dp"');
    expect(layout).not.toContain('android:textSize="24dp"');
  });

  it('handles before, during (3-min arrival window) & after Adhan autonomously with zero-battery Chronometer', () => {
    const java = read('android/app/src/main/java/com/noor/app/NoorPrayerWidgetProvider.java');
    const manifest = read('android/app/src/main/AndroidManifest.xml');

    expect(java).toContain('setChronometerCountDown');
    expect(java).toContain('ACTION_AUTO_REFRESH');
    expect(java).toContain('ADHAN_ARRIVAL_WINDOW_MS');
    expect(java).toContain('canScheduleExactAlarms');
    expect(java).toContain('onDisabled');
    expect(java).toContain('OPTION_APPWIDGET_MIN_HEIGHT');
    expect(java).toContain('وقت اذان رسید');

    expect(manifest).toContain('com.noor.app.ACTION_WIDGET_AUTO_REFRESH');
    expect(manifest).toContain('android.intent.action.TIME_SET');
    expect(manifest).toContain('android.intent.action.TIMEZONE_CHANGED');
    expect(manifest).toContain('android.intent.action.DATE_CHANGED');
  });
});