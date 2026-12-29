import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';

import { loadProgress, updateComfortLevel } from '../storage/progress';
import type { ComfortLevel } from '../types/pack';

interface LevelOption {
  level: ComfortLevel;
  title: string;
  hindi: string;
  description: string;
}

const LEVEL_OPTIONS: LevelOption[] = [
  {
    level: 'starting',
    title: 'Just starting',
    hindi: 'शुरुआत कर रहा हूँ',
    description: 'I only know basic ABCs & greeting words.',
  },
  {
    level: 'few_words',
    title: 'Know a few words',
    hindi: 'कुछ शब्द आते हैं',
    description: 'I understand simple words but struggle with full sentences.',
  },
  {
    level: 'can_read',
    title: 'Can read, shy to speak',
    hindi: 'पढ़ लेता हूँ, पर बोलने में झिझक है',
    description: 'I understand written English but freeze when speaking.',
  },
];

function BackArrowIcon() {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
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

function CheckmarkIcon() {
  return (
    <Svg width={14} height={14} viewBox="0 0 16 16" fill="none">
      <Path
        d="M3.5 8.5L6.5 11.5L12.5 5"
        stroke="#FFFFFF"
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function RocketIcon() {
  return (
    <Svg width={44} height={44} viewBox="0 0 44 44" fill="none">
      <G transform="rotate(45 22 22)">
        {/* Flame tail */}
        <Path
          d="M18.5 31.5 C18.5 35.5 20.5 38.5 22 41 C23.5 38.5 25.5 35.5 25.5 31.5 Z"
          fill="#F97316"
        />
        <Path
          d="M20 31.5 C20 34 21 36.2 22 37.8 C23 36.2 24 34 24 31.5 Z"
          fill="#FACC15"
        />
        {/* Side fins */}
        <Path
          d="M16 24 L11.5 29.5 C11 30.1 11.4 31 12.2 31 L16.5 29.5 Z"
          fill="#DC2626"
        />
        <Path
          d="M28 24 L32.5 29.5 C33 30.1 32.6 31 31.8 31 L27.5 29.5 Z"
          fill="#B91C1C"
        />
        {/* Engine collar */}
        <Path d="M18.2 29.5 H25.8 L24.8 32 H19.2 Z" fill="#4B5563" />
        {/* Rocket body */}
        <Path
          d="M22 4.5 C26.8 9.2 28.5 16.5 27.6 29.5 H16.4 C15.5 16.5 17.2 9.2 22 4.5 Z"
          fill="#E5E7EB"
          stroke="#9CA3AF"
          strokeWidth={0.8}
        />
        {/* Subtle shading on right half of body */}
        <Path
          d="M22 4.5 C26.8 9.2 28.5 16.5 27.6 29.5 H22 Z"
          fill="#CBD5E1"
          opacity={0.45}
        />
        {/* Red nose cone */}
        <Path
          d="M22 4.5 C24.6 7.1 26.2 10.2 27 13.8 H17 C17.8 10.2 19.4 7.1 22 4.5 Z"
          fill="#EF4444"
        />
        <Path
          d="M22 4.5 C24.6 7.1 26.2 10.2 27 13.8 H22 Z"
          fill="#DC2626"
          opacity={0.35}
        />
        {/* Porthole window */}
        <Circle cx={22} cy={19.5} r={3.6} fill="#38BDF8" stroke="#1E3A8A" strokeWidth={1.6} />
        <Circle cx={20.9} cy={18.5} r={1.1} fill="#E0F2FE" />
      </G>
    </Svg>
  );
}

function SpeechBubblesIcon({ isSelected }: { isSelected: boolean }) {
  return (
    <Svg width={44} height={44} viewBox="0 0 44 44" fill="none">
      {/* Top-left bubble with '?' */}
      <Path
        d="M5 17 C5 11.5 9.8 7 15.8 7 C21.8 7 26.6 11.5 26.6 17 C26.6 22.5 21.8 27 15.8 27 C13.5 27 11.4 26.3 9.7 25.2 L5.2 26.8 L6.8 22.6 C5.7 21 5 19.1 5 17 Z"
        fill="#CFD9EE"
      />
      <SvgText
        x={15.6}
        y={21.8}
        textAnchor="middle"
        fill="#475569"
        fontSize={14}
        fontWeight="700"
      >
        ?
      </SvgText>

      {/* Bottom-right overlapping bubble with 'A' */}
      <Path
        d="M17.4 27 C17.4 21.5 22.2 17 28.2 17 C34.2 17 39 21.5 39 27 C39 29.1 38.3 31 37.2 32.6 L38.8 36.8 L34.3 35.2 C32.6 36.3 30.5 37 28.2 37 C22.2 37 17.4 32.5 17.4 27 Z"
        fill="#9CB0D9"
        stroke={isSelected ? '#F3F2FE' : '#FFFFFF'}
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
    <Svg width={44} height={44} viewBox="0 0 44 44" fill="none">
      {/* Blue outer book cover */}
      <Path
        d="M5 13 C5 12 5.8 11.2 6.8 11.2 H37.2 C38.2 11.2 39 12 39 13 V33.5 C39 34.4 38.2 35.2 37.2 35.2 H6.8 C5.8 35.2 5 34.4 5 33.5 Z"
        fill="#5B8EC4"
      />
      {/* Left page */}
      <Path
        d="M7.5 12.2 C13 11.2 18.4 11.6 22 14 V33 C18.4 31.2 13 30.8 7.5 31.8 Z"
        fill="#F8FAFC"
        stroke="#94A3B8"
        strokeWidth={0.8}
      />
      {/* Right page */}
      <Path
        d="M36.5 12.2 C31 11.2 25.6 11.6 22 14 V33 C25.6 31.2 31 30.8 36.5 31.8 Z"
        fill="#FFFFFF"
        stroke="#94A3B8"
        strokeWidth={0.8}
      />
      {/* Spine shadow */}
      <Line x1={22} y1={14} x2={22} y2={33} stroke="#CBD5E1" strokeWidth={1.2} />
      {/* Subtle text lines left page */}
      <Line x1={10.5} y1={17} x2={19} y2={17.3} stroke="#CBD5E1" strokeWidth={1.3} strokeLinecap="round" />
      <Line x1={10.5} y1={20.5} x2={19} y2={20.8} stroke="#CBD5E1" strokeWidth={1.3} strokeLinecap="round" />
      <Line x1={10.5} y1={24} x2={19} y2={24.3} stroke="#CBD5E1" strokeWidth={1.3} strokeLinecap="round" />
      <Line x1={10.5} y1={27.5} x2={17.5} y2={27.7} stroke="#CBD5E1" strokeWidth={1.3} strokeLinecap="round" />
      {/* Subtle text lines right page */}
      <Line x1={25} y1={17.3} x2={33.5} y2={17} stroke="#CBD5E1" strokeWidth={1.3} strokeLinecap="round" />
      <Line x1={25} y1={20.8} x2={33.5} y2={20.5} stroke="#CBD5E1" strokeWidth={1.3} strokeLinecap="round" />
      <Line x1={25} y1={24.3} x2={33.5} y2={24} stroke="#CBD5E1" strokeWidth={1.3} strokeLinecap="round" />
      <Line x1={25} y1={27.7} x2={32} y2={27.5} stroke="#CBD5E1" strokeWidth={1.3} strokeLinecap="round" />
      {/* Bottom book spine edge */}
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

  const handleNext = async () => {
    await updateComfortLevel(selectedLevel);
    router.push('/onboarding-reminder');
  };

  return (
    <SafeAreaView className="flex-1 bg-canvas" edges={['top', 'bottom']}>
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: 22,
          paddingTop: 4,
          paddingBottom: 24,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Top bar: Back arrow + Step label + spacer for optical center */}
        <View className="flex-row items-center justify-between">
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={8}
            style={{ width: 44, height: 44, alignItems: 'flex-start', justifyContent: 'center' }}
          >
            <BackArrowIcon />
          </Pressable>
          <Text
            className="font-body text-muted"
            style={{ fontSize: 15, lineHeight: 20 }}
          >
            Step 2 of 3 • Comfort Level
          </Text>
          <View style={{ width: 44 }} />
        </View>

        {/* 3-segment progress bar (2 of 3 active) */}
        <View className="mt-2 flex-row gap-2">
          <View style={{ flex: 1, height: 6, borderRadius: 999, backgroundColor: '#4F46E5' }} />
          <View style={{ flex: 1, height: 6, borderRadius: 999, backgroundColor: '#4F46E5' }} />
          <View style={{ flex: 1, height: 6, borderRadius: 999, backgroundColor: '#E6E7EB' }} />
        </View>

        {/* Heading (English + Hindi) */}
        <View className="mt-7">
          <Text
            className="font-display text-ink"
            style={{ fontSize: 28, lineHeight: 34, letterSpacing: -0.4 }}
          >
            Where are you right now?
          </Text>
          <Text
            className="mt-1 font-hindi-bold text-ink"
            style={{ fontSize: 25, lineHeight: 38 }}
          >
            अभी आपकी इंग्लिश कैसी है?
          </Text>
          <Text
            className="mt-2.5 font-body text-muted"
            style={{ fontSize: 15.5, lineHeight: 23 }}
          >
            This helps us adjust the difficulty:
          </Text>
        </View>

        {/* 3 Selectable Comfort Level Cards */}
        <View className="mt-6 gap-4">
          {LEVEL_OPTIONS.map((option) => {
            const isSelected = selectedLevel === option.level;
            return (
              <Pressable
                key={option.level}
                onPress={() => setSelectedLevel(option.level)}
                accessibilityRole="radio"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`${option.title}, ${option.hindi}`}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'flex-start',
                  borderRadius: 18,
                  paddingHorizontal: isSelected ? 15.5 : 16,
                  paddingVertical: isSelected ? 15.5 : 16,
                  backgroundColor: isSelected ? '#F3F2FE' : '#FFFFFF',
                  borderWidth: isSelected ? 2 : 1.5,
                  borderColor: isSelected ? '#4F46E5' : '#E5E7EB',
                  opacity: pressed ? 0.96 : 1,
                })}
              >
                <View style={{ marginRight: 14, marginTop: 2 }}>
                  <LevelIcon level={option.level} isSelected={isSelected} />
                </View>

                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text
                    className="font-display text-ink"
                    style={{ fontSize: 17, lineHeight: 23 }}
                  >
                    {option.title}
                  </Text>
                  <Text
                    className="mt-0.5 font-hindi"
                    style={{
                      fontSize: 15,
                      lineHeight: 23,
                      color: isSelected ? '#4F46E5' : '#5C626E',
                    }}
                  >
                    {option.hindi}
                  </Text>
                  <Text
                    className="mt-1.5 font-body text-muted"
                    style={{ fontSize: 14, lineHeight: 20 }}
                  >
                    {option.description}
                  </Text>
                </View>

                {/* Right radio indicator */}
                <View
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: 13,
                    marginTop: 2,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: isSelected ? '#4F46E5' : '#FFFFFF',
                    borderWidth: isSelected ? 0 : 1.5,
                    borderColor: '#CBD0DC',
                  }}
                >
                  {isSelected ? <CheckmarkIcon /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>

        <View style={{ flex: 1, minHeight: 28 }} />

        {/* Primary Next CTA */}
        <Pressable
          onPress={() => void handleNext()}
          accessibilityRole="button"
          accessibilityLabel="Next"
          style={({ pressed }) => ({
            width: '100%',
            height: 56,
            borderRadius: 16,
            backgroundColor: '#4F46E5',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            paddingHorizontal: 20,
            opacity: pressed ? 0.92 : 1,
            transform: [{ scale: pressed ? 0.985 : 1 }],
            shadowColor: '#4F46E5',
            shadowOffset: { width: 0, height: 10 },
            shadowOpacity: 0.28,
            shadowRadius: 18,
            elevation: 8,
          })}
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
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
