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
import { type Href, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  FadeIn,
  interpolate,
  LinearTransition,
  useAnimatedReaction,
  useAnimatedStyle,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { useBottomSafeHeight } from '@/hooks/useBottomSafeHeight';
import { IS_VENDOR_APP } from '@/lib/app-variant';
import { C } from '@/lib/brand';
import { F } from '@/lib/fonts';
import { expandTabBar, navigateTab, resetTabBar, tabBarCollapse } from '@/lib/tab-bar';

/** Height of the floating bar itself; screens leave ~128px at the bottom of their lists for it. */
export const TAB_BAR_HEIGHT = 64;
const FAB = 56;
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
  | 'settle'
  | 'myqr'
  | 'bills'
  | 'vhome';

type Props = {
  active: TabKey;
  /** Business owners get "Business" in place of "Rewards" (rewards stay one tap away in Profile). */
  isBusiness?: boolean;
  /** The Vendor app's bar: Home (shop dashboard), Settle Dues, My QR, Bills, Profile. */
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
  settle: {
    key: 'settle',
    label: 'Settle dues',
    href: '/business/rewards/settle',
    icon: 'cash-outline',
    iconActive: 'cash-outline',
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
      ? ['vhome', 'settle', 'myqr', 'bills', 'profile']
      : ['home', 'categories', 'scan', 'rewards', 'profile'];

  const go = (tab: Tab) => {
    if (tab.key === active && tab.isTab) return;
    // Pushed screens (Scan, My QR sheet…) go on top; tabs follow the shared stack rules.
    navigateTab(router, active, tab.href, !tab.isTab);
  };

  // Each tab screen starts with the full bar.
  useFocusEffect(useCallback(() => resetTabBar(), []));

  // Collapsed on scroll-down: the bar fades away and a small floating menu button remains.
  const [collapsed, setCollapsed] = useState(false);
  useAnimatedReaction(
    () => tabBarCollapse.value > 0.5,
    (now, before) => {
      if (now !== before) scheduleOnRN(setCollapsed, now);
    },
  );
  // The bar shrinks into the menu button (right side) and grows back out of it.
  const barW = Math.min(width - 32, 460);
  const barStyle = useAnimatedStyle(() => {
    const v = tabBarCollapse.value;
    return {
      opacity: interpolate(v, [0.75, 1], [1, 0], 'clamp'),
      transformOrigin: 'right center',
      transform: [
        { scaleX: interpolate(v, [0, 1], [1, FAB / barW]) },
        { scaleY: interpolate(v, [0, 1], [1, FAB / TAB_BAR_HEIGHT]) },
      ],
    };
  });
  const contentStyle = useAnimatedStyle(() => ({
    opacity: interpolate(tabBarCollapse.value, [0, 0.35], [1, 0], 'clamp'),
  }));
  const fabStyle = useAnimatedStyle(() => ({
    opacity: interpolate(tabBarCollapse.value, [0.6, 1], [0, 1], 'clamp'),
  }));

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: bottomSafe + 8 }]}>
      <Animated.View
        pointerEvents={collapsed ? 'none' : 'auto'}
        accessibilityElementsHidden={collapsed}
        importantForAccessibility={collapsed ? 'no-hide-descendants' : 'auto'}
        style={[styles.bar, barStyle]}
        accessibilityRole="tablist">
        <Animated.View style={[styles.row, contentStyle]}>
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
        </Animated.View>
      </Animated.View>

      <Animated.View pointerEvents={collapsed ? 'auto' : 'none'} style={[styles.fabWrap, fabStyle]}>
        <Pressable
          onPress={expandTabBar}
          style={({ pressed }) => [styles.fab, pressed && styles.actionPressed]}
          accessibilityRole="button"
          accessibilityLabel="Show menu"
          hitSlop={8}>
          <Ionicons name="menu" size={24} color={C.onPrimary} />
        </Pressable>
      </Animated.View>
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
    paddingHorizontal: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
    elevation: 10,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
  },
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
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
  fabWrap: { position: 'absolute', right: 16, bottom: (TAB_BAR_HEIGHT - FAB) / 2 },
  fab: {
    width: FAB,
    height: FAB,
    borderRadius: FAB / 2,
    backgroundColor: C.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
});
