import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';

import { DEFAULT_PROGRESS, loadProgress } from '../storage/progress';
import type { ProgressState } from '../types/pack';

const CELEBRATION_IMAGE = require('../../assets/images/wel-screen-img-6.webp');

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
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

function FlameIcon() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12.4 2.5 C12.6 5.2 11.2 7.2 9.6 8.8 C8.1 10.3 6.5 12.1 6.5 15 C6.5 18.6 9.1 21.5 12.5 21.5 C16.1 21.5 18.5 18.7 18.5 15.2 C18.5 12.3 16.9 9.7 15.5 8.1 C15.4 9.7 14.5 10.9 13.7 11.2 C14.6 8.2 14.2 4.8 12.4 2.5 Z"
        fill="#F97316"
      />
      <Path
        d="M12.2 10.5 C12.4 12.2 11.6 13.4 10.6 14.4 C9.7 15.3 9 16.3 9 17.7 C9 19.8 10.5 21.2 12.4 21.2 C14.4 21.2 15.8 19.8 15.8 17.8 C15.8 16.1 14.9 14.7 14.1 13.7 C14 14.6 13.5 15.2 13 15.4 C13.5 13.7 13.2 11.9 12.2 10.5 Z"
        fill="#FACC15"
      />
      <Path
        d="M12.2 15.8 C11.2 16.9 10.6 17.7 10.6 18.8 C10.6 20 11.4 20.9 12.4 20.9 C13.5 20.9 14.3 20 14.3 18.8 C14.3 17.7 13.4 16.8 12.2 15.8 Z"
        fill="#FEF08A"
      />
    </Svg>
  );
}

function MicrophoneIcon() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <G transform="rotate(42 12 12)">
        {/* Handle */}
        <Path d="M10.2 11.5 H13.8 L13.1 20.2 C13 20.8 12.6 21.2 12 21.2 C11.4 21.2 11 20.8 10.9 20.2 Z" fill="#4B5563" />
        {/* Band collar */}
        <Rect x={9.8} y={10.8} width={4.4} height={1.8} rx={0.6} fill="#9CA3AF" />
        {/* Mic grille head */}
        <Circle cx={12} cy={7.2} r={4.2} fill="#9CA3AF" />
        <Circle cx={11} cy={6.2} r={3.2} fill="#CBD5E1" opacity={0.45} />
        <Line x1={8.1} y1={7.2} x2={15.9} y2={7.2} stroke="#475569" strokeWidth={0.9} />
        {/* Subtle switch dot */}
        <Rect x={11.3} y={14} width={1.4} height={2.4} rx={0.7} fill="#9CA3AF" />
      </G>
    </Svg>
  );
}

function RedAlarmClockIcon() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      {/* Bells */}
      <Circle cx={6.2} cy={6.2} r={2.8} fill="#EF4444" />
      <Circle cx={17.8} cy={6.2} r={2.8} fill="#EF4444" />
      {/* Feet */}
      <Line x1={7.5} y1={18.8} x2={6} y2={21} stroke="#DC2626" strokeWidth={2} strokeLinecap="round" />
      <Line x1={16.5} y1={18.8} x2={18} y2={21} stroke="#DC2626" strokeWidth={2} strokeLinecap="round" />
      {/* Outer red frame */}
      <Circle cx={12} cy={13} r={7.2} fill="#EF4444" />
      {/* White face */}
      <Circle cx={12} cy={13} r={5.4} fill="#FFFFFF" />
      {/* Hands */}
      <Line x1={12} y1={13} x2={12} y2={9.4} stroke="#374151" strokeWidth={1.3} strokeLinecap="round" />
      <Line x1={12} y1={13} x2={14.8} y2={14.2} stroke="#374151" strokeWidth={1.3} strokeLinecap="round" />
      <Circle cx={12} cy={13} r={0.9} fill="#EF4444" />
    </Svg>
  );
}

export default function OnboardingReadyScreen() {
  const router = useRouter();
  const [progress, setProgress] = useState<ProgressState>(DEFAULT_PROGRESS);

  useEffect(() => {
    let mounted = true;
    void loadProgress().then((loaded) => {
      if (mounted) {
        setProgress(loaded);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const reminderText = progress.dailyReminder.enabled
    ? `Daily reminder at ${progress.dailyReminder.hour}:${pad2(progress.dailyReminder.minute)} ${progress.dailyReminder.period}`
    : 'Daily reminder turned off';

  return (
    <SafeAreaView className="flex-1 bg-canvas" edges={['top', 'bottom']}>
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: 22,
          paddingTop: 12,
          paddingBottom: 24,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Celebration Kite Illustration */}
        <View style={{ width: '100%', alignItems: 'center', marginTop: 4 }}>
          <Image
            source={CELEBRATION_IMAGE}
            style={{
              width: '100%',
              maxWidth: 340,
              aspectRatio: 4 / 3,
            }}
            contentFit="contain"
            cachePolicy="memory-disk"
            priority="high"
            transition={0}
            accessibilityLabel="Celebrating Angrezzo kite mascot with confetti"
          />
        </View>

        {/* Heading (English + Hindi) */}
        <View style={{ alignItems: 'center', marginTop: 12 }}>
          <Text
            className="font-display text-ink"
            style={{ fontSize: 32, lineHeight: 38, letterSpacing: -0.5, textAlign: 'center' }}
          >
            You&apos;re all set!
          </Text>
          <Text
            className="mt-1 font-hindi text-ink"
            style={{ fontSize: 27, lineHeight: 40, textAlign: 'center' }}
          >
            आप तैयार हैं!
          </Text>
          <Text
            className="mt-2.5 font-body text-muted"
            style={{ fontSize: 15.5, lineHeight: 22, textAlign: 'center' }}
          >
            Your personalized speaking journey is ready:
          </Text>
        </View>

        {/* 3 Summary Rows */}
        <View style={{ marginTop: 22, gap: 12 }}>
          <View
            className="bg-surface"
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: '#E5E7EB',
              paddingHorizontal: 16,
              paddingVertical: 14,
            }}
          >
            <FlameIcon />
            <Text
              className="flex-1 font-body text-ink"
              style={{ fontSize: 15.5, lineHeight: 21 }}
            >
              {progress.dailyGoalMinutes} mins daily goal set
            </Text>
          </View>

          <View
            className="bg-surface"
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: '#E5E7EB',
              paddingHorizontal: 16,
              paddingVertical: 14,
            }}
          >
            <MicrophoneIcon />
            <Text
              className="flex-1 font-body text-ink"
              style={{ fontSize: 15.5, lineHeight: 21 }}
            >
              Practice speaking from Day 1
            </Text>
          </View>

          <View
            className="bg-surface"
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: '#E5E7EB',
              paddingHorizontal: 16,
              paddingVertical: 14,
            }}
          >
            <RedAlarmClockIcon />
            <Text
              className="flex-1 font-body text-ink"
              style={{ fontSize: 15.5, lineHeight: 21 }}
            >
              {reminderText}
            </Text>
          </View>
        </View>

        <View style={{ flex: 1, minHeight: 28 }} />

        {/* Primary CTA */}
        <Pressable
          onPress={() => router.push('/mic-test')}
          accessibilityRole="button"
          accessibilityLabel="Start Day 1: This is"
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
            Start Day 1: &quot;This is&quot;
          </Text>
          <NextArrowIcon />
        </Pressable>

        {/* Footer caption */}
        <View style={{ alignItems: 'center', marginTop: 16 }}>
          <Text
            className="font-body text-muted"
            style={{ fontSize: 14, lineHeight: 20, textAlign: 'center' }}
          >
            First topic: Talking about nearby objects
          </Text>
          <Text
            className="mt-0.5 font-hindi text-muted"
            style={{ fontSize: 14, lineHeight: 21, textAlign: 'center' }}
          >
            (पास की चीज़ों के लिए)
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
