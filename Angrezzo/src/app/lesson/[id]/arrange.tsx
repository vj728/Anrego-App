import { Image } from 'expo-image';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Platform,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { FeedbackSpeakerButton } from '../../../components/audio-controls';
import { speakText, stopSpeaking } from '../../../speech/tts';
import { markSectionCompleted, recordQuestionResult } from '../../../storage/progress';

const DOG_PUPPY = require('../../../../assets/images/lesson/dog-puppy.webp');
const BOOK_IMG = require('../../../../assets/images/lesson/book.webp');
const CAT_IMG = require('../../../../assets/images/lesson/cat.webp');
const PEN_IMG = require('../../../../assets/images/lesson/pen.webp');

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

interface ArrangeItem {
  id: string;
  image: number;
  imageLabel: string;
  labelHi: string;
  correctSentence: string;
  words: readonly string[];
  clipId: string;
}

const ARRANGE_ITEMS: readonly ArrangeItem[] = [
  {
    id: 'd1-arr-1',
    image: DOG_PUPPY,
    imageLabel: 'Friendly golden puppy',
    labelHi: 'हाँ वाला वाक्य',
    correctSentence: 'This is a dog.',
    words: ['this', 'is', 'a', 'dog'],
    clipId: 'day-01-form-pos',
  },
  {
    id: 'd1-arr-2',
    image: BOOK_IMG,
    imageLabel: 'Closed blue hardcover book',
    labelHi: 'हाँ वाला वाक्य',
    correctSentence: 'This is a book.',
    words: ['this', 'is', 'a', 'book'],
    clipId: 'day-01-ex-book',
  },
  {
    id: 'd1-arr-3',
    image: DOG_PUPPY,
    imageLabel: 'Friendly golden puppy',
    labelHi: 'ना वाला वाक्य',
    correctSentence: 'This is not a cat.',
    words: ['this', 'is', 'not', 'a', 'cat'],
    clipId: 'day-01-form-neg',
  },
  {
    id: 'd1-arr-4',
    image: CAT_IMG,
    imageLabel: 'Cute grey tabby kitten',
    labelHi: 'सवाल',
    correctSentence: 'Is this a cat?',
    words: ['is', 'this', 'a', 'cat'],
    clipId: 'day-01-q-cat',
  },
  {
    id: 'd1-arr-5',
    image: PEN_IMG,
    imageLabel: 'Blue ballpoint pen',
    labelHi: 'सवाल',
    correctSentence: 'Is this a pen?',
    words: ['is', 'this', 'a', 'pen'],
    clipId: 'day-01-q-pen',
  },
];

type RoundPhase = 'building' | 'correct' | 'wrong_retry' | 'wrong_final';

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

  // Deterministic fallback guaranteed not to equal target (length >= 2).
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
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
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

function CrossIcon({ color = '#B91C1C' }: { color?: string }) {
  return (
    <Svg width={19} height={19} viewBox="0 0 24 24" fill="none">
      <Path
        d="M6 6L18 18M18 6L6 18"
        stroke={color}
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export default function ArrangeScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const lessonId = typeof id === 'string' && id.length > 0 ? id : 'day-01-this-is';

  const totalQuestions = ARRANGE_ITEMS.length;
  const [questionIndex, setQuestionIndex] = useState(0);
  const [bankTiles, setBankTiles] = useState<string[]>(() =>
    shuffleNotInOrder(ARRANGE_ITEMS[0].words)
  );
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [phase, setPhase] = useState<RoundPhase>('building');
  const [attempt, setAttempt] = useState<1 | 2>(1);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);

  const firstAttemptCorrectRef = useRef<boolean | null>(null);
  const feedbackAnim = useRef(new Animated.Value(0)).current;
  const shakeAnim = useRef(new Animated.Value(0)).current;

  const currentItem = ARRANGE_ITEMS[questionIndex];
  const allTilesUsed = selectedIndices.length === bankTiles.length;
  const isLocked = phase !== 'building';
  const progressFraction = (questionIndex + 1) / totalQuestions;

  const stopAudio = useCallback(() => {
    stopSpeaking();
    setIsAudioPlaying(false);
  }, []);

  const playSentence = useCallback(
    (item: ArrangeItem) => {
      setIsAudioPlaying(true);
      speakText(
        item.correctSentence,
        'en-IN',
        false,
        () => {
          setIsAudioPlaying(false);
        },
        item.clipId
      );
    },
    []
  );

  const handleToggleSpeaker = useCallback(() => {
    if (isAudioPlaying) {
      stopAudio();
      return;
    }
    playSentence(currentItem);
  }, [currentItem, isAudioPlaying, playSentence, stopAudio]);

  // Stop audio immediately when leaving this screen (back or moving forward).
  useFocusEffect(
    useCallback(() => {
      return () => {
        stopAudio();
      };
    }, [stopAudio])
  );

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const runCorrectPop = useCallback(() => {
    feedbackAnim.setValue(0.95);
    Animated.spring(feedbackAnim, {
      toValue: 1,
      friction: 6,
      tension: 110,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  }, [feedbackAnim]);

  const runWrongShake = useCallback(() => {
    feedbackAnim.setValue(1);
    shakeAnim.setValue(0);
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: -8, duration: 55, useNativeDriver: USE_NATIVE_DRIVER }),
      Animated.timing(shakeAnim, { toValue: 8, duration: 60, useNativeDriver: USE_NATIVE_DRIVER }),
      Animated.timing(shakeAnim, { toValue: -5, duration: 55, useNativeDriver: USE_NATIVE_DRIVER }),
      Animated.timing(shakeAnim, { toValue: 5, duration: 55, useNativeDriver: USE_NATIVE_DRIVER }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 50, useNativeDriver: USE_NATIVE_DRIVER }),
    ]).start();
  }, [feedbackAnim, shakeAnim]);

  const handleSelectBankTile = (bankIdx: number) => {
    if (isLocked) return;
    if (selectedIndices.includes(bankIdx)) return;
    const word = bankTiles[bankIdx];
    setSelectedIndices((prev) => [...prev, bankIdx]);
    // Pronounce the tapped word immediately (cancels any prior word so rapid taps never overlap).
    speakText(word, 'en-IN', false, undefined, `word-${word}`);
  };

  const handleRemovePlacedTile = (bankIdx: number) => {
    if (isLocked) return;
    setSelectedIndices((prev) => prev.filter((idx) => idx !== bankIdx));
  };

  const handleCheck = () => {
    if (!allTilesUsed || isLocked) return;

    const userOrder = selectedIndices.map((idx) => bankTiles[idx]).join(' ');
    const expectedOrder = currentItem.words.map((w) => w.toLowerCase()).join(' ');
    const isCorrect = userOrder === expectedOrder;

    // Score counts first attempt only.
    if (attempt === 1) {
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

    if (isCorrect) {
      setPhase('correct');
      runCorrectPop();
      playSentence(currentItem);
      return;
    }

    stopAudio();
    setPhase(attempt === 1 ? 'wrong_retry' : 'wrong_final');
    runWrongShake();
  };

  const handleRetry = () => {
    stopAudio();
    setSelectedIndices([]);
    setAttempt(2);
    setPhase('building');
  };

  const handleNext = async () => {
    stopAudio();
    if (questionIndex + 1 < totalQuestions) {
      const nextIndex = questionIndex + 1;
      setQuestionIndex(nextIndex);
      setBankTiles(shuffleNotInOrder(ARRANGE_ITEMS[nextIndex].words));
      setSelectedIndices([]);
      setAttempt(1);
      firstAttemptCorrectRef.current = null;
      setPhase('building');
      return;
    }

    await markSectionCompleted(`${lessonId}:arrange`);
    router.push('/mic-test');
  };

  const handleBack = () => {
    stopAudio();
    router.back();
  };

  const isWrong = phase === 'wrong_retry' || phase === 'wrong_final';

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: '#FAF9F6' }}>
      {/* Top row: back arrow, thin progress bar, 1/5 to 5/5 */}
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
            marginTop: 6,
            textAlign: 'center',
            fontFamily: 'Inter_500Medium',
            fontSize: 13.5,
            lineHeight: 18,
            color: '#6B7280',
          }}
        >
          Step 2 of 4 • Arrange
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
        {/* Indigo sentence-type pill */}
        <View style={{ alignItems: 'center' }}>
          <View
            style={{
              backgroundColor: '#3730A3',
              borderRadius: 999,
              paddingHorizontal: 18,
              paddingVertical: 6,
            }}
          >
            <Text
              style={{
                fontFamily: 'NotoSansDevanagari_500Medium',
                fontSize: 14,
                lineHeight: 20,
                color: '#FFFFFF',
                includeFontPadding: false,
                textAlignVertical: 'center',
              }}
            >
              {currentItem.labelHi}
            </Text>
          </View>
        </View>

        {/* Standalone cartoon illustration */}
        <View style={{ alignItems: 'center', marginTop: 22, marginBottom: 24 }}>
          <Image
            source={currentItem.image}
            style={{ width: 176, height: 176 }}
            contentFit="contain"
            cachePolicy="memory-disk"
            priority="high"
            transition={0}
            accessibilityLabel={currentItem.imageLabel}
          />
        </View>

        {/* Dashed answer drop zone (wraps cleanly to 2 lines for the 5-tile negative sentence) */}
        <Animated.View
          style={{
            minHeight: 74,
            borderRadius: 14,
            borderWidth: 1.5,
            borderStyle: 'dashed',
            borderColor: '#CBD5E1',
            backgroundColor: '#FFFFFF',
            paddingHorizontal: 12,
            paddingVertical: 12,
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            transform: [{ translateX: shakeAnim }],
          }}
        >
          {selectedIndices.map((bankIdx) => {
            const word = bankTiles[bankIdx];
            return (
              <TouchableOpacity
                key={`placed-${bankIdx}`}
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
            );
          })}
        </Animated.View>

        {/* Shuffled lowercase tile bank with steady grey placeholders */}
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
                  {/* Invisible text preserves the exact slot width so the bank never shifts */}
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
              <TouchableOpacity
                key={`bank-${questionIndex}-${bankIdx}`}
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
            );
          })}
        </View>
      </ScrollView>

      {/* Bottom feedback panel + primary CTA */}
      <View style={{ paddingHorizontal: 22, paddingTop: 6, paddingBottom: 20 }}>
        {phase === 'correct' ? (
          <Animated.View
            style={{
              marginBottom: 14,
              borderRadius: 14,
              backgroundColor: '#ECFDF5',
              borderWidth: 1,
              borderColor: '#A7F3D0',
              paddingLeft: 14,
              paddingRight: 10,
              paddingVertical: 12,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              transform: [{ scale: feedbackAnim }],
            }}
          >
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
              <View style={{ marginTop: 1 }}>
                <CheckIcon color="#047857" />
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontFamily: 'Inter_600SemiBold',
                    fontSize: 16,
                    lineHeight: 21,
                    color: '#047857',
                  }}
                >
                  Correct!
                </Text>
                <Text
                  style={{
                    marginTop: 2,
                    fontFamily: 'Inter_500Medium',
                    fontSize: 14.5,
                    lineHeight: 20,
                    color: '#181A1F',
                  }}
                >
                  {currentItem.correctSentence}
                </Text>
              </View>
            </View>
            <FeedbackSpeakerButton
              active={isAudioPlaying}
              onPress={handleToggleSpeaker}
              tone="success"
              accessibilityLabel={`Replay: ${currentItem.correctSentence}`}
            />
          </Animated.View>
        ) : null}

        {isWrong ? (
          <Animated.View
            style={{
              marginBottom: 14,
              borderRadius: 14,
              backgroundColor: '#FEF2F2',
              borderWidth: 1,
              borderColor: '#FECACA',
              paddingLeft: 14,
              paddingRight: 10,
              paddingVertical: 12,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              transform: [{ translateX: shakeAnim }],
            }}
          >
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
              <View style={{ marginTop: 2 }}>
                <CrossIcon color="#B91C1C" />
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontFamily: 'Inter_600SemiBold',
                    fontSize: 16,
                    lineHeight: 21,
                    color: '#B91C1C',
                  }}
                >
                  Correct:
                </Text>
                <Text
                  style={{
                    marginTop: 2,
                    fontFamily: 'Inter_500Medium',
                    fontSize: 14.5,
                    lineHeight: 20,
                    color: '#181A1F',
                  }}
                >
                  {currentItem.correctSentence}
                </Text>
              </View>
            </View>
            <FeedbackSpeakerButton
              active={isAudioPlaying}
              onPress={handleToggleSpeaker}
              tone="danger"
              accessibilityLabel={`Play correct sentence: ${currentItem.correctSentence}`}
            />
          </Animated.View>
        ) : null}

        {phase === 'building' ? (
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
        ) : null}

        {phase === 'wrong_retry' ? (
          <TouchableOpacity
            onPress={handleRetry}
            activeOpacity={0.88}
            accessibilityRole="button"
            accessibilityLabel="Try again"
            style={{
              width: '100%',
              alignSelf: 'stretch',
              height: 56,
              borderRadius: 16,
              backgroundColor: '#4F46E5',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: 20,
              shadowColor: '#4F46E5',
              shadowOffset: { width: 0, height: 10 },
              shadowOpacity: 0.28,
              shadowRadius: 18,
              elevation: 8,
            }}
          >
            <Text
              style={{
                fontFamily: 'Inter_600SemiBold',
                color: '#FFFFFF',
                fontSize: 18,
                lineHeight: 22,
                includeFontPadding: false,
                textAlignVertical: 'center',
              }}
            >
              Try again
            </Text>
          </TouchableOpacity>
        ) : null}

        {phase === 'correct' || phase === 'wrong_final' ? (
          <TouchableOpacity
            onPress={() => void handleNext()}
            activeOpacity={0.88}
            accessibilityRole="button"
            accessibilityLabel="Next"
            style={{
              width: '100%',
              alignSelf: 'stretch',
              height: 56,
              borderRadius: 16,
              backgroundColor: '#4F46E5',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              paddingHorizontal: 20,
              shadowColor: '#4F46E5',
              shadowOffset: { width: 0, height: 10 },
              shadowOpacity: 0.28,
              shadowRadius: 18,
              elevation: 8,
            }}
          >
            <Text
              style={{
                fontFamily: 'Inter_600SemiBold',
                color: '#FFFFFF',
                fontSize: 18,
                lineHeight: 22,
                includeFontPadding: false,
                textAlignVertical: 'center',
              }}
            >
              Next
            </Text>
            <NextArrowIcon />
          </TouchableOpacity>
        ) : null}
      </View>
    </SafeAreaView>
  );
}
