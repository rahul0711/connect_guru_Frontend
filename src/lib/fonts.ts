/**
 * Brand fonts (bundled in assets/fonts and embedded by the expo-font config plugin).
 * On Android the family name is the file name; _layout also registers them by the same names for iOS.
 */
export const FONT_FILES = {
  BricolageGrotesque_800ExtraBold: require('@/assets/fonts/BricolageGrotesque_800ExtraBold.ttf'),
  PlusJakartaSans_400Regular: require('@/assets/fonts/PlusJakartaSans_400Regular.ttf'),
  PlusJakartaSans_500Medium: require('@/assets/fonts/PlusJakartaSans_500Medium.ttf'),
  PlusJakartaSans_700Bold: require('@/assets/fonts/PlusJakartaSans_700Bold.ttf'),
  PlusJakartaSans_800ExtraBold: require('@/assets/fonts/PlusJakartaSans_800ExtraBold.ttf'),
};

export const F = {
  /** Headlines — Bricolage Grotesque ExtraBold */
  display: 'BricolageGrotesque_800ExtraBold',
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  bold: 'PlusJakartaSans_700Bold',
  extraBold: 'PlusJakartaSans_800ExtraBold',
} as const;
