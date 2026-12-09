/**
 * Payment done — shown after a dues settlement is verified.
 */
import { Lottie } from '@/components/Lottie';
import { BottomTabBar } from '@/components/BottomTabBar';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Card, LoadGate, s as ui, useLoad } from '@/components/loyalty/ui';
import { C, formatDateTime } from '@/lib/brand';
import { formatRupees } from '@/lib/format';
import { getMerchantAccount, getSettlements } from '@/services/loyalty';

export default function SettledScreen() {
  const router = useRouter();
  const { ref } = useLocalSearchParams<{ ref?: string }>();
  const settlements = useLoad(getSettlements);
  const account = useLoad(getMerchantAccount);

  const s = settlements.data?.find(x => x.settlementRef === ref) ?? settlements.data?.[0];
  const a = account.data;

  return (
    <SafeAreaView style={ui.safe} edges={['top', 'bottom']}>
      {!s ? (
        <LoadGate state={settlements} what="Payments" />
      ) : (
        <View style={st.body}>
          <Lottie name="successCheckLight" size={120} style={{ alignSelf: 'center' }} />
          <Text style={st.title}>Dues settled</Text>
          <Text style={st.sub}>
            {formatRupees(s.amount)} paid{a ? ` · ${a.businessName} is ${a.loyaltyStatus}` : ''}
          </Text>
          <Card style={st.card}>
            <Row label="Payment ID" value={s.razorpayPaymentId ?? '—'} />
            <Row label="Reference" value={s.settlementRef} />
            <Row label="Paid on" value={formatDateTime(s.paidAt ?? s.createdAt)} />
            <Row label="Bills covered" value={String(s.transactionCount)} />
            {a && <Row label="Dues now" value={formatRupees(a.outstandingAmount)} />}
            {a && <Row label="Next settlement" value={`Every ${a.settlementCycleDays} days`} />}
          </Card>
        </View>
      )}
      <View style={st.footer}>
        <Button label="Back to dashboard" variant="navy" onPress={() => router.dismissTo('/business')} />
      </View>
      <BottomTabBar active="settle" variant="business" />
    </SafeAreaView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={st.row}>
      <Text style={st.rowLabel}>{label}</Text>
      <Text style={st.rowValue} selectable>
        {value}
      </Text>
    </View>
  );
}

const st = StyleSheet.create({
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  check: { width: 92, height: 92, borderRadius: 46, backgroundColor: C.success, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 28, fontWeight: '800', color: C.fg, marginTop: 18 },
  sub: { fontSize: 15, color: C.mutedFg, marginTop: 6, textAlign: 'center' },
  card: { alignSelf: 'stretch', marginTop: 24, gap: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  rowLabel: { fontSize: 14, color: C.mutedFg },
  rowValue: { fontSize: 14, color: C.fg, fontWeight: '700', flexShrink: 1, textAlign: 'right' },
  footer: { paddingHorizontal: 20, paddingBottom: 12 },
});
