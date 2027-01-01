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
import { StepBreatherCard } from '../../../components/step-breather-card';
import {
  type SpeechClip,
  speakSequence,
  speakText,
  stopSpeaking,
} from '../../../speech/tts';
import { markSectionCompleted } from '../../../storage/progress';

const BOY_READING = require('../../../../assets/images/lesson/boy-reading.webp');
const DOG_PUPPY = require('../../../../assets/images/lesson/dog-puppy.webp');
const HAND_BOOK = require('../../../../assets/images/lesson/hand-book.webp');
const HAND_PEN = require('../../../../assets/images/lesson/hand-pen.webp');
const HAND_CUP = require('../../../../assets/images/lesson/hand-cup.webp');
const BOX_IMG = require('../../../../assets/images/lesson/box.webp');
const PEN_IMG = require('../../../../assets/images/lesson/pen.webp');
const PHONE_IMG = require('../../../../assets/images/lesson/phone.webp');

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

const NEG_INTRO_AUDIO: SpeechClip = {
  id: 'day-01-s1-neg-intro',
  text: 'नहीं बोलने के लिए, is के बाद not लगाइए। अब उदाहरण सुनिए।',
  locale: 'hi-IN',
};

const Q_INTRO_AUDIO: SpeechClip = {
  id: 'day-01-s1-q-intro',
  text: 'सवाल पूछने के लिए, Is को सबसे आगे लाइए। अब उदाहरण सुनिए।',
  locale: 'hi-IN',
};

const FORMS_INTRO_AUDIO: SpeechClip = {
  id: 'day-01-s1-forms-intro',
  text: 'एक ही वाक्य को हम तीन तरीके से बोल सकते हैं — हाँ, ना, और सवाल।',
  locale: 'hi-IN',
};

const POSITIVE_CARDS = [
  { key: 'pos-book', clipId: 'day-01-ex-book', image: HAND_BOOK, text: 'This is a book.' },
  { key: 'pos-pen', clipId: 'day-01-ex-pen', image: HAND_PEN, text: 'This is a pen.' },
  { key: 'pos-cup', clipId: 'day-01-ex-cup', image: HAND_CUP, text: 'This is a cup.' },
] as const;

const NEGATIVE_CARDS = [
  {
    key: 'neg-cat',
    clipId: 'day-01-form-neg',
    image: DOG_PUPPY,
    prefix: 'This is ',
    highlight: 'not',
    suffix: ' a cat.',
    text: 'This is not a cat.',
  },
  {
    key: 'neg-bag',
    clipId: 'day-01-s3-en-05',
    image: BOX_IMG,
    prefix: 'This is ',
    highlight: 'not',
    suffix: ' a bag.',
    text: 'This is not a bag.',
  },
  {
    key: 'neg-book',
    clipId: 'day-01-s3-en-06',
    image: PEN_IMG,
    prefix: 'This is ',
    highlight: 'not',
    suffix: ' a book.',
    text: 'This is not a book.',
  },
] as const;

const QUESTION_CARDS = [
  {
    key: 'q-dog',
    clipId: 'day-01-form-q',
    image: DOG_PUPPY,
    highlight: 'Is this',
    suffix: ' a dog?',
    text: 'Is this a dog?',
  },
  {
    key: 'q-phone',
    clipId: 'day-01-s3-en-08',
    image: PHONE_IMG,
    highlight: 'Is this',
    suffix: ' a phone?',
    text: 'Is this a phone?',
  },
  {
    key: 'q-box',
    clipId: 'day-01-s3-en-10',
    image: BOX_IMG,
    highlight: 'Is this',
    suffix: ' a box?',
    text: 'Is this a box?',
  },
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
  | { source: 'screen3-all'; activeRowKey: string }
  | { source: 'screen3-row'; activeRowKey: string }
  | { source: 'screen4-all'; activeRowKey: string }
  | { source: 'screen4-row'; activeRowKey: string }
  | { source: 'screen5-all'; activeRowKey: string }
  | { source: 'screen5-row'; activeRowKey: string }
  | null;

type ExampleRowItem = {
  readonly key: string;
  readonly clipId: string;
  readonly text: string;
};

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
  const [showBreather, setShowBreather] = useState(false);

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

  const playListSequence = useCallback(
    (
      pageIndex: number,
      source: 'screen2-all' | 'screen3-all' | 'screen4-all' | 'screen5-all',
      introClip: SpeechClip,
      items: readonly ExampleRowItem[]
    ) => {
      clearAutoPlayTimer();
      autoPlayedPagesRef.current.add(pageIndex);
      const clips: SpeechClip[] = [
        introClip,
        ...items.map((item) => ({
          id: item.clipId,
          text: item.text,
          locale: 'en-IN' as const,
        })),
      ];
      speakSequence(clips, {
        onItemStart: (index) => {
          if (index === 0) {
            setActiveAudio({ source, activeRowKey: '__intro__' });
            return;
          }
          const row = items[index - 1];
          if (!row) return;
          setActiveAudio({ source, activeRowKey: row.key });
        },
        onComplete: () => {
          setActiveAudio((prev) => (prev?.source === source ? null : prev));
        },
      });
    },
    [clearAutoPlayTimer]
  );

  const playScreen2Sequence = useCallback(
    () => playListSequence(1, 'screen2-all', EX_INTRO_AUDIO, POSITIVE_CARDS),
    [playListSequence]
  );

  const playScreen3Sequence = useCallback(
    () => playListSequence(2, 'screen3-all', NEG_INTRO_AUDIO, NEGATIVE_CARDS),
    [playListSequence]
  );

  const playScreen4Sequence = useCallback(
    () => playListSequence(3, 'screen4-all', Q_INTRO_AUDIO, QUESTION_CARDS),
    [playListSequence]
  );

  const playScreen5Sequence = useCallback(
    () => playListSequence(4, 'screen5-all', FORMS_INTRO_AUDIO, THREE_FORM_CARDS),
    [playListSequence]
  );

  useFocusEffect(
    useCallback(() => {
      isFocusedRef.current = true;
      return () => {
        isFocusedRef.current = false;
        stopAllAudio();
      };
    }, [stopAllAudio])
  );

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
        playScreen3Sequence();
      } else if (activePage === 3) {
        playScreen4Sequence();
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
    playScreen3Sequence,
    playScreen4Sequence,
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

  const handleToggleAll = useCallback(
    (source: 'screen2-all' | 'screen3-all' | 'screen4-all', playFn: () => void) => {
      if (activeAudio?.source === source) {
        stopAllAudio();
        return;
      }
      playFn();
    },
    [activeAudio, stopAllAudio]
  );

  const handleToggleRow = useCallback(
    (
      pageIndex: number,
      rowSource: 'screen2-row' | 'screen3-row' | 'screen4-row' | 'screen5-row',
      allSource: 'screen2-all' | 'screen3-all' | 'screen4-all' | 'screen5-all',
      item: ExampleRowItem
    ) => {
      const isThisRowPlaying =
        (activeAudio?.source === rowSource || activeAudio?.source === allSource) &&
        activeAudio.activeRowKey === item.key;
      if (isThisRowPlaying) {
        stopAllAudio();
        return;
      }
      clearAutoPlayTimer();
      autoPlayedPagesRef.current.add(pageIndex);
      setActiveAudio({ source: rowSource, activeRowKey: item.key });
      speakText(
        item.text,
        'en-IN',
        false,
        () => {
          setActiveAudio((prev) =>
            prev?.source === rowSource && prev.activeRowKey === item.key ? null : prev
          );
        },
        item.clipId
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
    setShowBreather(true);
  };

  const handleBack = () => {
    stopAllAudio();
    router.back();
  };

  if (showBreather) {
    return (
      <StepBreatherCard
        completedStep={1}
        onContinue={() => {
          router.push(`/lesson/${lessonId}/arrange` as never);
        }}
      />
    );
  }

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

          {/* Card 2: Positive ("This is a + ____") + 3 examples */}
          <View
            style={{
              width: pageWidth,
              flex: 1,
              paddingHorizontal: 22,
              justifyContent: 'center',
            }}
          >
            <View style={{ alignItems: 'center', marginBottom: 18 }}>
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

              <View
                style={{
                  marginTop: 12,
                  backgroundColor: '#ECFDF5',
                  borderWidth: 1.2,
                  borderColor: '#A7F3D0',
                  borderRadius: 14,
                  paddingHorizontal: 18,
                  paddingVertical: 10,
                }}
              >
                <Text
                  style={{
                    fontFamily: 'Outfit_700Bold',
                    fontSize: 23,
                    lineHeight: 30,
                    color: '#065F46',
                  }}
                >
                  This is a + ____
                </Text>
              </View>

              <Text
                style={{
                  marginTop: 10,
                  fontFamily: 'NotoSansDevanagari_500Medium',
                  fontSize: 14.5,
                  lineHeight: 22,
                  color: '#5C626E',
                  textAlign: 'center',
                }}
              >
                पास की चीज़ बताने के लिए उदाहरण सुनिए:
              </Text>
            </View>

            <View style={{ gap: 12 }}>
              {POSITIVE_CARDS.map((card) => {
                const isSpeaking =
                  (activeAudio?.source === 'screen2-all' ||
                    activeAudio?.source === 'screen2-row') &&
                  activeAudio.activeRowKey === card.key;
                return (
                  <TouchableOpacity
                    key={card.key}
                    onPress={() => handleToggleRow(1, 'screen2-row', 'screen2-all', card)}
                    activeOpacity={0.9}
                    accessibilityRole="button"
                    accessibilityLabel={`Listen: ${card.text}`}
                    accessibilityState={{ selected: isSpeaking }}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 14,
                      borderRadius: 15,
                      backgroundColor: isSpeaking ? '#ECFDF5' : '#FFFFFF',
                      borderWidth: 1.5,
                      borderColor: isSpeaking ? '#10B981' : '#E5E7EB',
                      paddingHorizontal: 14,
                      paddingVertical: 12,
                      shadowColor: isSpeaking ? '#10B981' : '#181A1F',
                      shadowOffset: { width: 0, height: isSpeaking ? 3 : 2 },
                      shadowOpacity: isSpeaking ? 0.12 : 0.04,
                      shadowRadius: 7,
                      elevation: isSpeaking ? 3 : 1,
                    }}
                  >
                    <Image
                      source={card.image}
                      style={{ width: 72, height: 56 }}
                      contentFit="contain"
                      cachePolicy="memory-disk"
                      priority="high"
                      transition={0}
                    />
                    <Text
                      style={{
                        flex: 1,
                        fontFamily: 'Outfit_700Bold',
                        fontSize: 19.5,
                        lineHeight: 25,
                        color: isSpeaking ? '#065F46' : '#181A1F',
                      }}
                    >
                      {card.text}
                    </Text>
                    <PlayCircleIndicator active={isSpeaking} size={36} />
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={{ alignItems: 'center', marginTop: 20 }}>
              <ListenButton
                centered
                active={activeAudio?.source === 'screen2-all'}
                onPress={() => handleToggleAll('screen2-all', playScreen2Sequence)}
              />
            </View>
          </View>

          {/* Card 3: Negative ("This is not a + ____") + 3 examples */}
          <View
            style={{
              width: pageWidth,
              flex: 1,
              paddingHorizontal: 22,
              justifyContent: 'center',
            }}
          >
            <View style={{ alignItems: 'center', marginBottom: 18 }}>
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

              <View
                style={{
                  marginTop: 12,
                  backgroundColor: '#FEF2F2',
                  borderWidth: 1.2,
                  borderColor: '#FECACA',
                  borderRadius: 14,
                  paddingHorizontal: 18,
                  paddingVertical: 10,
                }}
              >
                <Text
                  style={{
                    fontFamily: 'Outfit_700Bold',
                    fontSize: 22,
                    lineHeight: 29,
                    color: '#181A1F',
                  }}
                >
                  This is{' '}
                  <Text style={{ color: '#B91C1C', textDecorationLine: 'underline' }}>not</Text> a + ____
                </Text>
              </View>

              <Text
                style={{
                  marginTop: 10,
                  fontFamily: 'NotoSansDevanagari_500Medium',
                  fontSize: 14.5,
                  lineHeight: 22,
                  color: '#5C626E',
                  textAlign: 'center',
                }}
              >
                &ldquo;नहीं&rdquo; बोलने के लिए <Text style={{ fontFamily: 'Outfit_700Bold', color: '#B91C1C' }}>is</Text> के बाद <Text style={{ fontFamily: 'Outfit_700Bold', color: '#B91C1C' }}>not</Text> लगाइए:
              </Text>
            </View>

            <View style={{ gap: 12 }}>
              {NEGATIVE_CARDS.map((card) => {
                const isSpeaking =
                  (activeAudio?.source === 'screen3-all' ||
                    activeAudio?.source === 'screen3-row') &&
                  activeAudio.activeRowKey === card.key;
                return (
                  <TouchableOpacity
                    key={card.key}
                    onPress={() => handleToggleRow(2, 'screen3-row', 'screen3-all', card)}
                    activeOpacity={0.9}
                    accessibilityRole="button"
                    accessibilityLabel={`Listen: ${card.text}`}
                    accessibilityState={{ selected: isSpeaking }}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 14,
                      borderRadius: 15,
                      backgroundColor: isSpeaking ? '#FEF2F2' : '#FFFFFF',
                      borderWidth: 1.5,
                      borderColor: isSpeaking ? '#EF4444' : '#E5E7EB',
                      paddingHorizontal: 14,
                      paddingVertical: 12,
                      shadowColor: isSpeaking ? '#EF4444' : '#181A1F',
                      shadowOffset: { width: 0, height: isSpeaking ? 3 : 2 },
                      shadowOpacity: isSpeaking ? 0.12 : 0.04,
                      shadowRadius: 7,
                      elevation: isSpeaking ? 3 : 1,
                    }}
                  >
                    <Image
                      source={card.image}
                      style={{ width: 72, height: 56 }}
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
                        color: isSpeaking ? '#7F1D1D' : '#181A1F',
                      }}
                    >
                      {card.prefix}
                      <Text style={{ color: '#B91C1C', textDecorationLine: 'underline' }}>
                        {card.highlight}
                      </Text>
                      {card.suffix}
                    </Text>
                    <PlayCircleIndicator active={isSpeaking} size={36} />
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={{ alignItems: 'center', marginTop: 20 }}>
              <ListenButton
                centered
                active={activeAudio?.source === 'screen3-all'}
                onPress={() => handleToggleAll('screen3-all', playScreen3Sequence)}
              />
            </View>
          </View>

          {/* Card 4: Question ("Is this a + ____?") + 3 examples */}
          <View
            style={{
              width: pageWidth,
              flex: 1,
              paddingHorizontal: 22,
              justifyContent: 'center',
            }}
          >
            <View style={{ alignItems: 'center', marginBottom: 18 }}>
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

              <View
                style={{
                  marginTop: 12,
                  backgroundColor: '#FFFBEB',
                  borderWidth: 1.2,
                  borderColor: '#FDE68A',
                  borderRadius: 14,
                  paddingHorizontal: 18,
                  paddingVertical: 10,
                }}
              >
                <Text
                  style={{
                    fontFamily: 'Outfit_700Bold',
                    fontSize: 22,
                    lineHeight: 29,
                    color: '#181A1F',
                  }}
                >
                  <Text style={{ color: '#B45309', textDecorationLine: 'underline' }}>Is this</Text> a + ____?
                </Text>
              </View>

              <Text
                style={{
                  marginTop: 10,
                  fontFamily: 'NotoSansDevanagari_500Medium',
                  fontSize: 14.5,
                  lineHeight: 22,
                  color: '#5C626E',
                  textAlign: 'center',
                }}
              >
                सवाल के लिए <Text style={{ fontFamily: 'Outfit_700Bold', color: '#B45309' }}>Is</Text> को आगे लाइए और आखिर में <Text style={{ fontFamily: 'Outfit_700Bold', color: '#B45309' }}>?</Text> लगाइए:
              </Text>
            </View>

            <View style={{ gap: 12 }}>
              {QUESTION_CARDS.map((card) => {
                const isSpeaking =
                  (activeAudio?.source === 'screen4-all' ||
                    activeAudio?.source === 'screen4-row') &&
                  activeAudio.activeRowKey === card.key;
                return (
                  <TouchableOpacity
                    key={card.key}
                    onPress={() => handleToggleRow(3, 'screen4-row', 'screen4-all', card)}
                    activeOpacity={0.9}
                    accessibilityRole="button"
                    accessibilityLabel={`Listen: ${card.text}`}
                    accessibilityState={{ selected: isSpeaking }}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 14,
                      borderRadius: 15,
                      backgroundColor: isSpeaking ? '#FFFBEB' : '#FFFFFF',
                      borderWidth: 1.5,
                      borderColor: isSpeaking ? '#F59E0B' : '#E5E7EB',
                      paddingHorizontal: 14,
                      paddingVertical: 12,
                      shadowColor: isSpeaking ? '#F59E0B' : '#181A1F',
                      shadowOffset: { width: 0, height: isSpeaking ? 3 : 2 },
                      shadowOpacity: isSpeaking ? 0.14 : 0.04,
                      shadowRadius: 7,
                      elevation: isSpeaking ? 3 : 1,
                    }}
                  >
                    <Image
                      source={card.image}
                      style={{ width: 72, height: 56 }}
                      contentFit="contain"
                      cachePolicy="memory-disk"
                      priority="high"
                      transition={0}
                    />
                    <Text
                      style={{
                        flex: 1,
                        fontFamily: 'Outfit_700Bold',
                        fontSize: 19.5,
                        lineHeight: 25,
                        color: isSpeaking ? '#78350F' : '#181A1F',
                      }}
                    >
                      <Text style={{ color: '#B45309', textDecorationLine: 'underline' }}>
                        {card.highlight}
                      </Text>
                      {card.suffix}
                    </Text>
                    <PlayCircleIndicator active={isSpeaking} size={36} />
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={{ alignItems: 'center', marginTop: 20 }}>
              <ListenButton
                centered
                active={activeAudio?.source === 'screen4-all'}
                onPress={() => handleToggleAll('screen4-all', playScreen4Sequence)}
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
                    onPress={() => handleToggleRow(4, 'screen5-row', 'screen5-all', card)}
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
