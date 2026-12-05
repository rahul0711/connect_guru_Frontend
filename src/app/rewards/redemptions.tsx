/**
 * My rewards — everything the customer has redeemed.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { redemptionStatus } from '@/components/loyalty/status';
import { Card, EmptyState, IconBubble, LoadGate, Pill, ScreenHeader, s as ui, useLoad } from '@/components/loyalty/ui';
import { C, formatPoints, formatShortDate } from '@/lib/brand';
import { getMyRedemptions } from '@/services/loyalty';

export default function MyRedemptionsScreen() {
  const router = useRouter();
  const state = useLoad(getMyRedemptions);

  return (
    <SafeAreaView style={ui.safe} edges={['top', 'bottom']}>
      <ScreenHeader title="My rewards" fallback="/rewards" />
      {!state.data ? (
        <LoadGate state={state} what="Rewards" />
      ) : (
        <FlatList
          data={state.data}
          keyExtractor={r => r.redemptionRef}
          contentContainerStyle={st.list}
          refreshControl={<RefreshControl refreshing={state.refreshing} onRefresh={state.refresh} tintColor={C.primary} />}
          ListEmptyComponent={
            <EmptyState
              icon="ticket-outline"
              title="No rewards yet"
              text="Use your points in the rewards marketplace."
              action={{ label: 'Browse rewards', onPress: () => router.replace({ pathname: '/rewards', params: { tab: 'redeem' } }) }}
            />
          }
          renderItem={({ item }) => {
            const status = redemptionStatus(item.status);
            return (
              <Pressable
                onPress={() => router.push({ pathname: '/rewards/redemption/[ref]', params: { ref: item.redemptionRef } })}
                style={({ pressed }) => pressed && { opacity: 0.8 }}>
                <Card style={st.row}>
                  <IconBubble icon="ticket-outline" />
                  <View style={{ flex: 1 }}>
                    <Text style={st.title} numberOfLines={1}>
                      {item.rewardTitle}
                    </Text>
                    <Text style={st.sub}>
                      {formatShortDate(item.createdAt)} · {formatPoints(item.pointsSpent)} pts
                    </Text>
                  </View>
                  <Pill tone={status.tone} label={status.label} />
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
});
