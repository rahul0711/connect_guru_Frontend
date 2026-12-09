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
import { claimStatus } from '@/components/loyalty/status';
import {
  Banner,
  Button,
  Card,
  EmptyState,
  LoadGate,
  Pill,
  ScreenHeader,
  Segmented,
  s as ui,
  useLoad,
  usePaged,
} from '@/components/loyalty/ui';
import { FadeIn, PressScale } from '@/components/motion';
import { getApiErrorMessage } from '@/lib/api-error';
import { C, formatDateTime, formatPoints, hoursLeft, initials } from '@/lib/brand';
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
        right={account.data ? <View style={st.shopPill}><Text style={st.shopPillText} numberOfLines={1}>{account.data.businessName}</Text></View> : undefined}
      />
      <View style={{ paddingHorizontal: 20, marginBottom: 12 }}>
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { key: 'review', label: `To review${toReview.data ? ` (${toReview.data.total})` : ''}` },
            { key: 'reviewed', label: `Reviewed${all.data ? ` (${reviewedTotal})` : ''}` },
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
              <Banner
                tone="info"
                icon="time-outline"
                text={`Check each bill within ${windowHours} hours. If you do nothing, it's approved automatically.`}
                style={{ marginBottom: 2 }}
              />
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
  const left = hoursLeft(claim.actionDeadline);
  const canAct = claim.canMerchantAct && left > 0;
  const status = claimStatus(claim.status);
  return (
    <PressScale onPress={onOpen}>
      <Card>
        <View style={st.top}>
          <View style={st.avatar}>
            <Text style={st.avatarText}>{initials(claim.customerName)}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={st.name} numberOfLines={1}>
              {claim.customerName ?? 'Customer'}
            </Text>
            <Text style={st.meta}>
              {formatDateTime(claim.claimedAt)}
              {claim.customerPhoneMasked ? ` · ${claim.customerPhoneMasked}` : ''}
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={st.amount}>{formatRupees(claim.billAmount)}</Text>
            <Text style={st.points}>{formatPoints(claim.points)} pts</Text>
          </View>
        </View>

        {!!claim.billNumber && <Text style={[st.meta, { marginTop: 8 }]}>Bill no. {claim.billNumber}</Text>}

        {canAct ? (
          <>
            <View style={st.timer}>
              <Ionicons name="time-outline" size={16} color={C.warningFg} />
              <Text style={st.timerText}>
                {left}h left · {claim.status === 'Pending' ? 'then approved automatically' : 'you can still correct it'}
              </Text>
            </View>
            <View style={st.actions}>
              {claim.status === 'Pending' && (
                <Button label="Approve" variant="success" compact onPress={onApprove} loading={approving} style={{ flex: 1 }} />
              )}
              {claim.isLocked && (
                <>
                  <Button label="Correct" variant="outline" compact onPress={onCorrect} style={{ flex: 1 }} />
                  <Button label="Roll back" variant="dangerSoft" compact onPress={onRollback} style={{ flex: 1 }} />
                </>
              )}
            </View>
          </>
        ) : (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}>
            <Pill tone={status.tone} label={status.label} />
            {claim.merchantLiability != null && (
              <Text style={st.meta}>Dues {formatRupees(claim.merchantLiability)}</Text>
            )}
          </View>
        )}
      </Card>
    </PressScale>
  );
}

const st = StyleSheet.create({
  list: { paddingHorizontal: 20, paddingBottom: 128, gap: 12 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 48, height: 48, borderRadius: 16, backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: C.primaryDark, fontWeight: '800', fontSize: 16 },
  name: { fontSize: 16, fontWeight: '800', color: C.fg },
  meta: { fontSize: 13, color: C.mutedFg, marginTop: 2 },
  amount: { fontSize: 19, fontWeight: '800', color: C.fg, letterSpacing: -0.3 },
  points: { fontSize: 12.5, color: C.primaryDark, marginTop: 2, fontWeight: '800' },
  timer: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 14 },
  timerText: { fontSize: 13, fontWeight: '700', color: C.warningFg },
  shopPill: { backgroundColor: C.navySoft, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, maxWidth: 160 },
  shopPillText: { color: C.navy, fontSize: 12, fontWeight: '800' },
  actions: { flexDirection: 'row', gap: 8, marginTop: 12 },
});
