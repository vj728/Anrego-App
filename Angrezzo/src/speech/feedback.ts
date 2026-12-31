import type { AudioPlayer, AudioStatus } from 'expo-audio';
import { requireOptionalNativeModule } from 'expo-modules-core';
import { Platform } from 'react-native';

import { loadProgress } from '../storage/progress';

type ExpoAudioModule = typeof import('expo-audio');
type ExpoHapticsModule = typeof import('expo-haptics');

const FX_CLIPS = {
  tileIn1: require('../../assets/audio/fx/tile-in-1.mp3'),
  tileIn2: require('../../assets/audio/fx/tile-in-2.mp3'),
  tileOut1: require('../../assets/audio/fx/tile-out-1.mp3'),
  tileOut2: require('../../assets/audio/fx/tile-out-2.mp3'),
  right: require('../../assets/audio/fx/right.mp3'),
  wrong: require('../../assets/audio/fx/wrong.mp3'),
  sessionDone: require('../../assets/audio/fx/session-done.mp3'),
  uiSelect: require('../../assets/audio/fx/ui-select.mp3'),
  uiNext: require('../../assets/audio/fx/ui-next.mp3'),
  uiTick: require('../../assets/audio/fx/ui-tick.mp3'),
  uiBell: require('../../assets/audio/fx/ui-bell.mp3'),
} as const;

const FULL_SFX_VOLUME = 1.0;
const DUCKED_SFX_VOLUME = 0.3; // ~30% of full SFX volume while voice speech plays
const DUCK_RESTORE_DELAY_MS = 200;
const MAX_CONCURRENT_SFX = 4;
const SFX_SAFETY_RELEASE_MS = 2500;

interface ActiveSfxEntry {
  player: AudioPlayer;
  sub: { remove: () => void } | null;
  timer: ReturnType<typeof setTimeout> | null;
}

let soundEnabled = true;
let hydrated = false;
let audioModeConfigured = false;
let tileInToggle = false;
let tileOutToggle = false;
let isDucked = false;
let duckRestoreTimer: ReturnType<typeof setTimeout> | null = null;

const activeEntries = new Set<ActiveSfxEntry>();
let cachedExpoAudio: ExpoAudioModule | null | undefined;
let cachedHaptics: ExpoHapticsModule | null | undefined;

function getExpoAudio(): ExpoAudioModule | null {
  if (cachedExpoAudio !== undefined) return cachedExpoAudio;
  try {
    if (Platform.OS !== 'web' && !requireOptionalNativeModule('ExpoAudio')) {
      cachedExpoAudio = null;
      return null;
    }
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cachedExpoAudio = require('expo-audio') as ExpoAudioModule;
    return cachedExpoAudio;
  } catch {
    cachedExpoAudio = null;
    return null;
  }
}

function ensureSfxAudioMode(expoAudio: ExpoAudioModule): void {
  if (audioModeConfigured) return;
  audioModeConfigured = true;
  try {
    void expoAudio
      .setAudioModeAsync({
        playsInSilentMode: true,
        shouldPlayInBackground: false,
      })
      .catch(() => {
        audioModeConfigured = false;
      });
  } catch {
    audioModeConfigured = false;
  }
}

function getHaptics(): ExpoHapticsModule | null {
  if (cachedHaptics !== undefined) return cachedHaptics;
  try {
    if (Platform.OS === 'web') {
      cachedHaptics = null;
      return null;
    }
    if (!requireOptionalNativeModule('ExpoHaptics')) {
      cachedHaptics = null;
      return null;
    }
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cachedHaptics = require('expo-haptics') as ExpoHapticsModule;
    return cachedHaptics;
  } catch {
    cachedHaptics = null;
    return null;
  }
}

function releaseEntry(entry: ActiveSfxEntry, deferRelease = false): void {
  if (!activeEntries.delete(entry)) return;

  if (entry.timer !== null) {
    clearTimeout(entry.timer);
    entry.timer = null;
  }
  if (entry.sub) {
    const sub = entry.sub;
    entry.sub = null;
    try {
      sub.remove();
    } catch {
      // Ignore cleanup errors.
    }
  }
  const player = entry.player;
  try {
    player.pause();
  } catch {
    // Ignore cleanup errors.
  }
  const doRelease = () => {
    try {
      player.release();
    } catch {
      // Ignore cleanup errors.
    }
  };
  if (deferRelease) {
    setTimeout(doRelease, 0);
  } else {
    doRelease();
  }
}

function releaseAllSfx(deferRelease = false): void {
  const entries = Array.from(activeEntries);
  for (const entry of entries) {
    releaseEntry(entry, deferRelease);
  }
}

function applySfxVolume(vol: number): void {
  for (const entry of activeEntries) {
    try {
      entry.player.volume = vol;
    } catch {
      // Ignore if runtime doesn't support live volume updates.
    }
  }
}

/**
 * Ducks SFX volume to ~30% while voice speech is playing, then restores ~200 ms after speech ends.
 */
export function setSfxDucked(ducked: boolean): void {
  if (duckRestoreTimer !== null) {
    clearTimeout(duckRestoreTimer);
    duckRestoreTimer = null;
  }

  if (ducked) {
    isDucked = true;
    applySfxVolume(DUCKED_SFX_VOLUME);
    return;
  }

  duckRestoreTimer = setTimeout(() => {
    duckRestoreTimer = null;
    isDucked = false;
    applySfxVolume(FULL_SFX_VOLUME);
  }, DUCK_RESTORE_DELAY_MS);
}

export async function hydrateSoundAndHaptics(): Promise<boolean> {
  try {
    const progress = await loadProgress();
    soundEnabled = progress.soundAndHapticsEnabled ?? true;
  } catch {
    soundEnabled = true;
  }
  hydrated = true;
  return soundEnabled;
}

export function isSoundAndHapticsEnabled(): boolean {
  return soundEnabled;
}

export function setSoundAndHapticsEnabled(enabled: boolean): void {
  hydrated = true;
  soundEnabled = enabled;
  if (!enabled) {
    releaseAllSfx(false);
  }
}

function playFx(source: number, volumeScale = 1): void {
  if (!hydrated) {
    void hydrateSoundAndHaptics();
  }
  if (!soundEnabled) return;

  const expoAudio = getExpoAudio();
  if (!expoAudio) return;

  ensureSfxAudioMode(expoAudio);

  while (activeEntries.size >= MAX_CONCURRENT_SFX) {
    const oldest = activeEntries.values().next().value;
    if (!oldest) break;
    releaseEntry(oldest, false);
  }

  try {
    const player = expoAudio.createAudioPlayer(source);
    const entry: ActiveSfxEntry = { player, sub: null, timer: null };
    activeEntries.add(entry);

    try {
      const baseVol = isDucked ? DUCKED_SFX_VOLUME : FULL_SFX_VOLUME;
      player.volume = Math.max(0, Math.min(1, baseVol * volumeScale));
    } catch {
      // Ignore if volume property is unsupported.
    }

    let finished = false;
    entry.sub = player.addListener('playbackStatusUpdate', (status: AudioStatus) => {
      if (finished) return;
      if (status.didJustFinish) {
        finished = true;
        releaseEntry(entry, true);
      }
    });

    entry.timer = setTimeout(() => {
      if (!finished) {
        finished = true;
        releaseEntry(entry, true);
      }
    }, SFX_SAFETY_RELEASE_MS);

    player.play();
  } catch {
    // Ignore playback errors cleanly on unsupported runtimes.
  }
}

function triggerLightHaptic(): void {
  if (!soundEnabled) return;
  const haptics = getHaptics();
  if (!haptics) return;
  try {
    void haptics.impactAsync(haptics.ImpactFeedbackStyle.Light).catch(() => {});
  } catch {
    // Ignore haptic errors on devices without vibrator support.
  }
}

function triggerNotificationHaptic(kind: 'success' | 'error'): void {
  if (!soundEnabled) return;
  const haptics = getHaptics();
  if (!haptics) return;
  try {
    const type =
      kind === 'success'
        ? haptics.NotificationFeedbackType.Success
        : haptics.NotificationFeedbackType.Error;
    void haptics.notificationAsync(type).catch(() => {});
  } catch {
    // Ignore haptic errors on devices without vibrator support.
  }
}

export function playTileIn(): void {
  const source = tileInToggle ? FX_CLIPS.tileIn2 : FX_CLIPS.tileIn1;
  tileInToggle = !tileInToggle;
  playFx(source);
  triggerLightHaptic();
}

export function playTileOut(): void {
  const source = tileOutToggle ? FX_CLIPS.tileOut2 : FX_CLIPS.tileOut1;
  tileOutToggle = !tileOutToggle;
  playFx(source);
  triggerLightHaptic();
}

export function playRightSfx(): void {
  if (duckRestoreTimer !== null) {
    clearTimeout(duckRestoreTimer);
    duckRestoreTimer = null;
  }
  isDucked = false;
  playFx(FX_CLIPS.right);
  triggerNotificationHaptic('success');
}

export function playWrongSfx(): void {
  if (duckRestoreTimer !== null) {
    clearTimeout(duckRestoreTimer);
    duckRestoreTimer = null;
  }
  isDucked = false;
  playFx(FX_CLIPS.wrong);
  triggerNotificationHaptic('error');
}

export function playSessionDoneSfx(): void {
  if (duckRestoreTimer !== null) {
    clearTimeout(duckRestoreTimer);
    duckRestoreTimer = null;
  }
  isDucked = false;
  playFx(FX_CLIPS.sessionDone);
  triggerNotificationHaptic('success');
}

export function playUiSelect(): void {
  playFx(FX_CLIPS.uiSelect, 0.88);
  triggerLightHaptic();
}

export function playUiNext(): void {
  playFx(FX_CLIPS.uiNext, 0.95);
  triggerLightHaptic();
}

export function playUiTick(): void {
  playFx(FX_CLIPS.uiTick, 0.82);
  triggerLightHaptic();
}

export function playUiBell(): void {
  if (duckRestoreTimer !== null) {
    clearTimeout(duckRestoreTimer);
    duckRestoreTimer = null;
  }
  isDucked = false;
  playFx(FX_CLIPS.uiBell, 0.95);
  triggerNotificationHaptic('success');
}

export function stopSfx(): void {
  releaseAllSfx(false);
}
