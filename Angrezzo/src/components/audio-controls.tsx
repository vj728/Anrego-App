import { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Svg, { Path, Polygon } from 'react-native-svg';

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

export function SpeakerIcon({
  color = '#FFFFFF',
  size = 18,
}: {
  color?: string;
  size?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M11 5L6 9H3C2.45 9 2 9.45 2 10V14C2 14.55 2.45 15 3 15H6L11 19V5Z"
        fill={color}
      />
      <Path
        d="M15.5 8.5C16.6 9.6 17.2 10.8 17.2 12C17.2 13.2 16.6 14.4 15.5 15.5"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <Path
        d="M18.6 5.8C20.5 7.7 21.5 9.8 21.5 12C21.5 14.2 20.5 16.3 18.6 18.2"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  );
}

/**
 * 3 small sound bars moving up and down smoothly while audio is playing.
 */
export function SoundBars({
  color = '#FFFFFF',
  height = 15,
  barWidth = 3,
  gap = 2.5,
}: {
  color?: string;
  height?: number;
  barWidth?: number;
  gap?: number;
}) {
  const bar1 = useRef(new Animated.Value(0.4)).current;
  const bar2 = useRef(new Animated.Value(0.9)).current;
  const bar3 = useRef(new Animated.Value(0.55)).current;

  useEffect(() => {
    const makeLoop = (
      val: Animated.Value,
      sequence: Array<{ to: number; duration: number }>
    ) =>
      Animated.loop(
        Animated.sequence(
          sequence.map((step) =>
            Animated.timing(val, {
              toValue: step.to,
              duration: step.duration,
              easing: Easing.inOut(Easing.ease),
              useNativeDriver: USE_NATIVE_DRIVER,
            })
          )
        )
      );

    const anim1 = makeLoop(bar1, [
      { to: 1.0, duration: 280 },
      { to: 0.35, duration: 260 },
      { to: 0.78, duration: 240 },
      { to: 0.4, duration: 260 },
    ]);
    const anim2 = makeLoop(bar2, [
      { to: 0.32, duration: 250 },
      { to: 1.0, duration: 290 },
      { to: 0.42, duration: 260 },
      { to: 0.9, duration: 240 },
    ]);
    const anim3 = makeLoop(bar3, [
      { to: 0.95, duration: 300 },
      { to: 0.35, duration: 250 },
      { to: 0.85, duration: 270 },
      { to: 0.55, duration: 230 },
    ]);

    anim1.start();
    anim2.start();
    anim3.start();

    return () => {
      anim1.stop();
      anim2.stop();
      anim3.stop();
    };
  }, [bar1, bar2, bar3]);

  return (
    <View
      style={{
        height,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap,
      }}
    >
      {[bar1, bar2, bar3].map((scaleY, idx) => (
        <Animated.View
          key={idx}
          style={{
            width: barWidth,
            height,
            borderRadius: barWidth,
            backgroundColor: color,
            transform: [{ scaleY }],
          }}
        />
      ))}
    </View>
  );
}

/**
 * Shared playing/idle circular visual:
 * - Idle: normal ▶ icon in an indigo circle.
 * - Playing: 3 animated sound bars + soft pulsing indigo ring around the button.
 */
export function PlayCircleIndicator({
  active,
  size = 36,
}: {
  active: boolean;
  size?: number;
}) {
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!active) {
      pulse.stopAnimation();
      pulse.setValue(0);
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 950,
          easing: Easing.out(Easing.ease),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 0,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ])
    );
    loop.start();

    return () => {
      loop.stop();
      pulse.setValue(0);
    };
  }, [active, pulse]);

  const outerSize = size + 14;
  const ringScale = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.38],
  });
  const ringOpacity = pulse.interpolate({
    inputRange: [0, 0.2, 1],
    outputRange: [0.42, 0.34, 0],
  });

  return (
    <View
      style={{
        width: outerSize,
        height: outerSize,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {active ? (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: '#6366F1',
            opacity: ringOpacity,
            transform: [{ scale: ringScale }],
          }}
        />
      ) : null}

      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: active ? '#4338CA' : '#4F46E5',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {active ? (
          <SoundBars color="#FFFFFF" height={15} barWidth={3} gap={2.5} />
        ) : (
          <Svg width={size} height={size} viewBox="0 0 36 36" fill="none">
            <Polygon points="14.5,11.8 24.5,18 14.5,24.2" fill="#FFFFFF" />
          </Svg>
        )}
      </View>
    </View>
  );
}

/**
 * Standalone circular Play button with the shared playing animation.
 */
export function PlayCircleButton({
  active,
  onPress,
  size = 36,
  accessibilityLabel = 'Play audio',
}: {
  active: boolean;
  onPress: () => void;
  size?: number;
  accessibilityLabel?: string;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: active }}
      style={{
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <PlayCircleIndicator active={active} size={size} />
    </TouchableOpacity>
  );
}

/**
 * Shared "Listen" button:
 * - Idle: speaker icon + label.
 * - Playing: 3 animated sound bars + soft pulsing indigo ring around the button.
 */
export function ListenButton({
  active,
  onPress,
  label = 'Listen',
  centered = false,
}: {
  active: boolean;
  onPress: () => void;
  label?: string;
  centered?: boolean;
}) {
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!active) {
      pulse.stopAnimation();
      pulse.setValue(0);
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 950,
          easing: Easing.out(Easing.ease),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 0,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ])
    );
    loop.start();

    return () => {
      loop.stop();
      pulse.setValue(0);
    };
  }, [active, pulse]);

  const ringOpacity = pulse.interpolate({
    inputRange: [0, 0.25, 1],
    outputRange: [0.38, 0.28, 0],
  });
  const ringScaleX = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.14],
  });
  const ringScaleY = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.3],
  });

  return (
    <View
      style={{
        alignSelf: centered ? 'center' : 'flex-start',
        justifyContent: 'center',
        alignItems: 'center',
      }}
    >
      {active ? (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            borderRadius: 11,
            backgroundColor: '#6366F1',
            opacity: ringOpacity,
            transform: [{ scaleX: ringScaleX }, { scaleY: ringScaleY }],
          }}
        />
      ) : null}

      <TouchableOpacity
        onPress={onPress}
        activeOpacity={0.86}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected: active }}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 7,
          height: 38,
          minWidth: 96,
          paddingHorizontal: 14,
          borderRadius: 10,
          backgroundColor: active ? '#4338CA' : '#4F46E5',
        }}
      >
        <View
          style={{
            width: 18,
            height: 18,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {active ? (
            <SoundBars color="#FFFFFF" height={14} barWidth={2.5} gap={2.5} />
          ) : (
            <SpeakerIcon color="#FFFFFF" size={18} />
          )}
        </View>
        <Text
          style={{
            fontFamily: 'Inter_600SemiBold',
            fontSize: 14.5,
            lineHeight: 18,
            color: '#FFFFFF',
            includeFontPadding: false,
            textAlignVertical: 'center',
          }}
        >
          {label}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

/**
 * Compact square speaker button for feedback panels (green Correct / red Wrong),
 * reusing the same 3 animated sound bars + soft pulsing ring while playing.
 */
export function FeedbackSpeakerButton({
  active,
  onPress,
  tone = 'success',
  accessibilityLabel = 'Play sentence',
}: {
  active: boolean;
  onPress: () => void;
  tone?: 'success' | 'danger' | 'warning';
  accessibilityLabel?: string;
}) {
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!active) {
      pulse.stopAnimation();
      pulse.setValue(0);
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 900,
          easing: Easing.out(Easing.ease),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 0,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ])
    );
    loop.start();

    return () => {
      loop.stop();
      pulse.setValue(0);
    };
  }, [active, pulse]);

  const bgColor =
    tone === 'success'
      ? active
        ? '#6EE7B7'
        : '#A7F3D0'
      : tone === 'warning'
        ? active
          ? '#FCD34D'
          : '#FDE68A'
        : active
          ? '#FCA5A5'
          : '#FECACA';
  const iconColor =
    tone === 'success' ? '#047857' : tone === 'warning' ? '#B45309' : '#B91C1C';
  const ringColor =
    tone === 'success' ? '#10B981' : tone === 'warning' ? '#F59E0B' : '#EF4444';

  const ringScale = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.32],
  });
  const ringOpacity = pulse.interpolate({
    inputRange: [0, 0.2, 1],
    outputRange: [0.36, 0.28, 0],
  });

  return (
    <View
      style={{
        width: 44,
        height: 44,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {active ? (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            width: 38,
            height: 38,
            borderRadius: 10,
            backgroundColor: ringColor,
            opacity: ringOpacity,
            transform: [{ scale: ringScale }],
          }}
        />
      ) : null}

      <TouchableOpacity
        onPress={onPress}
        activeOpacity={0.82}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ selected: active }}
        style={{
          width: 38,
          height: 38,
          borderRadius: 10,
          backgroundColor: bgColor,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {active ? (
          <SoundBars color={iconColor} height={14} barWidth={2.5} gap={2.5} />
        ) : (
          <SpeakerIcon color={iconColor} size={18} />
        )}
      </TouchableOpacity>
    </View>
  );
}

