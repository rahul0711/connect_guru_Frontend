import Ionicons from '@/components/Icon';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { FEATURES } from '@/lib/features';
import { Image } from 'expo-image';
import { usePathname, useRouter, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getLoyaltyBadges, type LoyaltyBadges } from '@/services/adminPortal';

const ORANGE = '#FF5B00';
const ORANGE_TEXT = '#B83E00'; // orange text on light backgrounds (WCAG AA)
const TEXT = '#000000';
const SECONDARY = '#5E6466';
const BORDER = '#F5F6F6';
const ACTIVE_BG = '#FFEDE3';

type MenuItem = {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  href: Href;
  path: string;
  badge?: number;
};

type Props = {
  visible: boolean;
  onClose: () => void;
  onLogout: () => void;
  pendingCount?: number;
};

export function AdminSideMenu({ visible, onClose, onLogout, pendingCount = 0 }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const menuWidth = Math.min(width * 0.8, 320);

  const progress = useRef(new Animated.Value(0)).current;
  const [mounted, setMounted] = useState(visible);
  const [admin, setAdmin] = useState<{ fullName?: string; email?: string }>({});
  const [badges, setBadges] = useState<LoyaltyBadges | null>(null);

  // Badge numbers for Claims / Redemptions / Fraud / Support — refreshed whenever the menu opens.
  useEffect(() => {
    if (!visible) return;
    getLoyaltyBadges()
      .then(setBadges)
      .catch(() => {});
  }, [visible]);

  useEffect(() => {
    AsyncStorage.getItem('user_data').then(raw => {
      if (!raw) return;
      try {
        setAdmin(JSON.parse(raw));
      } catch {}
    });
  }, []);

  useEffect(() => {
    if (visible) setMounted(true);
    Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: visible ? 220 : 180,
      easing: visible ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && !visible) setMounted(false);
    });
  }, [visible]);

  const sections: { title: string; items: MenuItem[] }[] = [
    {
      title: 'Overview',
      items: [
        { icon: 'grid-outline', label: 'Dashboard', href: '/admin', path: '/admin' },
        { icon: 'pulse-outline', label: 'Live activity', href: '/admin/activity', path: '/admin/activity' },
        { icon: 'search-outline', label: 'Search', href: '/admin/search', path: '/admin/search' },
        { icon: 'checkmark-done-outline', label: 'Approvals', href: '/admin/approvals', path: '/admin/approvals', badge: pendingCount },
      ],
    },
    {
      title: 'People & companies',
      items: [
        { icon: 'people-outline', label: 'Customers', href: '/admin/customers', path: '/admin/customers' },
        { icon: 'business-outline', label: 'Companies', href: '/admin/companies', path: '/admin/companies' },
        { icon: 'document-text-outline', label: 'Requirements', href: '/admin/requirements', path: '/admin/requirements' },
        { icon: 'chatbox-ellipses-outline', label: 'Responses', href: '/admin/responses', path: '/admin/responses' },
        { icon: 'mail-outline', label: 'Inquiries', href: '/admin/inquiries', path: '/admin/inquiries' },
        { icon: 'star-outline', label: 'Reviews', href: '/admin/reviews', path: '/admin/reviews' },
      ],
    },
    {
      title: 'Rewards',
      items: [
        { icon: 'sparkles-outline', label: 'Rewards overview', href: '/admin/loyalty', path: '/admin/loyalty' },
        { icon: 'receipt-outline', label: 'Reward claims', href: '/admin/loyalty/claims', path: '/admin/loyalty/claims', badge: badges?.toReview },
        { icon: 'storefront-outline', label: 'Merchants & dues', href: '/admin/loyalty/merchants', path: '/admin/loyalty/merchants' },
        { icon: 'wallet-outline', label: 'Settlements', href: '/admin/loyalty/settlements', path: '/admin/loyalty/settlements' },
        { icon: 'options-outline', label: 'Reward rules', href: '/admin/loyalty/rules', path: '/admin/loyalty/rules' },
        { icon: 'gift-outline', label: 'Rewards marketplace', href: '/admin/loyalty/rewards', path: '/admin/loyalty/rewards' },
        { icon: 'ticket-outline', label: 'Redemptions', href: '/admin/loyalty/redemptions', path: '/admin/loyalty/redemptions', badge: badges?.toFulfil },
        { icon: 'card-outline', label: 'Wallets', href: '/admin/loyalty/wallets', path: '/admin/loyalty/wallets' },
        { icon: 'shield-outline', label: 'Fraud monitor', href: '/admin/loyalty/fraud', path: '/admin/loyalty/fraud', badge: badges?.openFraud },
        { icon: 'settings-outline', label: 'Rewards settings', href: '/admin/loyalty/settings', path: '/admin/loyalty/settings' },
        { icon: 'list-outline', label: 'Audit log', href: '/admin/loyalty/audit', path: '/admin/loyalty/audit' },
      ],
    },
    {
      title: 'Money & support',
      items: [
        // Plan payments — hidden: FEATURES.subscriptions
        ...(FEATURES.subscriptions
          ? [{ icon: 'cash-outline' as const, label: 'Payments', href: '/admin/payments' as const, path: '/admin/payments' }]
          : []),
        { icon: 'help-buoy-outline', label: 'Support tickets', href: '/admin/support', path: '/admin/support', badge: badges?.openTickets },
      ],
    },
    {
      title: 'Manage',
      items: [
        { icon: 'storefront-outline', label: 'Businesses', href: '/admin/businesses', path: '/admin/businesses' },
        { icon: 'folder-open-outline', label: 'Categories', href: '/admin/categories', path: '/admin/categories' },
        // Subscription plans — hidden: FEATURES.subscriptions
        ...(FEATURES.subscriptions
          ? [{ icon: 'diamond-outline' as const, label: 'Subscription plans', href: '/admin/plans' as const, path: '/admin/plans' }]
          : []),
        { icon: 'megaphone-outline', label: 'Advertisements', href: '/admin/ads', path: '/admin/ads' },
      ],
    },
  ];

  const navigate = (item: MenuItem) => {
    onClose();
    if (pathname !== item.path) router.push(item.href);
  };

  const initial = (admin.fullName || 'A').charAt(0).toUpperCase();

  return (
    <Modal visible={mounted} transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <Animated.View style={[styles.backdrop, { opacity: progress }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      </Animated.View>

      <Animated.View
        style={[
          styles.panel,
          {
            width: menuWidth,
            paddingTop: insets.top,
            paddingBottom: insets.bottom,
            transform: [
              {
                translateX: progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-menuWidth, 0],
                }),
              },
            ],
          },
        ]}>
        {/* ── Brand ── */}
        <View style={styles.brandRow}>
          <Image source={require('@/assets/logo/logo-small.webp')} style={styles.logo} contentFit="contain" />
          <Text style={styles.brandText}>
            Connect<Text style={{ color: ORANGE_TEXT }}>Guru</Text>
          </Text>
          <Pressable style={styles.closeBtn} onPress={onClose} hitSlop={8}>
            <Ionicons name="close" size={18} color={SECONDARY} />
          </Pressable>
        </View>

        {/* ── Admin profile card ── */}
        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initial}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.profileName} numberOfLines={1}>
              {admin.fullName || 'Administrator'}
            </Text>
            {!!admin.email && (
              <Text style={styles.profileEmail} numberOfLines={1}>
                {admin.email}
              </Text>
            )}
            <View style={styles.roleChip}>
              <Text style={styles.roleChipText}>ADMIN</Text>
            </View>
          </View>
        </View>

        {/* ── Navigation ── */}
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.navContent} showsVerticalScrollIndicator={false}>
          {sections.map(section => (
            <View key={section.title} style={styles.section}>
              <Text style={styles.sectionTitle}>{section.title}</Text>
              {section.items.map(item => {
                const active = pathname === item.path;
                return (
                  <Pressable
                    key={item.path}
                    onPress={() => navigate(item)}
                    style={({ pressed }) => [
                      styles.item,
                      active && styles.itemActive,
                      pressed && !active && { backgroundColor: '#F5F6F6' },
                    ]}>
                    {active && <View style={styles.activeBar} />}
                    <View style={[styles.itemIconBox, active && styles.itemIconBoxActive]}>
                      <Ionicons name={item.icon} size={18} color={active ? ORANGE : '#5E6466'} />
                    </View>
                    <Text style={[styles.itemLabel, active && styles.itemLabelActive]}>{item.label}</Text>
                    {!!item.badge && item.badge > 0 && (
                      <View style={styles.badge}>
                        <Text style={styles.badgeText}>{item.badge > 99 ? '99+' : item.badge}</Text>
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </View>
          ))}
        </ScrollView>

        {/* ── Logout ── */}
        <View style={styles.footer}>
          <Pressable
            style={({ pressed }) => [styles.logoutBtn, pressed && { opacity: 0.85 }]}
            onPress={() => {
              onClose();
              onLogout();
            }}>
            <Ionicons name="log-out-outline" size={18} color="#C81E1E" />
            <Text style={styles.logoutText}>Logout</Text>
          </Pressable>
          <Text style={styles.version}>ConnectGuru Admin</Text>
        </View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(0,0,0,0.45)' },
  panel: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#FFFFFF',
    borderTopRightRadius: 24,
    borderBottomRightRadius: 24,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 20,
    shadowOffset: { width: 4, height: 0 },
    elevation: 16,
    overflow: 'hidden',
  },

  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
  },
  logo: { width: 34, height: 34 },
  brandText: { flex: 1, fontSize: 19, fontWeight: '900', color: TEXT, letterSpacing: -0.5 },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: BORDER,
    alignItems: 'center',
    justifyContent: 'center',
  },

  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 16,
    marginBottom: 8,
    padding: 14,
    borderRadius: 16,
    backgroundColor: ACTIVE_BG,
    borderWidth: 1,
    borderColor: '#FFEDE3',
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: ORANGE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#000000', fontSize: 20, fontWeight: '800' },
  profileName: { fontSize: 15, fontWeight: '800', color: TEXT },
  profileEmail: { fontSize: 12, color: SECONDARY, marginTop: 1 },
  roleChip: {
    alignSelf: 'flex-start',
    marginTop: 5,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: ORANGE,
  },
  roleChipText: { color: '#000000', fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },

  navContent: { paddingHorizontal: 12, paddingBottom: 12 },
  section: { marginTop: 14 },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#5E6466',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginLeft: 12,
    marginBottom: 6,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
    marginBottom: 2,
  },
  itemActive: { backgroundColor: ACTIVE_BG },
  activeBar: {
    position: 'absolute',
    left: 0,
    top: 10,
    bottom: 10,
    width: 4,
    borderRadius: 2,
    backgroundColor: ORANGE,
  },
  itemIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#F5F6F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemIconBoxActive: { backgroundColor: '#FFEDE3' },
  itemLabel: { flex: 1, fontSize: 14.5, fontWeight: '600', color: TEXT },
  itemLabelActive: { color: ORANGE_TEXT, fontWeight: '800' },
  badge: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: 11,
    backgroundColor: ORANGE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: '#000000', fontSize: 11, fontWeight: '800' },

  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderTopWidth: 1,
    borderTopColor: BORDER,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  logoutText: { fontSize: 14.5, fontWeight: '800', color: '#C81E1E' },
  version: { textAlign: 'center', fontSize: 11, color: '#5E6466', marginTop: 10 },
});
