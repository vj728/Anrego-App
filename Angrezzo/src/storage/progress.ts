import AsyncStorage from '@react-native-async-storage/async-storage';

import type {
  ComfortLevel,
  DailyGoalMinutes,
  ProgressState,
  ReminderPreference,
  SupportedLocale,
} from '../types/pack';

const STORAGE_KEY = 'angrezzo.progress.v1';

export const DEFAULT_PROGRESS: ProgressState = {
  consentAcceptedAt: null,
  parentConsentConfirmed: false,
  preferredLocale: 'en-IN',
  dailyGoalMinutes: 10,
  comfortLevel: 'few_words',
  dailyReminder: {
    enabled: true,
    hour: 8,
    minute: 0,
    period: 'PM',
  },
  soundAndHapticsEnabled: true,
  completedSections: [],
  questionResults: {},
  mistakeIds: [],
  lastActiveQuestionId: null,
};

export async function loadProgress(): Promise<ProgressState> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<ProgressState>;
    return {
      ...DEFAULT_PROGRESS,
      ...parsed,
      soundAndHapticsEnabled: parsed.soundAndHapticsEnabled ?? true,
      questionResults: parsed.questionResults ?? {},
      completedSections: parsed.completedSections ?? [],
      mistakeIds: parsed.mistakeIds ?? [],
    };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export async function saveProgress(next: ProgressState): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
}

export async function updateConsent(parentConsentConfirmed: boolean): Promise<ProgressState> {
  const current = await loadProgress();
  const next: ProgressState = {
    ...current,
    consentAcceptedAt: new Date().toISOString(),
    parentConsentConfirmed,
  };
  await saveProgress(next);
  return next;
}

export async function updatePreferredLocale(locale: SupportedLocale): Promise<ProgressState> {
  const current = await loadProgress();
  const next: ProgressState = { ...current, preferredLocale: locale };
  await saveProgress(next);
  return next;
}

export async function updateDailyGoal(dailyGoalMinutes: DailyGoalMinutes): Promise<ProgressState> {
  const current = await loadProgress();
  const next: ProgressState = { ...current, dailyGoalMinutes };
  await saveProgress(next);
  return next;
}

export async function updateComfortLevel(comfortLevel: ComfortLevel): Promise<ProgressState> {
  const current = await loadProgress();
  const next: ProgressState = { ...current, comfortLevel };
  await saveProgress(next);
  return next;
}

export async function updateDailyReminder(
  dailyReminder: ReminderPreference
): Promise<ProgressState> {
  const current = await loadProgress();
  const next: ProgressState = { ...current, dailyReminder };
  await saveProgress(next);
  return next;
}

export async function updateSoundAndHaptics(enabled: boolean): Promise<ProgressState> {
  const current = await loadProgress();
  const next: ProgressState = { ...current, soundAndHapticsEnabled: enabled };
  await saveProgress(next);
  return next;
}

export async function recordQuestionResult(
  questionId: string,
  firstAttemptCorrect: boolean,
  attemptsUsed: number,
  skipped: boolean
): Promise<ProgressState> {
  const current = await loadProgress();
  const mistakes = new Set(current.mistakeIds);
  if (!firstAttemptCorrect && !skipped) {
    mistakes.add(questionId);
  }
  const next: ProgressState = {
    ...current,
    lastActiveQuestionId: questionId,
    mistakeIds: [...mistakes],
    questionResults: {
      ...current.questionResults,
      [questionId]: {
        firstAttemptCorrect,
        attemptsUsed,
        skipped,
        lastSeenAt: new Date().toISOString(),
      },
    },
  };
  await saveProgress(next);
  return next;
}

export async function markSectionCompleted(sectionKey: string): Promise<ProgressState> {
  const current = await loadProgress();
  const completed = new Set(current.completedSections);
  completed.add(sectionKey);
  const next: ProgressState = {
    ...current,
    completedSections: [...completed],
  };
  await saveProgress(next);
  return next;
}

