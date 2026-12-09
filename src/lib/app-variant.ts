/**
 * Which app this build is: the Customer app (Connect Guru) or the Vendor app (Connect Guru Vendor).
 * Both are built from this code; app.config.js sets `extra.appVariant` from APP_VARIANT.
 *
 * - Customer app: customers sign in; home, categories, scan & earn, wallet, rewards.
 * - Vendor app: shop owners (and the admin team) sign in; shop dashboard, bills, QR, dues.
 * An account of the other kind is told to use the other app, and isn't kept signed in.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { clearSession, prefetchHome } from '@/lib/axios';
import Constants from 'expo-constants';
import type { useRouter } from 'expo-router';

type Router = ReturnType<typeof useRouter>;

import { Alert } from '@/components/AppAlert';

export type AppVariant = 'customer' | 'vendor';

export const APP_VARIANT: AppVariant = Constants.expoConfig?.extra?.appVariant === 'vendor' ? 'vendor' : 'customer';
export const IS_VENDOR_APP = APP_VARIANT === 'vendor';

export const APP_NAMES: Record<AppVariant, string> = {
  customer: 'Connect Guru',
  vendor: 'Connect Guru Vendor',
};
export const APP_NAME = APP_NAMES[APP_VARIANT];
export const OTHER_APP_NAME = APP_NAMES[IS_VENDOR_APP ? 'customer' : 'vendor'];

/** Roles that may sign in to this app. */
export function roleAllowedHere(role?: string | null): boolean {
  const r = (role ?? '').toLowerCase();
  const isVendorRole = r === 'business' || r === 'admin';
  return IS_VENDOR_APP ? isVendorRole : !isVendorRole;
}

/** The first screen after sign-in for this app. */
export function homeFor(role?: string | null) {
  if (!IS_VENDOR_APP) return '/home' as const;
  return (role ?? '').toLowerCase() === 'admin' ? ('/admin' as const) : ('/business' as const);
}

/**
 * After a successful sign-in or sign-up: open this app's home, or — if the account belongs in the
 * other app — sign it out here and say which app to use.
 */
export async function enterApp(router: Router, role?: string | null) {
  if (roleAllowedHere(role)) {
    if (!IS_VENDOR_APP) prefetchHome(); // customer home lists start loading during the transition
    router.replace(homeFor(role));
    return;
  }
  await clearSession();
  Alert.alert(
    IS_VENDOR_APP ? 'This is a customer account' : 'This is a shop account',
    IS_VENDOR_APP
      ? `This app is for shop owners. To earn and redeem points, sign in to the ${OTHER_APP_NAME} app.`
      : `Shop owners manage bills, QR and dues in the ${OTHER_APP_NAME} app. Please sign in there.`,
  );
}

/** This app's home screen (back buttons and "Home" fall back here). */
export const HOME = IS_VENDOR_APP ? ('/business' as const) : ('/home' as const);
