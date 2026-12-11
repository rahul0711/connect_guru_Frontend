/**
 * Bills — customer reward claims for the shop: "To review" (still inside the window) and "Reviewed".
 */
import Ionicons from '@/components/Icon';
import { tabScrollProps } from '@/lib/tab-bar';
import { SkeletonCard } from '@/components/Skeleton';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Alert } from '@/components/AppAlert';
import { BottomTabBar } from '@/components/BottomTabBar';
import {
  Button,
  EmptyState,
  LoadGate,
  ScreenHeader,
  Segmented,
  s as ui,
  useLoad,
  usePaged,
} from '@/components/loyalty/ui';
import { FadeIn, PressScale } from '@/components/motion';
import { billMeta, INK, PTS } from '@/components/loyalty/bill-meta';
import { getApiErrorMessage } from '@/lib/api-error';
import { C, formatDateTime, formatPoints, initials } from '@/lib/brand';
import { formatRupees } from '@/lib/format';
import { approveClaim, type Claim, getMerchantAccount, getMerchantClaims } from '@/services/loyalty';

type Tab = 'review' | 'reviewed';

export default function ShopBillsScreen() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('review');
  const account = useLoad(getMerchantAccount);
  // Paged: 20 bills at a time, more load as you scroll.
  const reviewPaged = usePaged((p, n) => getMerchantClaims('ToReview', p, n), 20);
  const allPaged = usePaged((p, n) => getMerchantClaims('', p, n), 20);
  const toReview = reviewPaged.state;
  const all = allPaged.state;
  const [approving, setApproving] = useState<string | null>(null);

  // "Reviewed" = everything that is no longer in the review queue.
  const inQueue = new Set(reviewPaged.items.map(c => c.txnRef));
  const reviewedOnly = allPaged.items.filter(c => !inQueue.has(c.txnRef));
  const reviewedTotal = Math.max(0, allPaged.total - reviewPaged.total);
  const list = tab === 'review' ? toReview : all;
  const paged = tab === 'review' ? reviewPaged : allPaged;
  const items = tab === 'review' ? reviewPaged.items : reviewedOnly;
  const windowHours = account.data?.actionWindowHours ?? 48;

  const refresh = () => {
    toReview.refresh();
    all.refresh();
    account.refresh();
  };

  const approve = (c: Claim) =>
    Alert.alert('Approve this bill?', `${c.customerName ?? 'Customer'} · ${formatRupees(c.billAmount)} · ${formatPoints(c.points)} pts`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Approve',
        onPress: async () => {
          setApproving(c.txnRef);
          try {
            await approveClaim(c.txnRef);
            refresh();
          } catch (err) {
            Alert.alert("Couldn't approve", getApiErrorMessage(err));
          } finally {
            setApproving(null);
          }
        },
      },
    ]);

  const open = (c: Claim, mode?: 'correct' | 'rollback') =>
    router.push({ pathname: '/business/rewards/bill/[ref]', params: { ref: c.txnRef, ...(mode ? { mode } : {}) } });

  return (
    <SafeAreaView style={ui.safe} edges={['top']}>
      <ScreenHeader
        title="Customer bills"
        back={false}
        right={account.data ? <View style={st.shopPill}><View style={st.shopDot} /><Text style={st.shopPillText} numberOfLines={1}>{account.data.businessName}</Text></View> : undefined}
      />
      <View style={{ paddingHorizontal: 20, marginBottom: 12 }}>
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { key: 'review', label: 'To review', count: toReview.data?.total },
            { key: 'reviewed', label: 'Reviewed', count: all.data ? reviewedTotal : undefined },
          ]}
        />
      </View>
      {!list.data ? (
        <LoadGate state={list} what="Shop rewards" />
      ) : (
        <FlatList {...tabScrollProps}
          data={items}
          keyExtractor={c => c.txnRef}
          contentContainerStyle={st.list}
          refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={refresh} tintColor={C.primary} />}
          onEndReached={paged.loadMore}
          onEndReachedThreshold={0.4}
          ListFooterComponent={paged.loadingMore ? <SkeletonCard /> : null}
          initialNumToRender={8}
          windowSize={7}
          removeClippedSubviews
          ListHeaderComponent={
            tab === 'review' ? (
              <View style={st.caption}>
                <Ionicons name="time-outline" size={14} color={INK.ink3} />
                <Text style={st.captionText}>Bills auto-approve after {windowHours}h if no action is taken.</Text>
              </View>
            ) : null
          }
          ListEmptyComponent={
            <EmptyState
              icon={tab === 'review' ? 'checkmark-done-outline' : 'receipt-outline'}
              title={tab === 'review' ? 'All caught up' : 'No reviewed bills yet'}
              text={tab === 'review' ? 'New customer bills will show up here.' : undefined}
            />
          }
          renderItem={({ item, index }) => (
            <FadeIn index={index}>
            <BillCard
              claim={item}
              approving={approving === item.txnRef}
              onApprove={() => approve(item)}
              onCorrect={() => open(item, 'correct')}
              onRollback={() => open(item, 'rollback')}
              onOpen={() => open(item)}
            />
            </FadeIn>
          )}
        />
      )}
      <BottomTabBar active="bills" variant="business" />
    </SafeAreaView>
  );
}

function BillCard({
  claim,
  approving,
  onApprove,
  onCorrect,
  onRollback,
  onOpen,
}: {
  claim: Claim;
  approving: boolean;
  onApprove: () => void;
  onCorrect: () => void;
  onRollback: () => void;
  onOpen: () => void;
}) {
  const m = billMeta(claim);
  const showApprove = m.canAct && claim.status === 'Pending';
  const showChange = m.canAct && claim.isLocked && !m.rolled;
  return (
    <View style={st.card}>
      <PressScale onPress={onOpen}>
        <View style={st.top}>
          <View style={st.avatar}>
            <Text style={st.avatarText}>{initials(claim.customerName)}</Text>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={st.name} numberOfLines={1}>
              {claim.customerName ?? 'Customer'}
            </Text>
            <Text style={st.meta} numberOfLines={1}>
              {formatDateTime(claim.claimedAt)}
              {claim.customerPhoneMasked ? ` · ${claim.customerPhoneMasked}` : ''}
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={[st.amount, m.rolled && st.struck]}>{formatRupees(claim.billAmount)}</Text>
            <Text style={[st.points, m.rolled && { color: INK.ink3 }]}>{m.rolled ? '0' : formatPoints(claim.points)} pts</Text>
          </View>
        </View>
        <View style={st.strip}>
          <View style={[st.dot, { backgroundColor: m.dot }]} />
          <Text style={st.stripText} numberOfLines={1}>
            {m.strip}
          </Text>
          <Text style={st.receipt}>Receipt</Text>
          <Ionicons name="chevron-forward" size={13} color={INK.ink3} />
        </View>
      </PressScale>
      {(showApprove || showChange) && (
        <View style={st.actions}>
          {showApprove && <Button label="Approve" variant="dark" compact onPress={onApprove} loading={approving} style={{ flex: 1.2 }} />}
          {showChange && (
            <>
              <Button label="Correct" variant="stone" compact onPress={onCorrect} style={{ flex: 1 }} />
              <Button label="Roll back" variant="dangerSoft" compact onPress={onRollback} style={{ flex: 1 }} />
            </>
          )}
        </View>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  list: { paddingHorizontal: 20, paddingBottom: 128, gap: 12 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 1, borderColor: INK.border, padding: 16 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 11, marginBottom: 12 },
  avatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#F2F0EC', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#18181B', fontWeight: '600', fontSize: 14 },
  name: { fontSize: 15.5, fontWeight: '600', color: INK.ink, letterSpacing: -0.2 },
  meta: { fontSize: 12, color: '#78716C', marginTop: 2 },
  amount: { fontSize: 18, fontWeight: '700', color: INK.ink, letterSpacing: -0.4 },
  struck: { color: INK.ink3, textDecorationLine: 'line-through' },
  points: { fontSize: 12, color: PTS, marginTop: 2, fontWeight: '600' },
  strip: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: INK.inset, borderRadius: 12, paddingVertical: 9, paddingHorizontal: 12 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  stripText: { flex: 1, fontSize: 12, fontWeight: '500', color: '#44403C' },
  receipt: { fontSize: 11.5, fontWeight: '500', color: INK.ink3 },
  caption: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 2, paddingBottom: 2 },
  captionText: { flex: 1, fontSize: 12.5, fontWeight: '500', color: '#78716C' },
  shopPill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#ECE9E4', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6, maxWidth: 170 },
  shopDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#16A34A' },
  shopPillText: { color: '#44403C', fontSize: 12, fontWeight: '600', flexShrink: 1 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 10 },
});
