import { usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';

/**
 * Hides the native splash. The welcome screen ("/") hides it itself on its first frame so its
 * intro animation continues straight from the splash; any other start screen hides it here.
 */
export function AnimatedSplashOverlay() {
  const pathname = usePathname();
  useEffect(() => {
    if (pathname !== '/') SplashScreen.hideAsync().catch(() => {});
  }, [pathname]);

  return null;
}
