import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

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

function getTimeOfDayLabels(hour12: number, period: TimePeriod): { en: string; hi: string } {
  const hour24 = (hour12 % 12) + (period === 'PM' ? 12 : 0);
  if (hour24 >= 5 && hour24 < 12) return { en: 'Morning', hi: 'सुबह का समय' };
  if (hour24 >= 12 && hour24 < 17) return { en: 'Afternoon', hi: 'दोपहर का समय' };
  if (hour24 >= 17 && hour24 < 21) return { en: 'Evening', hi: 'शाम का समय' };
  return { en: 'Night', hi: 'रात का समय' };
}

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

function AlarmClockIcon() {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={13} r={7.5} stroke="#4F46E5" strokeWidth={1.8} />
      <Path d="M12 9V13L14.5 14.5" stroke="#4F46E5" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M5.5 5.5L8 3.5M18.5 5.5L16 3.5" stroke="#4F46E5" strokeWidth={1.8} strokeLinecap="round" />
      <Path d="M7.5 19.5L6 21M16.5 19.5L18 21" stroke="#4F46E5" strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

function LightbulbIcon() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 3 C8.4 3 5.5 5.9 5.5 9.5 C5.5 11.9 6.8 14 8.7 15.1 C9.2 15.4 9.5 16 9.5 16.6 V17 H14.5 V16.6 C14.5 16 14.8 15.4 15.3 15.1 C17.2 14 18.5 11.9 18.5 9.5 C18.5 5.9 15.6 3 12 3 Z"
        fill="#FEF08A"
        stroke="#CA8A04"
        strokeWidth={1.2}
      />
      <Rect x={9.5} y={17} width={5} height={2.2} rx={0.8} fill="#9CA3AF" />
      <Rect x={10.2} y={19.6} width={3.6} height={1.8} rx={0.9} fill="#6B7280" />
      <Line x1={12} y1={13.5} x2={12} y2={16.5} stroke="#D97706" strokeWidth={1.2} />
    </Svg>
  );
}

function ReminderToggle({
  value,
  onToggle,
}: {
  value: boolean;
  onToggle: () => void;
}) {
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel="Toggle daily reminder"
      hitSlop={6}
      style={{
        width: 54,
        height: 30,
        borderRadius: 15,
        backgroundColor: value ? '#10B981' : '#CBD0DC',
        padding: 3,
        justifyContent: 'center',
        alignItems: value ? 'flex-end' : 'flex-start',
      }}
    >
      <View
        style={{
          width: 24,
          height: 24,
          borderRadius: 12,
          backgroundColor: '#FFFFFF',
          shadowColor: '#000000',
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: 0.16,
          shadowRadius: 2,
          elevation: 2,
        }}
      />
    </Pressable>
  );
}

function WheelColumn({
  value,
  wrap,
  onStep,
  disabled,
  accessibilityLabelPrefix,
}: {
  value: number;
  wrap: (n: number) => number;
  onStep: (delta: number) => void;
  disabled: boolean;
  accessibilityLabelPrefix: string;
}) {
  const dragAccumRef = useRef(0);
  const lastStepAtRef = useRef(0);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_evt, gs) =>
          !disabled && Math.abs(gs.dy) > 8 && Math.abs(gs.dy) > Math.abs(gs.dx),
        onPanResponderGrant: () => {
          dragAccumRef.current = 0;
        },
        onPanResponderMove: (_evt, gs) => {
          const threshold = 26;
          const deltaSteps = Math.trunc((dragAccumRef.current - gs.dy) / threshold);
          if (deltaSteps !== 0) {
            const now = Date.now();
            if (now - lastStepAtRef.current >= 30) {
              dragAccumRef.current -= deltaSteps * threshold;
              lastStepAtRef.current = now;
              onStep(deltaSteps);
            }
          }
        },
      }),
    [disabled, onStep]
  );

  const offsets = [-2, -1, 0, 1, 2];

  return (
    <View
      {...panResponder.panHandlers}
      style={{ width: 58, alignItems: 'center' }}
    >
      {offsets.map((offset) => {
        const displayNum = wrap(value + offset);
        const isCenter = offset === 0;
        const isAdjacent = Math.abs(offset) === 1;
        return (
          <Pressable
            key={offset}
            disabled={disabled || isCenter}
            onPress={() => onStep(offset)}
            accessibilityRole="button"
            accessibilityLabel={`${accessibilityLabelPrefix} ${pad2(displayNum)}`}
            style={{
              width: 58,
              height: isCenter ? 46 : 38,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text
              style={{
                fontFamily: isCenter ? 'Outfit_600SemiBold' : 'Inter_500Medium',
                fontSize: isCenter ? 25 : isAdjacent ? 18 : 17,
                lineHeight: isCenter ? 30 : 22,
                color: isCenter ? '#181A1F' : isAdjacent ? '#6B7280' : '#8B919E',
                opacity: isCenter ? 1 : isAdjacent ? 0.8 : 0.6,
              }}
            >
              {pad2(displayNum)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function OnboardingReminderScreen() {
  const router = useRouter();
  const [enabled, setEnabled] = useState(true);
  const [hour, setHour] = useState(8);
  const [minute, setMinute] = useState(0);
  const [period, setPeriod] = useState<TimePeriod>('PM');

  useEffect(() => {
    let mounted = true;
    void loadProgress().then((progress) => {
      if (mounted && progress.dailyReminder) {
        setEnabled(progress.dailyReminder.enabled);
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
  };

  const stepMinute = (delta: number) => {
    setMinute((prev) => wrapMinute(prev + delta));
  };

  const timeLabels = getTimeOfDayLabels(hour, period);

  const handleConfirm = async () => {
    await updateDailyReminder({ enabled, hour, minute, period });
    router.push('/onboarding-ready');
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
            Step 3 of 3 • Daily Reminder
          </Text>
          <View style={{ width: 44 }} />
        </View>

        {/* 3-segment progress bar (all 3 active) */}
        <View className="mt-2 flex-row gap-2">
          <View style={{ flex: 1, height: 6, borderRadius: 999, backgroundColor: '#4F46E5' }} />
          <View style={{ flex: 1, height: 6, borderRadius: 999, backgroundColor: '#4F46E5' }} />
          <View style={{ flex: 1, height: 6, borderRadius: 999, backgroundColor: '#4F46E5' }} />
        </View>

        {/* Heading (English + Hindi) */}
        <View className="mt-7">
          <Text
            className="font-display text-ink"
            style={{ fontSize: 28, lineHeight: 34, letterSpacing: -0.4 }}
          >
            When should we remind you?
          </Text>
          <Text
            className="mt-1 font-hindi-bold text-ink"
            style={{ fontSize: 25, lineHeight: 38 }}
          >
            कब याद दिलाएं?
          </Text>
          <Text
            className="mt-2.5 font-body text-muted"
            style={{ fontSize: 15.5, lineHeight: 23 }}
          >
            Daily streak reminders help you build a habit:
          </Text>
        </View>

        {/* White Daily Reminder Card */}
        <View
          className="mt-6 bg-surface"
          style={{
            borderRadius: 20,
            borderWidth: 1,
            borderColor: '#ECEEF3',
            shadowColor: '#181A1F',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.05,
            shadowRadius: 12,
            elevation: 2,
          }}
        >
          {/* Card Header Row */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingHorizontal: 18,
              paddingVertical: 16,
              borderBottomWidth: 1,
              borderBottomColor: '#ECEEF3',
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <AlarmClockIcon />
              <Text
                className="font-display text-ink"
                style={{ fontSize: 18, lineHeight: 24 }}
              >
                Daily Reminder
              </Text>
            </View>
            <ReminderToggle value={enabled} onToggle={() => setEnabled((prev) => !prev)} />
          </View>

          {/* Time Wheel + AM/PM Controls */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingHorizontal: 16,
              paddingVertical: 18,
              opacity: enabled ? 1 : 0.38,
            }}
            pointerEvents={enabled ? 'auto' : 'none'}
          >
            {/* Wheels container with continuous lavender highlight bar */}
            <View style={{ position: 'relative', flexDirection: 'row', alignItems: 'center' }}>
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  left: -4,
                  right: -4,
                  top: 76,
                  height: 46,
                  borderRadius: 12,
                  backgroundColor: '#F3F2FE',
                }}
              />
              <WheelColumn
                value={hour}
                wrap={wrapHour}
                onStep={stepHour}
                disabled={!enabled}
                accessibilityLabelPrefix="Select hour"
              />
              <Text
                style={{
                  width: 18,
                  textAlign: 'center',
                  fontFamily: 'Outfit_700Bold',
                  fontSize: 22,
                  lineHeight: 26,
                  color: '#181A1F',
                }}
              >
                :
              </Text>
              <WheelColumn
                value={minute}
                wrap={wrapMinute}
                onStep={stepMinute}
                disabled={!enabled}
                accessibilityLabelPrefix="Select minute"
              />
            </View>

            {/* Right column: Time-of-day label + AM/PM toggle + Hindi label */}
            <View style={{ alignItems: 'center', marginLeft: 8 }}>
              <Text
                className="font-display text-ink"
                style={{ fontSize: 14.5, lineHeight: 20, marginBottom: 10 }}
              >
                {timeLabels.en}
              </Text>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {(['AM', 'PM'] as TimePeriod[]).map((p) => {
                  const isActive = period === p;
                  return (
                    <Pressable
                      key={p}
                      onPress={() => setPeriod(p)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: isActive }}
                      accessibilityLabel={p}
                      style={{
                        minWidth: 50,
                        height: 38,
                        borderRadius: 10,
                        alignItems: 'center',
                        justifyContent: 'center',
                        paddingHorizontal: 10,
                        backgroundColor: isActive ? '#F3F2FE' : '#FFFFFF',
                        borderWidth: isActive ? 1.5 : 1.2,
                        borderColor: isActive ? '#4F46E5' : '#D1D5DB',
                      }}
                    >
                      <Text
                        className="font-body-semibold"
                        style={{
                          fontSize: 14.5,
                          lineHeight: 18,
                          color: isActive ? '#4F46E5' : '#181A1F',
                        }}
                      >
                        {p}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <Text
                className="font-hindi text-muted"
                style={{ fontSize: 13.5, lineHeight: 20, marginTop: 10 }}
              >
                {timeLabels.hi}
              </Text>
            </View>
          </View>
        </View>

        {/* Habit tip */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'flex-start',
            marginTop: 22,
            paddingHorizontal: 4,
            gap: 8,
          }}
        >
          <View style={{ marginTop: 1 }}>
            <LightbulbIcon />
          </View>
          <Text
            className="flex-1 font-body text-muted"
            style={{ fontSize: 14, lineHeight: 21 }}
          >
            <Text style={{ fontFamily: 'Inter_600SemiBold', color: '#4B5563' }}>
              Habit tip:{' '}
            </Text>
            Evening practice after dinner works best for most learners!
          </Text>
        </View>

        <View style={{ flex: 1, minHeight: 28 }} />

        {/* Primary CTA */}
        <Pressable
          onPress={() => void handleConfirm()}
          accessibilityRole="button"
          accessibilityLabel={enabled ? 'Set Reminder and Start' : 'Continue'}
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
            {enabled ? 'Set Reminder & Start' : 'Continue'}
          </Text>
          <NextArrowIcon />
        </Pressable>

        {/* Preload celebration illustration for instant transition to Step 6 */}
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
