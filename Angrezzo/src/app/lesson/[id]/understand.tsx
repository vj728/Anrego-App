import { Image } from 'expo-image';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  ScrollView,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { ListenButton, PlayCircleIndicator } from '../../../components/audio-controls';
import {
  type SpeechClip,
  speakSequence,
  speakText,
  stopSpeaking,
} from '../../../speech/tts';
import { markSectionCompleted } from '../../../storage/progress';

const BOY_READING = require('../../../../assets/images/lesson/boy-reading.webp');
const CAT_NEAR = require('../../../../assets/images/lesson/cat-near.webp');
const DOG_PUPPY = require('../../../../assets/images/lesson/dog-puppy.webp');
const HAND_BOOK = require('../../../../assets/images/lesson/hand-book.webp');
const HAND_PEN = require('../../../../assets/images/lesson/hand-pen.webp');
const HAND_CUP = require('../../../../assets/images/lesson/hand-cup.webp');

const TOTAL_PAGES = 5;
const AUTO_PLAY_DELAY_MS = 500;

const SCREEN_1_AUDIO: SpeechClip = {
  id: 'day-01-s1-intro',
  text: 'आज हम "This is" सीखेंगे। पास की एक चीज़ के बारे में बताना हो, तो "This" बोलिए।',
  locale: 'hi-IN',
};

const EX_INTRO_AUDIO: SpeechClip = {
  id: 'day-01-s1-ex-intro',
  text: 'अब कुछ उदाहरण सुनिए।',
  locale: 'hi-IN',
};

const NEG_AUDIO: SpeechClip = {
  id: 'day-01-form-neg',
  text: 'This is not a cat.',
  locale: 'en-IN',
};

const QUESTION_AUDIO: SpeechClip = {
  id: 'day-01-form-q',
  text: 'Is this a dog?',
  locale: 'en-IN',
};

const FORMS_INTRO_AUDIO: SpeechClip = {
  id: 'day-01-s1-forms-intro',
  text: 'एक ही वाक्य को हम तीन तरीके से बोल सकते हैं — हाँ, ना, और सवाल।',
  locale: 'hi-IN',
};

const EXAMPLE_CARDS = [
  { key: 'ex-book', clipId: 'day-01-ex-book', image: HAND_BOOK, text: 'This is a book.' },
  { key: 'ex-pen', clipId: 'day-01-ex-pen', image: HAND_PEN, text: 'This is a pen.' },
  { key: 'ex-cup', clipId: 'day-01-ex-cup', image: HAND_CUP, text: 'This is a cup.' },
] as const;

const THREE_FORM_CARDS = [
  {
    key: 'form-pos',
    clipId: 'day-01-form-pos',
    badge: 'हाँ • POSITIVE',
    badgeBg: '#D1FAE5',
    badgeColor: '#065F46',
    text: 'This is a dog.',
    highlight: 'pos' as const,
  },
  {
    key: 'form-neg',
    clipId: 'day-01-form-neg',
    badge: 'ना • NEGATIVE',
    badgeBg: '#FEE2E2',
    badgeColor: '#991B1B',
    text: 'This is not a cat.',
    highlight: 'neg' as const,
  },
  {
    key: 'form-q',
    clipId: 'day-01-form-q',
    badge: 'सवाल • QUESTION',
    badgeBg: '#FEF3C7',
    badgeColor: '#92400E',
    text: 'Is this a dog?',
    highlight: 'q' as const,
  },
] as const;

/**
 * Single audio state guarantees two rows or buttons can never animate at once.
 */
type ActiveAudio =
  | { source: 'screen1' }
  | { source: 'screen2-all'; activeRowKey: string }
  | { source: 'screen2-row'; activeRowKey: string }
  | { source: 'screen3-neg' }
  | { source: 'screen4-q' }
  | { source: 'screen5-all'; activeRowKey: string }
  | { source: 'screen5-row'; activeRowKey: string }
  | null;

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

export default function UnderstandScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const lessonId = typeof id === 'string' && id.length > 0 ? id : 'day-01-this-is';
  const windowDims = useWindowDimensions();

  const pagerRef = useRef<ScrollView>(null);
  const autoPlayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoPlayedPagesRef = useRef<Set<number>>(new Set());
  const programmaticTargetRef = useRef<number | null>(null);
  const isFocusedRef = useRef(true);

  const [pageWidth, setPageWidth] = useState(windowDims.width);
  const [activePage, setActivePage] = useState(0);
  const [activeAudio, setActiveAudio] = useState<ActiveAudio>(null);

  const clearAutoPlayTimer = useCallback(() => {
    if (autoPlayTimerRef.current !== null) {
      clearTimeout(autoPlayTimerRef.current);
      autoPlayTimerRef.current = null;
    }
  }, []);

  const stopAllAudio = useCallback(() => {
    clearAutoPlayTimer();
    stopSpeaking();
    setActiveAudio(null);
  }, [clearAutoPlayTimer]);

  const playScreen1 = useCallback(() => {
    clearAutoPlayTimer();
    autoPlayedPagesRef.current.add(0);
    setActiveAudio({ source: 'screen1' });
    speakText(
      SCREEN_1_AUDIO.text,
      SCREEN_1_AUDIO.locale,
      false,
      () => {
        setActiveAudio((prev) => (prev?.source === 'screen1' ? null : prev));
      },
      SCREEN_1_AUDIO.id
    );
  }, [clearAutoPlayTimer]);

  const playScreen2Sequence = useCallback(() => {
    clearAutoPlayTimer();
    autoPlayedPagesRef.current.add(1);
    const clips: SpeechClip[] = [
      EX_INTRO_AUDIO,
      ...EXAMPLE_CARDS.map((card) => ({
        id: card.clipId,
        text: card.text,
        locale: 'en-IN' as const,
      })),
    ];
    speakSequence(clips, {
      onItemStart: (index) => {
        if (index === 0) {
          setActiveAudio({ source: 'screen2-all', activeRowKey: '__intro__' });
          return;
        }
        const row = EXAMPLE_CARDS[index - 1];
        if (!row) return;
        setActiveAudio({ source: 'screen2-all', activeRowKey: row.key });
      },
      onComplete: () => {
        setActiveAudio((prev) => (prev?.source === 'screen2-all' ? null : prev));
      },
    });
  }, [clearAutoPlayTimer]);

  const playScreen3Neg = useCallback(() => {
    clearAutoPlayTimer();
    autoPlayedPagesRef.current.add(2);
    setActiveAudio({ source: 'screen3-neg' });
    speakText(
      NEG_AUDIO.text,
      NEG_AUDIO.locale,
      false,
      () => {
        setActiveAudio((prev) => (prev?.source === 'screen3-neg' ? null : prev));
      },
      NEG_AUDIO.id
    );
  }, [clearAutoPlayTimer]);

  const playScreen4Question = useCallback(() => {
    clearAutoPlayTimer();
    autoPlayedPagesRef.current.add(3);
    setActiveAudio({ source: 'screen4-q' });
    speakText(
      QUESTION_AUDIO.text,
      QUESTION_AUDIO.locale,
      false,
      () => {
        setActiveAudio((prev) => (prev?.source === 'screen4-q' ? null : prev));
      },
      QUESTION_AUDIO.id
    );
  }, [clearAutoPlayTimer]);

  const playScreen5Sequence = useCallback(() => {
    clearAutoPlayTimer();
    autoPlayedPagesRef.current.add(4);
    const clips: SpeechClip[] = [
      FORMS_INTRO_AUDIO,
      ...THREE_FORM_CARDS.map((card) => ({
        id: card.clipId,
        text: card.text,
        locale: 'en-IN' as const,
      })),
    ];
    speakSequence(clips, {
      onItemStart: (index) => {
        if (index === 0) {
          setActiveAudio({ source: 'screen5-all', activeRowKey: '__intro__' });
          return;
        }
        const row = THREE_FORM_CARDS[index - 1];
        if (!row) return;
        setActiveAudio({ source: 'screen5-all', activeRowKey: row.key });
      },
      onComplete: () => {
        setActiveAudio((prev) => (prev?.source === 'screen5-all' ? null : prev));
      },
    });
  }, [clearAutoPlayTimer]);

  // Stop audio immediately whenever the user leaves this screen.
  useFocusEffect(
    useCallback(() => {
      isFocusedRef.current = true;
      return () => {
        isFocusedRef.current = false;
        stopAllAudio();
      };
    }, [stopAllAudio])
  );

  // Auto-play each screen's audio ~0.5s after it appears, only once per screen visit.
  useEffect(() => {
    clearAutoPlayTimer();
    if (autoPlayedPagesRef.current.has(activePage)) {
      return;
    }

    autoPlayTimerRef.current = setTimeout(() => {
      autoPlayTimerRef.current = null;
      if (!isFocusedRef.current) return;
      if (autoPlayedPagesRef.current.has(activePage)) return;

      if (activePage === 0) {
        playScreen1();
      } else if (activePage === 1) {
        playScreen2Sequence();
      } else if (activePage === 2) {
        playScreen3Neg();
      } else if (activePage === 3) {
        playScreen4Question();
      } else if (activePage === 4) {
        playScreen5Sequence();
      }
    }, AUTO_PLAY_DELAY_MS);

    return () => {
      clearAutoPlayTimer();
    };
  }, [
    activePage,
    clearAutoPlayTimer,
    playScreen1,
    playScreen2Sequence,
    playScreen3Neg,
    playScreen4Question,
    playScreen5Sequence,
  ]);

  useEffect(() => {
    return () => {
      clearAutoPlayTimer();
      stopSpeaking();
    };
  }, [clearAutoPlayTimer]);

  const handleToggleScreen1 = useCallback(() => {
    if (activeAudio?.source === 'screen1') {
      stopAllAudio();
      return;
    }
    playScreen1();
  }, [activeAudio, playScreen1, stopAllAudio]);

  const handleToggleScreen2All = useCallback(() => {
    if (activeAudio?.source === 'screen2-all') {
      stopAllAudio();
      return;
    }
    playScreen2Sequence();
  }, [activeAudio, playScreen2Sequence, stopAllAudio]);

  const handleToggleScreen3Neg = useCallback(() => {
    if (activeAudio?.source === 'screen3-neg') {
      stopAllAudio();
      return;
    }
    playScreen3Neg();
  }, [activeAudio, playScreen3Neg, stopAllAudio]);

  const handleToggleScreen4Question = useCallback(() => {
    if (activeAudio?.source === 'screen4-q') {
      stopAllAudio();
      return;
    }
    playScreen4Question();
  }, [activeAudio, playScreen4Question, stopAllAudio]);

  const handleToggleExampleRow = useCallback(
    (card: (typeof EXAMPLE_CARDS)[number]) => {
      const isThisRowPlaying =
        (activeAudio?.source === 'screen2-row' || activeAudio?.source === 'screen2-all') &&
        activeAudio.activeRowKey === card.key;
      if (isThisRowPlaying) {
        stopAllAudio();
        return;
      }
      clearAutoPlayTimer();
      autoPlayedPagesRef.current.add(1);
      setActiveAudio({ source: 'screen2-row', activeRowKey: card.key });
      speakText(
        card.text,
        'en-IN',
        false,
        () => {
          setActiveAudio((prev) =>
            prev?.source === 'screen2-row' && prev.activeRowKey === card.key ? null : prev
          );
        },
        card.clipId
      );
    },
    [activeAudio, clearAutoPlayTimer, stopAllAudio]
  );

  const handleToggleFormRow = useCallback(
    (card: (typeof THREE_FORM_CARDS)[number]) => {
      const isThisRowPlaying =
        (activeAudio?.source === 'screen5-row' || activeAudio?.source === 'screen5-all') &&
        activeAudio.activeRowKey === card.key;
      if (isThisRowPlaying) {
        stopAllAudio();
        return;
      }
      clearAutoPlayTimer();
      autoPlayedPagesRef.current.add(4);
      setActiveAudio({ source: 'screen5-row', activeRowKey: card.key });
      speakText(
        card.text,
        'en-IN',
        false,
        () => {
          setActiveAudio((prev) =>
            prev?.source === 'screen5-row' && prev.activeRowKey === card.key ? null : prev
          );
        },
        card.clipId
      );
    },
    [activeAudio, clearAutoPlayTimer, stopAllAudio]
  );

  const goToPage = useCallback(
    (index: number) => {
      const clamped = Math.max(0, Math.min(TOTAL_PAGES - 1, index));
      if (clamped === activePage) return;
      stopAllAudio();
      programmaticTargetRef.current = clamped;
      setActivePage(clamped);
      pagerRef.current?.scrollTo({ x: clamped * pageWidth, animated: true });
    },
    [activePage, pageWidth, stopAllAudio]
  );

  const handleScrollBeginDrag = useCallback(() => {
    programmaticTargetRef.current = null;
  }, []);

  const handleScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (pageWidth <= 0) return;
      const offsetX = e.nativeEvent.contentOffset.x;

      if (programmaticTargetRef.current !== null) {
        const targetOffset = programmaticTargetRef.current * pageWidth;
        if (Math.abs(offsetX - targetOffset) < 2) {
          programmaticTargetRef.current = null;
        }
        return;
      }

      const nextIndex = Math.round(offsetX / pageWidth);
      if (nextIndex !== activePage && nextIndex >= 0 && nextIndex < TOTAL_PAGES) {
        stopAllAudio();
        setActivePage(nextIndex);
      }
    },
    [activePage, pageWidth, stopAllAudio]
  );

  const handleMomentumScrollEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      programmaticTargetRef.current = null;
      handleScroll(e);
    },
    [handleScroll]
  );

  const handlePrimaryPress = async () => {
    stopAllAudio();
    if (activePage < TOTAL_PAGES - 1) {
      goToPage(activePage + 1);
      return;
    }
    await markSectionCompleted(`${lessonId}:understand`);
    router.push(`/lesson/${lessonId}/arrange` as never);
  };

  const handleBack = () => {
    stopAllAudio();
    router.back();
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: '#FAF9F6' }}>
      {/* Top header */}
      <View style={{ paddingHorizontal: 18, paddingTop: 6 }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <TouchableOpacity
            onPress={handleBack}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={{
              width: 36,
              height: 36,
              alignItems: 'flex-start',
              justifyContent: 'center',
            }}
          >
            <BackArrowIcon />
          </TouchableOpacity>
          <Text
            style={{
              fontFamily: 'Inter_500Medium',
              fontSize: 15,
              lineHeight: 20,
              color: '#5C626E',
            }}
          >
            Step 1 of 4 • Understand
          </Text>
          <View style={{ width: 36 }} />
        </View>

        {/* 4-segment progress bar (Step 1 active) */}
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
          <View style={{ flex: 1, height: 6, borderRadius: 999, backgroundColor: '#4F46E5' }} />
          <View style={{ flex: 1, height: 6, borderRadius: 999, backgroundColor: '#E6E7EB' }} />
          <View style={{ flex: 1, height: 6, borderRadius: 999, backgroundColor: '#E6E7EB' }} />
          <View style={{ flex: 1, height: 6, borderRadius: 999, backgroundColor: '#E6E7EB' }} />
        </View>
      </View>

      {/* Swipeable 5-card pager: Intro -> Positive -> Negative -> Question -> Recap */}
      <View
        style={{ flex: 1 }}
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (w > 0 && Math.abs(w - pageWidth) > 1) {
            setPageWidth(w);
          }
        }}
      >
        <ScrollView
          ref={pagerRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onScrollBeginDrag={handleScrollBeginDrag}
          onScroll={handleScroll}
          onMomentumScrollEnd={handleMomentumScrollEnd}
          style={{ flex: 1 }}
        >
          {/* Card 1: Intro ("This") */}
          <View
            style={{
              width: pageWidth,
              flex: 1,
              paddingHorizontal: 22,
              justifyContent: 'center',
            }}
          >
            <View style={{ alignItems: 'center', marginBottom: 24 }}>
              <Image
                source={BOY_READING}
                style={{ width: 216, height: 216 }}
                contentFit="contain"
                cachePolicy="memory-disk"
                priority="high"
                transition={0}
                accessibilityLabel="Boy reading aloud from a book"
              />
            </View>

            <View
              style={{
                backgroundColor: '#FFFFFF',
                borderRadius: 18,
                borderWidth: 1,
                borderColor: '#ECEEF2',
                paddingHorizontal: 22,
                paddingVertical: 24,
                alignItems: 'center',
                shadowColor: '#181A1F',
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.06,
                shadowRadius: 12,
                elevation: 3,
              }}
            >
              <View
                style={{
                  backgroundColor: '#EEF2FF',
                  borderWidth: 1,
                  borderColor: '#C7D2FE',
                  borderRadius: 14,
                  paddingHorizontal: 22,
                  paddingVertical: 8,
                }}
              >
                <Text
                  style={{
                    fontFamily: 'Outfit_700Bold',
                    fontSize: 34,
                    lineHeight: 40,
                    letterSpacing: -0.5,
                    color: '#4338CA',
                  }}
                >
                  This
                </Text>
              </View>
              <Text
                style={{
                  marginTop: 14,
                  marginBottom: 20,
                  fontFamily: 'NotoSansDevanagari_500Medium',
                  fontSize: 16,
                  lineHeight: 26,
                  color: '#374151',
                  textAlign: 'center',
                }}
              >
                आज हम &ldquo;This is&rdquo; सीखेंगे। पास की एक चीज़ के बारे में बताना हो, तो This बोलिए।
              </Text>
              <ListenButton
                centered
                active={activeAudio?.source === 'screen1'}
                onPress={handleToggleScreen1}
              />
            </View>
          </View>

          {/* Card 2: Positive ("हाँ • This is a ___") */}
          <View
            style={{
              width: pageWidth,
              flex: 1,
              paddingHorizontal: 22,
              justifyContent: 'center',
            }}
          >
            <View style={{ alignItems: 'center', marginBottom: 12 }}>
              <View
                style={{
                  backgroundColor: '#D1FAE5',
                  borderRadius: 999,
                  paddingHorizontal: 14,
                  paddingVertical: 5,
                }}
              >
                <Text
                  style={{
                    fontFamily: 'Inter_600SemiBold',
                    fontSize: 12.5,
                    lineHeight: 16,
                    letterSpacing: 0.4,
                    color: '#065F46',
                  }}
                >
                  हाँ • POSITIVE
                </Text>
              </View>

              <Image
                source={CAT_NEAR}
                style={{ width: 168, height: 120, marginTop: 8 }}
                contentFit="contain"
                cachePolicy="memory-disk"
                priority="high"
                transition={0}
                accessibilityLabel="Hand pointing at a cat right next to it"
              />

              <Text
                style={{
                  marginTop: 4,
                  fontFamily: 'Outfit_700Bold',
                  fontSize: 19,
                  lineHeight: 25,
                  color: '#181A1F',
                }}
              >
                This is a + चीज़
              </Text>
              <Text
                style={{
                  marginTop: 2,
                  fontFamily: 'NotoSansDevanagari_500Medium',
                  fontSize: 14,
                  lineHeight: 21,
                  color: '#5C626E',
                }}
              >
                पास की चीज़ बताने के लिए उदाहरण सुनिए:
              </Text>
            </View>

            <View style={{ gap: 10 }}>
              {EXAMPLE_CARDS.map((card) => {
                const isSpeaking =
                  (activeAudio?.source === 'screen2-all' ||
                    activeAudio?.source === 'screen2-row') &&
                  activeAudio.activeRowKey === card.key;
                return (
                  <TouchableOpacity
                    key={card.key}
                    onPress={() => handleToggleExampleRow(card)}
                    activeOpacity={0.9}
                    accessibilityRole="button"
                    accessibilityLabel={`Listen: ${card.text}`}
                    accessibilityState={{ selected: isSpeaking }}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 14,
                      borderRadius: 14,
                      backgroundColor: isSpeaking ? '#ECFDF5' : '#FFFFFF',
                      borderWidth: 1.5,
                      borderColor: isSpeaking ? '#10B981' : '#E5E7EB',
                      paddingHorizontal: 14,
                      paddingVertical: 10,
                      shadowColor: isSpeaking ? '#10B981' : '#181A1F',
                      shadowOffset: { width: 0, height: isSpeaking ? 3 : 1 },
                      shadowOpacity: isSpeaking ? 0.12 : 0.04,
                      shadowRadius: 6,
                      elevation: isSpeaking ? 3 : 1,
                    }}
                  >
                    <Image
                      source={card.image}
                      style={{ width: 64, height: 48 }}
                      contentFit="contain"
                      cachePolicy="memory-disk"
                      priority="high"
                      transition={0}
                    />
                    <Text
                      style={{
                        flex: 1,
                        fontFamily: 'Outfit_700Bold',
                        fontSize: 19,
                        lineHeight: 24,
                        color: isSpeaking ? '#065F46' : '#181A1F',
                      }}
                    >
                      {card.text}
                    </Text>
                    <PlayCircleIndicator active={isSpeaking} size={34} />
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={{ alignItems: 'center', marginTop: 16 }}>
              <ListenButton
                centered
                active={activeAudio?.source === 'screen2-all'}
                onPress={handleToggleScreen2All}
              />
            </View>
          </View>

          {/* Card 3: Negative spotlight ("ना • This is not a ___") */}
          <View
            style={{
              width: pageWidth,
              flex: 1,
              paddingHorizontal: 22,
              justifyContent: 'center',
            }}
          >
            <View style={{ alignItems: 'center', marginBottom: 14 }}>
              <View
                style={{
                  backgroundColor: '#FEE2E2',
                  borderRadius: 999,
                  paddingHorizontal: 14,
                  paddingVertical: 5,
                }}
              >
                <Text
                  style={{
                    fontFamily: 'Inter_600SemiBold',
                    fontSize: 12.5,
                    lineHeight: 16,
                    letterSpacing: 0.4,
                    color: '#991B1B',
                  }}
                >
                  ना • NEGATIVE
                </Text>
              </View>
            </View>

            <View style={{ alignItems: 'center', marginBottom: 20 }}>
              <Image
                source={DOG_PUPPY}
                style={{ width: 192, height: 192 }}
                contentFit="contain"
                cachePolicy="memory-disk"
                priority="high"
                transition={0}
                accessibilityLabel="Friendly golden puppy — not a cat"
              />
            </View>

            <View
              style={{
                backgroundColor: '#FFFFFF',
                borderRadius: 18,
                borderWidth: 1.5,
                borderColor: '#FECACA',
                paddingHorizontal: 22,
                paddingVertical: 22,
                alignItems: 'center',
                shadowColor: '#181A1F',
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.05,
                shadowRadius: 12,
                elevation: 3,
              }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                }}
              >
                <Text
                  style={{
                    fontFamily: 'Outfit_700Bold',
                    fontSize: 27,
                    lineHeight: 34,
                    color: '#181A1F',
                  }}
                >
                  This is
                </Text>
                <View
                  style={{
                    backgroundColor: '#FEE2E2',
                    borderRadius: 10,
                    paddingHorizontal: 10,
                    paddingVertical: 2,
                    borderWidth: 1,
                    borderColor: '#FCA5A5',
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'Outfit_700Bold',
                      fontSize: 27,
                      lineHeight: 34,
                      color: '#B91C1C',
                    }}
                  >
                    not
                  </Text>
                </View>
                <Text
                  style={{
                    fontFamily: 'Outfit_700Bold',
                    fontSize: 27,
                    lineHeight: 34,
                    color: '#181A1F',
                  }}
                >
                  a cat.
                </Text>
              </View>

              <Text
                style={{
                  marginTop: 10,
                  fontFamily: 'Inter_600SemiBold',
                  fontSize: 13.5,
                  lineHeight: 19,
                  color: '#991B1B',
                  backgroundColor: '#FEF2F2',
                  borderRadius: 8,
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                }}
              >
                This is not a + चीज़
              </Text>

              <Text
                style={{
                  marginTop: 12,
                  marginBottom: 18,
                  fontFamily: 'NotoSansDevanagari_500Medium',
                  fontSize: 15.5,
                  lineHeight: 25,
                  color: '#374151',
                  textAlign: 'center',
                }}
              >
                &ldquo;नहीं&rdquo; बोलने के लिए <Text style={{ fontFamily: 'Outfit_700Bold', color: '#B91C1C' }}>is</Text> के बाद <Text style={{ fontFamily: 'Outfit_700Bold', color: '#B91C1C' }}>not</Text> लगाइए।
              </Text>

              <ListenButton
                centered
                active={activeAudio?.source === 'screen3-neg'}
                onPress={handleToggleScreen3Neg}
              />
            </View>
          </View>

          {/* Card 4: Question spotlight ("सवाल • Is this a ___?") */}
          <View
            style={{
              width: pageWidth,
              flex: 1,
              paddingHorizontal: 22,
              justifyContent: 'center',
            }}
          >
            <View style={{ alignItems: 'center', marginBottom: 14 }}>
              <View
                style={{
                  backgroundColor: '#FEF3C7',
                  borderRadius: 999,
                  paddingHorizontal: 14,
                  paddingVertical: 5,
                }}
              >
                <Text
                  style={{
                    fontFamily: 'Inter_600SemiBold',
                    fontSize: 12.5,
                    lineHeight: 16,
                    letterSpacing: 0.4,
                    color: '#92400E',
                  }}
                >
                  सवाल • QUESTION
                </Text>
              </View>
            </View>

            <View style={{ alignItems: 'center', marginBottom: 20 }}>
              <Image
                source={DOG_PUPPY}
                style={{ width: 192, height: 192 }}
                contentFit="contain"
                cachePolicy="memory-disk"
                priority="high"
                transition={0}
                accessibilityLabel="Friendly golden puppy"
              />
            </View>

            <View
              style={{
                backgroundColor: '#FFFFFF',
                borderRadius: 18,
                borderWidth: 1.5,
                borderColor: '#FDE68A',
                paddingHorizontal: 22,
                paddingVertical: 22,
                alignItems: 'center',
                shadowColor: '#181A1F',
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.05,
                shadowRadius: 12,
                elevation: 3,
              }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                }}
              >
                <View
                  style={{
                    backgroundColor: '#FEF3C7',
                    borderRadius: 10,
                    paddingHorizontal: 10,
                    paddingVertical: 2,
                    borderWidth: 1,
                    borderColor: '#FCD34D',
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'Outfit_700Bold',
                      fontSize: 27,
                      lineHeight: 34,
                      color: '#B45309',
                    }}
                  >
                    Is this
                  </Text>
                </View>
                <Text
                  style={{
                    fontFamily: 'Outfit_700Bold',
                    fontSize: 27,
                    lineHeight: 34,
                    color: '#181A1F',
                  }}
                >
                  a dog?
                </Text>
              </View>

              <Text
                style={{
                  marginTop: 10,
                  fontFamily: 'Inter_600SemiBold',
                  fontSize: 13.5,
                  lineHeight: 19,
                  color: '#92400E',
                  backgroundColor: '#FFFBEB',
                  borderRadius: 8,
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                }}
              >
                Is this a + चीज़?
              </Text>

              <Text
                style={{
                  marginTop: 12,
                  marginBottom: 18,
                  fontFamily: 'NotoSansDevanagari_500Medium',
                  fontSize: 15.5,
                  lineHeight: 25,
                  color: '#374151',
                  textAlign: 'center',
                }}
              >
                सवाल पूछने के लिए <Text style={{ fontFamily: 'Outfit_700Bold', color: '#B45309' }}>Is</Text> को सबसे आगे लाइए और आखिर में <Text style={{ fontFamily: 'Outfit_700Bold', color: '#B45309' }}>?</Text> लगाइए।
              </Text>

              <ListenButton
                centered
                active={activeAudio?.source === 'screen4-q'}
                onPress={handleToggleScreen4Question}
              />
            </View>
          </View>

          {/* Card 5: All 3 Forms Together Recap */}
          <View
            style={{
              width: pageWidth,
              flex: 1,
              paddingHorizontal: 22,
              justifyContent: 'center',
            }}
          >
            <View style={{ alignItems: 'center', marginBottom: 10 }}>
              <Text
                style={{
                  fontFamily: 'NotoSansDevanagari_500Medium',
                  fontSize: 15,
                  lineHeight: 22,
                  color: '#4338CA',
                  textAlign: 'center',
                }}
              >
                एक ही वाक्य — 3 तरीके (हाँ, ना, सवाल)
              </Text>
            </View>

            <View style={{ alignItems: 'center', marginBottom: 16 }}>
              <Image
                source={DOG_PUPPY}
                style={{ width: 138, height: 138 }}
                contentFit="contain"
                cachePolicy="memory-disk"
                priority="high"
                transition={0}
                accessibilityLabel="Friendly golden puppy"
              />
            </View>

            <View style={{ gap: 12 }}>
              {THREE_FORM_CARDS.map((card) => {
                const isSpeaking =
                  (activeAudio?.source === 'screen5-all' ||
                    activeAudio?.source === 'screen5-row') &&
                  activeAudio.activeRowKey === card.key;
                return (
                  <TouchableOpacity
                    key={card.key}
                    onPress={() => handleToggleFormRow(card)}
                    activeOpacity={0.9}
                    accessibilityRole="button"
                    accessibilityLabel={`${card.badge} ${card.text}. Tap to ${isSpeaking ? 'stop' : 'play'}`}
                    accessibilityState={{ selected: isSpeaking }}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      borderRadius: 14,
                      backgroundColor: isSpeaking ? '#EEF2FF' : '#FFFFFF',
                      borderWidth: 1.5,
                      borderColor: isSpeaking ? '#4F46E5' : '#E5E7EB',
                      paddingLeft: 16,
                      paddingRight: 10,
                      paddingVertical: 11,
                      shadowColor: isSpeaking ? '#4F46E5' : '#181A1F',
                      shadowOffset: { width: 0, height: isSpeaking ? 4 : 2 },
                      shadowOpacity: isSpeaking ? 0.12 : 0.04,
                      shadowRadius: 8,
                      elevation: isSpeaking ? 3 : 1,
                    }}
                  >
                    <View style={{ flex: 1, paddingRight: 10 }}>
                      <View
                        style={{
                          alignSelf: 'flex-start',
                          backgroundColor: card.badgeBg,
                          borderRadius: 999,
                          paddingHorizontal: 9,
                          paddingVertical: 2,
                          marginBottom: 4,
                        }}
                      >
                        <Text
                          style={{
                            fontFamily: 'Inter_600SemiBold',
                            fontSize: 10.5,
                            lineHeight: 14,
                            color: card.badgeColor,
                          }}
                        >
                          {card.badge}
                        </Text>
                      </View>
                      {card.highlight === 'neg' ? (
                        <Text
                          style={{
                            fontFamily: 'Outfit_700Bold',
                            fontSize: 19,
                            lineHeight: 24,
                            color: isSpeaking ? '#312E81' : '#181A1F',
                          }}
                        >
                          This is <Text style={{ color: '#B91C1C', textDecorationLine: 'underline' }}>not</Text> a cat.
                        </Text>
                      ) : card.highlight === 'q' ? (
                        <Text
                          style={{
                            fontFamily: 'Outfit_700Bold',
                            fontSize: 19,
                            lineHeight: 24,
                            color: isSpeaking ? '#312E81' : '#181A1F',
                          }}
                        >
                          <Text style={{ color: '#B45309', textDecorationLine: 'underline' }}>Is this</Text> a dog?
                        </Text>
                      ) : (
                        <Text
                          style={{
                            fontFamily: 'Outfit_700Bold',
                            fontSize: 19,
                            lineHeight: 24,
                            color: isSpeaking ? '#312E81' : '#181A1F',
                          }}
                        >
                          This <Text style={{ color: '#047857' }}>is</Text> a dog.
                        </Text>
                      )}
                    </View>
                    <PlayCircleIndicator active={isSpeaking} size={36} />
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </ScrollView>
      </View>

      {/* Bottom pagination dots + primary CTA */}
      <View
        style={{
          paddingHorizontal: 22,
          paddingTop: 12,
          paddingBottom: 22,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            marginBottom: 18,
          }}
        >
          {Array.from({ length: TOTAL_PAGES }).map((_, index) => {
            const isCurrent = index === activePage;
            return (
              <TouchableOpacity
                key={index}
                onPress={() => goToPage(index)}
                activeOpacity={0.7}
                hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
                accessibilityRole="button"
                accessibilityLabel={`Go to card ${index + 1} of ${TOTAL_PAGES}`}
                accessibilityState={{ selected: isCurrent }}
                style={{
                  width: isCurrent ? 9 : 7,
                  height: isCurrent ? 9 : 7,
                  borderRadius: 999,
                  backgroundColor: isCurrent ? '#4F46E5' : '#D1D5DB',
                }}
              />
            );
          })}
        </View>

        <TouchableOpacity
          onPress={() => void handlePrimaryPress()}
          activeOpacity={0.88}
          accessibilityRole="button"
          accessibilityLabel={activePage < TOTAL_PAGES - 1 ? 'Next' : 'Start'}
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
            {activePage < TOTAL_PAGES - 1 ? 'Next' : 'Start'}
          </Text>
          <NextArrowIcon />
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
