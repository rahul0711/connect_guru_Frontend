/**
 * Small, calm motion pieces used across the app (react-native-reanimated):
 * - FadeIn: content rises 12px and fades in; pass `index` to stagger lists.
 * - PressScale: a Pressable that dips to 97% while pressed.
 * - CountUp: a number that counts up to its value (points, rupees).
 * - Progress: a bar whose fill grows to its value.
 * - Pulse: a soft bob for the one thing we want people to tap (Scan, My QR).
 * - Shine: a light sweep across a primary button every few seconds.
 * - SlideToConfirm: drag the knob to the end to confirm (screen readers: double-tap).
 * Everything respects the system "reduce motion" setting.
 */
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@/components/Icon';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  PanResponder,
  Pressable,
  type PressableProps,
  type StyleProp,
  StyleSheet,
  Text,
  type TextStyle,
  View,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  ReduceMotion,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

const APressable = Animated.createAnimatedComponent(Pressable);

export function FadeIn({ children, index = 0, style }: { children: ReactNode; index?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <Animated.View
      entering={FadeInDown.duration(420)
        .delay(Math.min(index, 8) * 60)
        .withInitialValues({ transform: [{ translateY: 12 }] })
        .reduceMotion(ReduceMotion.System)}
      style={style}>
      {children}
    </Animated.View>
  );
}

export function PressScale({ style, children, onPressIn, onPressOut, ...rest }: PressableProps & { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const scale = useSharedValue(1);
  const reduce = useReducedMotion();
  const a = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <APressable
      {...rest}
      onPressIn={e => {
        if (!reduce) scale.value = withTiming(0.97, { duration: 90 });
        onPressIn?.(e);
      }}
      onPressOut={e => {
        scale.value = withSpring(1, { damping: 14, stiffness: 260 });
        onPressOut?.(e);
      }}
      style={[style, a]}>
      {children}
    </APressable>
  );
}

/** Counts up from the previous value (0 at first) to `value`. */
export function CountUp({
  value,
  format = n => Math.round(n).toLocaleString('en-IN'),
  style,
  duration = 900,
}: {
  value: number;
  format?: (n: number) => string;
  style?: StyleProp<TextStyle>;
  duration?: number;
}) {
  const reduce = useReducedMotion();
  const v = useSharedValue(0);
  const [shown, setShown] = useState(reduce ? value : 0);
  useEffect(() => {
    if (reduce) {
      v.value = value;
      setShown(value);
    } else v.value = withTiming(value, { duration, easing: Easing.out(Easing.cubic) });
  }, [value, reduce, duration, v]);
  useAnimatedReaction(
    () => Math.round(v.value),
    (n, prev) => {
      if (n !== prev) runOnJS(setShown)(n);
    },
  );
  return <Text style={style}>{format(shown)}</Text>;
}

/** A progress bar (0–1) whose fill grows in. */
export function Progress({
  value,
  height = 10,
  track = 'rgba(255,255,255,0.16)',
  colors = ['#FF5B00', '#FF5B00'],
  delay = 250,
}: {
  value: number;
  height?: number;
  track?: string;
  colors?: readonly [string, string];
  delay?: number;
}) {
  const w = useSharedValue(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    const to = Math.max(0, Math.min(1, value || 0));
    w.value = reduce ? to : withDelay(delay, withTiming(to, { duration: 900, easing: Easing.out(Easing.cubic) }));
  }, [value, reduce, delay, w]);
  const a = useAnimatedStyle(() => ({ width: `${w.value * 100}%` }));
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: track, overflow: 'hidden' }}>
      <Animated.View style={[{ height, borderRadius: height / 2, overflow: 'hidden' }, a]}>
        <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
      </Animated.View>
    </View>
  );
}

/** A soft 4px bob every ~2.4s — for the main action only. */
export function Pulse({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const y = useSharedValue(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) return;
    y.value = withRepeat(
      withSequence(
        withDelay(1400, withTiming(-4, { duration: 500, easing: Easing.inOut(Easing.quad) })),
        withTiming(0, { duration: 500, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
    );
  }, [reduce, y]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return <Animated.View style={[style, a]}>{children}</Animated.View>;
}

/** A light sweep across its parent (place inside a button with overflow hidden). */
export function Shine({ width = 320 }: { width?: number }) {
  const x = useSharedValue(-120);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) return;
    x.value = withRepeat(withSequence(withDelay(2600, withTiming(width, { duration: 900, easing: Easing.inOut(Easing.quad) })), withTiming(-120, { duration: 0 })), -1);
  }, [reduce, width, x]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { skewX: '-20deg' }] }));
  if (reduce) return null;
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, bottom: 0, width: 70 }, a]}>
      <LinearGradient
        colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.28)', 'rgba(255,255,255,0)']}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={StyleSheet.absoluteFill}
      />
    </Animated.View>
  );
}

/** "Slide to get N points" — drag the knob to the end to confirm (screen readers can double-tap). */
export function SlideToConfirm({
  label,
  onConfirm,
  disabled,
  loading,
  color = '#000000',
  knobColor = '#FF5B00',
}: {
  label: string;
  onConfirm: () => void;
  disabled?: boolean;
  loading?: boolean;
  color?: string;
  knobColor?: string;
}) {
  const KNOB = 52;
  const PAD = 5;
  const [width, setWidth] = useState(0);
  const x = useSharedValue(0);
  const max = Math.max(0, width - KNOB - PAD * 2);
  const live = useRef({ max, disabled, loading, onConfirm });
  live.current = { max, disabled, loading, onConfirm };

  useEffect(() => {
    if (!loading) x.value = withSpring(0, { damping: 18, stiffness: 180 });
  }, [loading, x]);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !live.current.disabled && !live.current.loading,
        onMoveShouldSetPanResponder: (_, g) => !live.current.disabled && !live.current.loading && Math.abs(g.dx) > 4,
        onPanResponderMove: (_, g) => {
          x.value = Math.max(0, Math.min(live.current.max, g.dx));
        },
        onPanResponderRelease: (_, g) => {
          const { max: m } = live.current;
          if (m > 0 && g.dx >= m * 0.85) {
            x.value = withTiming(m, { duration: 140 });
            live.current.onConfirm();
            // If nothing started (e.g. validation stopped it), slide the knob back.
            setTimeout(() => {
              if (!live.current.loading) x.value = withSpring(0, { damping: 18, stiffness: 180 });
            }, 900);
          } else x.value = withSpring(0, { damping: 18, stiffness: 180 });
        },
        onPanResponderTerminate: () => {
          x.value = withSpring(0);
        },
      }),
    [x],
  );

  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const fill = useAnimatedStyle(() => ({ width: x.value + KNOB + PAD }));
  const textFade = useAnimatedStyle(() => ({ opacity: max > 0 ? 1 - Math.min(1, x.value / (max * 0.7)) : 1 }));

  return (
    <View
      onLayout={e => setWidth(e.nativeEvent.layout.width)}
      style={{ height: KNOB + PAD * 2, borderRadius: (KNOB + PAD * 2) / 2, backgroundColor: color, justifyContent: 'center', opacity: disabled ? 0.5 : 1, overflow: 'hidden' }}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      onAccessibilityTap={() => !disabled && !loading && onConfirm()}>
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: 'rgba(255,91,0,0.25)', borderRadius: (KNOB + PAD * 2) / 2 }, fill]} />
      <Animated.Text style={[{ textAlign: 'center', color: '#fff', fontSize: 15, fontFamily: 'Inter_800ExtraBold', paddingLeft: KNOB }, textFade]} numberOfLines={1}>
        {label}
      </Animated.Text>
      <Animated.View
        {...pan.panHandlers}
        style={[
          { position: 'absolute', left: PAD, width: KNOB, height: KNOB, borderRadius: KNOB / 2, backgroundColor: knobColor, alignItems: 'center', justifyContent: 'center' },
          knob,
        ]}>
        {loading ? <ActivityIndicator color="#000000" /> : <Ionicons name="chevron-forward" size={24} color="#000000" />}
      </Animated.View>
    </View>
  );
}
