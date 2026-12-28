import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import type { SpeechAttemptLog } from '../types/pack';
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
