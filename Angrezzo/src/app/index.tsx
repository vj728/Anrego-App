import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Animated, Easing, Image, Platform, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const LOGO_SOURCE = require('../../assets/images/logo.png');

export default function WelcomeScreen() {
  const router = useRouter();
  const spinAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(spinAnim, {
        toValue: 1,
        duration: 1400,
        easing: Easing.linear,
        useNativeDriver: Platform.OS !== 'web',
      })
    );
    loop.start();
    return () => loop.stop();
  }, [spinAnim]);

  const spin = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <SafeAreaView className="flex-1 bg-canvas" edges={['top', 'bottom']}>
      <View className="flex-1 items-center px-9">
        {/* Top airy whitespace matching welcome-screen.png (~21.5% to kite top) */}
        <View style={{ flex: 1.35 }} />

        {/* Centered kite mascot (nudged -10px horizontally to counter asymmetric PNG padding) */}
        <Image
          source={LOGO_SOURCE}
          accessibilityLabel="Angrezzo kite mascot"
          resizeMode="contain"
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

        {/* Primary CTA button */}
        <Pressable
          onPress={() => router.push('/mic-test')}
          accessibilityRole="button"
          accessibilityLabel="Get Started"
          className="mt-9 w-full items-center justify-center rounded-2xl bg-primary"
          style={({ pressed }) => ({
            minHeight: 54,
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
            className="font-body-semibold text-surface"
            style={{ fontSize: 18, lineHeight: 22 }}
          >
            Get Started
          </Text>
        </Pressable>

        {/* Flexible spacing down to bottom spinner & footer */}
        <View style={{ flex: 1 }} />

        {/* Bottom circular spinner + footer */}
        <View className="items-center pb-6">
          <Animated.View
            accessibilityRole="progressbar"
            style={{
              width: 42,
              height: 42,
              borderRadius: 21,
              borderWidth: 3.5,
              borderColor: '#E4E6F0',
              borderTopColor: '#4F46E5',
              transform: [{ rotate: spin }],
            }}
          />
          <Text
            className="mt-5 text-center font-body text-muted"
            style={{ fontSize: 14, lineHeight: 20 }}
          >
            Made for Hindi-speaking beginners
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}
