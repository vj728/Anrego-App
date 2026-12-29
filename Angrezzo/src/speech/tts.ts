import * as Speech from 'expo-speech';

import type { SupportedLocale } from '../types/pack';

/**
 * Plays spoken text via device TTS (used for M1 and as fallback in M2 when an audio clip is missing).
 * Supports slow playback (rate 0.75) for beginners.
 */
export function speakText(
  text: string,
  locale: SupportedLocale = 'en-IN',
  slow = false,
  onFinished?: () => void
): void {
  if (!text) return;
  try {
    Speech.stop();
    Speech.speak(text, {
      language: locale,
      rate: slow ? 0.75 : 1.0,
      pitch: 1.0,
      onDone: onFinished,
      onStopped: onFinished,
      onError: onFinished,
    });
  } catch {
    onFinished?.();
    // Non-fatal on devices without TTS engine installed.
  }
}

export function stopSpeaking(): void {
  try {
    Speech.stop();
  } catch {
    // Ignore stop errors.
  }
}
