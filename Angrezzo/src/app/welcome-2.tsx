import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const LOGO_SOURCE = require('../../assets/images/logo.webp');
const PERSONS_SOURCE = require('../../assets/images/wel-screen-persons-2.webp');

function GreenCheck() {
  return (
    <View
      accessible={false}
      importantForAccessibility="no"
      style={{
        width: 14,
        height: 14,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <View
        style={{
          width: 11,
          height: 6,
          borderLeftWidth: 2.2,
          borderBottomWidth: 2.2,
          borderColor: '#10B981',
          transform: [{ rotate: '-45deg' }, { translateY: -1.5 }],
        }}
      />
    </View>
  );
}

export default function WelcomeIntroScreen() {
  const router = useRouter();

  return (
    <SafeAreaView className="flex-1 bg-canvas" edges={['top', 'bottom']}>
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 24, paddingTop: 18, paddingBottom: 28 }}
        showsVerticalScrollIndicator={false}
      >
        <View className="flex-1 items-center">
          {/* Small top kite mascot (nudged -4px horizontally for asymmetric PNG padding) */}
          <Image
            source={LOGO_SOURCE}
            accessibilityLabel="Angrezzo kite mascot"
            contentFit="contain"
            cachePolicy="memory-disk"
            priority="high"
            style={{
              width: 78,
              height: 78,
              transform: [{ translateX: -4 }],
            }}
          />

          {/* Main headline */}
          <Text
            className="mt-5 text-center font-display text-ink"
            style={{
              fontSize: 33,
              lineHeight: 39,
              letterSpacing: -0.4,
            }}
          >
            {'Speak English with\nconfidence.'}
          </Text>

          {/* Hindi subtitle */}
          <Text
            className="mt-3 text-center font-hindi text-muted"
            style={{
              fontSize: 16,
              lineHeight: 27,
            }}
          >
            {'रोज़ बस 5 मिनट बोलकर इंग्लिश बोलना सीखें —\nबिना डरे, बिना झिझक के!'}
          </Text>

          {/* Conversation illustration */}
          <View className="mt-6 w-full items-center">
            <Image
              source={PERSONS_SOURCE}
              accessibilityLabel="Two learners practicing English: This is a dog! Yes, very good!"
              contentFit="contain"
              cachePolicy="memory-disk"
              priority="high"
              transition={0}
              style={{
                width: '100%',
                aspectRatio: 900 / 600,
                borderRadius: 16,
              }}
            />
          </View>

          {/* Feature checkmarks (2 clean centered rows matching wel-screen-2.png) */}
          <View className="mt-6 items-center gap-2.5">
            <View className="flex-row items-center justify-center gap-2">
              <View className="flex-row items-center gap-1.5">
                <GreenCheck />
                <Text
                  className="font-body text-ink"
                  style={{ fontSize: 15, lineHeight: 20 }}
                >
                  5 mins a day
                </Text>
              </View>
              <Text
                className="font-body text-muted"
                style={{ fontSize: 15, lineHeight: 20 }}
              >
                •
              </Text>
              <View className="flex-row items-center gap-1.5">
                <GreenCheck />
                <Text
                  className="font-body text-ink"
                  style={{ fontSize: 15, lineHeight: 20 }}
                >
                  No textbooks
                </Text>
              </View>
            </View>

            <View className="flex-row items-center justify-center gap-1.5">
              <GreenCheck />
              <Text
                className="font-body text-ink"
                style={{ fontSize: 15, lineHeight: 20 }}
              >
                Speak aloud with feedback
              </Text>
            </View>
          </View>

          <View style={{ flex: 1, minHeight: 24 }} />

          {/* Primary CTA button (no className on Pressable to avoid NativeWind v4 dropping function style) */}
          <Pressable
            onPress={() => router.push('/onboarding-goal')}
            accessibilityRole="button"
            accessibilityLabel="Start Day 1"
            style={({ pressed }) => ({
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
              Start Day 1
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
