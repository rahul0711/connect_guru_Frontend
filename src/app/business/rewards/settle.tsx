/**
 * Settle dues — pays the full outstanding amount to ConnectGuru through Razorpay,
 * plus the dues statement (ledger) and past settlements.
 */
import Ionicons from '@/components/Icon';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Alert } from '@/components/AppAlert';
import { BottomTabBar } from '@/components/BottomTabBar';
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
  usePaged,
  Button,
} from '@/components/loyalty/ui';
import {
  RazorpayCheckoutModal,
  type RazorpayCheckoutOptions,
  type RazorpaySuccessData,
} from '@/components/RazorpayCheckoutModal';
import { CountUp, FadeIn, Progress } from '@/components/motion';
import { getApiErrorMessage } from '@/lib/api-error';
import { C, formatDateTime, formatShortDate, hoursLeft, SHADOW } from '@/lib/brand';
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
  const ledgerPaged = usePaged((p, n) => getMerchantLedger(p, n), 30);
  const ledger = ledgerPaged.state;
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
            <FadeIn style={st.due}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <View style={{ flex: 1 }}>
                  <Text style={st.dueLabel}>Amount due</Text>
                  <CountUp value={a.outstandingAmount} format={n => formatRupees(n)} style={st.dueAmount} />
                </View>
                <View style={[st.statusChip, { backgroundColor: a.loyaltyStatus === 'Active' ? C.successSoft : C.dangerSoft }]}>
                  <View style={[st.statusDot, { backgroundColor: a.loyaltyStatus === 'Active' ? C.success : C.danger }]} />
                  <Text style={[st.statusText, { color: a.loyaltyStatus === 'Active' ? C.success : C.danger }]}>{a.loyaltyStatus}</Text>
                </View>
              </View>
              <View style={{ marginTop: 14 }}>
                <Progress
                  value={a.amountLimit > 0 ? a.outstandingAmount / a.amountLimit : 0}
                  track={C.muted}
                  colors={a.amountLimit > 0 && a.outstandingAmount / a.amountLimit >= 0.85 ? ['#C81E1E', '#C81E1E'] : ['#FF5B00', '#FF5B00']}
                />
              </View>
              <View style={st.cards}>
                <View style={{ flex: 1 }}>
                  <Text style={st.cardLabel}>Amount limit</Text>
                  <Text style={st.cardValue}>{formatRupees(a.amountLimit)}</Text>
                  <Text style={st.cardSub}>{formatRupees(a.roomLeft)} room left</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={st.cardLabel}>Settlement cycle</Text>
                  <Text style={st.cardValue}>
                    {a.settlementCycleDays} days
                    {!!a.dueBy && a.outstandingAmount > 0 ? ` · ${Math.max(0, Math.ceil(hoursLeft(a.dueBy) / 24))} left` : ''}
                  </Text>
                  <Text style={st.cardSub}>
                    {a.dueBy && a.outstandingAmount > 0
                      ? `Due by ${formatShortDate(a.dueBy)}`
                      : a.lastSettledAt
                        ? `Last paid ${formatShortDate(a.lastSettledAt)}`
                        : 'Not settled yet'}
                  </Text>
                </View>
              </View>
              <Text style={st.roomLeft}>{formatRupees(a.roomLeft)} left before rewards pause</Text>
              <Text style={st.settlementNote}>
                {a.outstandingAmount > 0
                  ? `Settle in ${a.settlementCycleDays} days to stay active${a.dueBy ? ` · ${Math.max(0, Math.ceil(hoursLeft(a.dueBy) / 24))} day${Math.ceil(hoursLeft(a.dueBy) / 24) === 1 ? '' : 's'} left` : ''}`
                  : a.statusMessage}
              </Text>
              {a.outstandingAmount >= 1 ? (
                <GradientButton
                  label={`Settle dues now · ${formatRupees(a.outstandingAmount)}`}
                  icon="lock-closed"
                  onPress={pay}
                  loading={paying}
                  style={{ marginTop: 14 }}
                />
              ) : (
                <View style={st.clearCard}>
                  <Ionicons name="checkmark-circle" size={20} color={C.success} />
                  <Text style={st.clearText}>No dues to pay right now</Text>
                </View>
              )}
            </FadeIn>

            {!!a.statusMessage && (
              <Banner
                tone={a.loyaltyStatus === 'Active' ? 'info' : 'danger'}
                icon={a.loyaltyStatus === 'Active' ? 'information-circle-outline' : 'alert-circle-outline'}
                text={a.statusMessage}
                style={{ marginTop: 14 }}
              />
            )}

            <View style={st.secure}>
              <Ionicons name="shield-checkmark-outline" size={15} color={C.success} />
              <Text style={st.secureText}>Secure payment via Razorpay · UPI, cards or net banking</Text>
            </View>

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
                  {ledgerPaged.items.map((e, i) => (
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
                  {ledgerPaged.hasMore && (
                    <Button label="Show more" compact loading={ledgerPaged.loadingMore} onPress={ledgerPaged.loadMore} style={{ margin: 12 }} />
                  )}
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
      <BottomTabBar active="settle" variant="business" />
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 24 },
  due: { backgroundColor: C.card, borderRadius: 22, padding: 20, borderWidth: 1, borderColor: C.border, ...SHADOW },
  dueLabel: { color: C.mutedFg, fontSize: 13, fontWeight: '700' },
  dueAmount: { color: C.fg, fontSize: 36, fontWeight: '800', letterSpacing: -1, marginTop: 4 },
  statusChip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  statusText: { fontSize: 12, fontWeight: '800' },
  secure: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 14 },
  secureText: { fontSize: 12, color: C.mutedFg, fontWeight: '600' },
  cards: { flexDirection: 'row', gap: 10, marginTop: 14 },
  cardLabel: { fontSize: 12, color: C.mutedFg, fontWeight: '700' },
  cardValue: { fontSize: 17, fontWeight: '800', color: C.fg, marginTop: 3 },
  cardSub: { fontSize: 12, color: C.mutedFg, marginTop: 2 },
  roomLeft: { color: C.mutedFg, fontSize: 12, marginTop: 10, fontWeight: '600' },
  settlementNote: { color: C.fg, fontSize: 13, marginTop: 6, fontWeight: '700' },
  clearCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 14, paddingVertical: 14 },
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
