type StopAudioCallback = () => void;

let activeOwnerId: string | null = null;
let activeStopFn: StopAudioCallback | null = null;

/**
 * Ensures only a single web audio player is active across the entire app.
 * Claiming a channel automatically stops any previously playing channel.
 */
export function claimGlobalAudioChannel(ownerId: string, stopFn: StopAudioCallback): void {
  if (activeOwnerId && activeOwnerId !== ownerId && activeStopFn) {
    const prevStop = activeStopFn;
    activeOwnerId = null;
    activeStopFn = null;
    try {
      prevStop();
    } catch {}
  }
  activeOwnerId = ownerId;
  activeStopFn = stopFn;
}

export function releaseGlobalAudioChannel(ownerId: string): void {
  if (activeOwnerId === ownerId) {
    activeOwnerId = null;
    activeStopFn = null;
  }
}

export function stopAllGlobalAudio(): void {
  if (activeStopFn) {
    const prevStop = activeStopFn;
    activeOwnerId = null;
    activeStopFn = null;
    try {
      prevStop();
    } catch {}
  }
}

export function getActiveAudioOwner(): string | null {
  return activeOwnerId;
}