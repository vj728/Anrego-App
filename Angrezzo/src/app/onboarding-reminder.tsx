import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { playUiBell, playUiSelect, playUiTick } from '../speech/feedback';
import { loadProgress, updateDailyReminder } from '../storage/progress';
import type { TimePeriod } from '../types/pack';

const CELEBRATION_IMAGE = require('../../assets/images/wel-screen-img-6.webp');

const ITEM_HEIGHT = 48;
const VISIBLE_ROWS = 3;
const WHEEL_HEIGHT = ITEM_HEIGHT * VISIBLE_ROWS;

const HOURS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;
const MINUTES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55] as const;

const QUICK_PRESETS: readonly {
  label: string;
  hour: number;
  minute: number;
  period: TimePeriod;
}[] = [
  { label: '7 AM', hour: 7, minute: 0, period: 'AM' },
  { label: '9 AM', hour: 9, minute: 0, period: 'AM' },
  { label: '7 PM', hour: 7, minute: 0, period: 'PM' },
  { label: '8 PM', hour: 8, minute: 0, period: 'PM' },
];

function wrapHour(h: number): number {
  const mod = ((h - 1) % 12 + 12) % 12;
  return mod + 1;
}

function snapMinuteToFive(m: number): number {
  const normalized = ((m % 60) + 60) % 60;
  return (Math.round(normalized / 5) * 5) % 60;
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

interface WheelColumnProps {
  values: readonly number[];
  selectedValue: number;
  formatValue?: (val: number) => string;
  onSelect: (val: number) => void;
  accessibilityLabel: string;
}

function WheelColumn({
  values,
  selectedValue,
  formatValue = (v) => String(v),
  onSelect,
  accessibilityLabel,
}: WheelColumnProps) {
  const scrollRef = useRef<ScrollView>(null);
  const activeIdx = Math.max(0, values.indexOf(selectedValue));
  const lastIndexRef = useRef(activeIdx);
  const isUserScrollingRef = useRef(false);
  const hasMountedRef = useRef(false);

  // Scroll wheel smoothly whenever value changes externally (initial load or preset tap).
  useEffect(() => {
    const targetIdx = Math.max(0, values.indexOf(selectedValue));
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      lastIndexRef.current = targetIdx;
      requestAnimationFrame(() => {
        scrollRef.current?.scrollTo({ y: targetIdx * ITEM_HEIGHT, animated: false });
      });
      return;
    }
    if (!isUserScrollingRef.current && targetIdx !== lastIndexRef.current) {
      lastIndexRef.current = targetIdx;
      scrollRef.current?.scrollTo({ y: targetIdx * ITEM_HEIGHT, animated: true });
    }
  }, [selectedValue, values]);

  const commitIndex = useCallback(
    (offsetY: number, emitFinal: boolean) => {
      const rawIdx = Math.round(offsetY / ITEM_HEIGHT);
      const clampedIdx = Math.max(0, Math.min(values.length - 1, rawIdx));
      if (clampedIdx !== lastIndexRef.current) {
        lastIndexRef.current = clampedIdx;
        playUiTick();
        onSelect(values[clampedIdx]);
      } else if (emitFinal && values[clampedIdx] !== selectedValue) {
        onSelect(values[clampedIdx]);
      }
    },
    [onSelect, selectedValue, values]
  );

  const handleScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (!isUserScrollingRef.current) return;
      commitIndex(e.nativeEvent.contentOffset.y, false);
    },
    [commitIndex]
  );

  const handleScrollBeginDrag = useCallback(() => {
    isUserScrollingRef.current = true;
  }, []);

  const handleMomentumScrollEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      commitIndex(e.nativeEvent.contentOffset.y, true);
      isUserScrollingRef.current = false;
    },
    [commitIndex]
  );

  const handleScrollEndDrag = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const vy = Math.abs(e.nativeEvent.velocity?.y ?? 0);
      if (vy < 0.05) {
        commitIndex(e.nativeEvent.contentOffset.y, true);
        isUserScrollingRef.current = false;
      }
    },
    [commitIndex]
  );

  const handleTapItem = useCallback(
    (index: number) => {
      isUserScrollingRef.current = false;
      scrollRef.current?.scrollTo({ y: index * ITEM_HEIGHT, animated: true });
      if (index !== lastIndexRef.current) {
        lastIndexRef.current = index;
        playUiTick();
        onSelect(values[index]);
      }
    },
    [onSelect, values]
  );

  return (
    <View
      accessibilityLabel={accessibilityLabel}
      style={{ width: 78, height: WHEEL_HEIGHT, overflow: 'hidden' }}
    >
      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_HEIGHT}
        decelerationRate="fast"
        bounces={false}
        overScrollMode="never"
        nestedScrollEnabled
        scrollEventThrottle={16}
        onScrollBeginDrag={handleScrollBeginDrag}
        onScroll={handleScroll}
        onScrollEndDrag={handleScrollEndDrag}
        onMomentumScrollEnd={handleMomentumScrollEnd}
        contentContainerStyle={{ paddingVertical: ITEM_HEIGHT }}
      >
        {values.map((val, idx) => {
          const isSelected = val === selectedValue;
          return (
            <TouchableOpacity
              key={val}
              onPress={() => handleTapItem(idx)}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={`${accessibilityLabel} ${formatValue(val)}`}
              accessibilityState={{ selected: isSelected }}
              style={{
                height: ITEM_HEIGHT,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text
                style={{
                  fontFamily: isSelected ? 'Outfit_700Bold' : 'Inter_500Medium',
                  fontSize: isSelected ? 34 : 23,
                  lineHeight: isSelected ? 38 : 28,
                  color: isSelected ? '#181A1F' : '#A0A7B4',
                  opacity: isSelected ? 1 : 0.6,
                  fontVariant: ['tabular-nums'],
                }}
              >
                {formatValue(val)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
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
        setMinute(snapMinuteToFive(progress.dailyReminder.minute));
        setPeriod(progress.dailyReminder.period);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const handleSelectPeriod = (next: TimePeriod) => {
    if (next === period) return;
    setPeriod(next);
    playUiSelect();
  };

  const handlePresetPress = (preset: (typeof QUICK_PRESETS)[number]) => {
    setHour(preset.hour);
    setMinute(preset.minute);
    setPeriod(preset.period);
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
      {/* Plain View (not ScrollView) so wheel scrolling never fights an outer scroller */}
      <View
        style={{
          flex: 1,
          paddingHorizontal: 24,
          paddingTop: 6,
          paddingBottom: 24,
        }}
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

        <View style={{ flex: 0.65, minHeight: 24 }} />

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

        {/* Smooth native-feel wheel picker card */}
        <View
          style={{
            marginTop: 26,
            backgroundColor: '#FFFFFF',
            borderRadius: 20,
            borderWidth: 1.2,
            borderColor: '#E2E6EF',
            paddingVertical: 14,
            paddingHorizontal: 18,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            shadowColor: '#181A1F',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.05,
            shadowRadius: 12,
            elevation: 2,
          }}
        >
          {/* Unified Hour : Minute wheel region with soft centered highlight strip */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              position: 'relative',
              paddingHorizontal: 8,
            }}
          >
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: ITEM_HEIGHT,
                height: ITEM_HEIGHT,
                borderRadius: 12,
                backgroundColor: '#EEF2FF',
                borderWidth: 1,
                borderColor: '#DCE3FE',
              }}
            />

            <WheelColumn
              values={HOURS}
              selectedValue={hour}
              onSelect={setHour}
              accessibilityLabel="Hour"
            />

            <Text
              style={{
                width: 18,
                textAlign: 'center',
                fontFamily: 'Outfit_700Bold',
                fontSize: 30,
                lineHeight: 34,
                color: '#4F46E5',
                marginBottom: 2,
              }}
            >
              :
            </Text>

            <WheelColumn
              values={MINUTES}
              selectedValue={minute}
              formatValue={pad2}
              onSelect={setMinute}
              accessibilityLabel="Minute"
            />
          </View>

          {/* Crisp stacked AM / PM segmented toggle */}
          <View
            style={{
              marginLeft: 18,
              backgroundColor: '#F3F4F6',
              borderRadius: 14,
              padding: 4,
              gap: 4,
            }}
          >
            {(['AM', 'PM'] as const).map((option) => {
              const isSelected = period === option;
              return (
                <TouchableOpacity
                  key={option}
                  onPress={() => handleSelectPeriod(option)}
                  activeOpacity={0.78}
                  accessibilityRole="button"
                  accessibilityLabel={option}
                  accessibilityState={{ selected: isSelected }}
                  style={{
                    minWidth: 62,
                    height: 44,
                    borderRadius: 10,
                    backgroundColor: isSelected ? '#FFFFFF' : 'transparent',
                    alignItems: 'center',
                    justifyContent: 'center',
                    shadowColor: isSelected ? '#181A1F' : 'transparent',
                    shadowOffset: { width: 0, height: 1 },
                    shadowOpacity: isSelected ? 0.08 : 0,
                    shadowRadius: 3,
                    elevation: isSelected ? 1 : 0,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: isSelected ? 'Inter_700Bold' : 'Inter_500Medium',
                      fontSize: 16,
                      lineHeight: 20,
                      color: isSelected ? '#4F46E5' : '#6B7280',
                      includeFontPadding: false,
                    }}
                  >
                    {option}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* One-tap quick presets */}
        <View
          style={{
            marginTop: 14,
            flexDirection: 'row',
            gap: 8,
            justifyContent: 'center',
          }}
        >
          {QUICK_PRESETS.map((preset) => {
            const isMatch =
              hour === preset.hour &&
              minute === preset.minute &&
              period === preset.period;
            return (
              <TouchableOpacity
                key={preset.label}
                onPress={() => handlePresetPress(preset)}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel={`Set reminder to ${preset.label}`}
                accessibilityState={{ selected: isMatch }}
                style={{
                  flex: 1,
                  height: 38,
                  borderRadius: 10,
                  backgroundColor: isMatch ? '#EEF2FF' : '#FFFFFF',
                  borderWidth: 1,
                  borderColor: isMatch ? '#C7D2FE' : '#E5E7EB',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text
                  style={{
                    fontFamily: isMatch ? 'Inter_600SemiBold' : 'Inter_500Medium',
                    fontSize: 13.5,
                    lineHeight: 18,
                    color: isMatch ? '#4338CA' : '#5C626E',
                    includeFontPadding: false,
                  }}
                >
                  {preset.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={{ flex: 1, minHeight: 28 }} />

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
      </View>
    </SafeAreaView>
  );
}
