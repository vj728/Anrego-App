import { useEffect } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import Reanimated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { playUiNext, playUiSelect } from '../speech/feedback';

export type BreatherStep = 1 | 2 | 3;

interface BreatherCopy {
  titleEn: string;
  titleHi: string;
  nextLabel: string;
}

const BREATHER_COPY: Record<BreatherStep, BreatherCopy> = {
  1: {
    titleEn: 'Step 1 done!',
    titleHi: 'स्टेप 1 पूरा हुआ!',
    nextLabel: 'Next: Build the sentence',
  },
  2: {
    titleEn: 'Nice work!',
    titleHi: 'बढ़िया!',
    nextLabel: 'Next: Say it out loud',
  },
  3: {
    titleEn: "You're doing great!",
    titleHi: 'बहुत अच्छे!',
    nextLabel: 'Final step: Answer in English',
  },
};

function CheckBadgeIcon() {
  return (
    <Svg width={36} height={36} viewBox="0 0 24 24" fill="none">
      <Path
        d="M5 13L9.5 17.5L19 7"
        stroke="#047857"
        strokeWidth={2.8}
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

interface StepBreatherCardProps {
  completedStep: BreatherStep;
  onContinue: () => void;
  nextLabelOverride?: string;
  buttonLabelOverride?: string;
}

/**
 * Simple manual checkpoint shown between lesson steps (1→2, 2→3, 3→4).
 * Plays one soft chime on mount and advances only when the user taps Continue.
 */
export function StepBreatherCard({
  completedStep,
  onContinue,
  nextLabelOverride,
  buttonLabelOverride,
}: StepBreatherCardProps) {
  const copy = BREATHER_COPY[completedStep];
  const nextLabel = nextLabelOverride ?? copy.nextLabel;
  const buttonLabel = buttonLabelOverride ?? 'Continue';

  const cardOpacity = useSharedValue(0);
  const cardScale = useSharedValue(0.95);
  const cardY = useSharedValue(18);
  const badgeScale = useSharedValue(0.75);

  const cardAnimatedStyle = useAnimatedStyle(() => ({
    opacity: cardOpacity.value,
    transform: [{ translateY: cardY.value }, { scale: cardScale.value }],
  }));

  const badgeAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: badgeScale.value }],
  }));

  useEffect(() => {
    playUiNext();
    cardOpacity.value = withTiming(1, { duration: 220 });
    cardY.value = withSpring(0, { damping: 20, stiffness: 190 });
    cardScale.value = withSpring(1, { damping: 18, stiffness: 180 });
    badgeScale.value = withSpring(1, { damping: 13, stiffness: 200 });
  }, [badgeScale, cardOpacity, cardScale, cardY]);

  const handleContinue = () => {
    playUiSelect();
    onContinue();
  };

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={{ flex: 1, backgroundColor: '#FAF9F6' }}
    >
      <View
        style={{
          flex: 1,
          paddingHorizontal: 22,
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        <Reanimated.View
          style={[
            {
              width: '100%',
              backgroundColor: '#FFFFFF',
              borderRadius: 24,
              borderWidth: 1,
              borderColor: '#ECEEF2',
              paddingHorizontal: 24,
              paddingVertical: 36,
              alignItems: 'center',
              shadowColor: '#181A1F',
              shadowOffset: { width: 0, height: 8 },
              shadowOpacity: 0.06,
              shadowRadius: 18,
              elevation: 4,
            },
            cardAnimatedStyle,
          ]}
        >
          {/* Checkmark icon badge */}
          <Reanimated.View
            style={[
              {
                width: 76,
                height: 76,
                borderRadius: 38,
                backgroundColor: '#ECFDF5',
                borderWidth: 1.5,
                borderColor: '#A7F3D0',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 22,
              },
              badgeAnimatedStyle,
            ]}
          >
            <CheckBadgeIcon />
          </Reanimated.View>

          {/* Short heading */}
          <Text
            style={{
              fontFamily: 'Outfit_700Bold',
              fontSize: 28,
              lineHeight: 34,
              letterSpacing: -0.3,
              color: '#181A1F',
              textAlign: 'center',
            }}
          >
            {copy.titleEn}
          </Text>

          <Text
            style={{
              marginTop: 6,
              fontFamily: 'NotoSansDevanagari_500Medium',
              fontSize: 17,
              lineHeight: 24,
              color: '#5C626E',
              textAlign: 'center',
            }}
          >
            {copy.titleHi}
          </Text>

          {/* 4-step progress row */}
          <View
            accessibilityLabel={`Step ${completedStep} of 4 completed`}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              marginTop: 26,
              marginBottom: 22,
            }}
          >
            {[1, 2, 3, 4].map((step) => {
              const filled = step <= completedStep;
              return (
                <View
                  key={step}
                  style={{
                    width: filled ? 28 : 10,
                    height: 10,
                    borderRadius: 999,
                    backgroundColor: filled ? '#4F46E5' : '#E5E7EB',
                  }}
                />
              );
            })}
          </View>

          {/* Single-line next-step preview */}
          <Text
            style={{
              fontFamily: 'Inter_500Medium',
              fontSize: 15.5,
              lineHeight: 22,
              color: '#4B5563',
              textAlign: 'center',
            }}
          >
            {nextLabel}
          </Text>
        </Reanimated.View>
      </View>

      <View
        style={{
          paddingHorizontal: 22,
          paddingTop: 12,
          paddingBottom: 22,
        }}
      >
        <TouchableOpacity
          onPress={handleContinue}
          activeOpacity={0.88}
          accessibilityRole="button"
          accessibilityLabel={`${buttonLabel}. ${nextLabel}`}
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
            {buttonLabel}
          </Text>
          <NextArrowIcon />
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
