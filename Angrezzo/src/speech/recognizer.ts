import { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';
import type { ExpoSpeechRecognitionErrorCode, ExpoSpeechRecognitionResult } from 'expo-speech-recognition';

import type { SupportedLocale } from '../types/pack';

/** Safety timeout so Android never stays stuck on "Listening..." indefinitely. */
export const SILENCE_TIMEOUT_MS = 20000;
/** Safety timeout after manual Stop in case Android never fires a final result. */
export const POST_STOP_TIMEOUT_MS = 3000;

export type FriendlySpeechErrorKind = 'silence' | 'network' | 'permission' | 'aborted' | 'other';

export interface FriendlySpeechError {
  kind: FriendlySpeechErrorKind;
  errorCode: string;
  messageEn: string;
  messageHi: string;
}

export function mapSpeechError(code: ExpoSpeechRecognitionErrorCode | string): FriendlySpeechError {
  switch (code) {
    case 'no-speech':
    case 'speech-timeout':
      return {
        kind: 'silence',
        errorCode: code,
        messageEn: 'No speech heard. Speak again.',
        messageHi: 'आवाज़ सुनाई नहीं दी। फिर से बोलें।',
      };
    case 'network':
      return {
        kind: 'network',
        errorCode: code,
        messageEn: 'Check internet and try again.',
        messageHi: 'इंटरनेट जाँचें और फिर कोशिश करें।',
      };
    case 'not-allowed':
      return {
        kind: 'permission',
        errorCode: code,
        messageEn: 'Microphone permission is needed to listen.',
        messageHi: 'सुनने के लिए माइक की अनुमति चाहिए।',
      };
    case 'aborted':
      return {
        kind: 'aborted',
        errorCode: code,
        messageEn: 'Listening cancelled. Speak again.',
        messageHi: 'सुनना रुक गया। फिर से बोलें।',
      };
    default:
      return {
        kind: 'other',
        errorCode: String(code || 'unknown'),
        messageEn: 'Mic error. Speak again.',
        messageHi: 'माइक में दिक्कत आई। फिर से बोलें।',
      };
  }
}

export function isRecognitionAvailableSafe(): boolean {
  try {
    return ExpoSpeechRecognitionModule.isRecognitionAvailable();
  } catch {
    return false;
  }
}

export async function getMicPermissionState() {
  return ExpoSpeechRecognitionModule.getPermissionsAsync();
}

export async function requestMicPermission() {
  return ExpoSpeechRecognitionModule.requestPermissionsAsync();
}

/**
 * Starts Android/system speech recognition with Angrezzo's strict M1 configuration:
 * - No contextualStrings (prevents biasing Android to hallucinate "a")
 * - addsPunctuation: false (avoids Android 13+ pipeline switches)
 * - maxAlternatives: 5 (log all 5 guesses; grade top only)
 * - requiresOnDeviceRecognition: false (online-first en-IN / en-US)
 * - recordingOptions: { persist: false } (raw audio is NEVER saved)
 */
export function startSpeechRecognition(locale: SupportedLocale) {
  ExpoSpeechRecognitionModule.start({
    lang: locale,
    interimResults: true,
    maxAlternatives: 5,
    continuous: false,
    requiresOnDeviceRecognition: false,
    addsPunctuation: false,
    recordingOptions: {
      persist: false,
    },
  });
}

export function stopSpeechRecognition() {
  try {
    ExpoSpeechRecognitionModule.stop();
  } catch {
    // Ignore stop errors when recognizer has already torn down.
  }
}

export function abortSpeechRecognition() {
  try {
    ExpoSpeechRecognitionModule.abort();
  } catch {
    // Ignore abort errors when recognizer has already torn down.
  }
}

export function extractTranscripts(results: ExpoSpeechRecognitionResult[] | undefined): {
  topTranscript: string;
  alternatives: string[];
} {
  if (!results || results.length === 0) {
    return { topTranscript: '', alternatives: [] };
  }
  const alternatives = results
    .map((item) => (item?.transcript ?? '').trim())
    .filter((text) => text.length > 0)
    .slice(0, 5);

  return {
    topTranscript: alternatives[0] ?? '',
    alternatives,
  };
}
