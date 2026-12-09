import Ionicons from '@/components/Icon';
import { HOME } from '@/lib/app-variant';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { FEATURES } from '@/lib/features';

const ORANGE = '#FF5B00';
const ORANGE_TEXT = '#B83E00'; // orange text on light backgrounds (WCAG AA)
const TEXT = '#000000';

type BrandHeaderProps = {
  showPostBtn?: boolean;
  showBackBtn?: boolean;
  rightAction?: React.ReactNode;
};

export function BrandHeader({ showPostBtn = false, showBackBtn = false, rightAction }: BrandHeaderProps) {
  const router = useRouter();

  return (
    <View style={styles.headerRow}>
      <View style={styles.leftContainer}>
        {showBackBtn && (
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace(HOME))}
            style={styles.backBtn}
            accessibilityRole="button"
            accessibilityLabel="Go back">
            <Ionicons name="arrow-back" size={22} color={TEXT} />
          </Pressable>
        )}
        <Pressable
          onPress={() => router.dismissTo(HOME)}
          style={styles.logoPressable}
          accessibilityRole="button"
          accessibilityLabel="ConnectGuru home">
          <Image
            source={require('@/assets/logo/logo-small.webp')}
            style={styles.logoIcon}
            contentFit="contain"
          />
          <Text style={styles.brandText}>
            <Text style={{ color: '#000000' }}>Connect</Text>
            <Text style={{ color: ORANGE }}>Guru</Text>
          </Text>
        </Pressable>
      </View>

      <View style={styles.rightContainer}>
        {showPostBtn && FEATURES.requirements && (
          <Pressable
            style={({ pressed }) => [styles.postBtn, pressed && { opacity: 0.8 }]}
            onPress={() => router.push('/create-demand')}>
            <Text style={styles.postBtnText}>+ Post Demand</Text>
          </Pressable>
        )}
        {rightAction}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    minHeight: 60,
    paddingTop: 8,
    paddingBottom: 8,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E4E6E7',
  },
  leftContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E4E6E7',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoPressable: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  logoIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
  },
  brandText: {
    fontSize: 20,
    fontWeight: '800',
    color: TEXT,
    letterSpacing: -0.5,
  },
  rightContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  postBtn: {
    backgroundColor: '#FFEDE3',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#FFEDE3',
  },
  postBtnText: {
    color: ORANGE_TEXT,
    fontSize: 12,
    fontWeight: '700',
  },
});
