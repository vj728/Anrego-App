import { Image } from 'expo-image';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import Reanimated, {
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import {
  FeedbackSpeakerButton,
  SoundBars,
} from '../../../components/audio-controls';
import { StepBreatherCard } from '../../../components/step-breather-card';
import {
  getNextPracticeRoute,
  parsePracticeQueue,
} from '../../../data/day01-review';
import {
  hydrateSoundAndHaptics,
  playRightSfx,
  playSessionDoneSfx,
  playTileIn,
  playTileOut,
  playWrongSfx,
  stopSfx,
} from '../../../speech/feedback';
import { speakText, stopSpeaking } from '../../../speech/tts';
import {
  markSectionCompleted,
  recordQuestionResult,
  removePracticeMistake,
} from '../../../storage/progress';
import type { SentenceType } from '../../../types/pack';

const DOG_PUPPY = require('../../../../assets/images/lesson/dog-puppy.webp');
const BOOK_IMG = require('../../../../assets/images/lesson/book.webp');
const CAT_IMG = require('../../../../assets/images/lesson/cat.webp');
const PEN_IMG = require('../../../../assets/images/lesson/pen.webp');

const APPLES_IMG = require('../../../../assets/images/lesson/apples.webp');
const FLOWERS_IMG = require('../../../../assets/images/lesson/flowers.webp');
const SPOONS_IMG = require('../../../../assets/images/lesson/spoons.webp');
const BIRDS_IMG = require('../../../../assets/images/lesson/birds.webp');
const STARS_IMG = require('../../../../assets/images/lesson/stars.webp');

const RIGHT_SENTENCE_DELAY_MS = 300;
const INTRO_AUTO_PLAY_DELAY_MS = 450;
const TILE_LAYOUT_SPRING = LinearTransition.springify().damping(18).stiffness(190);

const ARRANGE_INTRO_TEXT = 'सही वाक्य बनाने के लिए शब्दों को सही क्रम में दबाइए।';
const ARRANGE_INTRO_CLIP_ID = 'day-01-arr-intro';

interface ArrangeItem {
  id: string;
  sentenceType: SentenceType;
  image: number;
  imageLabel: string;
  labelHi: string;
  hindiMeaning: string;
  correctSentence: string;
  words: readonly string[];
  clipId: string;
}

const BADGE_CONFIG: Record<
  SentenceType,
  { tag: string; bg: string; textColor: string }
> = {
  positive: { tag: 'POSITIVE', bg: '#10B981', textColor: '#FFFFFF' },
  negative: { tag: 'NEGATIVE', bg: '#EF4444', textColor: '#FFFFFF' },
  question: { tag: 'QUESTION', bg: '#F59E0B', textColor: '#181A1F' },
};

const ARRANGE_ITEMS: readonly ArrangeItem[] = [
  {
    id: 'd1-arr-1',
    sentenceType: 'positive',
    image: DOG_PUPPY,
    imageLabel: 'Friendly golden puppy',
    labelHi: 'हाँ वाला वाक्य',
    hindiMeaning: 'यह एक कुत्ता है।',
    correctSentence: 'This is a dog.',
    words: ['this', 'is', 'a', 'dog'],
    clipId: 'day-01-form-pos',
  },
  {
    id: 'd1-arr-2',
    sentenceType: 'positive',
    image: BOOK_IMG,
    imageLabel: 'Closed blue hardcover book',
    labelHi: 'हाँ वाला वाक्य',
    hindiMeaning: 'यह एक किताब है।',
    correctSentence: 'This is a book.',
    words: ['this', 'is', 'a', 'book'],
    clipId: 'day-01-ex-book',
  },
  {
    id: 'd1-arr-3',
    sentenceType: 'negative',
    image: DOG_PUPPY,
    imageLabel: 'Friendly golden puppy',
    labelHi: 'ना वाला वाक्य',
    hindiMeaning: 'यह बिल्ली नहीं है।',
    correctSentence: 'This is not a cat.',
    words: ['this', 'is', 'not', 'a', 'cat'],
    clipId: 'day-01-form-neg',
  },
  {
    id: 'd1-arr-4',
    sentenceType: 'question',
    image: CAT_IMG,
    imageLabel: 'Cute grey tabby kitten',
    labelHi: 'सवाल',
    hindiMeaning: 'क्या यह एक बिल्ली है?',
    correctSentence: 'Is this a cat?',
    words: ['is', 'this', 'a', 'cat'],
    clipId: 'day-01-q-cat',
  },
  {
    id: 'd1-arr-5',
    sentenceType: 'question',
    image: PEN_IMG,
    imageLabel: 'Blue ballpoint pen',
    labelHi: 'सवाल',
    hindiMeaning: 'क्या यह एक पेन है?',
    correctSentence: 'Is this a pen?',
    words: ['is', 'this', 'a', 'pen'],
    clipId: 'day-01-q-pen',
  },
];

const DAY_2_ARRANGE_ITEMS: readonly ArrangeItem[] = [
  {
    id: 'd2-arr-1',
    sentenceType: 'positive',
    image: APPLES_IMG,
    imageLabel: 'Three bright red apples',
    labelHi: 'हाँ वाला वाक्य',
    hindiMeaning: 'ये सेब हैं।',
    correctSentence: 'These are apples.',
    words: ['these', 'are', 'apples'],
    clipId: 'day-02-s1-pos-01',
  },
  {
    id: 'd2-arr-2',
    sentenceType: 'positive',
    image: FLOWERS_IMG,
    imageLabel: 'Bunch of colourful flowers',
    labelHi: 'हाँ वाला वाक्य',
    hindiMeaning: 'ये फूल हैं।',
    correctSentence: 'These are flowers.',
    words: ['these', 'are', 'flowers'],
    clipId: 'day-02-s1-pos-02',
  },
  {
    id: 'd2-arr-3',
    sentenceType: 'negative',
    image: SPOONS_IMG,
    imageLabel: 'Three shiny spoons',
    labelHi: 'ना वाला वाक्य',
    hindiMeaning: 'ये प्लेटें नहीं हैं।',
    correctSentence: 'These are not plates.',
    words: ['these', 'are', 'not', 'plates'],
    clipId: 'day-02-s1-neg-02',
  },
  {
    id: 'd2-arr-4',
    sentenceType: 'question',
    image: BIRDS_IMG,
    imageLabel: 'Three friendly cartoon birds',
    labelHi: 'सवाल',
    hindiMeaning: 'क्या ये पक्षी हैं?',
    correctSentence: 'Are these birds?',
    words: ['are', 'these', 'birds'],
    clipId: 'day-02-s1-q-01',
  },
  {
    id: 'd2-arr-5',
    sentenceType: 'question',
    image: STARS_IMG,
    imageLabel: 'Three glowing yellow stars',
    labelHi: 'सवाल',
    hindiMeaning: 'क्या ये तारे हैं?',
    correctSentence: 'Are these stars?',
    words: ['are', 'these', 'stars'],
    clipId: 'day-02-s1-q-03',
  },
];

interface ArrangeConfig {
  readonly id: string;
  readonly items: readonly ArrangeItem[];
  readonly nextStepReady: boolean;
}

const ARRANGE_CONFIGS: Record<string, ArrangeConfig> = {
  'day-01-this-is': {
    id: 'day-01-this-is',
    items: ARRANGE_ITEMS,
    nextStepReady: true,
  },
  'day-02-these-are': {
    id: 'day-02-these-are',
    items: DAY_2_ARRANGE_ITEMS,
    nextStepReady: false,
  },
};

type RoundPhase = 'building' | 'correct' | 'wrong_retry' | 'wrong_final';
type PlaybackMode = 'normal' | 'slow' | null;

/**
 * Returns lowercase unique tiles shuffled so they are never already in the correct order.
 */
function shuffleNotInOrder(words: readonly string[]): string[] {
  const uniqueLower = Array.from(new Set(words.map((w) => w.toLowerCase())));
  const target = uniqueLower.join(' ');
  const candidate = [...uniqueLower];

  for (let tries = 0; tries < 20; tries++) {
    for (let i = candidate.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = candidate[i];
      candidate[i] = candidate[j];
      candidate[j] = tmp;
    }
    if (candidate.join(' ') !== target) {
      return candidate;
    }
  }

  if (candidate.length >= 2) {
    return [...candidate.slice(1), candidate[0]];
  }
  return candidate;
}

function BackArrowIcon() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path
        d="M19 12H5M11 6L5 12L11 18"
        stroke="#5C626E"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function NextArrowIcon() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Path
        d="M5 12H19M13 6L19 12L13 18"
        stroke="#FFFFFF"
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function CheckIcon({ color = '#047857' }: { color?: string }) {
  return (
    <Svg width={21} height={21} viewBox="0 0 24 24" fill="none">
      <Path
        d="M5 13L9.5 17.5L19 7"
        stroke={color}
        strokeWidth={2.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function HintBulbIcon({ active }: { active: boolean }) {
  const color = active ? '#3730A3' : '#5C626E';
  return (
    <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
      <Path
        d="M9 18H15M10 21H14M12 3C8.69 3 6 5.69 6 9C6 11.22 7.21 13.16 9 14.2V16H15V14.2C16.79 13.16 18 11.22 18 9C18 5.69 15.31 3 12 3Z"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export default function ArrangeScreen() {
  const router = useRouter();
  const { id, practice, queue } = useLocalSearchParams<{
    id?: string;
    practice?: string;
    queue?: string;
  }>();
  const lessonId = typeof id === 'string' && id.length > 0 ? id : 'day-01-this-is';
  const config = ARRANGE_CONFIGS[lessonId] ?? ARRANGE_CONFIGS['day-01-this-is'];
  const isPractice = practice === '1';
  const [practiceQueue] = useState<string[]>(() =>
    isPractice ? parsePracticeQueue(queue) : []
  );
  const [activeItems] = useState<ArrangeItem[]>(() => {
    if (!isPractice) return [...config.items];
    const filtered = practiceQueue
      .map((qid) => config.items.find((item) => item.id === qid))
      .filter((item): item is ArrangeItem => Boolean(item));
    return filtered.length > 0 ? filtered : [...config.items];
  });

  const totalQuestions = activeItems.length;
  const [questionIndex, setQuestionIndex] = useState(0);
  const [bankTiles, setBankTiles] = useState<string[]>(() =>
    shuffleNotInOrder(activeItems[0].words)
  );
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [phase, setPhase] = useState<RoundPhase>('building');
  const [attempt, setAttempt] = useState<1 | 2>(1);
  const [showHindiHelp, setShowHindiHelp] = useState(false);
  const [playbackMode, setPlaybackMode] = useState<PlaybackMode>(null);
  const [showBreather, setShowBreather] = useState(false);

  const firstAttemptCorrectRef = useRef<boolean | null>(null);
  const rightVoiceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const introTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const introPlayedRef = useRef(false);

  // Reanimated shared values for smooth answer shake & bottom feedback sheet slide-up
  const shakeX = useSharedValue(0);
  const sheetY = useSharedValue(160);
  const sheetOpacity = useSharedValue(0);

  const answerShakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeX.value }],
  }));

  const sheetAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: sheetY.value }],
    opacity: sheetOpacity.value,
  }));

  const currentItem = activeItems[questionIndex];
  const badge = BADGE_CONFIG[currentItem.sentenceType];
  const allTilesUsed = selectedIndices.length === bankTiles.length;
  const isLocked = phase !== 'building';
  const isWrong = phase === 'wrong_retry' || phase === 'wrong_final';
  const progressFraction = (questionIndex + 1) / totalQuestions;
  const successTitle = questionIndex % 2 === 0 ? 'Excellent!' : 'Great job!';

  const clearRightTimer = useCallback(() => {
    if (rightVoiceTimerRef.current !== null) {
      clearTimeout(rightVoiceTimerRef.current);
      rightVoiceTimerRef.current = null;
    }
    if (introTimerRef.current !== null) {
      clearTimeout(introTimerRef.current);
      introTimerRef.current = null;
    }
  }, []);

  const stopAllAudio = useCallback(() => {
    clearRightTimer();
    stopSpeaking();
    setPlaybackMode(null);
  }, [clearRightTimer]);

  const playFullSentence = useCallback(
    (item: ArrangeItem, slow = false) => {
      clearRightTimer();
      setPlaybackMode(slow ? 'slow' : 'normal');
      speakText(
        item.correctSentence,
        'en-IN',
        slow,
        () => {
          setPlaybackMode(null);
        },
        item.clipId
      );
    },
    [clearRightTimer]
  );

  const handleToggleSpeaker = useCallback(
    (slow = false) => {
      const targetMode: PlaybackMode = slow ? 'slow' : 'normal';
      if (playbackMode === targetMode) {
        stopAllAudio();
        return;
      }
      playFullSentence(currentItem, slow);
    },
    [currentItem, playFullSentence, playbackMode, stopAllAudio]
  );

  const openFeedbackSheet = useCallback(() => {
    sheetY.value = 120;
    sheetOpacity.value = 0;
    sheetY.value = withSpring(0, { damping: 20, stiffness: 185 });
    sheetOpacity.value = withTiming(1, { duration: 180 });
  }, [sheetOpacity, sheetY]);

  const hideFeedbackSheet = useCallback(() => {
    sheetY.value = 120;
    sheetOpacity.value = 0;
  }, [sheetOpacity, sheetY]);

  const triggerShake = useCallback(() => {
    shakeX.value = withSequence(
      withTiming(-8, { duration: 55 }),
      withTiming(8, { duration: 60 }),
      withTiming(-5, { duration: 55 }),
      withTiming(5, { duration: 55 }),
      withTiming(0, { duration: 50 })
    );
  }, [shakeX]);

  // Hydrate persisted Sound & Haptics preference on mount.
  useEffect(() => {
    void hydrateSoundAndHaptics();
  }, []);

  // Stop voice and SFX immediately when leaving this screen.
  useFocusEffect(
    useCallback(() => {
      void hydrateSoundAndHaptics();
      return () => {
        stopAllAudio();
        stopSfx();
      };
    }, [stopAllAudio])
  );

  // Auto-play the short Hindi instruction once on Q1 in normal mode.
  useEffect(() => {
    if (isPractice || questionIndex !== 0 || introPlayedRef.current) {
      return;
    }
    introTimerRef.current = setTimeout(() => {
      introTimerRef.current = null;
      if (introPlayedRef.current) return;
      introPlayedRef.current = true;
      speakText(
        ARRANGE_INTRO_TEXT,
        'hi-IN',
        false,
        undefined,
        ARRANGE_INTRO_CLIP_ID
      );
    }, INTRO_AUTO_PLAY_DELAY_MS);
    return () => {
      if (introTimerRef.current !== null) {
        clearTimeout(introTimerRef.current);
        introTimerRef.current = null;
      }
    };
  }, [isPractice, questionIndex]);

  useEffect(() => {
    return () => {
      clearRightTimer();
      stopSpeaking();
      stopSfx();
    };
  }, [clearRightTimer]);

  const handleSelectBankTile = (bankIdx: number) => {
    if (isLocked) return;
    if (selectedIndices.includes(bankIdx)) return;

    if (introTimerRef.current !== null) {
      clearTimeout(introTimerRef.current);
      introTimerRef.current = null;
    }
    introPlayedRef.current = true;

    const word = bankTiles[bankIdx];
    setSelectedIndices((prev) => [...prev, bankIdx]);
    playTileIn();
    // Single-word voice clip (fallback to expo-speech rate 0.9; cancels previous sound immediately).
    speakText(word, 'en-IN', false, undefined, `word-${word}`, 0.9);
  };

  const handleRemovePlacedTile = (bankIdx: number) => {
    if (isLocked) return;
    setSelectedIndices((prev) => prev.filter((idx) => idx !== bankIdx));
    // Sending a placed tile back plays tile-out SFX only (no word speech).
    playTileOut();
  };

  const handleCheck = () => {
    if (!allTilesUsed || isLocked) return;

    const userOrder = selectedIndices.map((idx) => bankTiles[idx]).join(' ');
    const expectedOrder = currentItem.words.map((w) => w.toLowerCase()).join(' ');
    const isCorrect = userOrder === expectedOrder;

    if (isPractice) {
      // Practice only: never change the saved first-attempt score.
      // Remove from "Practise these again" only when answered correctly.
      if (isCorrect) {
        void removePracticeMistake(currentItem.id);
      }
    } else if (attempt === 1) {
      // Score counts the first attempt only.
      firstAttemptCorrectRef.current = isCorrect;
      void recordQuestionResult(currentItem.id, isCorrect, 1, false);
    } else {
      void recordQuestionResult(
        currentItem.id,
        firstAttemptCorrectRef.current ?? false,
        2,
        false
      );
    }

    stopAllAudio();

    if (isCorrect) {
      setPhase('correct');
      openFeedbackSheet();
      playRightSfx();
      // Wait briefly (~300 ms) so the chime peak fades before playing the full sentence.
      const itemForAudio = currentItem;
      rightVoiceTimerRef.current = setTimeout(() => {
        rightVoiceTimerRef.current = null;
        playFullSentence(itemForAudio, false);
      }, RIGHT_SENTENCE_DELAY_MS);
      return;
    }

    setPhase(attempt === 1 ? 'wrong_retry' : 'wrong_final');
    playWrongSfx();
    triggerShake();
    openFeedbackSheet();
  };

  const handleRetry = () => {
    stopAllAudio();
    hideFeedbackSheet();
    // Clear only the placed tiles back to the bank smoothly so they can re-arrange quickly.
    setSelectedIndices([]);
    setAttempt(2);
    setPhase('building');
  };

  const handleNext = async () => {
    stopAllAudio();
    hideFeedbackSheet();

    if (questionIndex + 1 < totalQuestions) {
      const nextIndex = questionIndex + 1;
      setQuestionIndex(nextIndex);
      setBankTiles(shuffleNotInOrder(activeItems[nextIndex].words));
      setSelectedIndices([]);
      setAttempt(1);
      setShowHindiHelp(false);
      firstAttemptCorrectRef.current = null;
      setPhase('building');
      return;
    }

    if (isPractice) {
      playSessionDoneSfx();
      const nextRoute = getNextPracticeRoute(lessonId, 'arrange', practiceQueue);
      router.replace((nextRoute ?? `/lesson/${lessonId}/done`) as never);
      return;
    }

    await markSectionCompleted(`${lessonId}:arrange`);
    setShowBreather(true);
  };

  const handleBack = () => {
    stopAllAudio();
    stopSfx();
    router.back();
  };

  if (showBreather) {
    return (
      <StepBreatherCard
        completedStep={2}
        nextLabelOverride={config.nextStepReady ? undefined : 'Steps 3–4 coming soon'}
        buttonLabelOverride={config.nextStepReady ? undefined : 'Back to Topics'}
        onContinue={() => {
          if (config.nextStepReady) {
            router.push(`/lesson/${config.id}/say` as never);
          } else {
            router.replace('/(tabs)/topics');
          }
        }}
      />
    );
  }

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: '#FAF9F6' }}>
      {/* Header: back arrow, progress bar, Question X of 5 • Step 2 of 4 */}
      <View style={{ paddingHorizontal: 18, paddingTop: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <TouchableOpacity
            onPress={handleBack}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={{
              width: 34,
              height: 34,
              alignItems: 'flex-start',
              justifyContent: 'center',
            }}
          >
            <BackArrowIcon />
          </TouchableOpacity>

          <View
            style={{
              flex: 1,
              height: 7,
              borderRadius: 999,
              backgroundColor: '#E6E7EB',
              overflow: 'hidden',
            }}
          >
            <View
              style={{
                width: `${Math.round(progressFraction * 100)}%`,
                height: '100%',
                borderRadius: 999,
                backgroundColor: '#4F46E5',
              }}
            />
          </View>

          <Text
            style={{
              minWidth: 32,
              textAlign: 'right',
              fontFamily: 'Inter_600SemiBold',
              fontSize: 14,
              lineHeight: 18,
              color: '#5C626E',
            }}
          >
            {questionIndex + 1}/{totalQuestions}
          </Text>
        </View>

        <Text
          style={{
            marginTop: 5,
            textAlign: 'center',
            fontFamily: 'Inter_500Medium',
            fontSize: 13.5,
            lineHeight: 18,
            color: '#6B7280',
          }}
        >
          {isPractice
            ? `Practice ${questionIndex + 1} of ${totalQuestions} • Review mistakes`
            : `Question ${questionIndex + 1} of ${totalQuestions} • Step 2 of 4`}
        </Text>
      </View>

      {/* Main question area */}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: 22,
          paddingTop: 14,
          paddingBottom: 16,
          justifyContent: 'center',
        }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Single color-coded sentence-type badge */}
        <View style={{ alignItems: 'center' }}>
          <View
            style={{
              backgroundColor: badge.bg,
              borderRadius: 999,
              paddingHorizontal: 16,
              paddingVertical: 6,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Text
              style={{
                fontFamily: 'Inter_700Bold',
                fontSize: 12,
                letterSpacing: 0.6,
                lineHeight: 16,
                color: badge.textColor,
                includeFontPadding: false,
                textAlignVertical: 'center',
              }}
            >
              {badge.tag}
            </Text>
            <Text
              style={{
                fontFamily: 'NotoSansDevanagari_500Medium',
                fontSize: 13,
                lineHeight: 18,
                color: badge.textColor,
                includeFontPadding: false,
                textAlignVertical: 'center',
              }}
            >
              • {currentItem.labelHi}
            </Text>
          </View>

          {!isPractice && questionIndex === 0 ? (
            <Text
              style={{
                marginTop: 8,
                fontFamily: 'NotoSansDevanagari_500Medium',
                fontSize: 14,
                lineHeight: 20,
                color: '#5C626E',
                textAlign: 'center',
              }}
            >
              {ARRANGE_INTRO_TEXT}
            </Text>
          ) : null}
        </View>

        {/* Flat cartoon illustration */}
        <View style={{ alignItems: 'center', marginTop: 16, marginBottom: 10 }}>
          <Image
            source={currentItem.image}
            style={{ width: 158, height: 158 }}
            contentFit="contain"
            cachePolicy="memory-disk"
            priority="high"
            transition={0}
            accessibilityLabel={currentItem.imageLabel}
          />
        </View>

        {/* Easy-to-tap Hindi help toggle */}
        <View style={{ alignItems: 'center', marginBottom: 16 }}>
          <TouchableOpacity
            onPress={() => setShowHindiHelp((prev) => !prev)}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={showHindiHelp ? 'Hide Hindi help' : 'Show Hindi help'}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              paddingHorizontal: 14,
              paddingVertical: 7,
              borderRadius: 999,
              backgroundColor: showHindiHelp ? '#EEF2FF' : '#FFFFFF',
              borderWidth: 1,
              borderColor: showHindiHelp ? '#C7D2FE' : '#E5E7EB',
            }}
          >
            <HintBulbIcon active={showHindiHelp} />
            <Text
              style={{
                fontFamily: 'Inter_500Medium',
                fontSize: 13,
                lineHeight: 17,
                color: showHindiHelp ? '#3730A3' : '#5C626E',
                includeFontPadding: false,
              }}
            >
              {showHindiHelp ? 'Hide Hindi help' : 'Show Hindi help'}
            </Text>
          </TouchableOpacity>

          {showHindiHelp ? (
            <Text
              style={{
                marginTop: 8,
                fontFamily: 'NotoSansDevanagari_500Medium',
                fontSize: 15,
                lineHeight: 22,
                color: '#3730A3',
                textAlign: 'center',
              }}
            >
              {currentItem.hindiMeaning}
            </Text>
          ) : null}
        </View>

        {/* Dashed answer drop zone (wraps cleanly to 2 lines for 5-tile negative sentence) */}
        <Reanimated.View
          style={[
            {
              minHeight: 74,
              borderRadius: 14,
              borderWidth: 1.5,
              borderStyle: 'dashed',
              borderColor:
                phase === 'correct'
                  ? '#10B981'
                  : isWrong
                    ? '#FCA5A5'
                    : '#CBD5E1',
              backgroundColor: '#FFFFFF',
              paddingHorizontal: 12,
              paddingVertical: 12,
              flexDirection: 'row',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            },
            answerShakeStyle,
          ]}
        >
          {selectedIndices.map((bankIdx, positionIdx) => {
            const word = bankTiles[bankIdx];
            const isExactPos =
              word.toLowerCase() === currentItem.words[positionIdx]?.toLowerCase();

            let tileBg = '#FFFFFF';
            let tileBorder = '#D1D5DB';
            let tileText = '#181A1F';

            if (phase === 'correct') {
              tileBg = '#ECFDF5';
              tileBorder = '#10B981';
              tileText = '#047857';
            } else if (isWrong) {
              if (isExactPos) {
                tileBg = '#ECFDF5';
                tileBorder = '#10B981';
                tileText = '#047857';
              } else {
                tileBg = '#FEF2F2';
                tileBorder = '#EF4444';
                tileText = '#B91C1C';
              }
            }

            return (
              <Reanimated.View key={`placed-${questionIndex}-${bankIdx}`} layout={TILE_LAYOUT_SPRING}>
                <TouchableOpacity
                  onPress={() => handleRemovePlacedTile(bankIdx)}
                  disabled={isLocked}
                  activeOpacity={0.82}
                  accessibilityRole="button"
                  accessibilityLabel={`${word}. Tap to remove`}
                  style={{
                    minWidth: 46,
                    height: 46,
                    paddingHorizontal: 15,
                    borderRadius: 12,
                    backgroundColor: tileBg,
                    borderWidth: 1.5,
                    borderColor: tileBorder,
                    alignItems: 'center',
                    justifyContent: 'center',
                    shadowColor: '#181A1F',
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.06,
                    shadowRadius: 4,
                    elevation: 2,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'Outfit_700Bold',
                      fontSize: 19,
                      lineHeight: 24,
                      color: tileText,
                      includeFontPadding: false,
                      textAlignVertical: 'center',
                    }}
                  >
                    {word}
                  </Text>
                </TouchableOpacity>
              </Reanimated.View>
            );
          })}
        </Reanimated.View>

        {/* Shuffled lowercase word bank with steady grey placeholders */}
        <View
          style={{
            marginTop: 18,
            flexDirection: 'row',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: 10,
          }}
        >
          {bankTiles.map((word, bankIdx) => {
            const used = selectedIndices.includes(bankIdx);
            if (used) {
              return (
                <View
                  key={`slot-${questionIndex}-${bankIdx}`}
                  style={{
                    minWidth: 46,
                    height: 46,
                    paddingHorizontal: 15,
                    borderRadius: 12,
                    backgroundColor: '#E5E7EB',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'Outfit_700Bold',
                      fontSize: 19,
                      lineHeight: 24,
                      opacity: 0,
                      includeFontPadding: false,
                    }}
                  >
                    {word}
                  </Text>
                </View>
              );
            }

            return (
              <Reanimated.View key={`bank-${questionIndex}-${bankIdx}`} layout={TILE_LAYOUT_SPRING}>
                <TouchableOpacity
                  onPress={() => handleSelectBankTile(bankIdx)}
                  disabled={isLocked}
                  activeOpacity={0.82}
                  accessibilityRole="button"
                  accessibilityLabel={`${word}. Tap to place`}
                  style={{
                    minWidth: 46,
                    height: 46,
                    paddingHorizontal: 15,
                    borderRadius: 12,
                    backgroundColor: '#FFFFFF',
                    borderWidth: 1,
                    borderColor: '#D1D5DB',
                    alignItems: 'center',
                    justifyContent: 'center',
                    shadowColor: '#181A1F',
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.06,
                    shadowRadius: 4,
                    elevation: 2,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'Outfit_700Bold',
                      fontSize: 19,
                      lineHeight: 24,
                      color: '#181A1F',
                      includeFontPadding: false,
                      textAlignVertical: 'center',
                    }}
                  >
                    {word}
                  </Text>
                </TouchableOpacity>
              </Reanimated.View>
            );
          })}
        </View>
      </ScrollView>

      {/* Bottom Check CTA (while building) */}
      {phase === 'building' ? (
        <SafeAreaView edges={['bottom']} style={{ paddingHorizontal: 22, paddingTop: 6, paddingBottom: 18 }}>
          <TouchableOpacity
            onPress={handleCheck}
            disabled={!allTilesUsed}
            activeOpacity={0.88}
            accessibilityRole="button"
            accessibilityLabel="Check"
            accessibilityState={{ disabled: !allTilesUsed }}
            style={{
              width: '100%',
              alignSelf: 'stretch',
              height: 56,
              borderRadius: 16,
              backgroundColor: allTilesUsed ? '#4F46E5' : '#E5E7EB',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: 20,
              shadowColor: '#4F46E5',
              shadowOffset: { width: 0, height: 10 },
              shadowOpacity: allTilesUsed ? 0.28 : 0,
              shadowRadius: 18,
              elevation: allTilesUsed ? 8 : 0,
            }}
          >
            <Text
              style={{
                fontFamily: 'Inter_600SemiBold',
                color: allTilesUsed ? '#FFFFFF' : '#9CA3AF',
                fontSize: 18,
                lineHeight: 22,
                includeFontPadding: false,
                textAlignVertical: 'center',
              }}
            >
              Check
            </Text>
          </TouchableOpacity>
        </SafeAreaView>
      ) : null}

      {/* Soft-emerald slide-up Right-answer feedback sheet */}
      {phase === 'correct' ? (
        <Reanimated.View
          style={[
            {
              backgroundColor: '#ECFDF5',
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              borderTopWidth: 1.5,
              borderColor: '#6EE7B7',
              paddingHorizontal: 22,
              paddingTop: 18,
              shadowColor: '#047857',
              shadowOffset: { width: 0, height: -4 },
              shadowOpacity: 0.08,
              shadowRadius: 12,
              elevation: 8,
            },
            sheetAnimatedStyle,
          ]}
        >
          <SafeAreaView edges={['bottom']} style={{ paddingBottom: 18 }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                  <CheckIcon color="#047857" />
                  <Text
                    style={{
                      fontFamily: 'Outfit_700Bold',
                      fontSize: 21,
                      lineHeight: 26,
                      color: '#047857',
                    }}
                  >
                    {successTitle}
                  </Text>
                </View>

                <Text
                  style={{
                    marginTop: 6,
                    fontFamily: 'Outfit_700Bold',
                    fontSize: 18,
                    lineHeight: 24,
                    color: '#181A1F',
                  }}
                >
                  {currentItem.correctSentence}
                </Text>
                <Text
                  style={{
                    marginTop: 2,
                    fontFamily: 'NotoSansDevanagari_500Medium',
                    fontSize: 14.5,
                    lineHeight: 21,
                    color: '#065F46',
                  }}
                >
                  {currentItem.hindiMeaning}
                </Text>
              </View>

              <View style={{ alignItems: 'flex-end', gap: 8 }}>
                <FeedbackSpeakerButton
                  active={playbackMode === 'normal'}
                  onPress={() => handleToggleSpeaker(false)}
                  tone="success"
                  accessibilityLabel={`Replay: ${currentItem.correctSentence}`}
                />
                <TouchableOpacity
                  onPress={() => handleToggleSpeaker(true)}
                  activeOpacity={0.82}
                  accessibilityRole="button"
                  accessibilityLabel="Play slowly at 0.75x"
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 5,
                    paddingHorizontal: 10,
                    height: 28,
                    borderRadius: 999,
                    backgroundColor: playbackMode === 'slow' ? '#6EE7B7' : '#D1FAE5',
                  }}
                >
                  {playbackMode === 'slow' ? (
                    <SoundBars color="#047857" height={11} barWidth={2} gap={2} />
                  ) : null}
                  <Text
                    style={{
                      fontFamily: 'Inter_600SemiBold',
                      fontSize: 12,
                      lineHeight: 16,
                      color: '#047857',
                      includeFontPadding: false,
                    }}
                  >
                    Slow 0.75x
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <TouchableOpacity
              onPress={() => void handleNext()}
              activeOpacity={0.88}
              accessibilityRole="button"
              accessibilityLabel="Next"
              style={{
                marginTop: 16,
                width: '100%',
                alignSelf: 'stretch',
                height: 54,
                borderRadius: 16,
                backgroundColor: '#4F46E5',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                paddingHorizontal: 20,
                shadowColor: '#4F46E5',
                shadowOffset: { width: 0, height: 8 },
                shadowOpacity: 0.25,
                shadowRadius: 14,
                elevation: 6,
              }}
            >
              <Text
                style={{
                  fontFamily: 'Inter_600SemiBold',
                  color: '#FFFFFF',
                  fontSize: 17.5,
                  lineHeight: 22,
                  includeFontPadding: false,
                  textAlignVertical: 'center',
                }}
              >
                Next
              </Text>
              <NextArrowIcon />
            </TouchableOpacity>
          </SafeAreaView>
        </Reanimated.View>
      ) : null}

      {/* Friendly soft-coral slide-up Wrong-answer feedback sheet */}
      {isWrong ? (
        <Reanimated.View
          style={[
            {
              backgroundColor: '#FEF2F2',
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              borderTopWidth: 1.5,
              borderColor: '#FCA5A5',
              paddingHorizontal: 22,
              paddingTop: 18,
              shadowColor: '#B91C1C',
              shadowOffset: { width: 0, height: -4 },
              shadowOpacity: 0.08,
              shadowRadius: 12,
              elevation: 8,
            },
            sheetAnimatedStyle,
          ]}
        >
          <SafeAreaView edges={['bottom']} style={{ paddingBottom: 18 }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontFamily: 'Outfit_700Bold',
                    fontSize: 19.5,
                    lineHeight: 25,
                    color: '#B91C1C',
                  }}
                >
                  {phase === 'wrong_retry'
                    ? 'Not quite — try again!'
                    : 'Almost! Check the word order.'}
                </Text>

                <Text
                  style={{
                    marginTop: 6,
                    fontFamily: 'Outfit_700Bold',
                    fontSize: 18,
                    lineHeight: 24,
                    color: '#181A1F',
                  }}
                >
                  {currentItem.correctSentence}
                </Text>
                <Text
                  style={{
                    marginTop: 2,
                    fontFamily: 'NotoSansDevanagari_500Medium',
                    fontSize: 14.5,
                    lineHeight: 21,
                    color: '#991B1B',
                  }}
                >
                  {currentItem.hindiMeaning}
                </Text>
              </View>

              <FeedbackSpeakerButton
                active={playbackMode === 'normal'}
                onPress={() => handleToggleSpeaker(false)}
                tone="danger"
                accessibilityLabel={`Play correct sentence: ${currentItem.correctSentence}`}
              />
            </View>

            {phase === 'wrong_retry' ? (
              <TouchableOpacity
                onPress={handleRetry}
                activeOpacity={0.88}
                accessibilityRole="button"
                accessibilityLabel="Try again"
                style={{
                  marginTop: 16,
                  width: '100%',
                  alignSelf: 'stretch',
                  height: 54,
                  borderRadius: 16,
                  backgroundColor: '#EF4444',
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingHorizontal: 20,
                  shadowColor: '#EF4444',
                  shadowOffset: { width: 0, height: 8 },
                  shadowOpacity: 0.22,
                  shadowRadius: 14,
                  elevation: 6,
                }}
              >
                <Text
                  style={{
                    fontFamily: 'Inter_600SemiBold',
                    color: '#FFFFFF',
                    fontSize: 17.5,
                    lineHeight: 22,
                    includeFontPadding: false,
                    textAlignVertical: 'center',
                  }}
                >
                  Try again
                </Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                onPress={() => void handleNext()}
                activeOpacity={0.88}
                accessibilityRole="button"
                accessibilityLabel="Next"
                style={{
                  marginTop: 16,
                  width: '100%',
                  alignSelf: 'stretch',
                  height: 54,
                  borderRadius: 16,
                  backgroundColor: '#4F46E5',
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  paddingHorizontal: 20,
                  shadowColor: '#4F46E5',
                  shadowOffset: { width: 0, height: 8 },
                  shadowOpacity: 0.25,
                  shadowRadius: 14,
                  elevation: 6,
                }}
              >
                <Text
                  style={{
                    fontFamily: 'Inter_600SemiBold',
                    color: '#FFFFFF',
                    fontSize: 17.5,
                    lineHeight: 22,
                    includeFontPadding: false,
                    textAlignVertical: 'center',
                  }}
                >
                  Next
                </Text>
                <NextArrowIcon />
              </TouchableOpacity>
            )}
          </SafeAreaView>
        </Reanimated.View>
      ) : null}
    </SafeAreaView>
  );
}
