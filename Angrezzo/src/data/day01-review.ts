export type ReviewStep = 'arrange' | 'say' | 'answer';

export interface ReviewItem {
  id: string;
  step: ReviewStep;
  sentence: string;
  clipId: string;
}

export const DAY01_REVIEW_ITEMS: readonly ReviewItem[] = [
  // Step 2: Arrange (5 questions)
  { id: 'd1-arr-1', step: 'arrange', sentence: 'This is a dog.', clipId: 'day-01-form-pos' },
  { id: 'd1-arr-2', step: 'arrange', sentence: 'This is a book.', clipId: 'day-01-ex-book' },
  { id: 'd1-arr-3', step: 'arrange', sentence: 'This is not a cat.', clipId: 'day-01-form-neg' },
  { id: 'd1-arr-4', step: 'arrange', sentence: 'Is this a cat?', clipId: 'day-01-q-cat' },
  { id: 'd1-arr-5', step: 'arrange', sentence: 'Is this a pen?', clipId: 'day-01-q-pen' },

  // Step 3: Say it / Hindi to English (10 questions)
  { id: 'd1-say-1', step: 'say', sentence: 'This is a cat.', clipId: 'day-01-s3-en-01' },
  { id: 'd1-say-2', step: 'say', sentence: 'This is a bag.', clipId: 'day-01-s3-en-02' },
  { id: 'd1-say-3', step: 'say', sentence: 'This is a cup.', clipId: 'day-01-s3-en-03' },
  { id: 'd1-say-4', step: 'say', sentence: 'This is a chair.', clipId: 'day-01-s3-en-04' },
  { id: 'd1-say-5', step: 'say', sentence: 'This is not a bag.', clipId: 'day-01-s3-en-05' },
  { id: 'd1-say-6', step: 'say', sentence: 'This is not a book.', clipId: 'day-01-s3-en-06' },
  { id: 'd1-say-7', step: 'say', sentence: 'This is not a box.', clipId: 'day-01-s3-en-07' },
  { id: 'd1-say-8', step: 'say', sentence: 'Is this a phone?', clipId: 'day-01-s3-en-08' },
  { id: 'd1-say-9', step: 'say', sentence: 'Is this a door?', clipId: 'day-01-s3-en-09' },
  { id: 'd1-say-10', step: 'say', sentence: 'Is this a box?', clipId: 'day-01-s3-en-10' },

  // Step 4: Answer (10 questions)
  { id: 'd1-s4-1', step: 'answer', sentence: 'Yes, this is a tree.', clipId: 'day-01-s4-a-01' },
  { id: 'd1-s4-2', step: 'answer', sentence: 'Yes, this is a car.', clipId: 'day-01-s4-a-02' },
  { id: 'd1-s4-3', step: 'answer', sentence: 'Yes, this is a ball.', clipId: 'day-01-s4-a-03' },
  { id: 'd1-s4-4', step: 'answer', sentence: 'Yes, this is a fan.', clipId: 'day-01-s4-a-04' },
  { id: 'd1-s4-5', step: 'answer', sentence: 'Yes, this is a mango.', clipId: 'day-01-s4-a-05' },
  { id: 'd1-s4-6', step: 'answer', sentence: 'No, this is not a car. This is a bus.', clipId: 'day-01-s4-a-06' },
  { id: 'd1-s4-7', step: 'answer', sentence: 'No, this is not a mango. This is a banana.', clipId: 'day-01-s4-a-07' },
  { id: 'd1-s4-8', step: 'answer', sentence: 'No, this is not a bed. This is a table.', clipId: 'day-01-s4-a-08' },
  { id: 'd1-s4-9', step: 'answer', sentence: 'No, this is not a clock. This is a key.', clipId: 'day-01-s4-a-09' },
  { id: 'd1-s4-10', step: 'answer', sentence: 'No, this is not a bus. This is a bicycle.', clipId: 'day-01-s4-a-10' },
];

export const DAY01_REVIEW_BY_ID: Record<string, ReviewItem> = Object.fromEntries(
  DAY01_REVIEW_ITEMS.map((item) => [item.id, item])
);

export const DAY01_TOTAL_QUESTIONS = DAY01_REVIEW_ITEMS.length; // 25

const STEP_ORDER: readonly ReviewStep[] = ['arrange', 'say', 'answer'];

export function parsePracticeQueue(rawQueue?: string | string[]): string[] {
  const value = Array.isArray(rawQueue) ? rawQueue[0] : rawQueue;
  if (!value) return [];
  return value
    .split(',')
    .map((id) => id.trim())
    .filter((id) => id.length > 0 && Boolean(DAY01_REVIEW_BY_ID[id]));
}

export function sortQueueByStep(ids: readonly string[]): string[] {
  const set = new Set(ids);
  return DAY01_REVIEW_ITEMS.filter((item) => set.has(item.id)).map((item) => item.id);
}

/**
 * Computes the next route during a practice-only "Retry mistakes" session.
 * Returns null if there are no later steps remaining (caller should go to /done).
 */
export function getNextPracticeRoute(
  lessonId: string,
  afterStep: ReviewStep | null,
  queueIds: readonly string[]
): string | null {
  const startIdx = afterStep ? STEP_ORDER.indexOf(afterStep) + 1 : 0;
  for (let i = startIdx; i < STEP_ORDER.length; i += 1) {
    const step = STEP_ORDER[i];
    const hasItems = queueIds.some((id) => DAY01_REVIEW_BY_ID[id]?.step === step);
    if (hasItems) {
      const remaining = queueIds
        .filter((id) => {
          const itemStep = DAY01_REVIEW_BY_ID[id]?.step;
          return itemStep && STEP_ORDER.indexOf(itemStep) >= i;
        })
        .join(',');
      return `/lesson/${lessonId}/${step}?practice=1&queue=${encodeURIComponent(remaining)}`;
    }
  }
  return `/lesson/${lessonId}/done`;
}
