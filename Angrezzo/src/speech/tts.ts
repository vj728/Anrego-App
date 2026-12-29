import type { AudioPlayer, AudioStatus } from 'expo-audio';
import { requireOptionalNativeModule } from 'expo-modules-core';
import * as Speech from 'expo-speech';
import { Platform } from 'react-native';

import type { SupportedLocale } from '../types/pack';

type ExpoAudioModule = typeof import('expo-audio');

let cachedExpoAudio: ExpoAudioModule | null | undefined;

function getExpoAudio(): ExpoAudioModule | null {
  if (cachedExpoAudio !== undefined) {
    return cachedExpoAudio;
  }
  try {
    if (Platform.OS !== 'web' && !requireOptionalNativeModule('ExpoAudio')) {
      if (__DEV__) {
        console.warn(
          '[audio] Native module ExpoAudio not found in this dev build — falling back to device TTS. Run `npx expo run:android` once to enable MP3 clips.'
        );
      }
      cachedExpoAudio = null;
      return null;
    }
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cachedExpoAudio = require('expo-audio') as ExpoAudioModule;
    return cachedExpoAudio;
  } catch (err) {
    if (__DEV__) {
      console.warn('[audio] Failed to load expo-audio — falling back to device TTS.', err);
    }
    cachedExpoAudio = null;
    return null;
  }
}

export type SpeechLocale = SupportedLocale | 'hi-IN';

export interface SpeechClip {
  /** Clip ID used to look up a bundled MP3 recording before falling back to device TTS. */
  id?: string;
  text: string;
  locale: SpeechLocale;
  slow?: boolean;
}

/**
 * Bundled voice clips generated for smooth, natural Hindi + English playback offline.
 * Missing clip IDs automatically fall back to device TTS (`hi-IN` / `en-IN`).
 */
const RECORDED_CLIPS: Record<string, number> = {
  'day-01-s1-why': require('../../assets/audio/day-01/day-01-s1-why.mp3'),
  'day-01-s2-when': require('../../assets/audio/day-01/day-01-s2-when.mp3'),
  'day-01-ex-book': require('../../assets/audio/day-01/day-01-ex-book.mp3'),
  'day-01-ex-pen': require('../../assets/audio/day-01/day-01-ex-pen.mp3'),
  'day-01-ex-cup': require('../../assets/audio/day-01/day-01-ex-cup.mp3'),
  'day-01-form-pos': require('../../assets/audio/day-01/day-01-form-pos.mp3'),
  'day-01-form-neg': require('../../assets/audio/day-01/day-01-form-neg.mp3'),
  'day-01-form-q': require('../../assets/audio/day-01/day-01-form-q.mp3'),
};

const SEQUENCE_GAP_MS = 200;

let activeSessionId = 0;
let sequencePauseTimer: ReturnType<typeof setTimeout> | null = null;
let activePlayer: AudioPlayer | null = null;
let activeSubscription: { remove: () => void } | null = null;
let audioModeConfigured = false;

function ensureAudioMode(expoAudio: ExpoAudioModule): void {
  if (audioModeConfigured) return;
  audioModeConfigured = true;
  try {
    void expoAudio
      .setAudioModeAsync({
        playsInSilentMode: true,
        shouldPlayInBackground: false,
      })
      .catch(() => {
        // Non-fatal on environments without native audio mode support.
      });
  } catch {
    // Ignore if unavailable before native rebuild.
  }
}

function clearSequenceTimer(): void {
  if (sequencePauseTimer !== null) {
    clearTimeout(sequencePauseTimer);
    sequencePauseTimer = null;
  }
}

function releaseActivePlayer(deferRelease = false): void {
  const sub = activeSubscription;
  const player = activePlayer;
  activeSubscription = null;
  activePlayer = null;

  if (sub) {
    try {
      sub.remove();
    } catch {
      // Ignore listener removal errors.
    }
  }

  if (player) {
    try {
      player.pause();
    } catch {
      // Ignore pause errors on disposed players.
    }
    const doRelease = () => {
      try {
        player.release();
      } catch {
        // Ignore release errors on already-released players.
      }
    };
    if (deferRelease) {
      setTimeout(doRelease, 0);
    } else {
      doRelease();
    }
  }
}

function stopNativeSpeech(): void {
  try {
    Speech.stop();
  } catch {
    // Ignore stop errors.
  }
}

function tryPlayRecordedClip(
  clipId: string | undefined,
  sessionId: number,
  slow: boolean,
  onDone: () => void
): boolean {
  const source = clipId ? RECORDED_CLIPS[clipId] : undefined;
  if (!source) {
    return false;
  }

  const expoAudio = getExpoAudio();
  if (!expoAudio) {
    return false;
  }

  ensureAudioMode(expoAudio);
  releaseActivePlayer(false);

  try {
    const player = expoAudio.createAudioPlayer(source);
    activePlayer = player;

    if (slow) {
      try {
        player.shouldCorrectPitch = true;
        player.setPlaybackRate(0.75);
      } catch {
        // Ignore if playback rate adjustment is unsupported on this runtime.
      }
    }

    let finished = false;
    activeSubscription = player.addListener('playbackStatusUpdate', (status: AudioStatus) => {
      if (sessionId !== activeSessionId || finished) return;
      if (status.didJustFinish) {
        finished = true;
        // Defer native player release outside its own callback stack.
        releaseActivePlayer(true);
        onDone();
      }
    });

    player.play();
    return true;
  } catch (err) {
    if (__DEV__) {
      console.warn(`[audio] Failed to play clip "${clipId}" — falling back to device TTS.`, err);
    }
    // Fall back cleanly to device TTS if expo-audio isn't rebuilt into the dev client yet.
    releaseActivePlayer(false);
    return false;
  }
}

/**
 * Plays spoken text via bundled recorded MP3 clip (when available) or device TTS (`hi-IN` / `en-IN`).
 * Supports slow playback (rate 0.75) for beginners.
 * Uses a session token so stale callbacks from interrupted speech never clear a newer playing state.
 */
export function speakText(
  text: string,
  locale: SpeechLocale = 'en-IN',
  slow = false,
  onFinished?: () => void,
  clipId?: string
): void {
  clearSequenceTimer();
  const sessionId = ++activeSessionId;

  releaseActivePlayer(false);
  stopNativeSpeech();

  const finishIfCurrent = () => {
    if (sessionId === activeSessionId) {
      onFinished?.();
    }
  };

  if (tryPlayRecordedClip(clipId, sessionId, slow, finishIfCurrent)) {
    return;
  }

  if (!text) {
    finishIfCurrent();
    return;
  }

  try {
    Speech.speak(text, {
      language: locale,
      rate: slow ? 0.75 : 1.0,
      pitch: 1.0,
      onDone: finishIfCurrent,
      onStopped: finishIfCurrent,
      onError: finishIfCurrent,
    });
  } catch {
    finishIfCurrent();
  }
}

/**
 * Plays a list of clips one after another, invoking `onItemStart` right before each clip plays
 * so UI rows and buttons stay strictly in step with the active audio.
 */
export function speakSequence(
  clips: readonly SpeechClip[],
  callbacks: {
    onItemStart?: (index: number, clip: SpeechClip) => void;
    onComplete?: () => void;
  }
): void {
  clearSequenceTimer();
  const sessionId = ++activeSessionId;

  releaseActivePlayer(false);
  stopNativeSpeech();

  if (clips.length === 0) {
    callbacks.onComplete?.();
    return;
  }

  const playAt = (index: number) => {
    if (sessionId !== activeSessionId) return;
    const clip = clips[index];
    if (!clip) {
      callbacks.onComplete?.();
      return;
    }

    callbacks.onItemStart?.(index, clip);

    const advanceOrFinish = () => {
      if (sessionId !== activeSessionId) return;
      if (index + 1 >= clips.length) {
        callbacks.onComplete?.();
        return;
      }
      sequencePauseTimer = setTimeout(() => {
        sequencePauseTimer = null;
        playAt(index + 1);
      }, SEQUENCE_GAP_MS);
    };

    const stopOrFail = () => {
      if (sessionId !== activeSessionId) return;
      callbacks.onComplete?.();
    };

    if (tryPlayRecordedClip(clip.id, sessionId, Boolean(clip.slow), advanceOrFinish)) {
      return;
    }

    try {
      Speech.speak(clip.text, {
        language: clip.locale,
        rate: clip.slow ? 0.75 : 1.0,
        pitch: 1.0,
        onDone: advanceOrFinish,
        onStopped: stopOrFail,
        onError: stopOrFail,
      });
    } catch {
      stopOrFail();
    }
  };

  playAt(0);
}

export function stopSpeaking(): void {
  activeSessionId += 1;
  clearSequenceTimer();
  releaseActivePlayer(false);
  stopNativeSpeech();
}
