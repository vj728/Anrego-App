import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { playUiBell, playUiSelect, playUiTick } from '../speech/feedback';
import { loadProgress, updateDailyReminder } from '../storage/progress';
import type { TimePeriod } from '../types/pack';

const CELEBRATION_IMAGE = require('../../assets/images/wel-screen-img-6.webp');

function wrapHour(h: number): number {
  const mod = ((h - 1) % 12 + 12) % 12;
  return mod + 1;
}

function wrapMinute(m: number): number {
  return ((m % 60) + 60) % 60;
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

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

function ChevronIcon({ direction }: { direction: 'up' | 'down' }) {
  return (
    <Svg width={14} height={8} viewBox="0 0 16 10" fill="none">
      <Path
        d={direction === 'up' ? 'M3 7.5L8 2.5L13 7.5' : 'M3 2.5L8 7.5L13 2.5'}
        stroke="#D1D5DF"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function TimeValueControl({
  display,
  onStep,
  accessibilityLabel,
}: {
  display: string;
  onStep: (delta: number) => void;
  accessibilityLabel: string;
}) {
  const dragAccumRef = useRef(0);
  const lastStepAtRef = useRef(0);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_evt, gs) =>
          Math.abs(gs.dy) > 8 && Math.abs(gs.dy) > Math.abs(gs.dx),
        onPanResponderGrant: () => {
          dragAccumRef.current = 0;
        },
        onPanResponderMove: (_evt, gs) => {
          const threshold = 24;
          const deltaSteps = Math.trunc((dragAccumRef.current - gs.dy) / threshold);
          if (deltaSteps !== 0) {
            const now = Date.now();
            if (now - lastStepAtRef.current >= 35) {
              dragAccumRef.current -= deltaSteps * threshold;
              lastStepAtRef.current = now;
              onStep(deltaSteps);
            }
          }
        },
      }),
    [onStep]
  );

  return (
    <View
      {...panResponder.panHandlers}
      style={{ alignItems: 'center', minWidth: 66 }}
    >
      <TouchableOpacity
        onPress={() => onStep(1)}
        activeOpacity={0.5}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={`Increase ${accessibilityLabel}`}
        style={{ height: 22, width: 50, alignItems: 'center', justifyContent: 'center' }}
      >
        <ChevronIcon direction="up" />
      </TouchableOpacity>

      <Text
        style={{
          fontFamily: 'Inter_500Medium',
          fontSize: 48,
          lineHeight: 54,
          color: '#181A1F',
          letterSpacing: -0.6,
          fontVariant: ['tabular-nums'],
        }}
      >
        {display}
      </Text>

      <TouchableOpacity
        onPress={() => onStep(-1)}
        activeOpacity={0.5}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={`Decrease ${accessibilityLabel}`}
        style={{ height: 22, width: 50, alignItems: 'center', justifyContent: 'center' }}
      >
        <ChevronIcon direction="down" />
      </TouchableOpacity>
    </View>
  );
}

export default function OnboardingReminderScreen() {
  const router = useRouter();
  const [hour, setHour] = useState(8);
  const [minute, setMinute] = useState(0);
  const [period, setPeriod] = useState<TimePeriod>('PM');

  useEffect(() => {
    let mounted = true;
    void loadProgress().then((progress) => {
      if (mounted && progress.dailyReminder) {
        setHour(wrapHour(progress.dailyReminder.hour));
        setMinute(wrapMinute(progress.dailyReminder.minute));
        setPeriod(progress.dailyReminder.period);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const stepHour = (delta: number) => {
    setHour((prev) => wrapHour(prev + delta));
    playUiTick();
  };

  const stepMinute = (delta: number) => {
    setMinute((prev) => wrapMinute(prev + delta * 5));
    playUiTick();
  };

  const togglePeriod = () => {
    setPeriod((prev) => (prev === 'AM' ? 'PM' : 'AM'));
    playUiSelect();
  };

  const handleSetReminder = async () => {
    playUiBell();
    await updateDailyReminder({ enabled: true, hour, minute, period });
    router.push('/onboarding-ready');
  };

  const handleSkip = async () => {
    playUiSelect();
    await updateDailyReminder({ enabled: false, hour, minute, period });
    router.push('/onboarding-ready');
  };

  return (
    <SafeAreaView className="flex-1 bg-canvas" edges={['top', 'bottom']}>
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: 24,
          paddingTop: 6,
          paddingBottom: 24,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Minimal top bar: back arrow + single thin progress bar (3/3) */}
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
              width: '100%',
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
            {'When should we\nremind you?'}
          </Text>
          <Text
            className="mt-2 font-hindi text-muted"
            style={{ fontSize: 19, lineHeight: 28 }}
          >
            कब याद दिलाएँ?
          </Text>
        </View>

        {/* Minimal Time Picker Card matching reference mockup 5.png */}
        <View
          style={{
            marginTop: 28,
            backgroundColor: '#FFFFFF',
            borderRadius: 16,
            borderWidth: 1.2,
            borderColor: '#DFE3EC',
            paddingVertical: 14,
            paddingHorizontal: 22,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            shadowColor: '#181A1F',
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.04,
            shadowRadius: 8,
            elevation: 2,
          }}
        >
          <TimeValueControl
            display={`${hour}`}
            onStep={stepHour}
            accessibilityLabel="hour"
          />

          <Text
            style={{
              width: 26,
              textAlign: 'center',
              fontFamily: 'Inter_500Medium',
              fontSize: 40,
              lineHeight: 46,
              color: '#9CA3AF',
              marginBottom: 4,
            }}
          >
            :
          </Text>

          <TimeValueControl
            display={pad2(minute)}
            onStep={stepMinute}
            accessibilityLabel="minute"
          />

          <TouchableOpacity
            onPress={togglePeriod}
            activeOpacity={0.65}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={`Switch period, currently ${period}`}
            style={{
              marginLeft: 20,
              paddingHorizontal: 10,
              paddingVertical: 8,
              borderRadius: 10,
            }}
          >
            <Text
              style={{
                fontFamily: 'Inter_500Medium',
                fontSize: 36,
                lineHeight: 42,
                color: '#6E7482',
              }}
            >
              {period}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={{ flex: 1, minHeight: 36 }} />

        {/* Primary Set reminder CTA */}
        <TouchableOpacity
          onPress={() => void handleSetReminder()}
          activeOpacity={0.88}
          accessibilityRole="button"
          accessibilityLabel="Set reminder"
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
            Set reminder
          </Text>
        </TouchableOpacity>

        {/* Secondary Not now text action */}
        <TouchableOpacity
          onPress={() => void handleSkip()}
          activeOpacity={0.6}
          accessibilityRole="button"
          accessibilityLabel="Not now"
          style={{
            marginTop: 14,
            height: 40,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text
            style={{
              fontFamily: 'Inter_500Medium',
              fontSize: 16.5,
              lineHeight: 22,
              color: '#646A78',
            }}
          >
            Not now
          </Text>
        </TouchableOpacity>

        {/* Preload celebration illustration for instant transition to Screen 6 */}
        <View
          pointerEvents="none"
          style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }}
          accessible={false}
          importantForAccessibility="no"
        >
          <Image
            source={CELEBRATION_IMAGE}
            style={{ width: 1, height: 1 }}
            cachePolicy="memory-disk"
            priority="high"
            transition={0}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
