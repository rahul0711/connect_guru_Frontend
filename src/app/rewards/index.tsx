/**
 * Rewards tab — "My wallet" (balance, expiry, activity) and "Redeem" (rewards marketplace).
 */
import Ionicons from '@/components/Icon';
import { listPerfProps, tabScrollProps } from '@/lib/tab-bar';
import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomTabBar } from '@/components/BottomTabBar';
import { BrandHeader } from '@/components/BrandHeader';
import { CountUp, FadeIn, PressScale, Progress } from '@/components/motion';
import { entryStyle } from '@/components/loyalty/status';
import {
  Banner,
  Card,
  Chip,
  EmptyState,
  IconBubble,
  LoadGate,
  type LoadState,
  Pill,
  Segmented,
  SectionLabel,
  s as ui,
  useLoad, usePaged, Button,
} from '@/components/loyalty/ui';
import { C, formatPoints, formatShortDate, SHADOW } from '@/lib/brand';
import { resolveImageUrl } from '@/lib/image-url';
import {
  getRewardCategories,
  getRewards,
  getWallet,
  getWalletHistory,
  type RewardItem,
  type Wallet,
  type WalletEntry,
} from '@/services/loyalty';

type Tab = 'wallet' | 'redeem';

export default function RewardsScreen() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<Tab>(params.tab === 'redeem' ? 'redeem' : 'wallet');
  const wallet = useLoad(getWallet);

  return (
    <SafeAreaView style={ui.safe} edges={['top']}>
      <BrandHeader />
      {wallet.data && <BalanceCard w={wallet.data} />}
      <View style={{ paddingHorizontal: 16, marginTop: 12, marginBottom: 12 }}>
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { key: 'wallet', label: 'My wallet' },
            { key: 'redeem', label: 'Redeem' },
          ]}
        />
      </View>
      {tab === 'wallet' ? <WalletTab wallet={wallet} /> : <RedeemTab available={wallet.data?.availablePoints} />}
      <BottomTabBar active="rewards" />
    </SafeAreaView>
  );
}

/** Navy "CG Wallet balance" card with progress to the next reward (design). */
function BalanceCard({ w }: { w: Wallet }) {
  const rewards = useLoad(() => getRewards());
  const list = (rewards.data ?? []).filter(r => r.inStock !== false).sort((a, b) => a.pointsCost - b.pointsCost);
  const next = list.find(r => r.pointsCost > w.availablePoints);
  return (
    <FadeIn style={st.balance}>
      <View style={st.balanceBlob} />
      <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <Text style={st.balanceLabel}>CG Wallet balance</Text>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', marginTop: 4 }}>
            <CountUp value={w.availablePoints} style={st.balanceValue} />
            <Text style={st.balancePts}> pts</Text>
          </View>
          {w.availableValueInRupees > 0 && (
            <Text style={st.balanceWorth}>Worth ₹{w.availableValueInRupees.toLocaleString('en-IN')}</Text>
          )}
        </View>
        <View style={st.balanceIcon}>
          <Ionicons name="wallet-outline" size={24} color={C.primaryLight} />
        </View>
      </View>
      {list.length > 0 && (
        <View style={{ marginTop: 14 }}>
          <Progress value={next ? w.availablePoints / next.pointsCost : 1} />
          <Text style={st.balanceGoal} numberOfLines={1}>
            {next ? `${formatPoints(next.pointsCost - w.availablePoints)} pts to ${next.title}` : 'You can redeem any reward now'}
          </Text>
        </View>
      )}
    </FadeIn>
  );
}

function WalletTab({ wallet }: { wallet: LoadState<Wallet> }) {
  const router = useRouter();
  const historyPaged = usePaged((p, n) => getWalletHistory(p, n), 30);
  const history = historyPaged.state;

  const gate = <LoadGate state={wallet} />;
  const w = wallet.data;
  if (!w) return gate;

  const refresh = () => {
    wallet.refresh();
    history.refresh();
  };

  const openEntry = (e: WalletEntry) => {
    if (!e.reference) return;
    if (e.referenceType === 'RewardTransaction' || e.reference.startsWith('CG-'))
      router.push({ pathname: '/rewards/claim/[ref]', params: { ref: e.reference } });
    else if (e.referenceType === 'Redemption' || e.reference.startsWith('RD-'))
      router.push({ pathname: '/rewards/redemption/[ref]', params: { ref: e.reference } });
  };

  return (
    <ScrollView {...tabScrollProps}
      contentContainerStyle={st.scroll}
      refreshControl={<RefreshControl refreshing={wallet.refreshing} onRefresh={refresh} tintColor={C.primary} />}>
      <FadeIn index={1} style={st.stats}>
        <Stat value={w.availablePoints} label="Available" color={C.success} />
        <Stat value={w.lockedPoints} label={`Locked · ${w.lockHours}h`} color={C.warning} />
        <Stat value={w.expiringSoonPoints} label="Expiring soon" color={C.danger} />
      </FadeIn>

      {w.expiringSoonPoints > 0 && !!w.nextExpiryAt && (
        <Banner
          tone="danger"
          icon="time-outline"
          text={`${formatPoints(w.expiringSoonPoints)} points expire on ${formatShortDate(w.nextExpiryAt)}. Use them before they're gone.`}
          style={{ marginTop: 14 }}
        />
      )}
      {w.unscratchedCards > 0 && (
        <Banner
          tone="primary"
          icon="gift-outline"
          text={`You have ${w.unscratchedCards} scratch card${w.unscratchedCards > 1 ? 's' : ''} to open. Open ${w.unscratchedCards > 1 ? 'them' : 'it'} from My bills.`}
          style={{ marginTop: 14 }}
        />
      )}

      <FadeIn index={2} style={st.links}>
        <QuickLink icon="receipt-outline" label="My bills" href="/rewards/bills" />
        <QuickLink icon="ticket-outline" label="My rewards" href="/rewards/redemptions" />
        <QuickLink icon="help-buoy-outline" label="Help" href="/support" />
      </FadeIn>

      <SectionLabel style={{ marginTop: 22, marginBottom: 10 }}>Recent activity</SectionLabel>
      {history.loading && !history.data ? null : !history.data?.items.length ? (
        <EmptyState
          icon="scan-outline"
          title="No activity yet"
          text="Scan the ConnectGuru QR at a partner shop after you pay to start earning points."
          action={{ label: 'Scan & earn', onPress: () => router.push('/rewards/scan') }}
        />
      ) : (
        <Card style={{ paddingVertical: 4 }}>
          {historyPaged.items.map((e, i) => (
            <ActivityRow key={`${e.createdAt}-${i}`} entry={e} first={i === 0} onPress={() => openEntry(e)} />
          ))}
          {historyPaged.hasMore && (
            <Button label="Show more" compact loading={historyPaged.loadingMore} onPress={historyPaged.loadMore} style={{ margin: 12 }} />
          )}
        </Card>
      )}
    </ScrollView>
  );
}

function Stat({ value, label, color }: { value: number; label: string; color: string }) {
  return (
    <Card style={st.stat}>
      <CountUp value={value} style={[st.statValue, { color }]} />
      <Text style={st.statLabel}>{label}</Text>
    </Card>
  );
}

function QuickLink({ icon, label, href }: { icon: keyof typeof Ionicons.glyphMap; label: string; href: Href }) {
  const router = useRouter();
  return (
    <PressScale onPress={() => router.push(href)} style={st.link} accessibilityRole="button">
      <Ionicons name={icon} size={20} color={C.primaryDark} />
      <Text style={st.linkText}>{label}</Text>
    </PressScale>
  );
}

function ActivityRow({ entry, onPress, first }: { entry: WalletEntry; onPress: () => void; first: boolean }) {
  const style = entryStyle(entry.entryType);
  const positive = entry.points > 0;
  return (
    <Pressable onPress={onPress} disabled={!entry.reference} style={({ pressed }) => pressed && { opacity: 0.7 }}>
      <View style={[st.row, !first && st.rowBorder]}>
        <IconBubble icon={style.icon} />
        <View style={{ flex: 1 }}>
          <Text style={st.rowTitle} numberOfLines={1}>
            {entry.title}
          </Text>
          <Text style={st.rowSub}>{formatShortDate(entry.createdAt)}</Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 4 }}>
          <Text style={[st.rowPoints, { color: positive ? C.success : C.fg }]}>
            {positive ? '+' : ''}
            {formatPoints(entry.points)}
          </Text>
          <Pill tone={style.tone} label={style.label} />
        </View>
      </View>
    </Pressable>
  );
}

function RedeemTab({ available }: { available?: number }) {
  const router = useRouter();
  const [categoryId, setCategoryId] = useState<number | undefined>();
  const categories = useLoad(getRewardCategories);
  const rewards = useLoad(() => getRewards(categoryId ? { categoryId } : {}), [categoryId]);

  if (!rewards.data) return <LoadGate state={rewards} what="Rewards" />;

  return (
    <FlatList {...tabScrollProps} {...listPerfProps}
      data={rewards.data}
      keyExtractor={r => String(r.rewardItemId)}
      numColumns={2}
      columnWrapperStyle={{ gap: 12 }}
      contentContainerStyle={[st.scroll, { gap: 12 }]}
      refreshControl={<RefreshControl refreshing={rewards.refreshing} onRefresh={rewards.refresh} tintColor={C.primary} />}
      ListHeaderComponent={
        categories.data?.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.chips}>
            <Chip label="All" active={!categoryId} onPress={() => setCategoryId(undefined)} />
            {categories.data.map(c => (
              <Chip
                key={c.rewardCategoryId}
                label={c.name}
                active={categoryId === c.rewardCategoryId}
                onPress={() => setCategoryId(c.rewardCategoryId)}
              />
            ))}
          </ScrollView>
        ) : null
      }
      ListEmptyComponent={
        <EmptyState icon="gift-outline" title="No rewards here yet" text="New rewards are added regularly. Check back soon." />
      }
      renderItem={({ item, index }) => (
        <FadeIn index={index} style={{ flex: 1, maxWidth: '50%' }}>
        <RewardCard
          item={item}
          affordable={available === undefined || available >= item.pointsCost}
          onPress={() => router.push({ pathname: '/rewards/reward/[id]', params: { id: String(item.rewardItemId) } })}
        />
        </FadeIn>
      )}
    />
  );
}

function RewardCard({ item, affordable, onPress }: { item: RewardItem; affordable: boolean; onPress: () => void }) {
  const [failed, setFailed] = useState(false); // missing file on the server → gift icon, not a blank box
  const img = failed ? undefined : resolveImageUrl(item.imageUrl);
  return (
    <PressScale onPress={onPress} style={st.reward} accessibilityRole="button">
      <View style={st.rewardTop}>
        {img ? (
          <Image source={{ uri: img }} style={StyleSheet.absoluteFill} onError={() => setFailed(true)} />
        ) : (
          <Ionicons name="gift" size={34} color={C.primary} />
        )}
        {!item.inStock && (
          <View style={st.soldOut}>
            <Text style={st.soldOutText}>Out of stock</Text>
          </View>
        )}
      </View>
      <View style={{ padding: 12 }}>
        <Text style={st.rewardCat} numberOfLines={1}>
          {item.categoryName}
        </Text>
        <Text style={st.rewardTitle} numberOfLines={2}>
          {item.title}
        </Text>
        <Text style={[st.rewardCost, !affordable && { color: C.mutedFg }]}>{formatPoints(item.pointsCost)} pts</Text>
      </View>
    </PressScale>
  );
}

const st = StyleSheet.create({
  balance: { marginHorizontal: 16, marginTop: 16, backgroundColor: C.navy, borderRadius: 26, padding: 20, overflow: 'hidden' },
  balanceBlob: { position: 'absolute', width: 200, height: 200, borderRadius: 100, backgroundColor: C.primary, opacity: 0.2, right: -70, top: -80 },
  balanceLabel: { fontSize: 13, color: C.navyMuted, fontWeight: '700' },
  balanceValue: { fontSize: 36, fontWeight: '800', color: '#fff', letterSpacing: -1 },
  balancePts: { fontSize: 17, fontWeight: '800', color: C.primaryLight },
  balanceWorth: { fontSize: 12.5, color: C.navyMuted, fontWeight: '600', marginTop: 2 },
  balanceIcon: { width: 52, height: 52, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  balanceGoal: { fontSize: 13, fontWeight: '700', color: '#FFFFFF', marginTop: 8 },
  scroll: { paddingHorizontal: 16, paddingBottom: 128 },
  stats: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, alignItems: 'center', paddingVertical: 18, paddingHorizontal: 8 },
  statValue: { fontSize: 22, fontWeight: '800', color: C.fg },
  statLabel: { fontSize: 12, fontWeight: '600', color: C.mutedFg, marginTop: 2, textAlign: 'center' },
  links: { flexDirection: 'row', gap: 10, marginTop: 14 },
  link: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    paddingVertical: 12,
    borderRadius: 16,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
  },
  linkText: { fontSize: 13, fontWeight: '700', color: C.fg },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  rowBorder: { borderTopWidth: 1, borderTopColor: C.border },
  rowTitle: { fontSize: 14.5, fontWeight: '800', color: C.fg },
  rowSub: { fontSize: 13, color: C.mutedFg, marginTop: 2 },
  rowPoints: { fontSize: 16, fontWeight: '800' },
  chips: { gap: 8, paddingBottom: 4 },
  reward: { flex: 1, backgroundColor: C.card, borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: C.border, ...SHADOW },
  rewardTop: { height: 110, backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center' },
  soldOut: { position: 'absolute', top: 8, left: 8, backgroundColor: C.navy, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  soldOutText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  rewardCat: { fontSize: 12, color: C.mutedFg, fontWeight: '600' },
  rewardTitle: { fontSize: 15, fontWeight: '800', color: C.fg, marginTop: 2, minHeight: 38 },
  rewardCost: { fontSize: 15, fontWeight: '800', color: C.primaryDark, marginTop: 6 },
});
