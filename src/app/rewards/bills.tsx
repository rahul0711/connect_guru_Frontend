/**
 * My bills — every reward claim the customer has made, newest first.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { claimStatus } from '@/components/loyalty/status';
import { Card, EmptyState, IconBubble, LoadGate, Pill, ScreenHeader, s as ui, useLoad } from '@/components/loyalty/ui';
import { C, formatPoints, formatShortDate } from '@/lib/brand';
import { formatRupees } from '@/lib/format';
import { type Claim, getMyClaims } from '@/services/loyalty';

const PAGE = 20;

export default function MyBillsScreen() {
  const router = useRouter();
  const state = useLoad(() => getMyClaims(1, PAGE));
  const [more, setMore] = useState<Claim[]>([]);
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);

  const items = [...(state.data?.items ?? []), ...more];
  const total = state.data?.total ?? 0;

  const loadMore = useCallback(async () => {
    if (loadingMore || items.length >= total) return;
    setLoadingMore(true);
    try {
      const next = await getMyClaims(page + 1, PAGE);
      setMore(m => [...m, ...next.items]);
      setPage(p => p + 1);
    } catch {
      // keep what we have; pull to refresh retries
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, items.length, total, page]);

  const refresh = () => {
    setMore([]);
    setPage(1);
    state.refresh();
  };

  return (
    <SafeAreaView style={ui.safe} edges={['top', 'bottom']}>
      <ScreenHeader title="My bills" fallback="/rewards" />
      {!state.data ? (
        <LoadGate state={state} what="Rewards" />
      ) : (
        <FlatList
          data={items}
          keyExtractor={c => c.txnRef}
          contentContainerStyle={st.list}
          onEndReached={loadMore}
          onEndReachedThreshold={0.4}
          refreshControl={<RefreshControl refreshing={state.refreshing} onRefresh={refresh} tintColor={C.primary} />}
          ListFooterComponent={loadingMore ? <ActivityIndicator color={C.primary} style={{ margin: 16 }} /> : null}
          ListEmptyComponent={
            <EmptyState
              icon="receipt-outline"
              title="No bills yet"
              text="After you pay at a partner shop, scan its ConnectGuru QR to earn points."
              action={{ label: 'Scan & earn', onPress: () => router.push('/rewards/scan') }}
            />
          }
          renderItem={({ item }) => {
            const status = claimStatus(item.status);
            return (
              <Pressable
                onPress={() => router.push({ pathname: '/rewards/claim/[ref]', params: { ref: item.txnRef } })}
                style={({ pressed }) => pressed && { opacity: 0.8 }}>
                <Card style={st.row}>
                  <IconBubble icon="storefront-outline" />
                  <View style={{ flex: 1 }}>
                    <Text style={st.title} numberOfLines={1}>
                      {item.businessName}
                    </Text>
                    <Text style={st.sub}>
                      Bill {formatRupees(item.billAmount)} · {formatShortDate(item.claimedAt)}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    <Text style={[st.points, item.status === 'RolledBack' && { color: C.mutedFg, textDecorationLine: 'line-through' }]}>
                      +{formatPoints(item.points)}
                    </Text>
                    <Pill tone={status.tone} label={item.isLocked && item.status !== 'RolledBack' ? 'Locked' : status.label} />
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={C.mutedFg} />
                </Card>
              </Pressable>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  list: { paddingHorizontal: 20, paddingBottom: 24, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontSize: 16, fontWeight: '700', color: C.fg },
  sub: { fontSize: 13, color: C.mutedFg, marginTop: 2 },
  points: { fontSize: 16, fontWeight: '800', color: C.success },
});
