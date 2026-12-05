/**
 * The app's bottom navigation bar (was copy-pasted into five screens).
 *
 * Navigation keeps the stack small: Home is the root, and switching between the other tabs
 * replaces the current tab instead of pushing a new copy each time. Back from any tab
 * therefore returns to Home, and old tab screens don't pile up in memory.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { type Href, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useBottomSafeHeight } from '@/hooks/useBottomSafeHeight';
import { GRADIENT_PRIMARY } from '@/lib/brand';

const ORANGE = '#E84E10';
const INACTIVE = '#6B7280';
const BORDER = '#E5E7EB';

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
  | 'bills';

type Props = {
  active: TabKey;
  /** Business owners get "Business" in place of "Rewards" (rewards stay one tap away in Profile). */
  isBusiness?: boolean;
  /** The shop owner's bar: Home, Leads, My QR, Bills, Profile. */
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
    href: '/categories',
    icon: 'grid-outline',
    iconActive: 'grid',
    isTab: true,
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
    label: 'Leads',
    href: '/business',
    icon: 'document-text-outline',
    iconActive: 'document-text',
    isTab: true,
  },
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

export function BottomTabBar({ active, isBusiness = false, variant = 'default' }: Props) {
  const router = useRouter();
  const bottomSafe = useBottomSafeHeight();

  const keys: TabKey[] =
    variant === 'business'
      ? ['home', 'leads', 'myqr', 'bills', 'profile']
      : ['home', 'categories', 'scan', isBusiness ? 'business' : 'rewards', 'profile'];

  const go = (tab: Tab) => {
    if (tab.key === active) return;
    if (!tab.isTab || active === 'home') {
      router.push(tab.href);
    } else {
      // Go back to that tab if it's already open lower in the stack; otherwise replace this tab with it.
      router.dismissTo(tab.href);
    }
  };

  return (
    <View style={[styles.bar, { paddingBottom: bottomSafe }]} accessibilityRole="tablist">
      {keys.map(key => {
        const tab = TABS[key];
        const on = key === active;
        if (tab.raised) {
          return (
            <Pressable
              key={key}
              onPress={() => go(tab)}
              style={({ pressed }) => [styles.item, pressed && { opacity: 0.85 }]}
              accessibilityRole="button"
              accessibilityLabel={tab.label}
              hitSlop={4}>
              <LinearGradient {...GRADIENT_PRIMARY} style={styles.raised}>
                <Ionicons name={tab.icon} size={26} color="#FFFFFF" />
              </LinearGradient>
              <Text style={[styles.label, styles.labelOn]} numberOfLines={1}>
                {tab.label}
              </Text>
            </Pressable>
          );
        }
        return (
          <Pressable
            key={key}
            onPress={() => go(tab)}
            style={({ pressed }) => [styles.item, pressed && !on && { opacity: 0.6 }]}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={tab.label}
            hitSlop={4}>
            <View style={[styles.indicator, on && styles.indicatorOn]} />
            <Ionicons name={on ? tab.iconActive : tab.icon} size={23} color={on ? ORANGE : INACTIVE} />
            <Text style={[styles.label, on && styles.labelOn]} numberOfLines={1}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    minHeight: 64,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderTopWidth: 1,
    borderTopColor: BORDER,
    paddingHorizontal: 6,
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: -2 },
  },
  item: { flex: 1, alignItems: 'center', paddingTop: 6, paddingBottom: 6, gap: 2 },
  indicator: { width: 28, height: 3, borderRadius: 2, marginBottom: 4, backgroundColor: 'transparent' },
  indicatorOn: { backgroundColor: ORANGE },
  raised: {
    width: 60,
    height: 60,
    borderRadius: 30,
    marginTop: -26,
    marginBottom: 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: '#FFFFFF',
    elevation: 6,
    shadowColor: ORANGE,
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  label: { fontSize: 11, color: INACTIVE, fontWeight: '500' },
  labelOn: { color: ORANGE, fontWeight: '700' },
});
