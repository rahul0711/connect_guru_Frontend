/**
 * The app's Lottie animations (from the Connect Guru design), via lottie-react-native:
 * success check, sparkle burst, scan beam and pulse. With "reduce motion" on, it shows the
 * finished frame instead of playing (looping ones are hidden).
 */
import LottieView from 'lottie-react-native';
import { type StyleProp, View, type ViewStyle } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

const SOURCES = {
  /** Green disc with a white tick drawing in (points credited, voucher, dues paid). */
  successCheck: require('@/assets/lottie/success-check.json'),
  /** Green tick on a light-green disc. */
  successCheckLight: require('@/assets/lottie/success-check-locked.json'),
  /** Sparkles bursting outwards, played once behind the success check. */
  sparkleBurst: require('@/assets/lottie/sparkle-burst.json'),
  /** Orange beam sweeping the QR frame while scanning. */
  scanBeam: require('@/assets/lottie/scan-beam.json'),
  /** Red ring pulsing outwards (rewards paused). */
  pulse: require('@/assets/lottie/pulse.json'),
} as const;

const LOOPS: Partial<Record<keyof typeof SOURCES, boolean>> = { scanBeam: true, pulse: true };

export function Lottie({ name, size, style }: { name: keyof typeof SOURCES; size: number; style?: StyleProp<ViewStyle> }) {
  const reduce = useReducedMotion();
  const loop = !!LOOPS[name];
  if (reduce && (loop || name === 'sparkleBurst')) return null;
  return (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[{ width: size, height: size }, style]}>
      <LottieView
        source={SOURCES[name]}
        autoPlay={!reduce}
        loop={loop}
        progress={reduce ? 1 : undefined}
        resizeMode="contain"
        style={{ width: size, height: size }}
      />
    </View>
  );
}
