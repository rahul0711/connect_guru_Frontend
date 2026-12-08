/**
 * Reward ready — voucher code(s) with copy, delivery details, and cancel while allowed.
 */
import Ionicons from '@/components/Icon';
import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Lottie } from '@/components/Lottie';
import { Alert } from '@/components/AppAlert';
import { redemptionStatus } from '@/components/loyalty/status';
import { Button, Card, LoadGate, Pill, ScreenHeader, SectionLabel, s as ui, useLoad } from '@/components/loyalty/ui';
import { getApiErrorMessage } from '@/lib/api-error';
import { C, formatDateTime, formatPoints, formatShortDate, GRADIENT_INK } from '@/lib/brand';
import { cancelRedemption, getRedemption, getWallet, type Voucher } from '@/services/loyalty';

export default function RedemptionScreen() {
  const router = useRouter();
  const { ref, fresh } = useLocalSearchParams<{ ref: string; fresh?: string }>();
  const state = useLoad(() => getRedemption(ref), [ref]);
  const wallet = useLoad(getWallet);
  const [cancelling, setCancelling] = useState(false);
  const r = state.data;

  const cancel = () => {
    if (!r) return;
    Alert.alert('Cancel this reward?', `${formatPoints(r.pointsSpent)} points will go back to your wallet.`, [
      { text: 'Keep it', style: 'cancel' },
      {
        text: 'Cancel reward',
        style: 'destructive',
        onPress: async () => {
          setCancelling(true);
          try {
            state.setData(await cancelRedemption(r.redemptionRef));
            wallet.reload();
          } catch (err) {
            Alert.alert("Couldn't cancel", getApiErrorMessage(err));
          } finally {
            setCancelling(false);
          }
        },
      },
    ]);
  };

  const status = r ? redemptionStatus(r.status) : null;

  return (
    <SafeAreaView style={ui.safe} edges={['top', 'bottom']}>
      <ScreenHeader title={fresh === '1' ? 'Reward ready' : 'My reward'} fallback="/rewards/redemptions" />
      {!r ? (
        <LoadGate state={state} what="Rewards" />
      ) : (
        <>
          <ScrollView contentContainerStyle={st.content}>
            <LinearGradient {...GRADIENT_INK} style={st.ticket}>
              {r.status === 'Cancelled' ? (
                <View style={st.tickIcon}>
                  <Ionicons name="close" size={30} color="#000000" />
                </View>
              ) : (
                <Lottie name="successCheckLight" size={110} />
              )}
              <Text style={st.ticketTitle}>{r.status === 'Cancelled' ? 'Cancelled' : 'Redeemed!'}</Text>
              <Text style={st.ticketSub}>{r.rewardTitle}</Text>
              {r.vouchers?.length ? (
                r.vouchers.map((v, i) => <VoucherBlock key={i} voucher={v} />)
              ) : (
                <Text style={st.ticketNote}>
                  {r.fulfilmentType === 'Physical'
                    ? r.status === 'Fulfilled'
                      ? 'Your reward has been delivered.'
                      : "We'll deliver your reward to the address below."
                    : r.status === 'Cancelled'
                      ? 'The points were returned to your wallet.'
                      : 'Your code will appear here as soon as it is ready.'}
                </Text>
              )}
            </LinearGradient>

            <Card style={st.stats}>
              <View style={{ flex: 1 }}>
                <Text style={st.statLabel}>Points used</Text>
                <Text style={st.statValue}>{formatPoints(r.pointsSpent)}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={st.statLabel}>Balance now</Text>
                <Text style={st.statValue}>{wallet.data ? formatPoints(wallet.data.availablePoints) : '—'}</Text>
              </View>
            </Card>

            <Card style={{ marginTop: 12, gap: 8 }}>
              <Row label="Status" value={status ? <Pill tone={status.tone} label={status.label} /> : null} />
              <Row label="Reference" value={r.redemptionRef} />
              <Row label="Redeemed on" value={formatDateTime(r.createdAt)} />
              {r.quantity > 1 && <Row label="Quantity" value={String(r.quantity)} />}
              {!!r.fulfilledAt && <Row label="Delivered on" value={formatDateTime(r.fulfilledAt)} />}
              {!!r.cancelledAt && <Row label="Cancelled on" value={formatDateTime(r.cancelledAt)} />}
              {!!r.cancelReason && <Row label="Reason" value={r.cancelReason} />}
            </Card>

            {!!r.deliveryAddress && (
              <Card style={{ marginTop: 12 }}>
                <SectionLabel>Deliver to</SectionLabel>
                <Text style={st.addr}>
                  {[r.deliveryName, r.deliveryPhone, r.deliveryAddress].filter(Boolean).join('\n')}
                </Text>
              </Card>
            )}

            <View style={{ gap: 10, marginTop: 16 }}>
              {r.canCancel && (
                <Button label="Cancel reward" variant="dangerSoft" onPress={cancel} loading={cancelling} />
              )}
              <Button
                label="Get help with this reward"
                icon="help-buoy-outline"
                onPress={() =>
                  router.push({ pathname: '/support/new', params: { redemptionRef: r.redemptionRef, category: 'Redemption' } })
                }
              />
            </View>
          </ScrollView>
          {fresh === '1' && (
            <View style={st.footer}>
              <Button label="Back to rewards" variant="navy" onPress={() => router.dismissTo('/rewards')} />
            </View>
          )}
        </>
      )}
    </SafeAreaView>
  );
}

function VoucherBlock({ voucher }: { voucher: Voucher }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await Clipboard.setStringAsync(voucher.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <View style={st.voucher}>
      <Text style={st.voucherLabel}>VOUCHER CODE</Text>
      <Text style={st.code} selectable>
        {voucher.code}
      </Text>
      {!!voucher.pin && (
        <Text style={st.pin} selectable>
          PIN {voucher.pin}
        </Text>
      )}
      <Pressable onPress={copy} style={st.copy} accessibilityRole="button">
        <Ionicons name={copied ? 'checkmark' : 'copy-outline'} size={16} color={C.navy} />
        <Text style={st.copyText}>{copied ? 'Copied' : 'Copy code'}</Text>
      </Pressable>
      <Text style={st.ticketNote}>
        Show at the counter{voucher.expiresAt ? ` · valid till ${formatShortDate(voucher.expiresAt)}` : ''}
      </Text>
    </View>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <View style={st.row}>
      <Text style={st.rowLabel}>{label}</Text>
      {typeof value === 'string' ? <Text style={st.rowValue}>{value}</Text> : value}
    </View>
  );
}

const st = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 24 },
  ticket: { borderRadius: 24, padding: 24, alignItems: 'center' },
  tickIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' },
  ticketTitle: { color: '#fff', fontSize: 26, fontWeight: '800', marginTop: 12 },
  ticketSub: { color: '#9FA4A6', fontSize: 15, marginTop: 4, textAlign: 'center' },
  ticketNote: { color: '#9FA4A6', fontSize: 13, marginTop: 12, textAlign: 'center' },
  voucher: {
    alignSelf: 'stretch',
    alignItems: 'center',
    marginTop: 20,
    paddingTop: 18,
    borderTopWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.25)',
  },
  voucherLabel: { color: '#9FA4A6', fontSize: 12, fontWeight: '800', letterSpacing: 1.4 },
  code: { color: '#fff', fontSize: 26, fontWeight: '800', letterSpacing: 2, marginTop: 6, textAlign: 'center' },
  pin: { color: '#fff', fontSize: 15, fontWeight: '700', marginTop: 4 },
  copy: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#fff',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 9,
    marginTop: 12,
  },
  copyText: { color: C.navy, fontWeight: '800', fontSize: 14 },
  stats: { flexDirection: 'row', marginTop: 14 },
  statLabel: { fontSize: 13, color: C.mutedFg },
  statValue: { fontSize: 22, fontWeight: '800', color: C.fg, marginTop: 2 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  rowLabel: { fontSize: 14, color: C.mutedFg },
  rowValue: { fontSize: 14, color: C.fg, fontWeight: '700', flexShrink: 1, textAlign: 'right' },
  addr: { fontSize: 14, color: C.fg, lineHeight: 21, marginTop: 6 },
  footer: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12 },
});
