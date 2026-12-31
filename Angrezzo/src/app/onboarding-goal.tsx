import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { playUiNext, playUiSelect } from '../speech/feedback';
import { loadProgress, updateDailyGoal } from '../storage/progress';
import type { DailyGoalMinutes } from '../types/pack';

interface GoalOption {
  minutes: DailyGoalMinutes;
  label: string;
}

const GOAL_OPTIONS: GoalOption[] = [
  { minutes: 5, label: '5 min' },
  { minutes: 10, label: '10 min' },
  { minutes: 15, label: '15 min' },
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

function ClockIcon({ selected }: { selected: boolean }) {
  const stroke = selected ? '#4F46E5' : '#5C626E';
  return (
    <Svg width={26} height={26} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={9} stroke={stroke} strokeWidth={1.8} />
      <Path
        d="M12 7.2V12L15.2 14"
        stroke={stroke}
        strokeWidth={1.8}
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

  const handleSelect = (minutes: DailyGoalMinutes) => {
    setSelectedGoal(minutes);
    playUiSelect();
  };

  const handleNext = async () => {
    playUiNext();
    await updateDailyGoal(selectedGoal);
    router.push('/onboarding-level');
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
        {/* Minimal top bar: back arrow + single thin progress bar (1/3) */}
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
              width: '33%',
              borderRadius: 999,
              backgroundColor: '#4F46E5',
            }}
          />
        </View>

        <View style={{ flex: 0.7, minHeight: 28 }} />

        {/* Heading (English + calm Hindi subtitle) */}
        <View>
          <Text
            className="font-display text-ink"
            style={{ fontSize: 30, lineHeight: 37, letterSpacing: -0.45 }}
          >
            {'How much time do you\nhave?'}
          </Text>
          <Text
            className="mt-2 font-hindi text-muted"
            style={{ fontSize: 19, lineHeight: 28 }}
          >
            रोज़ कितना समय देंगे?
          </Text>
        </View>

        {/* 3 Minimal Selectable Time Cards */}
        <View style={{ marginTop: 28, gap: 14 }}>
          {GOAL_OPTIONS.map((option) => {
            const isSelected = selectedGoal === option.minutes;
            return (
              <TouchableOpacity
                key={option.minutes}
                onPress={() => handleSelect(option.minutes)}
                activeOpacity={0.86}
                accessibilityRole="radio"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={option.label}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  height: 68,
                  borderRadius: 15,
                  paddingHorizontal: 20,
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
                <View style={{ marginRight: 16 }}>
                  <ClockIcon selected={isSelected} />
                </View>

                <Text
                  style={{
                    flex: 1,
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
