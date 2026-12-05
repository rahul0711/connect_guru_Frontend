/**
 * Rewards tab — "My wallet" (balance, expiry, activity) and "Redeem" (rewards marketplace).
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomTabBar } from '@/components/BottomTabBar';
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
  useLoad,
} from '@/components/loyalty/ui';
import { C, formatPoints, formatShortDate } from '@/lib/brand';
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
      <View style={st.header}>
        <Text style={st.title} accessibilityRole="header">
          Rewards
        </Text>
        {wallet.data && (
          <View style={st.balancePill} accessibilityLabel={`${wallet.data.availablePoints} points available`}>
            <Ionicons name="sparkles" size={16} color={C.primary} />
            <Text style={st.balancePillText}>{formatPoints(wallet.data.availablePoints)}</Text>
          </View>
        )}
      </View>
      <View style={{ paddingHorizontal: 20, marginBottom: 12 }}>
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

function WalletTab({ wallet }: { wallet: LoadState<Wallet> }) {
  const router = useRouter();
  const history = useLoad(() => getWalletHistory(1, 30));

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
    <ScrollView
      contentContainerStyle={st.scroll}
      refreshControl={<RefreshControl refreshing={wallet.refreshing} onRefresh={refresh} tintColor={C.primary} />}>
      <View style={st.stats}>
        <Stat value={w.availablePoints} label="Available" />
        <Stat value={w.lockedPoints} label={`Locked ${w.lockHours}h`} />
        <Stat value={w.expiringSoonPoints} label="Expiring" />
      </View>

      {w.availableValueInRupees > 0 && (
        <Text style={st.worth}>Your available points are worth ₹{w.availableValueInRupees.toLocaleString('en-IN')}</Text>
      )}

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

      <View style={st.links}>
        <QuickLink icon="receipt-outline" label="My bills" href="/rewards/bills" />
        <QuickLink icon="ticket-outline" label="My rewards" href="/rewards/redemptions" />
        <QuickLink icon="help-buoy-outline" label="Help" href="/support" />
      </View>

      <SectionLabel style={{ marginTop: 22, marginBottom: 10 }}>Recent activity</SectionLabel>
      {history.loading && !history.data ? null : !history.data?.items.length ? (
        <EmptyState
          icon="scan-outline"
          title="No activity yet"
          text="Scan the ConnectGuru QR at a partner shop after you pay to start earning points."
          action={{ label: 'Scan & earn', onPress: () => router.push('/rewards/scan') }}
        />
      ) : (
        <View style={{ gap: 10 }}>
          {history.data.items.map((e, i) => (
            <ActivityRow key={`${e.createdAt}-${i}`} entry={e} onPress={() => openEntry(e)} />
          ))}
        </View>
      )}
    </ScrollView>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <Card style={st.stat}>
      <Text style={st.statValue} numberOfLines={1} adjustsFontSizeToFit>
        {formatPoints(value)}
      </Text>
      <Text style={st.statLabel}>{label}</Text>
    </Card>
  );
}

function QuickLink({ icon, label, href }: { icon: keyof typeof Ionicons.glyphMap; label: string; href: Href }) {
  const router = useRouter();
  return (
    <Pressable onPress={() => router.push(href)} style={({ pressed }) => [st.link, pressed && { opacity: 0.7 }]} accessibilityRole="button">
      <Ionicons name={icon} size={20} color={C.primary} />
      <Text style={st.linkText}>{label}</Text>
    </Pressable>
  );
}

function ActivityRow({ entry, onPress }: { entry: WalletEntry; onPress: () => void }) {
  const style = entryStyle(entry.entryType);
  const positive = entry.points > 0;
  return (
    <Pressable onPress={onPress} disabled={!entry.reference} style={({ pressed }) => pressed && { opacity: 0.8 }}>
      <Card style={st.row}>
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
      </Card>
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
    <FlatList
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
      renderItem={({ item }) => (
        <RewardCard
          item={item}
          affordable={available === undefined || available >= item.pointsCost}
          onPress={() => router.push({ pathname: '/rewards/reward/[id]', params: { id: String(item.rewardItemId) } })}
        />
      )}
    />
  );
}

function RewardCard({ item, affordable, onPress }: { item: RewardItem; affordable: boolean; onPress: () => void }) {
  const img = resolveImageUrl(item.imageUrl);
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [st.reward, pressed && { opacity: 0.85 }]} accessibilityRole="button">
      <View style={st.rewardTop}>
        {img ? <Image source={{ uri: img }} style={StyleSheet.absoluteFill} /> : <Ionicons name="gift" size={34} color={C.primary} />}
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
    </Pressable>
  );
}

const st = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 14 },
  title: { fontSize: 32, fontWeight: '800', color: C.fg, letterSpacing: -0.8 },
  balancePill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.navy, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 },
  balancePillText: { color: '#fff', fontWeight: '800', fontSize: 16 },
  scroll: { paddingHorizontal: 20, paddingBottom: 120 },
  stats: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, alignItems: 'center', paddingVertical: 18, paddingHorizontal: 8 },
  statValue: { fontSize: 24, fontWeight: '800', color: C.fg },
  statLabel: { fontSize: 13, color: C.mutedFg, marginTop: 2 },
  worth: { fontSize: 13, color: C.mutedFg, textAlign: 'center', marginTop: 10 },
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
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  rowTitle: { fontSize: 16, fontWeight: '700', color: C.fg },
  rowSub: { fontSize: 13, color: C.mutedFg, marginTop: 2 },
  rowPoints: { fontSize: 16, fontWeight: '800' },
  chips: { gap: 8, paddingBottom: 4 },
  reward: { flex: 1, maxWidth: '50%', backgroundColor: C.card, borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: C.border },
  rewardTop: { height: 110, backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center' },
  soldOut: { position: 'absolute', top: 8, left: 8, backgroundColor: C.navy, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  soldOutText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  rewardCat: { fontSize: 12, color: C.mutedFg, fontWeight: '600' },
  rewardTitle: { fontSize: 15, fontWeight: '800', color: C.fg, marginTop: 2, minHeight: 38 },
  rewardCost: { fontSize: 15, fontWeight: '800', color: C.primary, marginTop: 6 },
});
