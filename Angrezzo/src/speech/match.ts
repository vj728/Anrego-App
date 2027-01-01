import type { MatchResult, MeaningMatchRule, SpokenQuestion } from '../types/pack';

const FILLER_WORDS = new Set(['um', 'uh']);

const ASR_WORD_FIXES: Record<string, string> = {
  // Android en-IN frequently transcribes "this" as "desh".
  desh: 'this',
};

const CONTRACTION_RULES: Array<[RegExp, string]> = [
  [/\bisn't\b/g, 'is not'],
  [/\bit's\b/g, 'it is'],
  [/\bthat's\b/g, 'that is'],
];

/**
 * Normalizes a sentence strictly for Angrezzo grading:
 * 1. Lowercase
 * 2. Convert curly apostrophes (’ / ‘) to straight ASCII (')
 * 3. Expand supported contractions BEFORE stripping punctuation
 *    ("isn't" -> "is not", "it's" -> "it is", "that's" -> "that is")
 * 4. Remove punctuation
 * 5. Remove whole-word fillers ("um", "uh")
 * 6. Map known non-English Android en-IN mis-transcriptions ("desh" -> "this")
 * 7. Keep every remaining word (including "a") in exact order
 */
export function normalizeSentence(input: string): string {
  if (!input) return '';

  let text = input.toLowerCase().replace(/[\u2018\u2019]/g, "'");

  for (const [pattern, replacement] of CONTRACTION_RULES) {
    text = text.replace(pattern, replacement);
  }

  text = text.replace(/[^a-z0-9\s]/g, ' ');

  const tokens = text
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 0 && !FILLER_WORDS.has(token))
    .map((token) => ASR_WORD_FIXES[token] ?? token);

  return tokens.join(' ');
}

function isMissingOnlySingleA(expectedTokens: string[], spokenTokens: string[]): boolean {
  if (expectedTokens.length !== spokenTokens.length + 1) return false;
  for (let i = 0; i < expectedTokens.length; i += 1) {
    if (expectedTokens[i] !== 'a') continue;
    const withoutA = [...expectedTokens.slice(0, i), ...expectedTokens.slice(i + 1)];
    if (withoutA.every((token, idx) => token === spokenTokens[idx])) {
      return true;
    }
  }
  return false;
}

/**
 * Grades ONLY the top transcript against the question's strict accepted allowlist.
 * Alternatives are logged separately and are never used to turn a wrong top transcript green.
 */
export function gradeSpokenAnswer(
  topTranscript: string,
  acceptedAnswers: string[],
  meaningMatchRules?: MeaningMatchRule[]
): MatchResult {
  const normalizedTop = normalizeSentence(topTranscript);

  for (const candidate of acceptedAnswers) {
    if (normalizeSentence(candidate) === normalizedTop && normalizedTop.length > 0) {
      return {
        grade: 'green',
        normalizedTop,
        matchedAnswer: candidate,
        feedbackCode: 'exact_match',
        messageEn: 'Correct!',
        messageHi: 'सही!',
      };
    }
  }

  if (meaningMatchRules && normalizedTop.length > 0) {
    for (const rule of meaningMatchRules) {
      for (const pattern of rule.patterns) {
        if (normalizeSentence(pattern) === normalizedTop) {
          return {
            grade: 'special_missing_not',
            normalizedTop,
            matchedAnswer: pattern,
            feedbackCode: rule.feedbackCode,
            messageEn: rule.messageEn,
            messageHi: rule.messageHi,
          };
        }
      }
    }
  }

  if (normalizedTop.length > 0) {
    const spokenTokens = normalizedTop.split(' ');
    for (const candidate of acceptedAnswers) {
      const expectedTokens = normalizeSentence(candidate).split(' ');
      if (isMissingOnlySingleA(expectedTokens, spokenTokens)) {
        return {
          grade: 'red',
          normalizedTop,
          matchedAnswer: null,
          feedbackCode: 'missing_a',
          messageEn: "Almost! Add 'a'.",
          messageHi: "लगभग सही! 'a' जोड़ें।",
        };
      }
    }
  }

  return {
    grade: 'red',
    normalizedTop,
    matchedAnswer: null,
    feedbackCode: 'mismatch',
    messageEn: 'Not quite. Try saying the exact sentence.',
    messageHi: 'सही वाक्य दोबारा बोलें।',
  };
}

/**
 * Grades an Arrange word-tile attempt using the exact same strict normalization.
 */
export function gradeArrangeAnswer(selectedWords: string[], acceptedAnswers: string[]): MatchResult {
  return gradeSpokenAnswer(selectedWords.join(' '), acceptedAnswers);
}

/**
 * Deterministic Fisher-Yates shuffle helper (used to randomize the 5 yes / 5 no Answer items per session).
 */
export function shuffleItems<T>(items: T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Builds the 20-prompt M1 mic-test queue: 10 Say it + 10 Answer (5 yes / 5 no shuffled).
 */
export function buildM1PromptQueue(
  sayIt: SpokenQuestion[],
  answer: SpokenQuestion[],
  rng: () => number = Math.random
): SpokenQuestion[] {
  return [...sayIt, ...shuffleItems(answer, rng)];
}
