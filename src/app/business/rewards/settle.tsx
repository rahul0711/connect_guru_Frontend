/**
 * Settle dues — pays the full outstanding amount to ConnectGuru through Razorpay,
 * plus the dues statement (ledger) and past settlements.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Alert } from '@/components/AppAlert';
import { settlementStatus } from '@/components/loyalty/status';
import {
  Banner,
  Card,
  GradientButton,
  LoadGate,
  Pill,
  ScreenHeader,
  Segmented,
  SectionLabel,
  s as ui,
  useLoad,
} from '@/components/loyalty/ui';
import {
  RazorpayCheckoutModal,
  type RazorpayCheckoutOptions,
  type RazorpaySuccessData,
} from '@/components/RazorpayCheckoutModal';
import { getApiErrorMessage } from '@/lib/api-error';
import { C, formatDateTime, formatShortDate, GRADIENT_INK, hoursLeft } from '@/lib/brand';
import { formatRupees } from '@/lib/format';
import {
  createSettlement,
  failSettlement,
  getMerchantAccount,
  getMerchantLedger,
  getSettlements,
  verifySettlement,
} from '@/services/loyalty';

const LEDGER_LABEL: Record<string, string> = {
  Liability: 'Customer bill',
  Correction: 'Bill corrected',
  Rollback: 'Bill rolled back',
  Settlement: 'Dues paid',
};

export default function SettleDuesScreen() {
  const router = useRouter();
  const account = useLoad(getMerchantAccount);
  const [view, setView] = useState<'statement' | 'payments'>('statement');
  const ledger = useLoad(() => getMerchantLedger(1, 30));
  const settlements = useLoad(getSettlements);
  const [paying, setPaying] = useState(false);
  const [checkout, setCheckout] = useState<RazorpayCheckoutOptions | null>(null);

  const a = account.data;

  const refresh = () => {
    account.refresh();
    ledger.refresh();
    settlements.refresh();
  };

  const pay = async () => {
    setPaying(true);
    try {
      const order = await createSettlement();
      setCheckout({
        keyId: order.razorpayKeyId,
        orderId: order.razorpayOrderId,
        amountInPaise: order.amountInPaise,
        currency: order.currency || 'INR',
        planName: 'ConnectGuru Rewards dues',
        description: `${order.transactionCount} bill${order.transactionCount === 1 ? '' : 's'} · ${order.settlementRef}`,
      });
    } catch (err) {
      Alert.alert("Couldn't start payment", getApiErrorMessage(err));
      setPaying(false);
    }
  };

  const onSuccess = async (data: RazorpaySuccessData) => {
    setCheckout(null);
    try {
      const s = await verifySettlement({
        razorpayOrderId: data.razorpay_order_id,
        razorpayPaymentId: data.razorpay_payment_id,
        razorpaySignature: data.razorpay_signature,
      });
      router.replace({ pathname: '/business/rewards/settled', params: { ref: s.settlementRef } });
    } catch (err) {
      Alert.alert(
        'Payment received, verification pending',
        `${getApiErrorMessage(err)}\n\nIf money was deducted, it will be matched automatically. Contact support if your dues don't update.`,
      );
      refresh();
    } finally {
      setPaying(false);
    }
  };

  const onStop = (reason: string) => {
    const orderId = checkout?.orderId;
    setCheckout(null);
    setPaying(false);
    if (orderId) failSettlement(orderId, reason).catch(() => {});
  };

  return (
    <SafeAreaView style={ui.safe} edges={['top', 'bottom']}>
      <ScreenHeader title="Settle dues" fallback="/business" />
      {!a ? (
        <LoadGate state={account} what="Shop rewards" />
      ) : (
        <>
          <ScrollView
            contentContainerStyle={st.content}
            refreshControl={<RefreshControl refreshing={account.refreshing} onRefresh={refresh} tintColor={C.primary} />}>
            <LinearGradient {...GRADIENT_INK} style={st.ink}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={st.inkLabel}>Dues to ConnectGuru</Text>
                <Pill tone={a.loyaltyStatus === 'Active' ? 'success' : 'danger'} label={a.loyaltyStatus} />
              </View>
              <Text style={st.inkAmount}>{formatRupees(a.outstandingAmount)}</Text>
              <Text style={st.inkNote}>{a.statusMessage}</Text>
              {!!a.dueBy && a.outstandingAmount > 0 && (
                <Text style={st.inkDue}>
                  Due by {formatShortDate(a.dueBy)} · {Math.ceil(hoursLeft(a.dueBy) / 24)} days left
                </Text>
              )}
            </LinearGradient>

            <View style={st.cards}>
              <Card style={{ flex: 1 }}>
                <Text style={st.cardLabel}>Amount limit</Text>
                <Text style={st.cardValue}>{formatRupees(a.amountLimit)}</Text>
                <Text style={st.cardSub}>{formatRupees(a.roomLeft)} room left</Text>
              </Card>
              <Card style={{ flex: 1 }}>
                <Text style={st.cardLabel}>Settlement cycle</Text>
                <Text style={st.cardValue}>{a.settlementCycleDays} days</Text>
                <Text style={st.cardSub}>
                  {a.lastSettledAt ? `Last paid ${formatShortDate(a.lastSettledAt)}` : 'Not settled yet'}
                </Text>
              </Card>
            </View>

            <Banner
              icon="shield-checkmark-outline"
              tone="success"
              text="Secure payment by Razorpay — UPI, cards or net banking. No card details are stored."
              style={{ marginTop: 14 }}
            />

            <View style={{ marginTop: 22, marginBottom: 12 }}>
              <Segmented
                value={view}
                onChange={setView}
                options={[
                  { key: 'statement', label: 'Dues statement' },
                  { key: 'payments', label: 'Payments' },
                ]}
              />
            </View>

            {view === 'statement' ? (
              !ledger.data ? (
                <LoadGate state={ledger} what="Statements" />
              ) : ledger.data.items.length === 0 ? (
                <Text style={st.empty}>No dues yet.</Text>
              ) : (
                <Card style={{ paddingVertical: 6 }}>
                  {ledger.data.items.map((e, i) => (
                    <View key={i} style={[st.line, i > 0 && st.lineBorder]}>
                      <View style={{ flex: 1 }}>
                        <Text style={st.lineTitle}>{LEDGER_LABEL[e.entryType] ?? e.entryType}</Text>
                        <Text style={st.lineSub} numberOfLines={2}>
                          {[e.reference, formatDateTime(e.createdAt)].filter(Boolean).join(' · ')}
                        </Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={[st.lineAmount, { color: e.amount < 0 ? C.success : C.fg }]}>
                          {e.amount < 0 ? '−' : '+'}
                          {formatRupees(Math.abs(e.amount))}
                        </Text>
                        <Text style={st.lineSub}>Bal {formatRupees(e.balanceAfter)}</Text>
                      </View>
                    </View>
                  ))}
                </Card>
              )
            ) : !settlements.data ? (
              <LoadGate state={settlements} what="Payments" />
            ) : settlements.data.length === 0 ? (
              <Text style={st.empty}>No payments yet.</Text>
            ) : (
              <Card style={{ paddingVertical: 6 }}>
                {settlements.data.map((s, i) => {
                  const status = settlementStatus(s.status);
                  return (
                    <View key={s.settlementRef} style={[st.line, i > 0 && st.lineBorder]}>
                      <View style={{ flex: 1 }}>
                        <Text style={st.lineTitle}>{formatRupees(s.amount)}</Text>
                        <Text style={st.lineSub}>
                          {s.settlementRef} · {formatDateTime(s.paidAt ?? s.createdAt)}
                        </Text>
                      </View>
                      <Pill tone={status.tone} label={status.label} />
                    </View>
                  );
                })}
              </Card>
            )}
            <SectionLabel style={{ marginTop: 18 }}>
              {`Commission ${a.commissionPercent}% · ${a.pointsPer100Rupees} pts per ₹100 for customers`}
            </SectionLabel>
          </ScrollView>
          <View style={st.footer}>
            {a.outstandingAmount >= 1 ? (
              <GradientButton
                label={`Pay ${formatRupees(a.outstandingAmount)} & stay active`}
                icon="lock-closed"
                onPress={pay}
                loading={paying}
              />
            ) : (
              <View style={st.clear}>
                <Ionicons name="checkmark-circle" size={20} color={C.success} />
                <Text style={st.clearText}>No dues to pay right now</Text>
              </View>
            )}
          </View>
        </>
      )}
      <RazorpayCheckoutModal
        visible={!!checkout}
        options={checkout}
        onSuccess={onSuccess}
        onCancel={() => onStop('Cancelled by user')}
        onFailure={msg => {
          onStop(msg || 'Payment failed');
          Alert.alert('Payment failed', msg || 'Please try again.');
        }}
      />
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 24 },
  ink: { borderRadius: 22, padding: 20 },
  inkLabel: { color: '#8A93A8', fontSize: 14 },
  inkAmount: { color: '#fff', fontSize: 40, fontWeight: '800', letterSpacing: -1, marginTop: 6 },
  inkNote: { color: '#B8C0D4', fontSize: 13, marginTop: 6, lineHeight: 18 },
  inkDue: { color: '#FFD9B8', fontSize: 13, marginTop: 8, fontWeight: '700' },
  cards: { flexDirection: 'row', gap: 10, marginTop: 14 },
  cardLabel: { fontSize: 13, color: C.mutedFg },
  cardValue: { fontSize: 20, fontWeight: '800', color: C.fg, marginTop: 4 },
  cardSub: { fontSize: 12, color: C.mutedFg, marginTop: 2 },
  empty: { textAlign: 'center', color: C.mutedFg, paddingVertical: 20 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  lineBorder: { borderTopWidth: 1, borderTopColor: C.muted },
  lineTitle: { fontSize: 15, fontWeight: '700', color: C.fg },
  lineSub: { fontSize: 12, color: C.mutedFg, marginTop: 2 },
  lineAmount: { fontSize: 15, fontWeight: '800' },
  footer: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12 },
  clear: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14 },
  clearText: { fontSize: 15, fontWeight: '700', color: C.success },
});
