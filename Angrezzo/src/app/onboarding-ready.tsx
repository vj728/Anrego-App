import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { playSessionDoneSfx, playUiNext } from '../speech/feedback';

const CELEBRATION_IMAGE = require('../../assets/images/wel-screen-img-6.webp');

export default function OnboardingReadyScreen() {
  const router = useRouter();

  useEffect(() => {
    const timer = setTimeout(() => {
      playSessionDoneSfx();
    }, 550);
    return () => clearTimeout(timer);
  }, []);

  const handleStartDayOne = () => {
    playUiNext();
    router.replace('/(tabs)/topics');
  };

  return (
    <SafeAreaView className="flex-1 bg-canvas" edges={['top', 'bottom']}>
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: 24,
          paddingTop: 24,
          paddingBottom: 28,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          {/* Celebration Kite Illustration */}
          <Image
            source={CELEBRATION_IMAGE}
            style={{
              width: '100%',
              maxWidth: 350,
              aspectRatio: 4 / 3,
            }}
            contentFit="contain"
            cachePolicy="memory-disk"
            priority="high"
            transition={0}
            accessibilityLabel="Celebrating Angrezzo kite mascot with confetti"
          />

          {/* Heading (English + calm Hindi subtitle) */}
          <Text
            className="mt-6 text-center font-display text-ink"
            style={{ fontSize: 32, lineHeight: 38, letterSpacing: -0.5 }}
          >
            You&apos;re all set!
          </Text>
          <Text
            className="mt-1.5 text-center font-hindi text-muted"
            style={{ fontSize: 20, lineHeight: 30 }}
          >
            आप तैयार हैं!
          </Text>
        </View>

        {/* Primary CTA */}
        <TouchableOpacity
          onPress={handleStartDayOne}
          activeOpacity={0.88}
          accessibilityRole="button"
          accessibilityLabel="Start Day 1"
          style={{
            width: '100%',
            alignSelf: 'stretch',
            height: 56,
            borderRadius: 14,
            backgroundColor: '#4F46E5',
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: 20,
            marginTop: 24,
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
            Start Day 1
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}
