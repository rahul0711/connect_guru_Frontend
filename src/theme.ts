/**
 * App theme: the brand tokens (src/lib/brand.ts) as a React Native Paper theme.
 * Light mode only. Fonts: Inter 400 / 600 / 800. Icons inside Paper components draw with Lucide.
 */
import { configureFonts, MD3LightTheme, type MD3Theme } from 'react-native-paper';

import { C } from '@/lib/brand';
import { F } from '@/lib/fonts';

/** Minimum touch target (pt). */
export const TOUCH = 44;

export const RADIUS = { sm: 12, md: 16, lg: 20, xl: 28 } as const;

// Paper's text styles, with Inter: heavier styles use the 600 / 800 files (Android can't pick a
// weight from one family name).
const base = MD3LightTheme.fonts;
const heavy = ['displayLarge', 'displayMedium', 'displaySmall', 'headlineLarge', 'headlineMedium', 'headlineSmall', 'titleLarge'] as const;
const semi = ['titleMedium', 'titleSmall', 'labelLarge', 'labelMedium', 'labelSmall'] as const;
const fonts = configureFonts({
  config: {
    ...Object.fromEntries(
      Object.entries(base)
        .filter(([, v]) => typeof v === 'object')
        .map(([k, v]) => [
          k,
          {
            ...(v as object),
            fontFamily: (heavy as readonly string[]).includes(k) ? F.extraBold : (semi as readonly string[]).includes(k) ? F.semiBold : F.regular,
            fontWeight: 'normal' as const,
          },
        ]),
    ),
  },
});

export const paperTheme: MD3Theme = {
  ...MD3LightTheme,
  dark: false,
  roundness: 4,
  fonts,
  colors: {
    ...MD3LightTheme.colors,
    primary: C.primary,
    onPrimary: C.onPrimary,
    primaryContainer: C.primarySoft,
    onPrimaryContainer: C.fg,
    secondary: C.fg,
    onSecondary: '#FFFFFF',
    secondaryContainer: C.primarySoft,
    onSecondaryContainer: C.fg,
    tertiary: C.primaryDark,
    onTertiary: '#FFFFFF',
    tertiaryContainer: C.primarySoft,
    onTertiaryContainer: C.fg,
    background: C.bg,
    onBackground: C.fg,
    surface: C.card,
    onSurface: C.fg,
    surfaceVariant: C.muted,
    onSurfaceVariant: C.mutedFg,
    surfaceDisabled: 'rgba(0,0,0,0.08)',
    onSurfaceDisabled: C.mutedFg,
    outline: C.border,
    outlineVariant: C.border,
    error: C.danger,
    onError: '#FFFFFF',
    errorContainer: C.dangerSoft,
    onErrorContainer: C.danger,
    inverseSurface: C.fg,
    inverseOnSurface: '#FFFFFF',
    inversePrimary: C.primary,
    backdrop: 'rgba(0,0,0,0.45)',
    elevation: {
      level0: 'transparent',
      level1: C.card,
      level2: C.card,
      level3: C.card,
      level4: C.card,
      level5: C.card,
    },
  },
};
