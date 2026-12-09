/**
 * Fades + lifts its children in once on mount (opacity 0 → 1, translateY 10 → 0).
 * Runs on the UI thread. `skip` shows the final state immediately (reduced motion / replay).
 */
import { useEffect, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

export const FADE_IN_MS = 600;

export function FadeInItem({
  delay,
  skip = false,
  style,
  children,
  pointerEvents,
}: {
  delay: number;
  skip?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  pointerEvents?: 'auto' | 'none' | 'box-none' | 'box-only';
}) {
  const p = useSharedValue(skip ? 1 : 0);

  useEffect(() => {
    if (skip) return;
    p.set(withDelay(delay, withTiming(1, { duration: FADE_IN_MS, easing: Easing.out(Easing.ease) })));
  }, [delay, skip, p]);

  const a = useAnimatedStyle(() => ({
    opacity: p.get(),
    transform: [{ translateY: (1 - p.get()) * 10 }],
  }));

  return (
    <Animated.View style={[style, a]} pointerEvents={pointerEvents}>
      {children}
    </Animated.View>
  );
}
