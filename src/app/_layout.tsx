import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { Dimensions, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { TabSwipe } from '@/components/TabSwipe';
import { PaperProvider } from 'react-native-paper';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { AppAlertHost } from '@/components/AppAlert';
import { AppErrorBoundary, ErrorBoundary } from '@/components/ErrorBoundary';
import Icon, { type IconName } from '@/components/Icon';
import { FONT_FILES } from '@/lib/fonts';
import { paperTheme } from '@/theme';

export { ErrorBoundary };

export const unstable_settings = {
  screenErrorBoundary: ErrorBoundary,
};

SplashScreen.preventAutoHideAsync();

/** Paper asks for Material icon names; draw the Lucide equivalents instead. */
const PAPER_ICONS: Record<string, IconName> = {
  close: 'close',
  check: 'checkmark',
  'chevron-down': 'chevron-down',
  'chevron-left': 'chevron-back',
  'chevron-right': 'chevron-forward',
  'arrow-left': 'arrow-back',
  'menu-down': 'chevron-down',
  'close-circle': 'close-circle',
  magnify: 'search',
};

export default function RootLayout() {
  // Android has these embedded at build time; this registers them on iOS/web (non-blocking).
  useFonts(FONT_FILES);
  return (
    <GestureHandlerRootView style={styles.root}>
      <AppErrorBoundary>
        <PaperProvider
          theme={paperTheme}
          settings={{
            icon: ({ name, size, color }) => (
              <Icon name={PAPER_ICONS[String(name)] ?? 'ellipse-outline'} size={size} color={color} />
            ),
          }}>
          <BottomSheetModalProvider>
            <AnimatedSplashOverlay />
            <TabSwipe>
              <Stack screenOptions={{ headerShown: false }}>
                {/* The Categories sheet opens over whatever screen you're on. */}
                <Stack.Screen
                  name="categories-sheet"
                  options={{ presentation: 'transparentModal', animation: 'fade', contentStyle: { backgroundColor: 'transparent' } }}
                />
              </Stack>
            </TabSwipe>
            <AppAlertHost />
          </BottomSheetModalProvider>
        </PaperProvider>
      </AppErrorBoundary>
    </GestureHandlerRootView>
  );
}

// Never taller than the physical screen: some Android skins (MIUI) lay the app out taller than
// the display, which pushed bottom buttons off-screen.
const styles = StyleSheet.create({ root: { flex: 1, maxHeight: Dimensions.get('screen').height } });
