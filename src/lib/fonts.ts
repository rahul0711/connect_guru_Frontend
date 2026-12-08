/**
 * Brand font: Inter, weights 400, 600 and 800 only (bundled in assets/fonts and embedded by the
 * expo-font config plugin). On Android the family name is the file name; _layout also registers
 * them by the same names for iOS.
 */
export const FONT_FILES = {
  Inter_400Regular: require('@/assets/fonts/Inter_400Regular.ttf'),
  Inter_600SemiBold: require('@/assets/fonts/Inter_600SemiBold.ttf'),
  Inter_800ExtraBold: require('@/assets/fonts/Inter_800ExtraBold.ttf'),
};

export const F = {
  regular: 'Inter_400Regular',
  semiBold: 'Inter_600SemiBold',
  extraBold: 'Inter_800ExtraBold',
  /** Older names, kept so existing styles keep working. */
  medium: 'Inter_600SemiBold',
  bold: 'Inter_600SemiBold',
  display: 'Inter_800ExtraBold',
} as const;
