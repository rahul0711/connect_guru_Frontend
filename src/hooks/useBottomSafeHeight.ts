/**
 * Space to leave at the bottom so buttons always sit above the system navigation
 * (Android 3-button bar or gesture pill, iOS home indicator).
 *
 * Uses the real safe-area inset. Some Android skins (e.g. MIUI with the 3-button bar) report 0
 * while still drawing the bar over the app, so on Android a 0 inset falls back to the
 * standard 48dp navigation-bar height.
 */
import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const ANDROID_NAV_BAR = 48;

export function useBottomSafeHeight() {
  const { bottom } = useSafeAreaInsets();
  if (bottom > 0) return bottom;
  return Platform.OS === 'android' ? ANDROID_NAV_BAR : 8;
}
