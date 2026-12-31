import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { playUiNext } from '../speech/feedback';

const PERSONS_SOURCE = require('../../assets/images/wel-screen-persons-2.webp');

export default function WelcomeIntroScreen() {
  const router = useRouter();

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
          {/* Conversation illustration */}
          <Image
            source={PERSONS_SOURCE}
            accessibilityLabel="Two learners practicing English: This is a dog! Yes, very good!"
            contentFit="contain"
            cachePolicy="memory-disk"
            priority="high"
            transition={0}
            style={{
              width: '100%',
              maxWidth: 340,
              aspectRatio: 900 / 600,
              borderRadius: 16,
            }}
          />

          {/* Main headline under the image */}
          <Text
            className="mt-7 text-center font-display text-ink"
            style={{
              fontSize: 28,
              lineHeight: 35,
              letterSpacing: -0.4,
            }}
          >
            {'Speak English with\nconfidence.'}
          </Text>

          {/* Minimal Hindi subtitle */}
          <Text
            className="mt-2.5 text-center font-hindi text-muted"
            style={{
              fontSize: 16,
              lineHeight: 26,
            }}
          >
            बिना डरे बोलना सीखें।
          </Text>
        </View>

        {/* Primary CTA button */}
        <TouchableOpacity
          onPress={() => {
            playUiNext();
            router.push('/onboarding-goal');
          }}
          activeOpacity={0.88}
          accessibilityRole="button"
          accessibilityLabel="Next"
          style={{
            width: '100%',
            alignSelf: 'stretch',
            height: 54,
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
              fontSize: 17,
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
