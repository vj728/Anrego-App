import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import type { MatchResult, SpeechAttemptLog, SupportedLocale } from '../types/pack';
import { computeGoNoGoReport } from './metrics';

const LOG_FILENAME = 'angrezzo-speech-logs.jsonl';
const SUMMARY_FILENAME = 'angrezzo-go-nogo-summary.json';

function getLogFile(): File {
  return new File(Paths.document, LOG_FILENAME);
}

function getSummaryFile(): File {
  return new File(Paths.document, SUMMARY_FILENAME);
}

export async function appendSpeechLog(entry: SpeechAttemptLog): Promise<void> {
  const file = getLogFile();
  if (!file.exists) {
    file.create({ intermediates: true });
  }
  file.write(`${JSON.stringify(entry)}\n`, { append: true });
}

/**
 * Silently logs what the mic heard in Steps 3 & 4 to the local JSONL speech log
 * (and Metro console in dev) so sound-alike pairs can be reviewed from real testing.
 * Never throws or blocks lesson UI.
 */
export async function logLessonMicAttempt(params: {
  lessonId: string;
  questionId: string;
  section: 'say' | 'answer';
  attemptNumber: number;
  locale: SupportedLocale;
  expectedPrimary: string;
  acceptedAnswers: string[];
  topTranscript: string;
  alternatives: string[];
  result: MatchResult;
}): Promise<void> {
  const entry: SpeechAttemptLog = {
    id: `${params.section}-${params.questionId}-${Date.now()}`,
    timestamp: new Date().toISOString(),
    participantId: 'lesson',
    sessionId: params.lessonId,
    lessonId: params.lessonId,
    questionId: params.questionId,
    section: params.section,
    attemptNumber: params.attemptNumber,
    locale: params.locale,
    deviceManufacturer: '',
    deviceModel: '',
    androidVersion: String(Platform.Version ?? ''),
    eventType: 'graded',
    expectedPrimary: params.expectedPrimary,
    acceptedAnswers: params.acceptedAnswers,
    topTranscript: params.topTranscript,
    alternatives: params.alternatives,
    normalizedTop: params.result.normalizedTop,
    appGrade: params.result.grade,
    feedbackCode: params.result.feedbackCode,
    sttErrorCode: null,
    observerLabel: null,
    wrongReason: null,
    observerNote:
      params.result.feedbackCode === 'sound_alike'
        ? `sound_alike:${params.result.soundAlikeHeard ?? ''}->${params.result.soundAlikeWord ?? ''}`
        : '',
    labeledAt: null,
    revealedAt: null,
  };

  if (__DEV__) {
    console.info('[mic]', {
      section: entry.section,
      questionId: entry.questionId,
      heard: entry.topTranscript,
      alternatives: entry.alternatives,
      normalized: entry.normalizedTop,
      grade: entry.appGrade,
      feedbackCode: entry.feedbackCode,
      note: entry.observerNote || undefined,
    });
  }

  try {
    await appendSpeechLog(entry);
  } catch {
    // Non-fatal: logging must never interrupt a lesson.
  }
}

export async function readAllSpeechLogs(): Promise<SpeechAttemptLog[]> {
  const file = getLogFile();
  if (!file.exists) {
    return [];
  }
  const raw = await file.text();
  const lines = raw.split('\n').filter((line) => line.trim().length > 0);
  const parsed: SpeechAttemptLog[] = [];
  for (const line of lines) {
    try {
      parsed.push(JSON.parse(line) as SpeechAttemptLog);
    } catch {
      // Skip corrupted lines rather than crashing the test harness.
    }
  }
  return parsed;
}

export async function clearSpeechLogs(): Promise<void> {
  const logFile = getLogFile();
  if (logFile.exists) {
    logFile.delete();
  }
  const summaryFile = getSummaryFile();
  if (summaryFile.exists) {
    summaryFile.delete();
  }
}

export async function exportSpeechLogsJsonl(): Promise<{ ok: boolean; message: string }> {
  const file = getLogFile();
  if (!file.exists) {
    return { ok: false, message: 'No logs recorded yet.' };
  }
  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    return { ok: false, message: `Sharing unavailable on this device. File: ${file.uri}` };
  }
  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/x-ndjson',
    dialogTitle: 'Export Angrezzo Speech Logs (JSONL)',
  });
  return { ok: true, message: 'Logs ready to share.' };
}

export async function exportGoNoGoSummary(): Promise<{ ok: boolean; message: string }> {
  const logs = await readAllSpeechLogs();
  if (logs.length === 0) {
    return { ok: false, message: 'No logs recorded yet.' };
  }
  const summary = computeGoNoGoReport(logs);
  const summaryFile = getSummaryFile();
  if (!summaryFile.exists) {
    summaryFile.create({ intermediates: true, overwrite: true });
  }
  summaryFile.write(JSON.stringify(summary, null, 2));

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    return { ok: false, message: `Sharing unavailable. File: ${summaryFile.uri}` };
  }
  await Sharing.shareAsync(summaryFile.uri, {
    mimeType: 'application/json',
    dialogTitle: 'Export Angrezzo Go/No-Go Summary',
  });
  return { ok: true, message: 'Summary ready to share.' };
}
