import assert from 'node:assert/strict';

import day01 from '../assets/packs/day-01-this-is.json';
import {
  buildM1PromptQueue,
  gradeArrangeAnswer,
  gradeSpokenAnswer,
  normalizeSentence,
} from '../src/speech/match';
import { computeGoNoGoReport } from '../src/speech/metrics';
import type { LessonPack, SpeechAttemptLog } from '../src/types/pack';

const pack = day01 as LessonPack;

// 1. Contraction-first normalization (ASCII ' and curly ’)
assert.equal(normalizeSentence("No, isn't it?"), 'no is not it');
assert.equal(normalizeSentence('No, isn\u2019t it?'), 'no is not it');
assert.equal(normalizeSentence("No, it's not."), 'no it is not');
assert.equal(normalizeSentence('No, it\u2019s not.'), 'no it is not');
assert.equal(normalizeSentence("That's a dog."), 'that is a dog');
assert.equal(normalizeSentence('That\u2019s a dog.'), 'that is a dog');
assert.equal(normalizeSentence('Um, this is uh a dog!'), 'this is a dog');

// 2. Dropped "a" MUST fail
const droppedA = gradeSpokenAnswer('This is cat', ['This is a cat.']);
assert.equal(droppedA.grade, 'red');
const withA = gradeSpokenAnswer('um this is a cat uh', ['This is a cat.']);
assert.equal(withA.grade, 'green');

// 3. Negative dog accepted answers (all 6) + contractions + missing "not" rule
const dogQ = pack.answer.find((q) => q.id === 'd1-ans-6');
if (!dogQ) throw new Error('dog answer question d1-ans-6 must exist');

const expectedDogAccepted = [
  'No, this is not a cat.',
  'No, it is not.',
  'No, it is not a cat.',
  'No, it is not. It is a dog.',
  'No, it is not. This is a dog.',
  'No, this is not a cat. This is a dog.',
  "No, this isn't a cat.",
  'No, it\u2019s not.',
  "No, it's not. It's a dog.",
];
for (const ans of expectedDogAccepted) {
  const res = gradeSpokenAnswer(ans, dogQ.accept, dogQ.meaningMatchRules);
  assert.equal(res.grade, 'green', `Expected green for: ${ans}`);
}

const dogMissingNot = gradeSpokenAnswer('No, this is a dog.', dogQ.accept, dogQ.meaningMatchRules);
assert.equal(dogMissingNot.grade, 'special_missing_not');
assert.equal(dogMissingNot.messageEn, 'Your meaning is right. Now use not.');

// Must NOT pass dropped "a" inside negative answer
const dogDroppedA = gradeSpokenAnswer('No, this is not cat.', dogQ.accept, dogQ.meaningMatchRules);
assert.equal(dogDroppedA.grade, 'red');

// 4. Positive cat accepted answers (all 3)
const catQ = pack.answer.find((q) => q.id === 'd1-ans-1');
if (!catQ) throw new Error('cat answer question d1-ans-1 must exist');
for (const ans of ['Yes, it is.', 'Yes, this is a cat.', 'Yes, it is a cat.', "Yes, it's a cat."]) {
  const res = gradeSpokenAnswer(ans, catQ.accept, catQ.meaningMatchRules);
  assert.equal(res.grade, 'green', `Expected green for: ${ans}`);
}

// 5. Arrange exact word order check
assert.equal(gradeArrangeAnswer(['This', 'is', 'a', 'dog'], ['This is a dog.']).grade, 'green');
assert.equal(gradeArrangeAnswer(['This', 'a', 'is', 'dog'], ['This is a dog.']).grade, 'red');

// 6. Day 1 exact question mix & consonant-start nouns only (no "apple")
assert.equal(pack.arrange.length, 5);
assert.equal(pack.arrange.filter((q) => q.sentenceType === 'positive').length, 2);
assert.equal(pack.arrange.filter((q) => q.sentenceType === 'negative').length, 1);
assert.equal(pack.arrange.filter((q) => q.sentenceType === 'question').length, 2);

assert.equal(pack.sayIt.length, 10);
assert.equal(pack.sayIt.filter((q) => q.sentenceType === 'positive').length, 4);
assert.equal(pack.sayIt.filter((q) => q.sentenceType === 'negative').length, 3);
assert.equal(pack.sayIt.filter((q) => q.sentenceType === 'question').length, 3);

assert.equal(pack.answer.length, 10);
assert.equal(pack.answer.filter((q) => q.polarity === 'yes').length, 5);
assert.equal(pack.answer.filter((q) => q.polarity === 'no').length, 5);

const allNouns = [
  ...pack.arrange.map((q) => q.noun),
  ...pack.sayIt.map((q) => q.noun),
  ...pack.answer.map((q) => q.noun),
  ...pack.answer.map((q) => q.askedNoun),
];
for (const noun of allNouns) {
  assert.equal(/^[aeiou]/i.test(noun), false, `Day 1 noun must start with consonant: ${noun}`);
}

assert.equal(buildM1PromptQueue(pack.sayIt, pack.answer).length, 20);

// 7. Go/No-Go report hard blocker test:
// Overall false green = 1/12 = 8.3% (<= 10%), BUT dropped-"a" false green = 1/4 = 25% (> 10%) -> MUST be NO-GO!
function makeLog(overrides: Partial<SpeechAttemptLog>): SpeechAttemptLog {
  return {
    id: Math.random().toString(36).slice(2),
    timestamp: new Date().toISOString(),
    participantId: 'P01',
    sessionId: 'S1',
    lessonId: pack.id,
    questionId: 'd1-say-2',
    section: 'say',
    attemptNumber: 1,
    locale: 'en-IN',
    deviceManufacturer: 'test',
    deviceModel: 'test',
    androidVersion: '13',
    eventType: 'graded',
    expectedPrimary: 'This is a cat.',
    acceptedAnswers: ['This is a cat.'],
    topTranscript: 'This is a cat',
    alternatives: ['This is a cat'],
    normalizedTop: 'this is a cat',
    appGrade: 'green',
    feedbackCode: 'exact_match',
    sttErrorCode: null,
    observerLabel: 'correct',
    wrongReason: null,
    observerNote: '',
    labeledAt: new Date().toISOString(),
    revealedAt: new Date().toISOString(),
    ...overrides,
  };
}

const blockedLogs: SpeechAttemptLog[] = [
  ...Array.from({ length: 10 }, () => makeLog({ observerLabel: 'correct', appGrade: 'green' })),
  // 1 false green on dropped "a" + 3 true reds on dropped "a"
  makeLog({ observerLabel: 'wrong', wrongReason: 'dropped_a', appGrade: 'green' }),
  ...Array.from({ length: 3 }, () =>
    makeLog({ observerLabel: 'wrong', wrongReason: 'dropped_a', appGrade: 'red' })
  ),
  // 8 true reds on other_wrong
  ...Array.from({ length: 8 }, () =>
    makeLog({ observerLabel: 'wrong', wrongReason: 'other_wrong', appGrade: 'red' })
  ),
];

const report = computeGoNoGoReport(blockedLogs);
assert.equal(report.overall.falseGreenPct, 8.3);
assert.equal(report.overall.droppedAFalseGreenPct, 25);
assert.equal(report.verdict, 'NO-GO');
assert.equal(report.participantsMeetingMinDroppedA, 1);

console.log('ALL M1 CHECKS PASSED:', {
  arrange: pack.arrange.length,
  sayIt: pack.sayIt.length,
  answer: pack.answer.length,
  blockedReportVerdict: report.verdict,
});
