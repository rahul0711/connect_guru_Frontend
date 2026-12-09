/**
 * Skeleton placeholders shown while data loads (instead of a lone spinner).
 * A soft pulsing grey; static when the user prefers reduced motion. Not announced to screen
 * readers except as one "Loading" region.
 */
import { useEffect } from 'react';
import { type DimensionValue, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { C } from '@/lib/brand';

function usePulse() {
  const reduce = useReducedMotion();
  const v = useSharedValue(0.55);
  useEffect(() => {
    if (!reduce) v.value = withRepeat(withTiming(1, { duration: 750, easing: Easing.inOut(Easing.quad) }), -1, true);
  }, [reduce, v]);
  return useAnimatedStyle(() => ({ opacity: v.value }));
}

export function SkeletonBlock({
  width = '100%',
  height = 14,
  radius = 8,
  style,
}: {
  width?: DimensionValue;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const pulse = usePulse();
  return <Animated.View style={[{ width, height, borderRadius: radius, backgroundColor: C.border }, pulse, style]} />;
}

/** A card row: thumbnail + two lines. */
export function SkeletonCard() {
  return (
    <View style={st.card}>
      <SkeletonBlock width={52} height={52} radius={14} />
      <View style={st.lines}>
        <SkeletonBlock width="70%" height={14} />
        <SkeletonBlock width="45%" height={12} />
      </View>
    </View>
  );
}

/** A list of skeleton cards, filling the screen width. */
export function SkeletonList({ count = 6, style }: { count?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[st.list, style]} accessible accessibilityLabel="Loading" accessibilityRole="progressbar">
      {Array.from({ length: count }, (_, i) => (
        <SkeletonCard key={i} />
      ))}
    </View>
  );
}

/** A detail page: banner, title, a few lines and two cards. */
export function SkeletonDetail({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[st.list, style]} accessible accessibilityLabel="Loading" accessibilityRole="progressbar">
      <SkeletonBlock height={170} radius={20} />
      <SkeletonBlock width="60%" height={22} style={{ marginTop: 6 }} />
      <SkeletonBlock width="85%" height={14} />
      <SkeletonBlock width="40%" height={14} />
      <SkeletonCard />
      <SkeletonCard />
    </View>
  );
}

const st = StyleSheet.create({
  list: { alignSelf: 'stretch', width: '100%', flex: 1, padding: 16, gap: 12 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
  },
  lines: { flex: 1, gap: 8 },
});
