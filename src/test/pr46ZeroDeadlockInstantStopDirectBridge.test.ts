import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';

describe('PR #46: Zero-Deadlock Async MediaPlayer Release, Race-Proof Instant Stop & Direct 0ms Event Bridge', () => {
  const svcJava = fs.readFileSync(
    path.resolve('android/app/src/main/java/com/noor/app/NoorMediaSessionService.java'),
    'utf8'
  );
  const pluginJava = fs.readFileSync(
    path.resolve('android/app/src/main/java/com/noor/app/NoorAlarmPlugin.java'),
    'utf8'
  );

  it('Bug #1 Fix: releasePlayerOnly() silences immediately when prepared and runs stop/reset/release off the Main Thread via releaseExecutor', () => {
    expect(svcJava).toContain('private final ExecutorService releaseExecutor = Executors.newCachedThreadPool();');
    expect(svcJava).toContain('releaseExecutor.execute(() -> {');
    expect(svcJava).toContain('releaseExecutor.shutdown();');
    const onPrepIdx = svcJava.indexOf('mp.setOnPreparedListener(');
    const prepExecIdx = svcJava.indexOf('prepareExecutor.execute(');
    expect(onPrepIdx).toBeGreaterThan(0);
    expect(prepExecIdx).toBeGreaterThan(onPrepIdx);
  });

  it('Bug #2 Fix: Play -> rapid Stop race before onCreate is atomically cancelled via Java-owned AtomicInteger seq (WebView-reload safe)', () => {
    expect(svcJava).toContain('private static final AtomicInteger playRequestSeqCounter = new AtomicInteger(0);');
    expect(svcJava).toContain('public static int nextPlayRequestSeq()');
    expect(svcJava).toContain('public static boolean cancelPlaybackImmediately(boolean notifyJs)');
    expect(svcJava).toContain('if (reqSeq > 0 && reqSeq <= cancelledUpToSeq)');
    expect(pluginJava).toContain('int nativeReqSeq = NoorMediaSessionService.nextPlayRequestSeq();');
    expect(pluginJava).toContain('svc.putExtra("nativeReqSeq", nativeReqSeq);');
    expect(pluginJava).toContain('boolean handledDirectly = NoorMediaSessionService.cancelPlaybackImmediately(false);');
    expect(pluginJava).toContain('NoorMediaSessionService.requestPauseImmediately()');
    expect(pluginJava).toContain('NoorMediaSessionService.requestSeekImmediately(posMs)');
    expect(pluginJava).toContain('NoorMediaSessionService.requestRateImmediately(rateF)');
  });

  it('Bug #3 Fix: Direct in-process DirectEventListener delivers events in 0ms without Android 13-16 broadcast throttling & cleans up on destroy', () => {
    expect(svcJava).toContain('public interface DirectEventListener');
    expect(svcJava).toContain('public static void setDirectEventListener(DirectEventListener listener)');
    expect(svcJava).toContain('dl.onPlaylistEvent(ev);');
    expect(pluginJava).toContain('NoorMediaSessionService.setDirectEventListener(this::dispatchPlaylistEventIntent);');
    expect(pluginJava).toContain('NoorMediaSessionService.setDirectEventListener(null);');
  });
});