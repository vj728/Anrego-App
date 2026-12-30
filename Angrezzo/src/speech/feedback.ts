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
} as const;

const FULL_SFX_VOLUME = 0.85;
const DUCKED_SFX_VOLUME = 0.255; // ~30% of full SFX volume while voice speech plays
const DUCK_RESTORE_DELAY_MS = 200;

let soundEnabled = true;
let hydrated = false;
let tileInToggle = false;
let tileOutToggle = false;
let isDucked = false;
let duckRestoreTimer: ReturnType<typeof setTimeout> | null = null;

let activeSfxPlayer: AudioPlayer | null = null;
let activeSfxSub: { remove: () => void } | null = null;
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

function releaseActiveSfx(deferRelease = false): void {
  const sub = activeSfxSub;
  const player = activeSfxPlayer;
  activeSfxSub = null;
  activeSfxPlayer = null;

  if (sub) {
    try {
      sub.remove();
    } catch {
      // Ignore cleanup errors.
    }
  }
  if (player) {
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
}

function applySfxVolume(vol: number): void {
  if (!activeSfxPlayer) return;
  try {
    activeSfxPlayer.volume = vol;
  } catch {
    // Ignore if runtime doesn't support live volume updates.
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
    releaseActiveSfx(false);
  }
}

function playFx(source: number): void {
  if (!hydrated) {
    void hydrateSoundAndHaptics();
  }
  if (!soundEnabled) return;

  const expoAudio = getExpoAudio();
  if (!expoAudio) return;

  releaseActiveSfx(false);

  try {
    const player = expoAudio.createAudioPlayer(source);
    activeSfxPlayer = player;
    try {
      player.volume = isDucked ? DUCKED_SFX_VOLUME : FULL_SFX_VOLUME;
    } catch {
      // Ignore if volume property is unsupported.
    }

    let finished = false;
    activeSfxSub = player.addListener('playbackStatusUpdate', (status: AudioStatus) => {
      if (finished) return;
      if (status.didJustFinish) {
        finished = true;
        releaseActiveSfx(true);
      }
    });

    player.play();
  } catch {
    releaseActiveSfx(false);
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

export function stopSfx(): void {
  releaseActiveSfx(false);
}
