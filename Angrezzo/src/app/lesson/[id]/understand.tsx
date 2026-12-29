import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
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
import Svg, { Circle, Path, Polygon } from 'react-native-svg';

import { speakText, stopSpeaking } from '../../../speech/tts';
import { loadProgress, markSectionCompleted } from '../../../storage/progress';
import type { SupportedLocale } from '../../../types/pack';

const BOY_READING = require('../../../../assets/images/lesson/boy-reading.webp');
const CAT_NEAR = require('../../../../assets/images/lesson/cat-near.webp');
const DOG_PUPPY = require('../../../../assets/images/lesson/dog-puppy.webp');
const HAND_BOOK = require('../../../../assets/images/lesson/hand-book.webp');
const HAND_PEN = require('../../../../assets/images/lesson/hand-pen.webp');
const HAND_CUP = require('../../../../assets/images/lesson/hand-cup.webp');

const TOTAL_PAGES = 4;

const EXAMPLE_CARDS = [
  { key: 'ex-book', image: HAND_BOOK, text: 'This is a book.' },
  { key: 'ex-pen', image: HAND_PEN, text: 'This is a pen.' },
  { key: 'ex-cup', image: HAND_CUP, text: 'This is a cup.' },
] as const;

const THREE_FORM_CARDS = [
  { key: 'form-pos', labelHi: 'हाँ वाला वाक्य:', text: 'This is a dog.' },
  { key: 'form-neg', labelHi: 'ना वाला वाक्य:', text: 'This is not a cat.' },
  { key: 'form-q', labelHi: 'सवाल:', text: 'Is this a dog?' },
] as const;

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

function SpeakerIcon({ color = '#FFFFFF' }: { color?: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path
        d="M11 5L6 9H3C2.45 9 2 9.45 2 10V14C2 14.55 2.45 15 3 15H6L11 19V5Z"
        fill={color}
      />
      <Path
        d="M15.5 8.5C16.6 9.6 17.2 10.8 17.2 12C17.2 13.2 16.6 14.4 15.5 15.5"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <Path
        d="M18.6 5.8C20.5 7.7 21.5 9.8 21.5 12C21.5 14.2 20.5 16.3 18.6 18.2"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  );
}

function PlayCircleIcon({ active }: { active: boolean }) {
  return (
    <Svg width={36} height={36} viewBox="0 0 36 36" fill="none">
      <Circle cx={18} cy={18} r={18} fill={active ? '#3730A3' : '#4F46E5'} />
      <Polygon points="14.5,11.8 24.5,18 14.5,24.2" fill="#FFFFFF" />
    </Svg>
  );
}

function ListenButton({
  active,
  onPress,
  label = 'Listen',
}: {
  active: boolean;
  onPress: () => void;
  label?: string;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.86}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        height: 38,
        paddingHorizontal: 14,
        borderRadius: 10,
        backgroundColor: active ? '#3730A3' : '#4F46E5',
      }}
    >
      <SpeakerIcon />
      <Text
        style={{
          fontFamily: 'Inter_600SemiBold',
          fontSize: 14.5,
          lineHeight: 18,
          color: '#FFFFFF',
          includeFontPadding: false,
          textAlignVertical: 'center',
        }}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

export default function UnderstandScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const lessonId = typeof id === 'string' && id.length > 0 ? id : 'day-01-this-is';
  const windowDims = useWindowDimensions();

  const pagerRef = useRef<ScrollView>(null);
  const [pageWidth, setPageWidth] = useState(windowDims.width);
  const [activePage, setActivePage] = useState(0);
  const [locale, setLocale] = useState<SupportedLocale>('en-IN');
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    void loadProgress().then((progress) => {
      if (mounted && progress.preferredLocale) {
        setLocale(progress.preferredLocale);
      }
    });
    return () => {
      mounted = false;
      stopSpeaking();
    };
  }, []);

  const playClip = useCallback(
    (key: string, text: string) => {
      if (speakingKey === key) {
        stopSpeaking();
        setSpeakingKey(null);
        return;
      }
      setSpeakingKey(key);
      speakText(text, locale, false, () => {
        setSpeakingKey((prev) => (prev === key ? null : prev));
      });
    },
    [locale, speakingKey]
  );

  const goToPage = useCallback(
    (index: number) => {
      const clamped = Math.max(0, Math.min(TOTAL_PAGES - 1, index));
      stopSpeaking();
      setSpeakingKey(null);
      setActivePage(clamped);
      pagerRef.current?.scrollTo({ x: clamped * pageWidth, animated: true });
    },
    [pageWidth]
  );

  const handleScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (pageWidth <= 0) return;
      const offsetX = e.nativeEvent.contentOffset.x;
      const nextIndex = Math.round(offsetX / pageWidth);
      if (nextIndex !== activePage && nextIndex >= 0 && nextIndex < TOTAL_PAGES) {
        stopSpeaking();
        setSpeakingKey(null);
        setActivePage(nextIndex);
      }
    },
    [activePage, pageWidth]
  );

  const handlePrimaryPress = async () => {
    stopSpeaking();
    setSpeakingKey(null);
    if (activePage < TOTAL_PAGES - 1) {
      goToPage(activePage + 1);
      return;
    }
    await markSectionCompleted(`${lessonId}:understand`);
    router.push('/mic-test');
  };

  const handleBack = () => {
    stopSpeaking();
    setSpeakingKey(null);
    router.back();
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: '#FAF9F6' }}>
      {/* Top header */}
      <View
        style={{
          paddingHorizontal: 18,
          paddingTop: 6,
        }}
      >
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

      {/* Swipeable 4-card pager */}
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
          onScroll={handleScroll}
          onMomentumScrollEnd={handleScroll}
          style={{ flex: 1 }}
        >
          {/* Screen 1: Why */}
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
                style={{ width: 220, height: 220 }}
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
                paddingVertical: 22,
                shadowColor: '#181A1F',
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.06,
                shadowRadius: 12,
                elevation: 3,
              }}
            >
              <Text
                style={{
                  fontFamily: 'Outfit_700Bold',
                  fontSize: 21,
                  lineHeight: 28,
                  letterSpacing: -0.3,
                  color: '#181A1F',
                }}
              >
                Want to talk about a thing near you? Say this.
              </Text>
              <Text
                style={{
                  marginTop: 10,
                  marginBottom: 18,
                  fontFamily: 'NotoSansDevanagari_500Medium',
                  fontSize: 15,
                  lineHeight: 24,
                  color: '#5C626E',
                }}
              >
                पास की चीज़ के बारे में बताना है? this बोलिए।
              </Text>
              <ListenButton
                active={speakingKey === 's1'}
                onPress={() =>
                  playClip('s1', 'Want to talk about a thing near you? Say this.')
                }
              />
            </View>
          </View>

          {/* Screen 2: When */}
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
                source={CAT_NEAR}
                style={{ width: 256, height: 196 }}
                contentFit="contain"
                cachePolicy="memory-disk"
                priority="high"
                transition={0}
                accessibilityLabel="Hand pointing at a cat right next to it"
              />
            </View>

            <View
              style={{
                backgroundColor: '#FFFFFF',
                borderRadius: 18,
                borderWidth: 1,
                borderColor: '#ECEEF2',
                paddingHorizontal: 22,
                paddingVertical: 22,
                shadowColor: '#181A1F',
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.06,
                shadowRadius: 12,
                elevation: 3,
              }}
            >
              <Text
                style={{
                  fontFamily: 'Outfit_700Bold',
                  fontSize: 22,
                  lineHeight: 29,
                  letterSpacing: -0.3,
                  color: '#181A1F',
                }}
              >
                This = one thing, near you.
              </Text>
              <Text
                style={{
                  marginTop: 10,
                  marginBottom: 18,
                  fontFamily: 'NotoSansDevanagari_500Medium',
                  fontSize: 15.5,
                  lineHeight: 24,
                  color: '#5C626E',
                }}
              >
                This = एक चीज़, आपके पास।
              </Text>
              <ListenButton
                active={speakingKey === 's2'}
                onPress={() => playClip('s2', 'This means one thing, near you.')}
              />
            </View>
          </View>

          {/* Screen 3: Examples */}
          <View
            style={{
              width: pageWidth,
              flex: 1,
              paddingHorizontal: 22,
              justifyContent: 'center',
            }}
          >
            <View style={{ gap: 14 }}>
              {EXAMPLE_CARDS.map((card) => {
                const isSpeaking = speakingKey === card.key;
                return (
                  <TouchableOpacity
                    key={card.key}
                    onPress={() => playClip(card.key, card.text)}
                    activeOpacity={0.9}
                    accessibilityRole="button"
                    accessibilityLabel={`Listen: ${card.text}`}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 16,
                      borderRadius: 16,
                      backgroundColor: isSpeaking ? '#F4F3FE' : '#FFFFFF',
                      borderWidth: isSpeaking ? 1.5 : 1,
                      borderColor: isSpeaking ? '#4F46E5' : '#E5E7EB',
                      paddingHorizontal: 16,
                      paddingVertical: 14,
                      shadowColor: '#181A1F',
                      shadowOffset: { width: 0, height: 2 },
                      shadowOpacity: 0.04,
                      shadowRadius: 8,
                      elevation: 2,
                    }}
                  >
                    <Image
                      source={card.image}
                      style={{ width: 88, height: 68 }}
                      contentFit="contain"
                      cachePolicy="memory-disk"
                      priority="high"
                      transition={0}
                    />
                    <Text
                      style={{
                        flex: 1,
                        fontFamily: 'Outfit_700Bold',
                        fontSize: 21,
                        lineHeight: 27,
                        color: '#181A1F',
                      }}
                    >
                      {card.text}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={{ alignItems: 'center', marginTop: 22 }}>
              <View style={{ alignSelf: 'center' }}>
                <ListenButton
                  active={speakingKey === 's3-all'}
                  onPress={() =>
                    playClip('s3-all', 'This is a book. This is a pen. This is a cup.')
                  }
                />
              </View>
            </View>
          </View>

          {/* Screen 4: Three forms */}
          <View
            style={{
              width: pageWidth,
              flex: 1,
              paddingHorizontal: 22,
              justifyContent: 'center',
            }}
          >
            <View style={{ alignItems: 'center', marginBottom: 22 }}>
              <Image
                source={DOG_PUPPY}
                style={{ width: 176, height: 176 }}
                contentFit="contain"
                cachePolicy="memory-disk"
                priority="high"
                transition={0}
                accessibilityLabel="Friendly golden puppy"
              />
            </View>

            <View style={{ gap: 12 }}>
              {THREE_FORM_CARDS.map((card) => {
                const isSpeaking = speakingKey === card.key;
                return (
                  <TouchableOpacity
                    key={card.key}
                    onPress={() => playClip(card.key, card.text)}
                    activeOpacity={0.9}
                    accessibilityRole="button"
                    accessibilityLabel={`${card.labelHi} ${card.text}. Tap to listen`}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      borderRadius: 14,
                      backgroundColor: isSpeaking ? '#F4F3FE' : '#FFFFFF',
                      borderWidth: isSpeaking ? 1.5 : 1,
                      borderColor: isSpeaking ? '#4F46E5' : '#E5E7EB',
                      paddingHorizontal: 16,
                      paddingVertical: 14,
                      shadowColor: '#181A1F',
                      shadowOffset: { width: 0, height: 2 },
                      shadowOpacity: 0.04,
                      shadowRadius: 8,
                      elevation: 1,
                    }}
                  >
                    <View style={{ flex: 1, paddingRight: 12 }}>
                      <Text
                        style={{
                          fontFamily: 'NotoSansDevanagari_500Medium',
                          fontSize: 13.5,
                          lineHeight: 20,
                          color: '#5C626E',
                        }}
                      >
                        {card.labelHi}
                      </Text>
                      <Text
                        style={{
                          marginTop: 2,
                          fontFamily: 'Outfit_700Bold',
                          fontSize: 18.5,
                          lineHeight: 24,
                          color: '#181A1F',
                        }}
                      >
                        {card.text}
                      </Text>
                    </View>
                    <PlayCircleIcon active={isSpeaking} />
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
