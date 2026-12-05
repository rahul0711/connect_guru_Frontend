/**
 * Shop owner: one customer bill — approve, correct the amount, or roll back the whole bill.
 * `mode=correct|rollback` opens straight into that action from the Bills list.
 */
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Alert } from '@/components/AppAlert';
import { claimStatus } from '@/components/loyalty/status';
import {
  Banner,
  Button,
  Card,
  Chip,
  GradientButton,
  LoadGate,
  Pill,
  ScreenHeader,
  SectionLabel,
  s as ui,
  useLoad,
} from '@/components/loyalty/ui';
import { getApiErrorMessage } from '@/lib/api-error';
import { C, formatDateTime, formatPoints, hoursLeft } from '@/lib/brand';
import { formatRupees } from '@/lib/format';
import { approveClaim, correctClaim, getMerchantClaim, rollbackClaim } from '@/services/loyalty';

const REASONS = ['Wrong amount', 'Item returned', 'Partial bill'];

export default function ShopBillScreen() {
  const router = useRouter();
  const { ref, mode } = useLocalSearchParams<{ ref: string; mode?: 'correct' | 'rollback' }>();
  const state = useLoad(() => getMerchantClaim(ref), [ref]);
  const [action, setAction] = useState<'correct' | 'rollback' | null>(mode ?? null);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState<'approve' | 'correct' | 'rollback' | null>(null);

  const c = state.data;
  const left = hoursLeft(c?.actionDeadline);
  const canAct = !!c && c.canMerchantAct && left > 0;
  const canChange = canAct && !!c?.isLocked && c.status !== 'RolledBack';

  // Same rate as at claim time, so the preview matches what the server will do (before any cap).
  const rate = c && c.originalBillAmount > 0 ? c.originalPoints / c.originalBillAmount : 0;
  const duesRate = c && c.billAmount > 0 && c.merchantLiability != null ? c.merchantLiability / c.billAmount : null;
  const newAmount = Number(amount) || 0;
  const newPoints = Math.floor(newAmount * rate);

  const done = (title: string, msg: string) => {
    Alert.alert(title, msg);
    if (router.canGoBack()) router.back();
    else router.replace('/business/rewards/bills');
  };

  const approve = async () => {
    if (!c) return;
    setBusy('approve');
    try {
      await approveClaim(c.txnRef);
      done('Bill approved', `${formatPoints(c.points)} points will unlock for the customer on time.`);
    } catch (err) {
      Alert.alert("Couldn't approve", getApiErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const correct = async () => {
    if (!c) return;
    if (newAmount <= 0 || newAmount === c.billAmount) {
      Alert.alert('Enter the correct amount', 'It must be different from the amount the customer entered.');
      return;
    }
    if (newPoints < 1) {
      Alert.alert('Amount too small', 'This amount gives no points. Roll back the whole bill instead.');
      return;
    }
    if (!reason.trim()) {
      Alert.alert('Add a reason', 'The customer will see it.');
      return;
    }
    setBusy('correct');
    try {
      await correctClaim(c.txnRef, newAmount, reason.trim());
      done('Bill corrected', `${formatRupees(c.billAmount)} → ${formatRupees(newAmount)}. The customer has been told.`);
    } catch (err) {
      Alert.alert("Couldn't correct", getApiErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const rollback = () => {
    if (!c) return;
    if (!reason.trim()) {
      setAction('rollback');
      Alert.alert('Add a reason', 'Tell the customer why the whole bill is being rolled back.');
      return;
    }
    Alert.alert('Roll back the whole bill?', `All ${formatPoints(c.points)} points will be removed from the customer.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Roll back',
        style: 'destructive',
        onPress: async () => {
          setBusy('rollback');
          try {
            await rollbackClaim(c.txnRef, reason.trim());
            done('Bill rolled back', 'The points were removed and the customer has been told.');
          } catch (err) {
            Alert.alert("Couldn't roll back", getApiErrorMessage(err));
          } finally {
            setBusy(null);
          }
        },
      },
    ]);
  };

  const status = c ? claimStatus(c.status) : null;

  return (
    <SafeAreaView style={ui.safe} edges={['top', 'bottom']}>
      <ScreenHeader
        title={action === 'correct' ? 'Correct bill' : action === 'rollback' ? 'Roll back bill' : 'Bill'}
        fallback="/business/rewards/bills"
        right={canAct ? <Pill tone="warning" icon="time-outline" label={`${left}h left`} /> : undefined}
      />
      {!c ? (
        <LoadGate state={state} what="Shop rewards" />
      ) : (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={st.content} keyboardShouldPersistTaps="handled">
            <Card style={{ gap: 10 }}>
              <Row label="Customer" value={[c.customerName, c.customerPhoneMasked].filter(Boolean).join(' · ') || 'Customer'} />
              <Row label="Submitted" value={formatDateTime(c.claimedAt)} />
              <Row label="Amount entered" value={formatRupees(c.originalBillAmount)} />
              {c.billAmount !== c.originalBillAmount && <Row label="Current amount" value={formatRupees(c.billAmount)} />}
              <Row label="Points shown" value={`${formatPoints(c.points)} pts`} />
              {!!c.billNumber && <Row label="Bill no." value={c.billNumber} />}
              {c.merchantLiability != null && <Row label="Your dues for this bill" value={formatRupees(c.merchantLiability)} />}
              <View style={st.row}>
                <Text style={st.rowLabel}>Status</Text>
                {status && <Pill tone={status.tone} label={status.label} />}
              </View>
              <Text style={st.ref}>{c.txnRef}</Text>
            </Card>

            {!canAct && (
              <Banner
                icon="lock-closed-outline"
                text="The review window for this bill has ended, so it can't be changed."
                style={{ marginTop: 14 }}
              />
            )}
            {canAct && !c.isLocked && (
              <Banner
                icon="lock-open-outline"
                text="These points are already unlocked, so the bill can no longer be corrected or rolled back."
                style={{ marginTop: 14 }}
              />
            )}

            {canChange && action === 'correct' && (
              <>
                <SectionLabel style={{ marginTop: 20, marginBottom: 8 }}>Correct amount</SectionLabel>
                <View style={st.amountBox}>
                  <Text style={st.rupee}>₹</Text>
                  <TextInput
                    value={amount}
                    onChangeText={t => setAmount(t.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1').slice(0, 10))}
                    placeholder={String(c.billAmount)}
                    placeholderTextColor={C.border}
                    keyboardType="decimal-pad"
                    style={st.amountInput}
                    autoFocus={mode === 'correct'}
                  />
                </View>
              </>
            )}

            {canChange && action && (
              <>
                <SectionLabel style={{ marginTop: 20, marginBottom: 8 }}>Reason</SectionLabel>
                <View style={st.chips}>
                  {REASONS.map(r => (
                    <Chip key={r} label={r} active={reason === r} onPress={() => setReason(r)} />
                  ))}
                </View>
                <TextInput
                  value={reason}
                  onChangeText={t => setReason(t.slice(0, 500))}
                  placeholder="Or write a short reason (the customer sees this)"
                  placeholderTextColor={C.mutedFg}
                  style={st.input}
                  multiline
                />
              </>
            )}

            {canChange && action === 'correct' && newAmount > 0 && newAmount !== c.billAmount && (
              <Card style={{ marginTop: 16, gap: 8 }}>
                <Row label="Customer keeps" value={`${formatPoints(newPoints)} pts`} />
                <Row
                  label={newPoints <= c.points ? 'Points removed' : 'Points added'}
                  value={`${formatPoints(Math.abs(c.points - newPoints))} pts`}
                />
                {duesRate !== null && c.merchantLiability != null && (
                  <Row
                    label="Your dues change"
                    value={`${newAmount * duesRate - c.merchantLiability < 0 ? '−' : '+'}${formatRupees(
                      Math.abs(Math.round((newAmount * duesRate - c.merchantLiability) * 100) / 100),
                    )}`}
                  />
                )}
                <Text style={st.ref}>Estimate — the final figures come from ConnectGuru after you confirm.</Text>
              </Card>
            )}
          </ScrollView>

          {canAct && (
            <View style={st.footer}>
              {action === 'correct' && canChange ? (
                <GradientButton label="Confirm correction" onPress={correct} loading={busy === 'correct'} disabled={!!busy} />
              ) : action === 'rollback' && canChange ? (
                <Button label="Roll back whole bill" variant="dangerSoft" onPress={rollback} loading={busy === 'rollback'} disabled={!!busy} />
              ) : (
                <View style={{ gap: 10 }}>
                  {c.status === 'Pending' && (
                    <Button label="Approve" variant="success" onPress={approve} loading={busy === 'approve'} disabled={!!busy} />
                  )}
                  {canChange && (
                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      <Button label="Correct" onPress={() => setAction('correct')} style={{ flex: 1 }} />
                      <Button label="Roll back" variant="dangerSoft" onPress={() => setAction('rollback')} style={{ flex: 1 }} />
                    </View>
                  )}
                </View>
              )}
              {action === 'correct' && canChange && (
                <Button label="Roll back whole bill" variant="dangerSoft" onPress={rollback} style={{ marginTop: 10 }} disabled={!!busy} />
              )}
            </View>
          )}
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={st.row}>
      <Text style={st.rowLabel}>{label}</Text>
      <Text style={st.rowValue}>{value}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 24 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  rowLabel: { fontSize: 14, color: C.mutedFg },
  rowValue: { fontSize: 14, color: C.fg, fontWeight: '700', flexShrink: 1, textAlign: 'right' },
  ref: { fontSize: 12, color: C.mutedFg },
  amountBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.card,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: C.primary,
    paddingHorizontal: 16,
  },
  rupee: { fontSize: 28, fontWeight: '800', color: C.fg },
  amountInput: { flex: 1, fontSize: 28, fontWeight: '800', color: C.fg, paddingVertical: 12, paddingHorizontal: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  input: {
    backgroundColor: C.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: C.fg,
    minHeight: 52,
    textAlignVertical: 'top',
  },
  footer: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12 },
});
