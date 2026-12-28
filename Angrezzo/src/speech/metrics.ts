import type { SpeechAttemptLog, SupportedLocale } from '../types/pack';

export interface BucketMetrics {
  gradedCount: number;
  observerCorrectCount: number;
  observerWrongCount: number;
  falseGreenCount: number;
  falseGreenPct: number | null;
  falseRedCount: number;
  falseRedPct: number | null;
  droppedAWrongCount: number;
  droppedAFalseGreenCount: number;
  droppedAFalseGreenPct: number | null;
}

export interface GoNoGoReport {
  totalEvents: number;
  silenceCount: number;
  errorCount: number;
  skippedCount: number;
  overall: BucketMetrics;
  byLocale: Record<SupportedLocale, BucketMetrics>;
  participantDroppedACounts: Record<string, number>;
  participantsMeetingMinDroppedA: number;
  participantsTotal: number;
  verdict: 'GO' | 'NO-GO' | 'INSUFFICIENT_DATA';
  reasons: string[];
}

function pct(numerator: number, denominator: number): number | null {
  if (denominator <= 0) return null;
  return Math.round((numerator / denominator) * 1000) / 10;
}

function computeBucket(rows: SpeechAttemptLog[]): BucketMetrics {
  const graded = rows.filter(
    (row) => row.eventType === 'graded' && (row.observerLabel === 'correct' || row.observerLabel === 'wrong')
  );

  const observerCorrect = graded.filter((row) => row.observerLabel === 'correct');
  const observerWrong = graded.filter((row) => row.observerLabel === 'wrong');

  const falseGreenCount = observerWrong.filter((row) => row.appGrade === 'green').length;
  const falseRedCount = observerCorrect.filter(
    (row) => row.appGrade === 'red' || row.appGrade === 'special_missing_not'
  ).length;

  const droppedAWrong = observerWrong.filter((row) => row.wrongReason === 'dropped_a');
  const droppedAFalseGreenCount = droppedAWrong.filter((row) => row.appGrade === 'green').length;

  return {
    gradedCount: graded.length,
    observerCorrectCount: observerCorrect.length,
    observerWrongCount: observerWrong.length,
    falseGreenCount,
    falseGreenPct: pct(falseGreenCount, observerWrong.length),
    falseRedCount,
    falseRedPct: pct(falseRedCount, observerCorrect.length),
    droppedAWrongCount: droppedAWrong.length,
    droppedAFalseGreenCount,
    droppedAFalseGreenPct: pct(droppedAFalseGreenCount, droppedAWrong.length),
  };
}

/**
 * Evaluates M1 Go/No-Go criteria from logged speech attempts:
 * - False green rate <= 10% (overall)
 * - False red rate <= 15% (overall)
 * - Hard blocker: dropped-"a" false green rate <= 10% (if > 10%, NO-GO regardless of overall average)
 */
export function computeGoNoGoReport(logs: SpeechAttemptLog[]): GoNoGoReport {
  const silenceCount = logs.filter((l) => l.eventType === 'silence').length;
  const errorCount = logs.filter((l) => l.eventType === 'error').length;
  const skippedCount = logs.filter((l) => l.eventType === 'skipped').length;

  const overall = computeBucket(logs);
  const byLocale: Record<SupportedLocale, BucketMetrics> = {
    'en-IN': computeBucket(logs.filter((l) => l.locale === 'en-IN')),
    'en-US': computeBucket(logs.filter((l) => l.locale === 'en-US')),
  };

  const participantSet = new Set<string>();
  const participantDroppedACounts: Record<string, number> = {};
  for (const row of logs) {
    if (row.eventType !== 'graded' || !row.participantId) continue;
    participantSet.add(row.participantId);
    if (row.observerLabel === 'wrong' && row.wrongReason === 'dropped_a') {
      participantDroppedACounts[row.participantId] = (participantDroppedACounts[row.participantId] ?? 0) + 1;
    }
  }

  const participantsTotal = participantSet.size;
  const participantsMeetingMinDroppedA = [...participantSet].filter(
    (id) => (participantDroppedACounts[id] ?? 0) >= 4
  ).length;

  const reasons: string[] = [];
  let verdict: GoNoGoReport['verdict'] = 'INSUFFICIENT_DATA';

  if (overall.observerCorrectCount > 0 && overall.observerWrongCount > 0) {
    let failed = false;

    if (overall.falseGreenPct !== null && overall.falseGreenPct > 10) {
      failed = true;
      reasons.push(`False greens ${overall.falseGreenPct}% > 10% limit`);
    }
    if (overall.falseRedPct !== null && overall.falseRedPct > 15) {
      failed = true;
      reasons.push(`False reds ${overall.falseRedPct}% > 15% limit`);
    }
    if (overall.droppedAFalseGreenPct !== null && overall.droppedAFalseGreenPct > 10) {
      failed = true;
      reasons.push(`Dropped-"a" false greens ${overall.droppedAFalseGreenPct}% > 10% hard blocker`);
    }
    if (overall.droppedAWrongCount === 0) {
      reasons.push('No dropped-"a" wrong attempts labeled yet (need >= 4 per participant)');
    }

    verdict = failed ? 'NO-GO' : 'GO';
    if (!failed && reasons.length === 0) {
      reasons.push('All measured M1 thresholds passed');
    }
  } else {
    reasons.push('Need both observer-correct and observer-wrong labeled attempts');
  }

  return {
    totalEvents: logs.length,
    silenceCount,
    errorCount,
    skippedCount,
    overall,
    byLocale,
    participantDroppedACounts,
    participantsMeetingMinDroppedA,
    participantsTotal,
    verdict,
    reasons,
  };
}
