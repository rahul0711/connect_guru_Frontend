/**
 * Six OTP boxes backed by one hidden input, so the whole code can arrive at once:
 * - Android: the SMS is read with the user's one-tap consent (modules/sms-otp), and the keyboard's
 *   "sms-otp" autofill chip also works.
 * - iOS: the keyboard's "From Messages" one-time-code suggestion.
 * When `shakeKey` changes (a wrong code), the boxes shake and turn red until the user types again.
 */
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { C } from '@/lib/brand';
import { F } from '@/lib/fonts';
import { useSmsOtp } from '../../modules/sms-otp';

export function OtpInput({
  value,
  onChange,
  onComplete,
  length = 6,
  error = false,
  shakeKey = 0,
  autoFocus = true,
  disabled = false,
  listenKey = 0,
}: {
  value: string;
  onChange: (code: string) => void;
  /** Called once all digits are in (typed, pasted or read from the SMS). */
  onComplete?: (code: string) => void;
  length?: number;
  error?: boolean;
  /** Change this number to shake the boxes (e.g. after a wrong code). */
  shakeKey?: number;
  autoFocus?: boolean;
  disabled?: boolean;
  /** Change after sending a new code so the SMS reader listens again. */
  listenKey?: number;
}) {
  const input = useRef<TextInput>(null);
  const [focused, setFocused] = useState(false);
  const x = useSharedValue(0);
  const reduce = useReducedMotion();

  const set = (raw: string) => {
    const code = raw.replace(/\D/g, '').slice(0, length);
    onChange(code);
    if (code.length === length) onComplete?.(code);
  };

  // Read the code from the SMS (Android) while the boxes are on screen.
  useSmsOtp(!disabled, code => set(code), length, listenKey);

  useEffect(() => {
    if (!shakeKey) return;
    if (reduce) return;
    const t = (to: number) => withTiming(to, { duration: 55, easing: Easing.inOut(Easing.quad) });
    x.value = withSequence(t(-10), t(10), t(-7), t(7), t(-3), t(0));
  }, [shakeKey, reduce, x]);

  const shake = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const active = Math.min(value.length, length - 1);

  return (
    <Pressable onPress={() => input.current?.focus()} accessible={false}>
      <Animated.View style={[st.row, shake]}>
        {Array.from({ length }, (_, i) => {
          const digit = value[i] ?? '';
          const isActive = focused && i === active && !disabled;
          return (
            <View
              key={i}
              style={[st.box, digit !== '' && st.boxFilled, isActive && st.boxActive, error && st.boxError]}
              importantForAccessibility="no-hide-descendants"
              accessibilityElementsHidden>
              <Text style={[st.digit, error && { color: C.danger }]}>{digit}</Text>
              {isActive && digit === '' && <View style={st.caret} />}
            </View>
          );
        })}
        <TextInput
          ref={input}
          value={value}
          onChangeText={set}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          maxLength={length}
          keyboardType="number-pad"
          inputMode="numeric"
          autoComplete="sms-otp"
          textContentType="oneTimeCode"
          autoFocus={autoFocus}
          editable={!disabled}
          caretHidden
          contextMenuHidden={false}
          style={st.hidden}
          accessibilityLabel={`One-time code, ${length} digits`}
          accessibilityHint={error ? 'The code was wrong. Enter it again.' : undefined}
        />
      </Animated.View>
    </Pressable>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  box: {
    flex: 1,
    maxWidth: 56,
    aspectRatio: 0.86,
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxFilled: { borderColor: C.fg },
  boxActive: { borderColor: C.fg, borderWidth: 2, backgroundColor: C.primarySoft },
  boxError: { borderColor: C.danger, borderWidth: 2, backgroundColor: C.dangerSoft },
  digit: { fontSize: 24, fontFamily: F.extraBold, color: C.fg },
  caret: { position: 'absolute', width: 2, height: 24, borderRadius: 1, backgroundColor: C.fg },
  // Covers the boxes (so a tap or long-press "Paste" lands on it) but is invisible.
  hidden: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: 0.015, color: 'transparent', fontSize: 1 },
});
