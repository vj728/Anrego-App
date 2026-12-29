import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function ProgressScreen() {
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: '#FAF9F6' }}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <Text style={{ fontFamily: 'Outfit_700Bold', fontSize: 24, color: '#181A1F' }}>
          Progress
        </Text>
      </View>
    </SafeAreaView>
  );
}
