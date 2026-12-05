import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';

describe('Package C: Native Android Trilingual Globalization (FA / EN / ES)', () => {
  const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), 'utf8');

  it('provides Android localized string resources for FA, EN & ES while preserving ir.noorcompanion.app', () => {
    const faStrings = read('android/app/src/main/res/values/strings.xml');
    const enStrings = read('android/app/src/main/res/values-en/strings.xml');
    const esStrings = read('android/app/src/main/res/values-es/strings.xml');
    const manifest = read('android/app/src/main/AndroidManifest.xml');

    expect(faStrings).toContain('<string name="app_name">وقت سحر</string>');
    expect(faStrings).toContain('<string name="package_name">ir.noorcompanion.app</string>');
    expect(faStrings).toContain('<string name="widget_label">ویجت اوقات شرعی وقت سحر</string>');

    expect(enStrings).toContain('<string name="app_name">Sahar Time</string>');
    expect(enStrings).toContain('<string name="widget_label">Sahar Time Prayer Widget</string>');

    expect(esStrings).toContain('<string name="app_name">Sahar Time</string>');
    expect(esStrings).toContain('<string name="widget_label">Widget de Horarios Sahar Time</string>');

    expect(manifest).toContain('android:label="@string/widget_label"');
  });

  it('wires NoorNativeStrings across all 5 user-facing Android Java components', () => {
    const helper = read('android/app/src/main/java/com/noor/app/NoorNativeStrings.java');
    const main = read('android/app/src/main/java/com/noor/app/MainActivity.java');
    const alarmAct = read('android/app/src/main/java/com/noor/app/AdhanAlarmActivity.java');
    const alarmSrv = read('android/app/src/main/java/com/noor/app/AdhanForegroundService.java');
    const plugin = read('android/app/src/main/java/com/noor/app/NoorAlarmPlugin.java');
    const widget = read('android/app/src/main/java/com/noor/app/NoorPrayerWidgetProvider.java');

    expect(helper).toContain('public static String resolveLang(');
    expect(helper).toContain('public static String saveLang(');
    expect(helper).toContain('public static Locale getLocale(');
    expect(helper).toContain('Sahar Time');
    expect(helper).toContain('Yasin Studio');

    expect(main).toContain('NoorNativeStrings.appTitle(this)');
    expect(main).toContain('NoorNativeStrings.backExitToast(this)');

    expect(alarmAct).toContain('NoorNativeStrings.alarmFooter(this)');
    expect(alarmAct).toContain('NoorNativeStrings.openAppBtn(this)');
    expect(alarmAct).toContain('Fajr Adhan');
    expect(alarmAct).toContain('Adhan Fajr');

    expect(alarmSrv).toContain('NoorNativeStrings.notifStopAction(this)');
    expect(alarmSrv).toContain('NoorNativeStrings.channelName(this)');

    expect(plugin).toContain('public void setAppLanguage(');
    expect(plugin).toContain('NoorNativeStrings.getLocale(ctx)');

    expect(widget).toContain('LABELS_ES_SHORT');
    expect(widget).toContain('NoorNativeStrings.resolveLang(context)');
  });

  it('syncs language changes from React LanguageContext to native Android bridge', () => {
    const langCtx = read('src/i18n/LanguageContext.tsx');
    const remSvc = read('src/lib/reminderService.ts');

    expect(langCtx).toContain('syncNativeAppLanguage');
    expect(langCtx).toContain('setAppLanguage');
    expect(remSvc).toContain('setAppLanguage?');
  });
});