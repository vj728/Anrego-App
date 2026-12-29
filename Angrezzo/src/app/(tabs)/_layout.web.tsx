import {
  TabList,
  Tabs,
  TabSlot,
  TabTrigger,
  type TabTriggerSlotProps,
} from 'expo-router/ui';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

type TabIconName = 'today' | 'topics' | 'progress' | 'profile';

function TabIcon({ name, focused }: { name: TabIconName; focused: boolean }) {
  const color = focused ? '#4F46E5' : '#858E9D';

  if (name === 'today') {
    return (
      <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
        <Rect x={3.5} y={5.5} width={17} height={15} rx={2.5} stroke={color} strokeWidth={1.8} />
        <Rect x={3.5} y={5.5} width={17} height={4.5} rx={1.5} fill={color} />
        <Line x1={8} y1={3.5} x2={8} y2={6.8} stroke={color} strokeWidth={2} strokeLinecap="round" />
        <Line x1={16} y1={3.5} x2={16} y2={6.8} stroke={color} strokeWidth={2} strokeLinecap="round" />
        <Circle cx={8.5} cy={13.5} r={1.1} fill={color} />
        <Circle cx={12} cy={13.5} r={1.1} fill={color} />
        <Circle cx={15.5} cy={13.5} r={1.1} fill={color} />
        <Circle cx={8.5} cy={17} r={1.1} fill={color} />
        <Circle cx={12} cy={17} r={1.1} fill={color} />
      </Svg>
    );
  }

  if (name === 'topics') {
    return (
      <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
        <Circle cx={5} cy={7} r={1.7} fill={color} />
        <Circle cx={5} cy={12} r={1.7} fill={color} />
        <Circle cx={5} cy={17} r={1.7} fill={color} />
        <Line x1={9.5} y1={7} x2={20} y2={7} stroke={color} strokeWidth={2.2} strokeLinecap="round" />
        <Line x1={9.5} y1={12} x2={20} y2={12} stroke={color} strokeWidth={2.2} strokeLinecap="round" />
        <Line x1={9.5} y1={17} x2={20} y2={17} stroke={color} strokeWidth={2.2} strokeLinecap="round" />
      </Svg>
    );
  }

  if (name === 'progress') {
    return (
      <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
        <Rect x={4} y={12} width={4.2} height={8} rx={1.2} fill={color} />
        <Rect x={9.9} y={8} width={4.2} height={12} rx={1.2} fill={color} />
        <Rect x={15.8} y={4} width={4.2} height={16} rx={1.2} fill={color} />
      </Svg>
    );
  }

  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={8} r={4} fill={color} />
      <Path
        d="M4.5 19.5 C4.5 15.8 7.8 13.5 12 13.5 C16.2 13.5 19.5 15.8 19.5 19.5 C19.5 20 19 20.5 18.5 20.5 H5.5 C5 20.5 4.5 20 4.5 19.5 Z"
        fill={color}
      />
    </Svg>
  );
}

interface CustomTabButtonProps extends Omit<TabTriggerSlotProps, 'children'> {
  icon: TabIconName;
  label: string;
}

function CustomTabButton({ icon, label, isFocused, ...props }: CustomTabButtonProps) {
  const focused = Boolean(isFocused);
  return (
    <Pressable
      {...props}
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 8,
        gap: 3,
      }}
    >
      <TabIcon name={icon} focused={focused} />
      <Text
        style={{
          fontFamily: focused ? 'Inter_600SemiBold' : 'Inter_500Medium',
          fontSize: 12,
          lineHeight: 16,
          color: focused ? '#4F46E5' : '#5C626E',
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export default function WebTabsLayout() {
  return (
    <Tabs style={{ flex: 1, backgroundColor: '#FAF9F6' }}>
      <View style={{ flex: 1 }}>
        <TabSlot />
      </View>

      <TabList
        style={{
          width: '100%',
          height: 68,
          backgroundColor: '#FFFFFF',
          borderTopWidth: 1,
          borderTopColor: '#ECEEF2',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-around',
          paddingHorizontal: 8,
        }}
      >
        <TabTrigger name="today" href="/(tabs)/today" asChild>
          <CustomTabButton icon="today" label="Today" />
        </TabTrigger>

        <TabTrigger name="topics" href="/(tabs)/topics" asChild>
          <CustomTabButton icon="topics" label="Topics" />
        </TabTrigger>

        <TabTrigger name="progress" href="/(tabs)/progress" asChild>
          <CustomTabButton icon="progress" label="Progress" />
        </TabTrigger>

        <TabTrigger name="profile" href="/(tabs)/profile" asChild>
          <CustomTabButton icon="profile" label="Profile" />
        </TabTrigger>
      </TabList>
    </Tabs>
  );
}
