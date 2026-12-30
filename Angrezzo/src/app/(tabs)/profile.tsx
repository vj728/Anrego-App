import { useEffect, useState } from 'react';
import { Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  hydrateSoundAndHaptics,
  playTileIn,
  setSoundAndHapticsEnabled,
} from '../../speech/feedback';
import { updateSoundAndHaptics } from '../../storage/progress';

export default function ProfileScreen() {
  const [soundEnabled, setSoundEnabled] = useState(true);

  useEffect(() => {
    let mounted = true;
    void hydrateSoundAndHaptics().then((enabled) => {
      if (mounted) {
        setSoundEnabled(enabled);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const handleToggleSound = (nextValue: boolean) => {
    setSoundEnabled(nextValue);
    setSoundAndHapticsEnabled(nextValue);
    void updateSoundAndHaptics(nextValue);
    if (nextValue) {
      playTileIn();
    }
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: '#FAF9F6' }}>
      <View style={{ flex: 1, paddingHorizontal: 20, paddingTop: 18 }}>
        <Text
          style={{
            fontFamily: 'Outfit_700Bold',
            fontSize: 28,
            lineHeight: 34,
            color: '#181A1F',
            marginBottom: 20,
          }}
        >
          Profile
        </Text>

        <View
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: 16,
            borderWidth: 1,
            borderColor: '#E5E7EB',
            paddingHorizontal: 18,
            paddingVertical: 16,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
            shadowColor: '#181A1F',
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.04,
            shadowRadius: 8,
            elevation: 1,
          }}
        >
          <View style={{ flex: 1 }}>
            <Text
              style={{
                fontFamily: 'Inter_600SemiBold',
                fontSize: 16,
                lineHeight: 22,
                color: '#181A1F',
              }}
            >
              Sound &amp; Haptics
            </Text>
            <Text
              style={{
                marginTop: 2,
                fontFamily: 'Inter_400Regular',
                fontSize: 13.5,
                lineHeight: 19,
                color: '#5C626E',
              }}
            >
              Tile taps, chimes, and gentle vibrations during practice.
            </Text>
          </View>

          <Switch
            value={soundEnabled}
            onValueChange={handleToggleSound}
            trackColor={{ false: '#D1D5DB', true: '#4F46E5' }}
            thumbColor="#FFFFFF"
            accessibilityLabel="Sound and Haptics"
          />
        </View>
      </View>
    </SafeAreaView>
  );
}
