/**
 * Horizontal swipe between tab screens, in step with the bottom bar's order:
 * swipe left → the tab to the right, swipe right → the tab to the left.
 * Only active on tab screens. It needs a clearly horizontal, deliberate swipe, and gives way
 * to anything that claims the touch first (horizontal lists, sliders, text selection, sheets);
 * it's ignored while the keyboard is open (forms).
 */
import { usePathname, useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { Keyboard, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

import { navigateTab, SWIPE_TABS } from '@/lib/tab-bar';

export function TabSwipe({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const index = SWIPE_TABS.findIndex(t => t.path === pathname);

  const pan = Gesture.Pan()
    .enabled(index >= 0)
    .activeOffsetX([-36, 36])
    .failOffsetY([-14, 14])
    .runOnJS(true)
    .onEnd(e => {
      if (Keyboard.isVisible()) return;
      const far = Math.abs(e.translationX) > width * 0.22 || Math.abs(e.velocityX) > 700;
      if (!far || Math.abs(e.translationY) > Math.abs(e.translationX) * 0.6) return;
      const next = e.translationX < 0 ? index + 1 : index - 1;
      if (next < 0 || next >= SWIPE_TABS.length) return;
      navigateTab(router, SWIPE_TABS[index].key, SWIPE_TABS[next].href, next > index && index === 0);
    });

  return (
    <GestureDetector gesture={pan}>
      <View style={st.fill} collapsable={false}>
        {children}
      </View>
    </GestureDetector>
  );
}

const st = StyleSheet.create({ fill: { flex: 1 } });
