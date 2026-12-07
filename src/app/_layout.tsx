import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { AppAlertHost } from '@/components/AppAlert';
import { FONT_FILES } from '@/lib/fonts';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  // Android has these embedded at build time; this registers them on iOS/web (non-blocking).
  useFonts(FONT_FILES);
  return (
    <>
      <AnimatedSplashOverlay />
      <Stack screenOptions={{ headerShown: false }} />
      <AppAlertHost />
    </>
  );
}
