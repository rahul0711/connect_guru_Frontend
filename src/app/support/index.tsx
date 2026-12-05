/**
 * My tickets — support conversations about points, rewards, dues or the account.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ticketStatus } from '@/components/loyalty/status';
import { Card, EmptyState, GradientButton, LoadGate, Pill, ScreenHeader, s as ui, useLoad } from '@/components/loyalty/ui';
import { C, formatDateTime } from '@/lib/brand';
import { getMyTickets } from '@/services/loyalty';

export default function TicketsScreen() {
  const router = useRouter();
  const state = useLoad(getMyTickets);

  return (
    <SafeAreaView style={ui.safe} edges={['top', 'bottom']}>
      <ScreenHeader title="My tickets" fallback="/help-support" />
      {!state.data ? (
        <LoadGate state={state} what="Support tickets" />
      ) : (
        <FlatList
          data={state.data}
          keyExtractor={t => t.ticketRef}
          contentContainerStyle={st.list}
          refreshControl={<RefreshControl refreshing={state.refreshing} onRefresh={state.refresh} tintColor={C.primary} />}
          ListEmptyComponent={
            <EmptyState icon="chatbubbles-outline" title="No tickets yet" text="Ask us anything about points, rewards or your shop's dues." />
          }
          renderItem={({ item }) => {
            const status = ticketStatus(item.status);
            return (
              <Pressable
                onPress={() => router.push({ pathname: '/support/[ref]', params: { ref: item.ticketRef } })}
                style={({ pressed }) => pressed && { opacity: 0.85 }}>
                <Card>
                  <View style={st.top}>
                    <Text style={st.subject} numberOfLines={2}>
                      {item.subject}
                    </Text>
                    <Pill tone={status.tone} label={status.label} />
                  </View>
                  <Text style={st.meta}>
                    {[item.category, item.ticketRef, item.txnRef ?? item.redemptionRef].filter(Boolean).join(' · ')}
                  </Text>
                  <View style={st.bottom}>
                    <Text style={st.meta}>Updated {formatDateTime(item.updatedAt)}</Text>
                    <View style={st.count}>
                      <Ionicons name="chatbubble-outline" size={14} color={C.mutedFg} />
                      <Text style={st.meta}>{item.messageCount}</Text>
                    </View>
                  </View>
                </Card>
              </Pressable>
            );
          }}
        />
      )}
      <View style={st.footer}>
        <GradientButton label="New ticket" icon="add" onPress={() => router.push('/support/new')} />
      </View>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  list: { paddingHorizontal: 20, paddingBottom: 24, gap: 10 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  subject: { flex: 1, fontSize: 16, fontWeight: '700', color: C.fg },
  meta: { fontSize: 12, color: C.mutedFg, marginTop: 4 },
  bottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  count: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  footer: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12 },
});
