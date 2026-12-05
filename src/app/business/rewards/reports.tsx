/**
 * Shop rewards report — claims, customers, bill total and dues for a period.
 */
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Card, Chip, LoadGate, ScreenHeader, SectionLabel, s as ui, useLoad } from '@/components/loyalty/ui';
import { C, formatPoints, formatShortDate } from '@/lib/brand';
import { formatRupees } from '@/lib/format';
import { getMerchantReport } from '@/services/loyalty';

const PERIODS = [7, 30, 90];

export default function ShopReportsScreen() {
  const [days, setDays] = useState(30);
  const report = useLoad(() => getMerchantReport(days), [days]);
  const r = report.data;
  const maxBill = Math.max(1, ...(r?.daily ?? []).map(d => d.billTotal));

  return (
    <SafeAreaView style={ui.safe} edges={['top', 'bottom']}>
      <ScreenHeader title="Rewards report" fallback="/business" />
      <View style={st.periods}>
        {PERIODS.map(p => (
          <Chip key={p} label={`${p} days`} active={days === p} onPress={() => setDays(p)} />
        ))}
      </View>
      {!r ? (
        <LoadGate state={report} what="Reports" />
      ) : (
        <ScrollView
          contentContainerStyle={st.content}
          refreshControl={<RefreshControl refreshing={report.refreshing} onRefresh={report.refresh} tintColor={C.primary} />}>
          <View style={st.grid}>
            <Stat label="Bills" value={formatPoints(r.claims)} />
            <Stat label="Customers" value={formatPoints(r.uniqueCustomers)} />
            <Stat label="Repeat customers" value={formatPoints(r.repeatCustomers)} />
            <Stat label="Bill total" value={formatRupees(r.billTotal)} />
            <Stat label="Points given" value={formatPoints(r.pointsIssued)} />
            <Stat label="Dues added" value={formatRupees(r.duesAdded)} />
            <Stat label="Corrected" value={formatPoints(r.corrected)} />
            <Stat label="Rolled back" value={formatPoints(r.rolledBack)} />
          </View>

          {r.daily.length > 0 && (
            <Card style={{ marginTop: 14 }}>
              <SectionLabel>Daily bill total</SectionLabel>
              <View style={st.chart} accessibilityLabel="Daily bill total chart">
                {r.daily.map(d => (
                  <View key={d.date} style={st.barCol}>
                    <View style={[st.bar, { height: `${Math.max(d.billTotal > 0 ? 4 : 0, (d.billTotal / maxBill) * 100)}%` }]} />
                  </View>
                ))}
              </View>
              <View style={st.axis}>
                <Text style={st.axisText}>{formatShortDate(r.daily[0].date)}</Text>
                <Text style={st.axisText}>{formatShortDate(r.daily[r.daily.length - 1].date)}</Text>
              </View>
            </Card>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card style={st.stat}>
      <Text style={st.statValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={st.statLabel}>{label}</Text>
    </Card>
  );
}

const st = StyleSheet.create({
  periods: { flexDirection: 'row', gap: 8, paddingHorizontal: 20, marginBottom: 12 },
  content: { paddingHorizontal: 20, paddingBottom: 24 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  stat: { width: '48%', flexGrow: 1, paddingVertical: 14 },
  statValue: { fontSize: 22, fontWeight: '800', color: C.fg },
  statLabel: { fontSize: 13, color: C.mutedFg, marginTop: 2 },
  chart: { height: 120, flexDirection: 'row', alignItems: 'flex-end', gap: 2, marginTop: 14 },
  barCol: { flex: 1, height: '100%', justifyContent: 'flex-end' },
  bar: { backgroundColor: C.primary, borderRadius: 3, minHeight: 0 },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  axisText: { fontSize: 11, color: C.mutedFg },
});
