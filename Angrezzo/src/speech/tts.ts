import * as Speech from 'expo-speech';

import type { SupportedLocale } from '../types/pack';

export type SpeechLocale = SupportedLocale | 'hi-IN';

export interface SpeechClip {
  /** Optional clip ID to look up a recorded audio file in RECORDED_CLIPS before falling back to TTS. */
  id?: string;
  text: string;
  locale: SpeechLocale;
  slow?: boolean;
}

/**
 * Registry for bundled recorded audio clips (e.g. `require('../../assets/audio/day-01-s1.mp3')`).
 * Leave empty until recorded clips are added; playback automatically falls back to device TTS.
 */
const RECORDED_CLIPS: Record<string, number> = {};

const SEQUENCE_GAP_MS = 180;

let activeSessionId = 0;
let sequencePauseTimer: ReturnType<typeof setTimeout> | null = null;

function clearSequenceTimer(): void {
  if (sequencePauseTimer !== null) {
    clearTimeout(sequencePauseTimer);
    sequencePauseTimer = null;
  }
}

function tryPlayRecordedClip(_clipId?: string): boolean {
  if (!_clipId || !RECORDED_CLIPS[_clipId]) {
    return false;
  }
  // Recorded clip playback hook: wire expo-audio here once recorded MP3 assets are added.
  return false;
}

/**
 * Plays spoken text via recorded clip (when available) or device TTS (`hi-IN` for Hindi, `en-IN` for English).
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

  if (!text) {
    onFinished?.();
    return;
  }

  const finishIfCurrent = () => {
    if (sessionId === activeSessionId) {
      onFinished?.();
    }
  };

  try {
    Speech.stop();
  } catch {
    // Ignore stop errors before starting new speech.
  }

  if (tryPlayRecordedClip(clipId)) {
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
    // Non-fatal on devices without TTS engine installed.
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

  try {
    Speech.stop();
  } catch {
    // Ignore stop errors before starting sequence.
  }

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

    if (tryPlayRecordedClip(clip.id)) {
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
  try {
    Speech.stop();
  } catch {
    // Ignore stop errors.
  }
}
