/**
 * App-wide Text: maps `fontWeight` to the matching Inter file (400, 600 or 800).
 * Android can't pick a weight from one family name, so each weight is its own font file.
 *
 * Every `import { Text } from 'react-native'` under src/ is pointed here by babel.config.js,
 * so screens keep writing plain <Text style={{ fontWeight: '800' }}>. A style that sets its own
 * fontFamily is left alone. Nested text inherits its parent's weight, as it does natively.
 */
import { createContext, use } from 'react';
import { Text as RNText, TextInput as RNTextInput, StyleSheet, type TextInputProps, type TextProps } from 'react-native';

import { F } from '@/lib/fonts';

const BY_WEIGHT: Record<string, string> = {
  '100': F.regular,
  '200': F.regular,
  '300': F.regular,
  '400': F.regular,
  normal: F.regular,
  '500': F.semiBold,
  '600': F.semiBold,
  '700': F.semiBold,
  bold: F.semiBold,
  '800': F.extraBold,
  '900': F.extraBold,
};

const ParentFamily = createContext<string | null>(null);

export function AppText(props: TextProps & { ref?: React.Ref<RNText> }) {
  const parent = use(ParentFamily);
  const flat = StyleSheet.flatten(props.style) ?? {};
  if (flat.fontFamily) return <RNText {...props} />;

  const family = flat.fontWeight != null ? (BY_WEIGHT[String(flat.fontWeight)] ?? F.regular) : (parent ?? F.regular);
  const text = <RNText {...props} style={[props.style, { fontFamily: family, fontWeight: 'normal' }]} />;
  return family === parent ? text : <ParentFamily value={family}>{text}</ParentFamily>;
}

/** TextInput with the brand font (inputs don't inherit a font, so each one is set here). */
export function AppTextInput(props: TextInputProps & { ref?: React.Ref<RNTextInput> }) {
  const flat = StyleSheet.flatten(props.style) ?? {};
  if (flat.fontFamily) return <RNTextInput {...props} />;
  const family = flat.fontWeight != null ? (BY_WEIGHT[String(flat.fontWeight)] ?? F.regular) : F.regular;
  return <RNTextInput {...props} style={[props.style, { fontFamily: family, fontWeight: 'normal' }]} />;
}

/** Keeps `TextInput.State` (focused-input helpers) working where TextInput is swapped for this. */
AppTextInput.State = RNTextInput.State;
