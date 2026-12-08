/**
 * The app's bottom navigation: a compact, floating pill. The current tab is a soft orange pill
 * with its icon and name; the others show just their icon. Scan (customer) / My QR (vendor) is
 * the orange round button.
 *
 * Navigation keeps the stack small: Home is the root, and switching between the other tabs
 * replaces the current tab instead of pushing a new copy each time. Back from any tab
 * therefore returns to Home, and old tab screens don't pile up in memory.
 */
import Ionicons from '@/components/Icon';
import { type Href, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';

import { useBottomSafeHeight } from '@/hooks/useBottomSafeHeight';
import { IS_VENDOR_APP } from '@/lib/app-variant';
import { C } from '@/lib/brand';
import { F } from '@/lib/fonts';

/** Height of the floating bar itself; screens leave ~128px at the bottom of their lists for it. */
export const TAB_BAR_HEIGHT = 64;
const SLIDE = LinearTransition.springify().damping(20).stiffness(220);

export type TabKey =
  | 'home'
  | 'categories'
  | 'post'
  | 'business'
  | 'search'
  | 'billing'
  | 'profile'
  | 'scan'
  | 'rewards'
  | 'leads'
  | 'myqr'
  | 'bills'
  | 'vhome';

type Props = {
  active: TabKey;
  /** Business owners get "Business" in place of "Rewards" (rewards stay one tap away in Profile). */
  isBusiness?: boolean;
  /** The Vendor app's bar: Home (shop dashboard), Inquiries, My QR, Bills, Profile. */
  variant?: 'default' | 'business';
};

type Tab = {
  key: TabKey;
  label: string;
  href: Href;
  icon: keyof typeof Ionicons.glyphMap;
  iconActive: keyof typeof Ionicons.glyphMap;
  /** Tabs are root-level screens; others (Scan, My QR, Post) are pushed on top. */
  isTab: boolean;
  /** Drawn as the raised orange button in the middle. */
  raised?: boolean;
};

const TABS: Record<TabKey, Tab> = {
  home: { key: 'home', label: 'Home', href: '/home', icon: 'home-outline', iconActive: 'home', isTab: true },
  categories: {
    key: 'categories',
    label: 'Categories',
    // Opens the categories sheet over the current screen (design: 76% / full screen).
    href: '/categories-sheet',
    icon: 'grid-outline',
    iconActive: 'grid',
    isTab: false,
  },
  post: { key: 'post', label: 'Post', href: '/create-demand', icon: 'add-circle-outline', iconActive: 'add-circle', isTab: false },
  business: {
    key: 'business',
    label: 'Business',
    href: '/business',
    icon: 'business-outline',
    iconActive: 'business',
    isTab: true,
  },
  search: { key: 'search', label: 'Search', href: '/search', icon: 'search-outline', iconActive: 'search', isTab: true },
  billing: {
    key: 'billing',
    label: 'Billing',
    href: '/plans/my-subscription',
    icon: 'card-outline',
    iconActive: 'card',
    isTab: false,
  },
  profile: { key: 'profile', label: 'Profile', href: '/profile', icon: 'person-outline', iconActive: 'person', isTab: true },
  scan: { key: 'scan', label: 'Scan', href: '/rewards/scan', icon: 'scan', iconActive: 'scan', isTab: false, raised: true },
  rewards: { key: 'rewards', label: 'Rewards', href: '/rewards', icon: 'gift-outline', iconActive: 'gift', isTab: true },
  leads: {
    key: 'leads',
    // Customer inquiries for the shop (design's second vendor tab; never called "Leads").
    label: 'Inquiries',
    href: '/business/inquiries',
    icon: 'chatbubbles-outline',
    iconActive: 'chatbubbles-outline',
    isTab: true,
  },
  vhome: { key: 'vhome', label: 'Home', href: '/business', icon: 'home-outline', iconActive: 'home', isTab: true },
  myqr: {
    key: 'myqr',
    label: 'My QR',
    href: '/business/rewards/qr',
    icon: 'qr-code-outline',
    iconActive: 'qr-code',
    isTab: false,
    raised: true,
  },
  bills: {
    key: 'bills',
    label: 'Bills',
    href: '/business/rewards/bills',
    icon: 'receipt-outline',
    iconActive: 'receipt',
    isTab: true,
  },
};

export function BottomTabBar({ active, isBusiness = false, variant }: Props) {
  // Each app has one bar: the Vendor app always shows the shop bar.
  const bar = variant ?? (IS_VENDOR_APP ? 'business' : 'default');
  if (bar === 'business' && active === 'home') active = 'vhome';
  const router = useRouter();
  const bottomSafe = useBottomSafeHeight();
  const { width } = useWindowDimensions();
  const compact = width < 360;

  const keys: TabKey[] =
    bar === 'business'
      ? ['vhome', 'leads', 'myqr', 'bills', 'profile']
      : ['home', 'categories', 'scan', 'rewards', 'profile'];

  const go = (tab: Tab) => {
    if (tab.key === active && tab.isTab) return;
    if (!tab.isTab || active === 'home' || active === 'vhome') {
      router.push(tab.href);
    } else {
      // Go back to that tab if it's already open lower in the stack; otherwise replace this tab with it.
      router.dismissTo(tab.href);
    }
  };

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: bottomSafe + 8 }]}>
      <View style={styles.bar} accessibilityRole="tablist">
        {keys.map(key => {
          const tab = TABS[key];
          const on = key === active;
          if (tab.raised) {
            return (
              <Pressable
                key={key}
                onPress={() => go(tab)}
                style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
                accessibilityRole="button"
                accessibilityLabel={tab.label}
                hitSlop={6}>
                <Ionicons name={tab.icon} size={24} color={C.onPrimary} />
              </Pressable>
            );
          }
          return (
            <Animated.View key={key} layout={SLIDE}>
              <Pressable
                onPress={() => go(tab)}
                style={({ pressed }) => [styles.item, on && styles.itemOn, pressed && !on && { opacity: 0.6 }]}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                accessibilityLabel={tab.label}
                hitSlop={4}>
                <Ionicons
                  name={on ? tab.iconActive : tab.icon}
                  size={22}
                  color={on ? C.fg : C.mutedFg}
                  strokeWidth={on ? 2.25 : 1.75}
                />
                {on && !compact && (
                  <Animated.View entering={FadeIn.duration(220).delay(80)}>
                    <Text style={styles.label} numberOfLines={1}>
                      {tab.label}
                    </Text>
                  </Animated.View>
                )}
              </Pressable>
            </Animated.View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', paddingHorizontal: 16 },
  bar: {
    width: '100%',
    maxWidth: 460,
    height: TAB_BAR_HEIGHT,
    borderRadius: TAB_BAR_HEIGHT / 2,
    backgroundColor: C.card,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
    elevation: 10,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
  },
  item: {
    height: 48,
    minWidth: 48,
    borderRadius: 24,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  itemOn: { backgroundColor: C.primarySoft, paddingHorizontal: 14 },
  label: { fontSize: 13, fontFamily: F.semiBold, color: C.fg },
  action: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: C.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionPressed: { opacity: 0.88, transform: [{ scale: 0.94 }] },
});
