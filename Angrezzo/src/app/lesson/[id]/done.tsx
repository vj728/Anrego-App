import { Image } from 'expo-image';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { PlayCircleButton } from '../../../components/audio-controls';
import {
  DAY01_REVIEW_ITEMS,
  DAY01_TOTAL_QUESTIONS,
  getNextPracticeRoute,
  type ReviewItem,
  sortQueueByStep,
} from '../../../data/day01-review';
import {
  hydrateSoundAndHaptics,
  playSessionDoneSfx,
  stopSfx,
} from '../../../speech/feedback';
import { speakText, stopSpeaking } from '../../../speech/tts';
import { loadProgress, saveLessonScore } from '../../../storage/progress';

const CELEBRATION_IMAGE = require('../../../../assets/images/wel-screen-img-6.webp');

function CheckBadgeIcon() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Path
        d="M5 13L9.5 17.5L19 7"
        stroke="#047857"
        strokeWidth={2.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export default function DoneScreen() {
  const router = useRouter();
  const { id, celebrate } = useLocalSearchParams<{ id?: string; celebrate?: string }>();
  const lessonId = typeof id === 'string' && id.length > 0 ? id : 'day-01-this-is';

  const [firstTryCorrect, setFirstTryCorrect] = useState(0);
  const [totalQuestions, setTotalQuestions] = useState(DAY01_TOTAL_QUESTIONS);
  const [mistakes, setMistakes] = useState<ReviewItem[]>([]);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  const celebratedRef = useRef(false);

  const refreshResults = useCallback(async () => {
    const progress = await loadProgress();

    // Compute real first-attempt count across Day 1's 17 questions.
    let computedCorrect = 0;
    let answeredCount = 0;
    const mistakeSet = new Set(progress.mistakeIds);

    for (const item of DAY01_REVIEW_ITEMS) {
      const rec = progress.questionResults[item.id];
      if (rec) {
        answeredCount += 1;
        if (rec.firstAttemptCorrect && !rec.skipped) {
          computedCorrect += 1;
        }
      }
    }

    const saved = progress.lessonScores?.[lessonId];
    // Prefer computed real score when Day 1 results exist, and persist it so it survives app restarts.
    // Never lower/overwrite a saved score if only practice removals changed mistakeIds.
    let finalCorrect = computedCorrect;
    const finalTotal = DAY01_TOTAL_QUESTIONS;

    if (saved && answeredCount === 0) {
      finalCorrect = saved.firstTryCorrect;
    } else if (
      !saved ||
      saved.firstTryCorrect !== computedCorrect ||
      saved.total !== finalTotal
    ) {
      await saveLessonScore(lessonId, computedCorrect, finalTotal);
    }

    const remainingMistakes = DAY01_REVIEW_ITEMS.filter((item) => mistakeSet.has(item.id));

    setFirstTryCorrect(finalCorrect);
    setTotalQuestions(finalTotal);
    setMistakes(remainingMistakes);
    setLoaded(true);
  }, [lessonId]);

  useFocusEffect(
    useCallback(() => {
      void hydrateSoundAndHaptics();
      void refreshResults();

      if (celebrate === '1' && !celebratedRef.current) {
        celebratedRef.current = true;
        playSessionDoneSfx();
      }

      return () => {
        stopSpeaking();
        stopSfx();
        setPlayingId(null);
      };
    }, [celebrate, refreshResults])
  );

  useEffect(() => {
    return () => {
      stopSpeaking();
      stopSfx();
    };
  }, []);

  const handleTogglePlay = (item: ReviewItem) => {
    if (playingId === item.id) {
      stopSpeaking();
      setPlayingId(null);
      return;
    }
    setPlayingId(item.id);
    speakText(
      item.sentence,
      'en-IN',
      false,
      () => {
        setPlayingId((prev) => (prev === item.id ? null : prev));
      },
      item.clipId
    );
  };

  const handleRetryMistakes = () => {
    stopSpeaking();
    stopSfx();
    setPlayingId(null);

    const orderedIds = sortQueueByStep(mistakes.map((item) => item.id));
    const nextRoute = getNextPracticeRoute(lessonId, null, orderedIds);
    if (nextRoute && !nextRoute.endsWith('/done')) {
      router.push(nextRoute as never);
    }
  };

  const handleBackToDay1 = () => {
    stopSpeaking();
    stopSfx();
    setPlayingId(null);
    router.replace('/(tabs)/topics' as never);
  };

  const hasMistakes = mistakes.length > 0;
  const allCorrect = loaded && !hasMistakes;

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: '#FAF9F6' }}>
      <View style={{ flex: 1, paddingHorizontal: 22 }}>
        {/* Celebration header */}
        <View style={{ alignItems: 'center', paddingTop: 18 }}>
          <Image
            source={CELEBRATION_IMAGE}
            style={{ width: 168, height: 140 }}
            contentFit="contain"
            priority="high"
            transition={0}
            accessibilityLabel="Celebrating kite mascot with confetti"
          />

          <Text
            style={{
              marginTop: 4,
              fontFamily: 'Outfit_700Bold',
              fontSize: 30,
              lineHeight: 36,
              color: '#181A1F',
              textAlign: 'center',
            }}
          >
            Day 1 complete! 🎉
          </Text>

          <Text
            style={{
              marginTop: 4,
              fontFamily: 'NotoSansDevanagari_500Medium',
              fontSize: 16,
              lineHeight: 24,
              color: '#5C626E',
              textAlign: 'center',
            }}
          >
            शाबाश! आज का अभ्यास पूरा हुआ!
          </Text>
        </View>

        {/* Score card */}
        <View
          style={{
            marginTop: 22,
            width: '100%',
            backgroundColor: '#FFFFFF',
            borderRadius: 16,
            borderWidth: 1,
            borderColor: '#E5E7EB',
            paddingVertical: 20,
            paddingHorizontal: 20,
            alignItems: 'center',
            shadowColor: '#181A1F',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.04,
            shadowRadius: 10,
            elevation: 2,
          }}
        >
          <Text
            style={{
              fontFamily: 'Outfit_700Bold',
              fontSize: 36,
              lineHeight: 42,
              color: '#181A1F',
            }}
          >
            {loaded ? `${firstTryCorrect} / ${totalQuestions}` : `— / ${totalQuestions}`}
          </Text>
          <Text
            style={{
              marginTop: 2,
              fontFamily: 'Inter_500Medium',
              fontSize: 15,
              lineHeight: 20,
              color: '#6B7280',
            }}
          >
            correct on first try
          </Text>

          {allCorrect ? (
            <View
              style={{
                marginTop: 12,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                paddingHorizontal: 14,
                paddingVertical: 6,
                borderRadius: 999,
                backgroundColor: '#ECFDF5',
                borderWidth: 1,
                borderColor: '#A7F3D0',
              }}
            >
              <CheckBadgeIcon />
              <Text
                style={{
                  fontFamily: 'Inter_700Bold',
                  fontSize: 14,
                  lineHeight: 18,
                  color: '#047857',
                }}
              >
                All correct!
              </Text>
            </View>
          ) : null}
        </View>

        {/* Scrollable "Practise these again" list (hidden when all correct) */}
        {hasMistakes ? (
          <View style={{ flex: 1, marginTop: 22 }}>
            <Text
              style={{
                fontFamily: 'Outfit_700Bold',
                fontSize: 18.5,
                lineHeight: 24,
                color: '#181A1F',
                marginBottom: 10,
              }}
            >
              Practise these again
            </Text>

            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={{ gap: 10, paddingBottom: 14 }}
              showsVerticalScrollIndicator={false}
            >
              {mistakes.map((item) => {
                const isPlaying = playingId === item.id;
                return (
                  <View
                    key={item.id}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      backgroundColor: '#FFFFFF',
                      borderRadius: 14,
                      borderWidth: 1,
                      borderColor: '#E5E7EB',
                      paddingLeft: 16,
                      paddingRight: 10,
                      paddingVertical: 10,
                      shadowColor: '#181A1F',
                      shadowOffset: { width: 0, height: 2 },
                      shadowOpacity: 0.03,
                      shadowRadius: 6,
                      elevation: 1,
                    }}
                  >
                    <Text
                      style={{
                        flex: 1,
                        fontFamily: 'Inter_500Medium',
                        fontSize: 16,
                        lineHeight: 22,
                        color: '#181A1F',
                      }}
                    >
                      {item.sentence}
                    </Text>

                    <PlayCircleButton
                      active={isPlaying}
                      onPress={() => handleTogglePlay(item)}
                      size={36}
                      accessibilityLabel={`Play: ${item.sentence}`}
                    />
                  </View>
                );
              })}
            </ScrollView>
          </View>
        ) : (
          <View style={{ flex: 1 }} />
        )}

        {/* Bottom action buttons */}
        <View style={{ paddingTop: 12, paddingBottom: 18 }}>
          {hasMistakes ? (
            <>
              <TouchableOpacity
                onPress={handleRetryMistakes}
                activeOpacity={0.88}
                accessibilityRole="button"
                accessibilityLabel="Retry mistakes"
                style={{
                  width: '100%',
                  alignSelf: 'stretch',
                  height: 54,
                  borderRadius: 16,
                  backgroundColor: '#4F46E5',
                  alignItems: 'center',
                  justifyContent: 'center',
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
                  }}
                >
                  Retry mistakes
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleBackToDay1}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel="Back to Day 1"
                style={{
                  marginTop: 14,
                  paddingVertical: 8,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text
                  style={{
                    fontFamily: 'Inter_600SemiBold',
                    fontSize: 16.5,
                    lineHeight: 22,
                    color: '#4F46E5',
                  }}
                >
                  Back to Day 1
                </Text>
              </TouchableOpacity>
            </>
          ) : (
            <TouchableOpacity
              onPress={handleBackToDay1}
              activeOpacity={0.88}
              accessibilityRole="button"
              accessibilityLabel="Back to Day 1"
              style={{
                width: '100%',
                alignSelf: 'stretch',
                height: 54,
                borderRadius: 16,
                backgroundColor: '#4F46E5',
                alignItems: 'center',
                justifyContent: 'center',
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
                }}
              >
                Back to Day 1
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}
