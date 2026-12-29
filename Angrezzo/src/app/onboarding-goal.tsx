import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

import { loadProgress, updateDailyGoal } from '../storage/progress';
import type { DailyGoalMinutes } from '../types/pack';

interface GoalOption {
  minutes: DailyGoalMinutes;
  title: string;
  hindi: string;
  description?: string;
  badge?: string;
}

const GOAL_OPTIONS: GoalOption[] = [
  {
    minutes: 5,
    title: '5 min / day • Casual',
    hindi: 'थोड़ा सा',
    description: 'Ideal for super busy days',
  },
  {
    minutes: 10,
    title: '10 min / day • Steady',
    hindi: 'सबसे बढ़िया',
    badge: 'POPULAR • RECOMMENDED',
  },
  {
    minutes: 15,
    title: '15 min / day • Fast',
    hindi: 'तेज़ गति',
    description: 'For quicker speaking progress',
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

function StopwatchIcon({ minutes }: { minutes: DailyGoalMinutes }) {
  return (
    <Svg width={44} height={44} viewBox="0 0 44 44" fill="none">
      {/* Top crown */}
      <Rect x={19} y={3} width={6} height={3} rx={1.2} fill="#9CA3AF" />
      <Rect x={20.5} y={6} width={3} height={3} fill="#9CA3AF" />
      {/* Side pusher */}
      <Path
        d="M32.5 10.5L35 8L37 10L34.5 12.5Z"
        fill={minutes === 5 ? '#9CA3AF' : '#F59E0B'}
      />
      {/* Outer metallic bezel */}
      <Circle cx={22} cy={25} r={15.5} fill="#E5E7EB" stroke="#6B7280" strokeWidth={1.6} />
      {/* Dial face */}
      <Circle cx={22} cy={25} r={12.5} fill="#FFFFFF" stroke="#9CA3AF" strokeWidth={1} />

      {/* Colored progress wedge matching design/wel-screen-3.png */}
      {minutes === 10 ? (
        <Path d="M22 25 L22 13.5 A11.5 11.5 0 0 1 33.5 25 Z" fill="#F8C268" />
      ) : null}
      {minutes === 15 ? (
        <>
          <Path d="M22 25 L22 13.5 A11.5 11.5 0 0 1 30.2 16.9 Z" fill="#F36D5E" />
          <Path d="M22 25 L30.2 16.9 A11.5 11.5 0 0 1 33.5 25 Z" fill="#F8C268" />
        </>
      ) : null}

      {/* Dial ticks */}
      <Line x1={22} y1={13.5} x2={22} y2={15.5} stroke="#6B7280" strokeWidth={1.2} />
      <Line x1={22} y1={34.5} x2={22} y2={36.5} stroke="#6B7280" strokeWidth={1.2} />
      <Line x1={10.5} y1={25} x2={12.5} y2={25} stroke="#6B7280" strokeWidth={1.2} />
      <Line x1={31.5} y1={25} x2={33.5} y2={25} stroke="#6B7280" strokeWidth={1.2} />

      {/* Clock hand */}
      <Line
        x1={22}
        y1={25}
        x2={minutes === 5 ? 25.5 : 22}
        y2={minutes === 5 ? 16.5 : 16}
        stroke={minutes === 5 ? '#EF4444' : '#6B7280'}
        strokeWidth={1.6}
        strokeLinecap="round"
      />
      <Circle cx={22} cy={25} r={1.8} fill="#6B7280" />
    </Svg>
  );
}

export default function OnboardingGoalScreen() {
  const router = useRouter();
  const [selectedGoal, setSelectedGoal] = useState<DailyGoalMinutes>(10);

  useEffect(() => {
    let mounted = true;
    void loadProgress().then((progress) => {
      if (mounted && progress.dailyGoalMinutes) {
        setSelectedGoal(progress.dailyGoalMinutes);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const handleNext = async () => {
    await updateDailyGoal(selectedGoal);
    router.push('/onboarding-level');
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
            Step 1 of 3 • Daily Goal
          </Text>
          <View style={{ width: 44 }} />
        </View>

        {/* 3-segment progress bar */}
        <View className="mt-2 flex-row gap-2">
          <View style={{ flex: 1, height: 6, borderRadius: 999, backgroundColor: '#4F46E5' }} />
          <View style={{ flex: 1, height: 6, borderRadius: 999, backgroundColor: '#E6E7EB' }} />
          <View style={{ flex: 1, height: 6, borderRadius: 999, backgroundColor: '#E6E7EB' }} />
        </View>

        {/* Heading (English + Hindi) */}
        <View className="mt-7">
          <Text
            className="font-display text-ink"
            style={{ fontSize: 28, lineHeight: 34, letterSpacing: -0.4 }}
          >
            How much time do you have?
          </Text>
          <Text
            className="mt-1 font-hindi-bold text-ink"
            style={{ fontSize: 25, lineHeight: 38 }}
          >
            रोज़ कितना समय देंगे?
          </Text>
          <Text
            className="mt-2.5 font-body text-muted"
            style={{ fontSize: 15.5, lineHeight: 23 }}
          >
            Choose how long you want to practice each day:
          </Text>
        </View>

        {/* 3 Selectable Daily Goal Cards */}
        <View className="mt-6 gap-4">
          {GOAL_OPTIONS.map((option) => {
            const isSelected = selectedGoal === option.minutes;
            return (
              <Pressable
                key={option.minutes}
                onPress={() => setSelectedGoal(option.minutes)}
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
                  <StopwatchIcon minutes={option.minutes} />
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

                  {option.badge ? (
                    <View
                      style={{
                        alignSelf: 'flex-start',
                        marginTop: 8,
                        borderRadius: 999,
                        backgroundColor: '#CEFDED',
                        paddingHorizontal: 11,
                        paddingVertical: 4,
                      }}
                    >
                      <Text
                        className="font-body-semibold"
                        style={{
                          fontSize: 11,
                          lineHeight: 14,
                          letterSpacing: 0.4,
                          color: '#065F46',
                        }}
                      >
                        {option.badge}
                      </Text>
                    </View>
                  ) : null}

                  {option.description ? (
                    <Text
                      className="mt-1.5 font-body text-muted"
                      style={{ fontSize: 14, lineHeight: 20 }}
                    >
                      {option.description}
                    </Text>
                  ) : null}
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
