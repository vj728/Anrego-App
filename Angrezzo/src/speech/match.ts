import type { MatchResult, MeaningMatchRule, SpokenQuestion } from '../types/pack';

const FILLER_WORDS = new Set(['um', 'uh']);

const ASR_WORD_FIXES: Record<string, string> = {
  // Android en-IN frequently transcribes "this" as "desh".
  desh: 'this',
};

/** Grammar words that are never forgiven as sound-alikes or dropped words. */
const PROTECTED_WORDS = new Set(['a', 'is', 'this', 'not']);

/** Verified Android en-IN sound-alike list for object words only. Add pairs only when testing shows them. */
export const SOUND_ALIKE_WORDS: Record<string, readonly string[]> = {
  bag: ['bad', 'beg'],
  bed: ['bad'],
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

function findSingleSoundAlikeDiff(
  expectedTokens: string[],
  spokenTokens: string[]
): { expectedWord: string; spokenWord: string } | null {
  if (expectedTokens.length !== spokenTokens.length) return null;
  let diffIndex = -1;
  for (let i = 0; i < expectedTokens.length; i += 1) {
    if (expectedTokens[i] !== spokenTokens[i]) {
      if (diffIndex !== -1) {
        return null;
      }
      diffIndex = i;
    }
  }
  if (diffIndex === -1) return null;

  const expectedWord = expectedTokens[diffIndex];
  const spokenWord = spokenTokens[diffIndex];
  if (PROTECTED_WORDS.has(expectedWord)) return null;

  const soundAlikes = SOUND_ALIKE_WORDS[expectedWord];
  if (!soundAlikes || !soundAlikes.includes(spokenWord)) return null;

  return { expectedWord, spokenWord };
}

export interface DiffToken {
  text: string;
  status: 'match' | 'wrong';
}

export interface WordDiffResult {
  heardTokens: DiffToken[];
  expectedTokens: DiffToken[];
}

function computeLcsMatches(a: string[], b: string[]): { matchA: boolean[]; matchB: boolean[] } {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));

  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      if (a[i].length > 0 && a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const matchA = new Array<boolean>(m).fill(false);
  const matchB = new Array<boolean>(n).fill(false);
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i].length > 0 && a[i] === b[j]) {
      matchA[i] = true;
      matchB[j] = true;
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i += 1;
    } else {
      j += 1;
    }
  }
  return { matchA, matchB };
}

function tokenEditDistance(a: string[], b: string[]): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i += 1) dp[i][0] = i;
  for (let j = 0; j <= n; j += 1) dp[0][j] = j;
  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      if (a[i - 1] === b[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1];
      } else {
        dp[i][j] = 1 + Math.min(dp[i - 1][j - 1], dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }
  return dp[m][n];
}

/**
 * Picks the closest accepted answer to compare against when highlighting wrong words.
 */
export function pickClosestExpected(
  heardText: string,
  acceptedAnswers: string[],
  fallbackExpected: string
): string {
  if (acceptedAnswers.length === 0) return fallbackExpected;
  const spoken = normalizeSentence(heardText);
  const spokenTokens = spoken ? spoken.split(' ') : [];
  if (spokenTokens.length === 0) return fallbackExpected;

  const candidates = acceptedAnswers.includes(fallbackExpected)
    ? [fallbackExpected, ...acceptedAnswers.filter((c) => c !== fallbackExpected)]
    : acceptedAnswers;

  let best = fallbackExpected;
  let bestDist = Number.POSITIVE_INFINITY;
  for (const candidate of candidates) {
    const exp = normalizeSentence(candidate);
    const expTokens = exp ? exp.split(' ') : [];
    const dist = tokenEditDistance(spokenTokens, expTokens);
    if (dist < bestDist) {
      bestDist = dist;
      best = candidate;
    }
  }
  return best;
}

/**
 * Computes word-level diff tokens so wrong feedback highlights only the wrong words,
 * never the entire sentence.
 */
export function buildWordDiff(heardText: string, expectedText: string): WordDiffResult {
  const rawHeard = heardText.trim().split(/\s+/).filter(Boolean);
  const rawExpected = expectedText.trim().split(/\s+/).filter(Boolean);

  const normHeard = rawHeard.map((w) => normalizeSentence(w));
  const normExpected = rawExpected.map((w) => normalizeSentence(w));

  const { matchA, matchB } = computeLcsMatches(normHeard, normExpected);

  return {
    heardTokens: rawHeard.map((text, idx) => ({
      text,
      status:
        matchA[idx] || FILLER_WORDS.has(text.toLowerCase().replace(/[^a-z]/g, ''))
          ? 'match'
          : 'wrong',
    })),
    expectedTokens: rawExpected.map((text, idx) => ({
      text,
      status: matchB[idx] ? 'match' : 'wrong',
    })),
  };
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

  // If ONLY a non-protected object word differs and is on its verified sound-alike list,
  // accept as green with a small amber practice tip for that word.
  if (normalizedTop.length > 0) {
    const spokenTokens = normalizedTop.split(' ');
    for (const candidate of acceptedAnswers) {
      const expectedTokens = normalizeSentence(candidate).split(' ');
      const diff = findSingleSoundAlikeDiff(expectedTokens, spokenTokens);
      if (diff) {
        return {
          grade: 'green',
          normalizedTop,
          matchedAnswer: candidate,
          feedbackCode: 'sound_alike',
          soundAlikeWord: diff.expectedWord,
          soundAlikeHeard: diff.spokenWord,
          messageEn: `Practise this word: ${diff.expectedWord}`,
          messageHi: `इस शब्द का अभ्यास करें: ${diff.expectedWord}`,
        };
      }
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
