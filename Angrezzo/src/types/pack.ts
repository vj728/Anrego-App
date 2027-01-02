export type SupportedLocale = 'en-IN' | 'en-US';

export type SentenceType = 'positive' | 'negative' | 'question';
export type AnswerPolarity = 'yes' | 'no';

export type AppGrade = 'green' | 'red' | 'special_missing_not' | 'none';
export type ObserverLabel = 'correct' | 'wrong';
export type WrongReason = 'dropped_a' | 'missing_not' | 'other_wrong';
export type LogEventType = 'graded' | 'silence' | 'error' | 'skipped';

export interface MeaningMatchRule {
  /** Sentences that have the right meaning but miss the required pattern (e.g. missing "not"). */
  patterns: string[];
  feedbackCode: 'missing_not';
  messageEn: string;
  messageHi: string;
}

export interface UnderstandCard {
  id: string;
  pattern: string;
  hindi: string;
  example: string;
  noun: string;
  emoji: string;
  audioKey: string;
}

export interface ArrangeQuestion {
  id: string;
  section: 'arrange';
  sentenceType: SentenceType;
  noun: string;
  emoji: string;
  words: string[];
  expected: string;
  accept: string[];
  hindiHint: string;
  audioKey: string;
}

export interface SayItQuestion {
  id: string;
  section: 'say';
  sentenceType: SentenceType;
  noun: string;
  emoji: string;
  promptEn: string;
  promptHi: string;
  expected: string;
  accept: string[];
  meaningMatchRules?: MeaningMatchRule[];
  hintHi: string;
  hintEnTemplate: string;
  audioKey: string;
  /** Optional sentence showing a common dropped-"a" mistake for M1 observer script. */
  m1DroppedAExample?: string;
}

export interface AnswerQuestion {
  id: string;
  section: 'answer';
  polarity: AnswerPolarity;
  noun: string;
  askedNoun: string;
  emoji: string;
  questionText: string;
  questionHi: string;
  questionAudioKey: string;
  expected: string;
  accept: string[];
  meaningMatchRules?: MeaningMatchRule[];
  hintHi: string;
  hintEnTemplate: string;
  followUpEn: string;
  followUpAudioKey: string;
  /** Optional sentence showing a common dropped-"a" mistake for M1 observer script. */
  m1DroppedAExample?: string;
}

export type SpokenQuestion = SayItQuestion | AnswerQuestion;

export interface DayWordEntry {
  word: string;
  hindi: string;
}

export interface LessonPack {
  id: string;
  day: number;
  titleEn: string;
  titleHi: string;
  subtitleHi: string;
  /** True if all nouns in this topic intentionally start with consonants ("a ___"). */
  consonantStartOnly?: boolean;
  wordList?: DayWordEntry[];
  understand: UnderstandCard[];
  arrange: ArrangeQuestion[];
  sayIt: SayItQuestion[];
  answer: AnswerQuestion[];
}

export interface MatchResult {
  grade: Exclude<AppGrade, 'none'>;
  normalizedTop: string;
  matchedAnswer: string | null;
  feedbackCode: 'exact_match' | 'sound_alike' | 'missing_not' | 'missing_a' | 'mismatch';
  /** Object word to practise when feedbackCode === 'sound_alike'. */
  soundAlikeWord?: string;
  /** Mis-recognized spoken word when feedbackCode === 'sound_alike'. */
  soundAlikeHeard?: string;
  messageEn: string;
  messageHi: string;
}

export interface SpeechAttemptLog {
  id: string;
  timestamp: string;
  participantId: string;
  sessionId: string;
  lessonId: string;
  questionId: string;
  section: 'say' | 'answer';
  attemptNumber: number;
  locale: SupportedLocale;
  deviceManufacturer: string;
  deviceModel: string;
  androidVersion: string;
  eventType: LogEventType;
  expectedPrimary: string;
  acceptedAnswers: string[];
  topTranscript: string;
  alternatives: string[];
  normalizedTop: string;
  appGrade: AppGrade;
  feedbackCode: string;
  sttErrorCode: string | null;
  observerLabel: ObserverLabel | null;
  wrongReason: WrongReason | null;
  observerNote: string;
  labeledAt: string | null;
  revealedAt: string | null;
}

export type DailyGoalMinutes = 5 | 10 | 15;
export type ComfortLevel = 'starting' | 'few_words' | 'can_read';
export type TimePeriod = 'AM' | 'PM';

export interface ReminderPreference {
  enabled: boolean;
  /** 12-hour clock hour (1-12). */
  hour: number;
  /** Minute (0-59). */
  minute: number;
  period: TimePeriod;
}

export interface LessonScoreSnapshot {
  firstTryCorrect: number;
  total: number;
  completedAt: string;
}

export interface ProgressState {
  consentAcceptedAt: string | null;
  parentConsentConfirmed: boolean;
  preferredLocale: SupportedLocale;
  dailyGoalMinutes: DailyGoalMinutes;
  comfortLevel: ComfortLevel;
  dailyReminder: ReminderPreference;
  soundAndHapticsEnabled: boolean;
  completedSections: string[];
  lessonScores?: Record<string, LessonScoreSnapshot>;
  questionResults: Record<
    string,
    {
      firstAttemptCorrect: boolean;
      attemptsUsed: number;
      skipped: boolean;
      lastSeenAt: string;
    }
  >;
  mistakeIds: string[];
  lastActiveQuestionId: string | null;
}
