import type { AudioPlayer, AudioStatus } from 'expo-audio';
import { requireOptionalNativeModule } from 'expo-modules-core';
import * as Speech from 'expo-speech';
import { Platform } from 'react-native';

import type { SupportedLocale } from '../types/pack';
import { setSfxDucked } from './feedback';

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
  /** Optional custom TTS speech rate (e.g. 0.9 for single-word fallback). */
  rate?: number;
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
  'day-01-s3-intro': require('../../assets/audio/day-01/day-01-s3-intro.mp3'),
  'day-01-s3-hi-01': require('../../assets/audio/day-01/day-01-s3-hi-01.mp3'),
  'day-01-s3-en-01': require('../../assets/audio/day-01/day-01-s3-en-01.mp3'),
  'day-01-s3-hi-02': require('../../assets/audio/day-01/day-01-s3-hi-02.mp3'),
  'day-01-s3-en-02': require('../../assets/audio/day-01/day-01-s3-en-02.mp3'),
  'day-01-s3-hi-03': require('../../assets/audio/day-01/day-01-s3-hi-03.mp3'),
  'day-01-s3-en-03': require('../../assets/audio/day-01/day-01-s3-en-03.mp3'),
  'day-01-s3-hi-04': require('../../assets/audio/day-01/day-01-s3-hi-04.mp3'),
  'day-01-s3-en-04': require('../../assets/audio/day-01/day-01-s3-en-04.mp3'),
  'day-01-s3-hi-05': require('../../assets/audio/day-01/day-01-s3-hi-05.mp3'),
  'day-01-s3-en-05': require('../../assets/audio/day-01/day-01-s3-en-05.mp3'),
  'day-01-s3-hi-06': require('../../assets/audio/day-01/day-01-s3-hi-06.mp3'),
  'day-01-s3-en-06': require('../../assets/audio/day-01/day-01-s3-en-06.mp3'),
  'day-01-s3-hi-07': require('../../assets/audio/day-01/day-01-s3-hi-07.mp3'),
  'day-01-s3-en-07': require('../../assets/audio/day-01/day-01-s3-en-07.mp3'),
  'day-01-s3-hi-08': require('../../assets/audio/day-01/day-01-s3-hi-08.mp3'),
  'day-01-s3-en-08': require('../../assets/audio/day-01/day-01-s3-en-08.mp3'),
  'day-01-s3-hi-09': require('../../assets/audio/day-01/day-01-s3-hi-09.mp3'),
  'day-01-s3-en-09': require('../../assets/audio/day-01/day-01-s3-en-09.mp3'),
  'day-01-s3-hi-10': require('../../assets/audio/day-01/day-01-s3-hi-10.mp3'),
  'day-01-s3-en-10': require('../../assets/audio/day-01/day-01-s3-en-10.mp3'),
  'day-01-s4-intro': require('../../assets/audio/day-01/day-01-s4-intro.mp3'),
  'day-01-s4-q-01': require('../../assets/audio/day-01/day-01-s4-q-01.mp3'),
  'day-01-s4-a-01': require('../../assets/audio/day-01/day-01-s4-a-01.mp3'),
  'day-01-s4-q-02': require('../../assets/audio/day-01/day-01-s4-q-02.mp3'),
  'day-01-s4-a-02': require('../../assets/audio/day-01/day-01-s4-a-02.mp3'),
  'day-01-s4-q-03': require('../../assets/audio/day-01/day-01-s4-q-03.mp3'),
  'day-01-s4-a-03': require('../../assets/audio/day-01/day-01-s4-a-03.mp3'),
  'day-01-s4-q-04': require('../../assets/audio/day-01/day-01-s4-q-04.mp3'),
  'day-01-s4-a-04': require('../../assets/audio/day-01/day-01-s4-a-04.mp3'),
  'day-01-s4-q-05': require('../../assets/audio/day-01/day-01-s4-q-05.mp3'),
  'day-01-s4-a-05': require('../../assets/audio/day-01/day-01-s4-a-05.mp3'),
  'day-01-s4-q-06': require('../../assets/audio/day-01/day-01-s4-q-06.mp3'),
  'day-01-s4-a-06': require('../../assets/audio/day-01/day-01-s4-a-06.mp3'),
  'day-01-s4-q-07': require('../../assets/audio/day-01/day-01-s4-q-07.mp3'),
  'day-01-s4-a-07': require('../../assets/audio/day-01/day-01-s4-a-07.mp3'),
  'day-01-s4-q-08': require('../../assets/audio/day-01/day-01-s4-q-08.mp3'),
  'day-01-s4-a-08': require('../../assets/audio/day-01/day-01-s4-a-08.mp3'),
  'day-01-s4-q-09': require('../../assets/audio/day-01/day-01-s4-q-09.mp3'),
  'day-01-s4-a-09': require('../../assets/audio/day-01/day-01-s4-a-09.mp3'),
  'day-01-s4-q-10': require('../../assets/audio/day-01/day-01-s4-q-10.mp3'),
  'day-01-s4-a-10': require('../../assets/audio/day-01/day-01-s4-a-10.mp3'),
  'day-01-s1-intro': require('../../assets/audio/day-01/day-01-s1-intro.mp3'),
  'day-01-s1-ex-intro': require('../../assets/audio/day-01/day-01-s1-ex-intro.mp3'),
  'day-01-s1-neg-intro': require('../../assets/audio/day-01/day-01-s1-neg-intro.mp3'),
  'day-01-s1-q-intro': require('../../assets/audio/day-01/day-01-s1-q-intro.mp3'),
  'day-01-s1-forms-intro': require('../../assets/audio/day-01/day-01-s1-forms-intro.mp3'),
  'day-01-arr-intro': require('../../assets/audio/day-01/day-01-arr-intro.mp3'),
  'day-02-s1-intro': require('../../assets/audio/day-02/day-02-s1-intro.mp3'),
  'day-02-s1-pos-intro': require('../../assets/audio/day-02/day-02-s1-pos-intro.mp3'),
  'day-02-s1-neg-intro': require('../../assets/audio/day-02/day-02-s1-neg-intro.mp3'),
  'day-02-s1-q-intro': require('../../assets/audio/day-02/day-02-s1-q-intro.mp3'),
  'day-02-s1-pos-01': require('../../assets/audio/day-02/day-02-s1-pos-01.mp3'),
  'day-02-s1-pos-02': require('../../assets/audio/day-02/day-02-s1-pos-02.mp3'),
  'day-02-s1-pos-03': require('../../assets/audio/day-02/day-02-s1-pos-03.mp3'),
  'day-02-s1-neg-01': require('../../assets/audio/day-02/day-02-s1-neg-01.mp3'),
  'day-02-s1-neg-02': require('../../assets/audio/day-02/day-02-s1-neg-02.mp3'),
  'day-02-s1-neg-03': require('../../assets/audio/day-02/day-02-s1-neg-03.mp3'),
  'day-02-s1-q-01': require('../../assets/audio/day-02/day-02-s1-q-01.mp3'),
  'day-02-s1-q-02': require('../../assets/audio/day-02/day-02-s1-q-02.mp3'),
  'day-02-s1-q-03': require('../../assets/audio/day-02/day-02-s1-q-03.mp3'),
  'day-02-s1-form-pos': require('../../assets/audio/day-02/day-02-s1-form-pos.mp3'),
  'day-02-s1-form-neg': require('../../assets/audio/day-02/day-02-s1-form-neg.mp3'),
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
  rateOverride: number | undefined,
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

    const targetRate = rateOverride ?? (slow ? 0.75 : 1.0);
    if (targetRate !== 1.0) {
      try {
        player.shouldCorrectPitch = true;
        player.setPlaybackRate(targetRate);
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
    releaseActivePlayer(false);
    return false;
  }
}

/**
 * Plays spoken text via bundled recorded MP3 clip (when available) or device TTS (`hi-IN` / `en-IN`).
 * Ducks SFX to ~30% while playing and restores after ~200 ms.
 * Uses a session token so stale callbacks from interrupted speech never clear a newer playing state.
 */
export function speakText(
  text: string,
  locale: SpeechLocale = 'en-IN',
  slow = false,
  onFinished?: () => void,
  clipId?: string,
  rateOverride?: number
): void {
  clearSequenceTimer();
  const sessionId = ++activeSessionId;

  releaseActivePlayer(false);
  stopNativeSpeech();

  const finishIfCurrent = () => {
    if (sessionId === activeSessionId) {
      setSfxDucked(false);
      onFinished?.();
    }
  };

  setSfxDucked(true);

  if (tryPlayRecordedClip(clipId, sessionId, slow, rateOverride, finishIfCurrent)) {
    return;
  }

  if (!text) {
    finishIfCurrent();
    return;
  }

  try {
    Speech.speak(text, {
      language: locale,
      rate: rateOverride ?? (slow ? 0.75 : 1.0),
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
    setSfxDucked(false);
    callbacks.onComplete?.();
    return;
  }

  setSfxDucked(true);

  const playAt = (index: number) => {
    if (sessionId !== activeSessionId) return;
    const clip = clips[index];
    if (!clip) {
      setSfxDucked(false);
      callbacks.onComplete?.();
      return;
    }

    callbacks.onItemStart?.(index, clip);

    const advanceOrFinish = () => {
      if (sessionId !== activeSessionId) return;
      if (index + 1 >= clips.length) {
        setSfxDucked(false);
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
      setSfxDucked(false);
      callbacks.onComplete?.();
    };

    if (tryPlayRecordedClip(clip.id, sessionId, Boolean(clip.slow), clip.rate, advanceOrFinish)) {
      return;
    }

    try {
      Speech.speak(clip.text, {
        language: clip.locale,
        rate: clip.rate ?? (clip.slow ? 0.75 : 1.0),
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
  setSfxDucked(false);
}
