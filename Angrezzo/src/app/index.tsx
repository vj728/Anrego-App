import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const LOGO_SOURCE = require('../../assets/images/logo.webp');
const PERSONS_SOURCE = require('../../assets/images/wel-screen-persons-2.webp');

export default function WelcomeScreen() {
  const router = useRouter();

  return (
    <SafeAreaView className="flex-1 bg-canvas" edges={['top', 'bottom']}>
      {/* Preload the next screen's illustration into memory while user reads Welcome */}
      <Image
        source={PERSONS_SOURCE}
        cachePolicy="memory-disk"
        priority="high"
        style={{ width: 1, height: 1, position: 'absolute', opacity: 0 }}
      />
      <View className="flex-1 items-center px-9">
        {/* Top airy whitespace matching welcome-screen.png (~21.5% to kite top) */}
        <View style={{ flex: 1.35 }} />

        {/* Centered kite mascot (nudged -10px horizontally to counter asymmetric PNG padding) */}
        <Image
          source={LOGO_SOURCE}
          accessibilityLabel="Angrezzo kite mascot"
          contentFit="contain"
          cachePolicy="memory-disk"
          priority="high"
          style={{
            width: 196,
            height: 196,
            transform: [{ translateX: -10 }],
          }}
        />

        {/* Brand wordmark */}
        <Text
          className="mt-5 text-center font-display text-ink"
          style={{
            fontSize: 46,
            lineHeight: 52,
            letterSpacing: -0.6,
          }}
        >
          Angrezzo
        </Text>

        {/* Bilingual tagline */}
        <View className="mt-3 items-center">
          <Text
            className="text-center font-body text-muted"
            style={{ fontSize: 17, lineHeight: 24 }}
          >
            Speak a little English every day
          </Text>
          <Text
            className="mt-0.5 text-center font-hindi text-muted"
            style={{ fontSize: 17, lineHeight: 28 }}
          >
            रोज़ थोड़ा इंग्लिश बोलना सीखें
          </Text>
        </View>

        {/* Primary CTA button (no className on Pressable to avoid NativeWind v4 dropping function style) */}
        <Pressable
          onPress={() => router.push('/welcome-2')}
          accessibilityRole="button"
          accessibilityLabel="Get Started"
          style={({ pressed }) => ({
            marginTop: 36,
            width: '100%',
            height: 56,
            borderRadius: 16,
            backgroundColor: '#4F46E5',
            alignItems: 'center',
            justifyContent: 'center',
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
            Get Started
          </Text>
        </Pressable>

        {/* Flexible spacing down to footer */}
        <View style={{ flex: 1 }} />

        {/* Bottom footer */}
        <View className="items-center pb-6">
          <Text
            className="text-center font-body text-muted"
            style={{ fontSize: 14, lineHeight: 20 }}
          >
            Made for Hindi-speaking beginners
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}
