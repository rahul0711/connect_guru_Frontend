import Ionicons, { emojiIcon } from '@/components/Icon';
import { HOME } from '@/lib/app-variant';
import { FEATURES } from '@/lib/features';
import { SkeletonList } from '@/components/Skeleton';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Alert } from '@/components/AppAlert';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getApiErrorMessage, isNotFound } from '@/lib/api-error';
import { timeAgo } from '@/lib/format';
import {
  type AppNotification,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/services/notifications';

const ORANGE = '#FF5B00';
const ORANGE_TEXT = '#B83E00'; // orange text on light backgrounds (WCAG AA)
const TEXT = '#000000';
const SECONDARY = '#5E6466';
const MUTED = '#5E6466';
const BG = '#F5F6F6';
const CARD = '#FFFFFF';
const BORDER = '#E4E6E7';
const PAGE_SIZE = 20;

type Category = 'Rewards' | 'Inquiries' | 'Activity' | 'Account';
type Filter = 'All' | 'Unread' | Category;
const FILTERS: Filter[] = ['All', 'Unread', 'Rewards', 'Inquiries', 'Activity', 'Account'];

type TypeStyle = { icon: string; color: string; label: string; action?: string; category: Category };

/** Look of each notification type. Unknown types fall back to DEFAULT_STYLE. */
const TYPE_STYLES: Record<string, TypeStyle> = {
  DemandResponse: { icon: '📩', color: '#000000', label: 'New quote', action: 'View quotes', category: 'Inquiries' },
  ResponseAccepted: { icon: '✅', color: '#166534', label: 'Quote accepted', action: 'Open demand', category: 'Inquiries' },
  ResponseRejected: { icon: '✖️', color: '#C81E1E', label: 'Quote declined', action: 'Open demand', category: 'Inquiries' },
  Inquiry: { icon: '💬', color: '#000000', label: 'New inquiry', action: 'Reply', category: 'Inquiries' },
  Like: { icon: '❤️', color: '#C81E1E', label: 'Like', action: 'View demand', category: 'Activity' },
  Comment: { icon: '🗨️', color: '#000000', label: 'Comment', action: 'View comments', category: 'Activity' },
  Review: { icon: '⭐', color: '#B45309', label: 'Review', action: 'See review', category: 'Activity' },
  Follow: { icon: '👥', color: '#000000', label: 'New follower', action: 'Dashboard', category: 'Activity' },
  BusinessApproved: { icon: '🎉', color: '#166534', label: 'Approved', action: 'My business', category: 'Account' },
  BusinessRejected: { icon: '⚠️', color: '#B45309', label: 'Rejected', action: 'Fix details', category: 'Account' },
  BusinessSuspended: { icon: '⛔', color: '#C81E1E', label: 'Suspended', action: 'My business', category: 'Account' },
  Payment: { icon: '💳', color: '#000000', label: 'Payment', action: 'Subscription', category: 'Account' },
  // Rewards (LOYALTY-API.md §9)
  PointsEarned: { icon: '✨', color: '#B83E00', label: 'Points earned', action: 'View bill', category: 'Rewards' },
  PointsCorrected: { icon: '✏️', color: '#B45309', label: 'Points corrected', action: 'View bill', category: 'Rewards' },
  PointsReversed: { icon: '↩️', color: '#C81E1E', label: 'Points reversed', action: 'View bill', category: 'Rewards' },
  PointsAvailable: { icon: '🔓', color: '#166534', label: 'Points ready', action: 'Open wallet', category: 'Rewards' },
  PointsExpiring: { icon: '⏳', color: '#B45309', label: 'Expiring soon', action: 'Use points', category: 'Rewards' },
  PointsExpired: { icon: '⌛', color: '#5E6466', label: 'Points expired', action: 'Open wallet', category: 'Rewards' },
  PointsBonus: { icon: '🎁', color: '#B83E00', label: 'Bonus', action: 'Open wallet', category: 'Rewards' },
  Redemption: { icon: '🎟️', color: '#000000', label: 'Reward', action: 'My rewards', category: 'Rewards' },
  SupportReply: { icon: '💬', color: '#000000', label: 'Support', action: 'Open tickets', category: 'Account' },
  RewardClaim: { icon: '🧾', color: '#B83E00', label: 'Bill to review', action: 'Review', category: 'Rewards' },
  MerchantInactive: { icon: '⏸️', color: '#C81E1E', label: 'Rewards paused', action: 'Settle dues', category: 'Rewards' },
  MerchantReactivated: { icon: '▶️', color: '#166534', label: 'Rewards active', action: 'Dashboard', category: 'Rewards' },
  MerchantEnrolled: { icon: '🏪', color: '#166534', label: 'Rewards enabled', action: 'Dashboard', category: 'Rewards' },
  Settlement: { icon: '✅', color: '#166534', label: 'Dues settled', action: 'Payments', category: 'Rewards' },
};
const DEFAULT_STYLE: TypeStyle = { icon: '🔔', color: ORANGE_TEXT, label: 'Update', category: 'Account' };
const styleFor = (type: string) => TYPE_STYLES[type] ?? DEFAULT_STYLE;

function sectionTitle(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Earlier';
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const dayMs = 24 * 60 * 60 * 1000;
  if (d.getTime() >= startOfToday.getTime()) return 'Today';
  if (d.getTime() >= startOfToday.getTime() - dayMs) return 'Yesterday';
  if (d.getTime() >= startOfToday.getTime() - 6 * dayMs) return 'This week';
  return 'Earlier';
}

export default function NotificationsScreen() {
  const router = useRouter();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<Filter>('All');

  const load = useCallback(async (nextPage: number, replace: boolean) => {
    try {
      const list = await getNotifications(nextPage, PAGE_SIZE);
      setItems(prev => (replace ? list : [...prev, ...list]));
      setPage(nextPage);
      setHasMore(list.length === PAGE_SIZE);
      setUnavailable(false);
      setFailed(false);
    } catch (err) {
      if (isNotFound(err)) setUnavailable(true);
      else if (replace) {
        setFailed(true);
        Alert.alert('Notifications', getApiErrorMessage(err));
      }
    } finally {
      setLoading(false);
      setLoadingMore(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load(1, true);
  }, [load]);

  const onEndReached = () => {
    if (!hasMore || loadingMore || loading) return;
    setLoadingMore(true);
    load(page + 1, false);
  };

  const navigateFor = (n: AppNotification) => {
    const refId = n.referenceId ?? undefined;
    switch (n.type) {
      case 'DemandResponse':
      case 'Like':
        router.push('/my-demands');
        return;
      case 'ResponseAccepted':
      case 'ResponseRejected':
        if (refId) router.push({ pathname: '/business/demand-detail', params: { demandId: String(refId) } });
        return;
      case 'Review':
        if (refId) router.push({ pathname: '/business-detail', params: { id: String(refId) } });
        return;
      case 'Comment':
        if (refId) router.push({ pathname: '/demand-comments', params: { demandId: String(refId) } });
        return;
      case 'Follow':
        router.push('/business');
        return;
      case 'BusinessApproved':
      case 'BusinessRejected':
      case 'BusinessSuspended':
        router.push('/business/my');
        return;
      case 'Payment':
        // Subscription payments — hidden: FEATURES.subscriptions
        if (FEATURES.subscriptions) router.push('/plans/my-subscription');
        return;
      case 'PointsEarned':
      case 'PointsCorrected':
      case 'PointsReversed':
        if (refId) router.push({ pathname: '/rewards/claim/[ref]', params: { ref: String(refId) } });
        else router.push('/rewards/bills');
        return;
      case 'PointsAvailable':
      case 'PointsExpiring':
      case 'PointsExpired':
      case 'PointsBonus':
        router.push('/rewards');
        return;
      case 'Redemption':
        router.push('/rewards/redemptions');
        return;
      case 'SupportReply':
        router.push('/support');
        return;
      case 'RewardClaim':
        if (refId) router.push({ pathname: '/business/rewards/bill/[ref]', params: { ref: String(refId) } });
        else router.push('/business/rewards/bills');
        return;
      case 'MerchantInactive':
        router.push('/business/rewards/settle');
        return;
      case 'MerchantReactivated':
      case 'MerchantEnrolled':
        router.push('/business');
        return;
      case 'Settlement':
        router.push('/business/rewards/settle');
        return;
      default:
        return;
    }
  };

  const onPressItem = (n: AppNotification) => {
    if (!n.isRead) {
      setItems(prev => prev.map(x => (x.notificationId === n.notificationId ? { ...x, isRead: true } : x)));
      markNotificationRead(n.notificationId).catch(() => {});
    }
    navigateFor(n);
  };

  const onMarkAll = async () => {
    const before = items;
    setItems(prev => prev.map(x => ({ ...x, isRead: true })));
    try {
      await markAllNotificationsRead();
    } catch (err) {
      setItems(before);
      Alert.alert('Notifications', getApiErrorMessage(err));
    }
  };

  const unreadCount = items.filter(i => !i.isRead).length;

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { All: 0, Unread: 0, Rewards: 0, Inquiries: 0, Activity: 0, Account: 0 };
    for (const n of items) {
      if (n.isRead) continue;
      c.All += 1;
      c.Unread += 1;
      c[styleFor(n.type).category] += 1;
    }
    return c;
  }, [items]);

  const sections = useMemo(() => {
    const visible = items.filter(n => {
      if (filter === 'All') return true;
      if (filter === 'Unread') return !n.isRead;
      return styleFor(n.type).category === filter;
    });
    const order = ['Today', 'Yesterday', 'This week', 'Earlier'];
    const groups = new Map<string, AppNotification[]>();
    for (const n of visible) {
      const key = sectionTitle(n.createdAt);
      groups.set(key, [...(groups.get(key) ?? []), n]);
    }
    return order.filter(k => groups.has(k)).map(k => ({ title: k, data: groups.get(k)! }));
  }, [items, filter]);

  const emptyText = unavailable
    ? 'Notifications will be available soon'
    : failed
      ? "Couldn't load notifications. Pull down to try again."
      : filter === 'All'
        ? 'No notifications yet'
        : filter === 'Unread'
          ?"You're all caught up"
          : `No ${filter.toLowerCase()} notifications`;

  const emptySub =
    !unavailable && !failed && filter === 'All'
      ? 'Quotes, inquiries, likes, comments and account updates will show up here.'
      : '';

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Go back"
          onPress={() => (router.canGoBack() ? router.back() : router.replace(HOME))}
          style={styles.backBtn}
          hitSlop={8}>
          <Ionicons name="arrow-back" size={22} color="#000000" />
        </Pressable>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Notifications</Text>
          {unreadCount > 0 && <Text style={styles.headerSub}>{unreadCount} unread</Text>}
        </View>
        <Pressable
          onPress={onMarkAll}
          disabled={unreadCount === 0}
          hitSlop={8}
          style={[styles.markAllBtn, unreadCount === 0 && { opacity: 0.4 }]}>
          <Text style={styles.markAll}>Read all</Text>
        </Pressable>
      </View>

      <View style={styles.filterBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          {FILTERS.map(f => {
            const on = filter === f;
            const count = counts[f];
            return (
              <Pressable key={f} onPress={() => setFilter(f)} style={[styles.chip, on && styles.chipOn]}>
                <Text style={[styles.chipText, on && styles.chipTextOn]}>{f}</Text>
                {count > 0 && f !== 'All' && (
                  <View style={[styles.chipBadge, on && styles.chipBadgeOn]}>
                    <Text style={[styles.chipBadgeText, on && { color: ORANGE_TEXT }]}>{count > 99 ? '99+' : count}</Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.center}>
          <SkeletonList />
        </View>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={n => String(n.notificationId)}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={sections.length === 0 ? styles.emptyContainer : styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                load(1, true);
              }}
              tintColor={ORANGE}
              colors={[ORANGE]}
            />
          }
          onEndReached={onEndReached}
          onEndReachedThreshold={0.4}
          ListFooterComponent={loadingMore ? <ActivityIndicator color={ORANGE} style={{ margin: 16 }} /> : null}
          ListEmptyComponent={
            <View style={styles.center}>
              <View style={styles.emptyCircle}>
                <Ionicons name="notifications-outline" size={32} color={'#000000'} />
              </View>
              <Text style={styles.emptyText}>{emptyText}</Text>
              {!!emptySub && <Text style={styles.emptySub}>{emptySub}</Text>}
            </View>
          }
          renderSectionHeader={({ section }) => <Text style={styles.sectionHeader}>{section.title}</Text>}
          renderItem={({ item }) => {
            const s = styleFor(item.type);
            const unread = !item.isRead;
            return (
              <Pressable
                style={({ pressed }) => [styles.card, unread && styles.cardUnread, pressed && { opacity: 0.85 }]}
                onPress={() => onPressItem(item)}>
                {unread && <View style={[styles.accent, { backgroundColor: s.color }]} />}
                <View style={[styles.iconCircle, { backgroundColor: s.color + '1A' }]}>
                  <Ionicons name={emojiIcon(s.icon)} size={21} color={s.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.metaRow}>
                    <Text style={[styles.typeLabel, { color: s.color }]}>{s.label}</Text>
                    <Text style={styles.time}>· {timeAgo(item.createdAt)}</Text>
                    {unread && <View style={[styles.dot, { backgroundColor: ORANGE }]} />}
                  </View>
                  <Text style={[styles.title, unread && styles.titleUnread]} numberOfLines={2}>
                    {item.title}
                  </Text>
                  {!!item.message && (
                    <Text style={styles.message} numberOfLines={3}>
                      {item.message}
                    </Text>
                  )}
                  {!!s.action && <Text style={[styles.action, { color: s.color }]}>{s.action} ›</Text>}
                </View>
              </Pressable>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BG },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: CARD,
  },
  backBtn: { width: 88, padding: 4 },
  headerCenter: { alignItems: 'center' },
  headerTitle: { fontSize: 17, fontWeight: '800', color: TEXT, letterSpacing: -0.3 },
  headerSub: { fontSize: 11, color: ORANGE_TEXT, fontWeight: '700', marginTop: 1 },
  markAllBtn: {
    width: 88,
    alignItems: 'center',
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: '#FFEDE3',
  },
  markAll: { color: ORANGE_TEXT, fontWeight: '700', fontSize: 12 },
  filterBar: { backgroundColor: CARD, borderBottomWidth: 1, borderBottomColor: '#F5F6F6' },
  filterRow: { paddingHorizontal: 16, paddingBottom: 12, gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 18,
    backgroundColor: '#F5F6F6',
  },
  chipOn: { backgroundColor: ORANGE },
  chipText: { fontSize: 13, fontWeight: '700', color: SECONDARY },
  chipTextOn: { color: '#000000' },
  chipBadge: {
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    borderRadius: 9,
    backgroundColor: ORANGE,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chipBadgeOn: { backgroundColor: '#FFF' },
  chipBadgeText: { fontSize: 10, fontWeight: '800', color: '#FFF' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  list: { paddingHorizontal: 16, paddingBottom: 32 },
  emptyContainer: { flexGrow: 1 },
  emptyCircle: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: '#FFEDE3',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  emptyIcon: { fontSize: 38 },
  emptyText: { color: TEXT, fontSize: 15, fontWeight: '700', textAlign: 'center' },
  emptySub: { color: SECONDARY, fontSize: 13, textAlign: 'center', marginTop: 6, lineHeight: 19 },
  sectionHeader: {
    fontSize: 12,
    fontWeight: '800',
    color: MUTED,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: 18,
    marginBottom: 8,
  },
  card: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: CARD,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: BORDER,
    overflow: 'hidden',
  },
  cardUnread: { backgroundColor: '#FFEDE3', borderColor: '#FFEDE3' },
  accent: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 4 },
  iconCircle: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  icon: { fontSize: 20 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  typeLabel: { fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.4 },
  time: { fontSize: 11, color: MUTED, fontWeight: '600', flex: 1 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  title: { fontSize: 14, fontWeight: '600', color: TEXT, marginTop: 3, lineHeight: 19 },
  titleUnread: { fontWeight: '800' },
  message: { fontSize: 13, color: SECONDARY, marginTop: 3, lineHeight: 18 },
  action: { fontSize: 12, fontWeight: '800', marginTop: 8 },
});
