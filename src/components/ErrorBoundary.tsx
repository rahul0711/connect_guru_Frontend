import { router, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { Component, type ErrorInfo, type ReactNode, useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { C } from '@/lib/brand';
import { F } from '@/lib/fonts';

type FallbackProps = {
  error: Error;
  onRetry: () => void;
};

/** Branded recovery screen shown when an unexpected render error occurs. */
export function ErrorFallback({ error, onRetry }: FallbackProps) {
  useEffect(() => {
    // Ensure a startup error never leaves the native splash screen stuck over the fallback UI.
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  const goHome = () => {
    try {
      router.replace('/');
    } catch {
      onRetry();
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.card}>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>!</Text>
        </View>
        <Text style={styles.title}>Something went wrong</Text>
        <Text style={styles.subtitle}>
          An unexpected error interrupted this screen. You can try loading it again or return to the start screen.
        </Text>
        {__DEV__ && error?.message ? (
          <View style={styles.devBox}>
            <Text style={styles.devText} numberOfLines={6}>
              {error.message}
            </Text>
          </View>
        ) : null}
        <Pressable accessibilityRole="button" onPress={onRetry} style={styles.primaryBtn}>
          <Text style={styles.primaryBtnText}>Try Again</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={goHome} style={styles.secondaryBtn}>
          <Text style={styles.secondaryBtnText}>Go to Start</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

/** Expo Router ErrorBoundary export for route and screen-level errors. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return <ErrorFallback error={error} onRetry={() => { void retry(); }} />;
}

type AppBoundaryState = { error: Error | null };

/** Top-level React ErrorBoundary catching errors inside root providers and layout wrappers. */
export class AppErrorBoundary extends Component<{ children: ReactNode }, AppBoundaryState> {
  state: AppBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): AppBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (__DEV__) {
      console.log('[AppErrorBoundary]', error?.message, info?.componentStack);
    }
  }

  private handleRetry = () => {
    this.setState({ error: null });
  };

  render() {
    if (this.state.error) {
      return <ErrorFallback error={this.state.error} onRetry={this.handleRetry} />;
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: C.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: C.card,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: C.border,
  },
  badge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: C.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  badgeText: {
    fontSize: 22,
    fontFamily: F.extraBold,
    color: C.danger,
  },
  title: {
    fontSize: 20,
    fontFamily: F.extraBold,
    color: C.fg,
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    fontFamily: F.regular,
    color: C.mutedFg,
    textAlign: 'center',
    marginBottom: 18,
  },
  devBox: {
    width: '100%',
    backgroundColor: C.muted,
    borderRadius: 12,
    padding: 12,
    marginBottom: 18,
  },
  devText: {
    fontSize: 12,
    fontFamily: F.regular,
    color: C.danger,
  },
  primaryBtn: {
    width: '100%',
    height: 48,
    borderRadius: 999,
    backgroundColor: C.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  primaryBtnText: {
    fontSize: 15,
    fontFamily: F.extraBold,
    color: C.onPrimary,
  },
  secondaryBtn: {
    width: '100%',
    height: 44,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 14,
    fontFamily: F.semiBold,
    color: C.fg,
  },
});
