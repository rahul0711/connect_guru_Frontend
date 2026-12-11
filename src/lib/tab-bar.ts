/**
 * Smart bottom navigation state, shared by every tab screen.
 * - Scrolling down collapses the tab bar into a small floating menu button; scrolling up (or
 *   reaching the top) brings the bar back. Screens pass `onTabScroll` to their main list.
 * - The tab order per app, used by the bar and by the horizontal swipe navigation.
 */
import type { Href, useRouter } from 'expo-router';
import { Platform, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { Easing, makeMutable, withTiming } from 'react-native-reanimated';

import { IS_VENDOR_APP } from '@/lib/app-variant';

/** 0 = bar shown, 1 = collapsed to the floating menu button (animated). */
export const tabBarCollapse = makeMutable(0);

let target = 0;
let lastY = Number.NaN;
let travel = 0;
const THRESHOLD = 28; // px of scrolling in one direction before the bar reacts

function setCollapsed(v: 0 | 1) {
  if (target === v) return;
  target = v;
  tabBarCollapse.value = withTiming(v, { duration: 320, easing: Easing.out(Easing.cubic) });
}

export function expandTabBar() {
  travel = 0;
  setCollapsed(0);
}

/** Call when a tab screen gains focus: show the bar, forget the previous screen's scroll. */
export function resetTabBar() {
  lastY = Number.NaN;
  expandTabBar();
}

/** onScroll for a tab screen's main ScrollView / FlatList (use scrollEventThrottle={16}). */
export function onTabScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
  const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
  const y = contentOffset.y;
  if (Number.isNaN(lastY)) {
    lastY = y;
    return;
  }
  const dy = y - lastY;
  lastY = y;
  if (y <= 12) return expandTabBar(); // at the top: always show the bar
  if (y + layoutMeasurement.height >= contentSize.height - 4 && dy > 0) return; // bounce at the end
  if (dy === 0 || Math.sign(dy) !== Math.sign(travel)) travel = 0;
  travel += dy;
  if (travel > THRESHOLD) setCollapsed(1);
  else if (travel < -THRESHOLD) setCollapsed(0);
}

/** Props to spread on a tab screen's main scroll container. */
export const tabScrollProps = { onScroll: onTabScroll, scrollEventThrottle: 16 } as const;

export type SwipeTab = { key: string; path: string; href: Href };

/** Swipeable tab screens, in the bar's left-to-right order (action buttons that don't have their own tab screen are skipped). */
export const SWIPE_TABS: SwipeTab[] = IS_VENDOR_APP
  ? [
      { key: 'vhome', path: '/business', href: '/business' },
      { key: 'settle', path: '/business/rewards/settle', href: '/business/rewards/settle' },
      { key: 'myqr', path: '/business/rewards/qr', href: '/business/rewards/qr' },
      { key: 'bills', path: '/business/rewards/bills', href: '/business/rewards/bills' },
      { key: 'profile', path: '/profile', href: '/profile' },
    ]
  : [
      { key: 'home', path: '/home', href: '/home' },
      { key: 'categories', path: '/categories', href: '/categories' },
      { key: 'rewards', path: '/rewards', href: '/rewards' },
      { key: 'profile', path: '/profile', href: '/profile' },
    ];

type Router = ReturnType<typeof useRouter>;

/**
 * Same stack rules as tapping a tab: from Home, push the tab; from another tab, go back to the
 * target if it's lower in the stack, otherwise replace the current tab with it.
 */
export function navigateTab(router: Router, fromKey: string, href: Href, push = false) {
  if (push || fromKey === 'home' || fromKey === 'vhome') router.push(href);
  else router.dismissTo(href);
}

/** Rendering settings for long FlatLists: render a screenful first, then small batches. */
export const listPerfProps = {
  initialNumToRender: 8,
  maxToRenderPerBatch: 8,
  windowSize: 7,
  removeClippedSubviews: Platform.OS === 'android',
} as const;
