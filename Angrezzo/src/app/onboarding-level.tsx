import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';

import { playUiNext, playUiSelect } from '../speech/feedback';
import { loadProgress, updateComfortLevel } from '../storage/progress';
import type { ComfortLevel } from '../types/pack';

interface LevelOption {
  level: ComfortLevel;
  label: string;
}

const LEVEL_OPTIONS: LevelOption[] = [
  { level: 'starting', label: 'Just starting' },
  { level: 'few_words', label: 'I know a few words' },
  { level: 'can_read', label: 'I can read but feel\nshy to speak' },
];

function BackArrowIcon() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path
        d="M19 12H5M11 6L5 12L11 18"
        stroke="#272A30"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function CheckmarkIcon() {
  return (
    <Svg width={12} height={12} viewBox="0 0 16 16" fill="none">
      <Path
        d="M3.5 8.5L6.5 11.5L12.5 5"
        stroke="#FFFFFF"
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function RocketIcon() {
  return (
    <Svg width={30} height={30} viewBox="0 0 44 44" fill="none">
      <G transform="rotate(45 22 22)">
        <Path
          d="M18.5 31.5 C18.5 35.5 20.5 38.5 22 41 C23.5 38.5 25.5 35.5 25.5 31.5 Z"
          fill="#F97316"
        />
        <Path
          d="M20 31.5 C20 34 21 36.2 22 37.8 C23 36.2 24 34 24 31.5 Z"
          fill="#FACC15"
        />
        <Path
          d="M16 24 L11.5 29.5 C11 30.1 11.4 31 12.2 31 L16.5 29.5 Z"
          fill="#DC2626"
        />
        <Path
          d="M28 24 L32.5 29.5 C33 30.1 32.6 31 31.8 31 L27.5 29.5 Z"
          fill="#B91C1C"
        />
        <Path d="M18.2 29.5 H25.8 L24.8 32 H19.2 Z" fill="#4B5563" />
        <Path
          d="M22 4.5 C26.8 9.2 28.5 16.5 27.6 29.5 H16.4 C15.5 16.5 17.2 9.2 22 4.5 Z"
          fill="#E5E7EB"
          stroke="#9CA3AF"
          strokeWidth={0.8}
        />
        <Path
          d="M22 4.5 C24.6 7.1 26.2 10.2 27 13.8 H17 C17.8 10.2 19.4 7.1 22 4.5 Z"
          fill="#EF4444"
        />
        <Circle cx={22} cy={19.5} r={3.6} fill="#38BDF8" stroke="#1E3A8A" strokeWidth={1.6} />
        <Circle cx={20.9} cy={18.5} r={1.1} fill="#E0F2FE" />
      </G>
    </Svg>
  );
}

function SpeechBubblesIcon({ isSelected }: { isSelected: boolean }) {
  return (
    <Svg width={32} height={32} viewBox="0 0 44 44" fill="none">
      <Path
        d="M5 17 C5 11.5 9.8 7 15.8 7 C21.8 7 26.6 11.5 26.6 17 C26.6 22.5 21.8 27 15.8 27 C13.5 27 11.4 26.3 9.7 25.2 L5.2 26.8 L6.8 22.6 C5.7 21 5 19.1 5 17 Z"
        fill="#CFD9EE"
      />
      <SvgText
        x={15.6}
        y={21.5}
        textAnchor="middle"
        fill="#475569"
        fontSize={12.5}
        fontWeight="700"
      >
        प्र
      </SvgText>
      <Path
        d="M17.4 27 C17.4 21.5 22.2 17 28.2 17 C34.2 17 39 21.5 39 27 C39 29.1 38.3 31 37.2 32.6 L38.8 36.8 L34.3 35.2 C32.6 36.3 30.5 37 28.2 37 C22.2 37 17.4 32.5 17.4 27 Z"
        fill="#9CB0D9"
        stroke={isSelected ? '#F0EEFE' : '#FFFFFF'}
        strokeWidth={1.2}
      />
      <SvgText
        x={28.2}
        y={31.8}
        textAnchor="middle"
        fill="#334155"
        fontSize={13.5}
        fontWeight="700"
      >
        A
      </SvgText>
    </Svg>
  );
}

function OpenBookIcon() {
  return (
    <Svg width={30} height={30} viewBox="0 0 44 44" fill="none">
      <Path
        d="M5 13 C5 12 5.8 11.2 6.8 11.2 H37.2 C38.2 11.2 39 12 39 13 V33.5 C39 34.4 38.2 35.2 37.2 35.2 H6.8 C5.8 35.2 5 34.4 5 33.5 Z"
        fill="#5B8EC4"
      />
      <Path
        d="M7.5 12.2 C13 11.2 18.4 11.6 22 14 V33 C18.4 31.2 13 30.8 7.5 31.8 Z"
        fill="#F8FAFC"
        stroke="#94A3B8"
        strokeWidth={0.8}
      />
      <Path
        d="M36.5 12.2 C31 11.2 25.6 11.6 22 14 V33 C25.6 31.2 31 30.8 36.5 31.8 Z"
        fill="#FFFFFF"
        stroke="#94A3B8"
        strokeWidth={0.8}
      />
      <Line x1={22} y1={14} x2={22} y2={33} stroke="#CBD5E1" strokeWidth={1.2} />
      <Line x1={10.5} y1={18} x2={19} y2={18.3} stroke="#CBD5E1" strokeWidth={1.4} strokeLinecap="round" />
      <Line x1={10.5} y1={22} x2={19} y2={22.3} stroke="#CBD5E1" strokeWidth={1.4} strokeLinecap="round" />
      <Line x1={10.5} y1={26} x2={17.5} y2={26.3} stroke="#CBD5E1" strokeWidth={1.4} strokeLinecap="round" />
      <Line x1={25} y1={18.3} x2={33.5} y2={18} stroke="#CBD5E1" strokeWidth={1.4} strokeLinecap="round" />
      <Line x1={25} y1={22.3} x2={33.5} y2={22} stroke="#CBD5E1" strokeWidth={1.4} strokeLinecap="round" />
      <Line x1={25} y1={26.3} x2={32} y2={26} stroke="#CBD5E1" strokeWidth={1.4} strokeLinecap="round" />
      <Path
        d="M5 32.8 H18.5 C20 32.8 20.8 33.8 22 33.8 C23.2 33.8 24 32.8 25.5 32.8 H39 V34.2 C39 35 38.3 35.6 37.5 35.6 H6.5 C5.7 35.6 5 35 5 34.2 Z"
        fill="#4A79AD"
      />
    </Svg>
  );
}

function LevelIcon({ level, isSelected }: { level: ComfortLevel; isSelected: boolean }) {
  if (level === 'starting') return <RocketIcon />;
  if (level === 'few_words') return <SpeechBubblesIcon isSelected={isSelected} />;
  return <OpenBookIcon />;
}

export default function OnboardingLevelScreen() {
  const router = useRouter();
  const [selectedLevel, setSelectedLevel] = useState<ComfortLevel>('few_words');

  useEffect(() => {
    let mounted = true;
    void loadProgress().then((progress) => {
      if (mounted && progress.comfortLevel) {
        setSelectedLevel(progress.comfortLevel);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const handleSelect = (level: ComfortLevel) => {
    setSelectedLevel(level);
    playUiSelect();
  };

  const handleNext = async () => {
    playUiNext();
    await updateComfortLevel(selectedLevel);
    router.push('/onboarding-reminder');
  };

  return (
    <SafeAreaView className="flex-1 bg-canvas" edges={['top', 'bottom']}>
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: 24,
          paddingTop: 6,
          paddingBottom: 28,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Minimal top bar: back arrow + single thin progress bar (2/3) */}
        <TouchableOpacity
          onPress={() => router.back()}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={10}
          style={{
            width: 40,
            height: 40,
            alignItems: 'flex-start',
            justifyContent: 'center',
          }}
        >
          <BackArrowIcon />
        </TouchableOpacity>

        <View
          style={{
            marginTop: 8,
            height: 5,
            width: '100%',
            borderRadius: 999,
            backgroundColor: '#E5E7EB',
            overflow: 'hidden',
          }}
        >
          <View
            style={{
              height: '100%',
              width: '66%',
              borderRadius: 999,
              backgroundColor: '#4F46E5',
            }}
          />
        </View>

        <View style={{ flex: 0.45, minHeight: 24 }} />

        {/* Heading (English + calm Hindi subtitle) */}
        <View>
          <Text
            className="font-display text-ink"
            style={{ fontSize: 30, lineHeight: 37, letterSpacing: -0.45 }}
          >
            How is your English?
          </Text>
          <Text
            className="mt-2 font-hindi text-muted"
            style={{ fontSize: 19, lineHeight: 28 }}
          >
            आपकी इंग्लिश कैसी है?
          </Text>
        </View>

        {/* 3 Minimal Selectable Comfort Level Cards */}
        <View style={{ marginTop: 28, gap: 14 }}>
          {LEVEL_OPTIONS.map((option) => {
            const isSelected = selectedLevel === option.level;
            return (
              <TouchableOpacity
                key={option.level}
                onPress={() => handleSelect(option.level)}
                activeOpacity={0.86}
                accessibilityRole="radio"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={option.label.replace('\n', ' ')}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  minHeight: 72,
                  borderRadius: 15,
                  paddingHorizontal: 20,
                  paddingVertical: 14,
                  backgroundColor: isSelected ? '#F0EEFE' : '#FFFFFF',
                  borderWidth: isSelected ? 1.8 : 1.2,
                  borderColor: isSelected ? '#4F46E5' : '#DFE3EC',
                  shadowColor: '#181A1F',
                  shadowOffset: { width: 0, height: 1 },
                  shadowOpacity: isSelected ? 0 : 0.03,
                  shadowRadius: 4,
                  elevation: isSelected ? 0 : 1,
                }}
              >
                <View style={{ marginRight: 16, width: 34, alignItems: 'center' }}>
                  <LevelIcon level={option.level} isSelected={isSelected} />
                </View>

                <Text
                  style={{
                    flex: 1,
                    paddingRight: 10,
                    fontFamily: isSelected ? 'Inter_600SemiBold' : 'Inter_500Medium',
                    fontSize: 18,
                    lineHeight: 24,
                    color: '#181A1F',
                  }}
                >
                  {option.label}
                </Text>

                {/* Right radio circle */}
                <View
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 12,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: isSelected ? '#4F46E5' : '#FFFFFF',
                    borderWidth: isSelected ? 0 : 1.5,
                    borderColor: '#CBD0DC',
                  }}
                >
                  {isSelected ? <CheckmarkIcon /> : null}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={{ flex: 1, minHeight: 36 }} />

        {/* Clean Primary Next CTA */}
        <TouchableOpacity
          onPress={() => void handleNext()}
          activeOpacity={0.88}
          accessibilityRole="button"
          accessibilityLabel="Next"
          style={{
            width: '100%',
            alignSelf: 'stretch',
            height: 56,
            borderRadius: 14,
            backgroundColor: '#4F46E5',
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: 20,
            shadowColor: '#4F46E5',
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
              fontSize: 18,
              lineHeight: 22,
              includeFontPadding: false,
              textAlignVertical: 'center',
            }}
          >
            Next
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}
