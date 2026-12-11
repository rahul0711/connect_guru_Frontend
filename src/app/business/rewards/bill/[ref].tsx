/**
 * Shop owner: one customer bill as a receipt — approve, correct the amount, or roll back.
 * Correct / Roll back open as bottom sheets. `mode=correct|rollback` opens that sheet straight away.
 */
import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { type ReactNode, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Alert } from '@/components/AppAlert';
import Ionicons from '@/components/Icon';
import { billMeta, INK, PTS } from '@/components/loyalty/bill-meta';
import { Button, Chip, LoadGate, s as ui, useLoad } from '@/components/loyalty/ui';
import { getApiErrorMessage } from '@/lib/api-error';
import { C, formatDateTime, formatPoints } from '@/lib/brand';
import { formatRupees } from '@/lib/format';
import { approveClaim, correctClaim, getMerchantClaim, rollbackClaim } from '@/services/loyalty';

const REASONS = ['Wrong amount', 'Item returned', 'Partial bill'];
type Sheet = 'correct' | 'rollback' | null;

export default function ShopBillScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { ref, mode } = useLocalSearchParams<{ ref: string; mode?: 'correct' | 'rollback' }>();
  const state = useLoad(() => getMerchantClaim(ref), [ref]);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState<'approve' | 'correct' | 'rollback' | null>(null);
  const [open, setOpen] = useState({ customer: true, payment: true });

  const c = state.data;
  const m = c ? billMeta(c) : null;
  const canChange = !!c && !!m?.canAct && c.isLocked && !m.rolled;

  // Open the sheet asked for from the Bills list once the bill has loaded.
  useEffect(() => {
    if (mode && canChange) setSheet(mode);
  }, [mode, canChange]);

  // Same rate as at claim time, so the preview matches what the server will do (before any cap).
  const rate = c && c.originalBillAmount > 0 ? c.originalPoints / c.originalBillAmount : 0;
  const duesRate = c && c.billAmount > 0 && c.merchantLiability != null ? c.merchantLiability / c.billAmount : null;
  const newAmount = Number(amount) || 0;
  const newPoints = Math.floor(newAmount * rate);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/business/rewards/bills'));
  const done = (title: string, msg: string) => {
    setSheet(null);
    Alert.alert(title, msg);
    back();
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
      Alert.alert('Enter the correct amount', 'It must be different from the current amount.');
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

  const rollback = async () => {
    if (!c) return;
    if (!reason.trim()) {
      Alert.alert('Add a reason', 'Tell the customer why the bill is being rolled back.');
      return;
    }
    setBusy('rollback');
    try {
      await rollbackClaim(c.txnRef, reason.trim());
      done('Bill rolled back', 'The points were removed and the customer has been told.');
    } catch (err) {
      Alert.alert("Couldn't roll back", getApiErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const openSheet = (k: Exclude<Sheet, null>) => {
    setAmount(k === 'correct' && c ? String(c.billAmount) : '');
    setReason('');
    setSheet(k);
  };

  const copyId = async () => {
    if (!c) return;
    await Clipboard.setStringAsync(c.txnRef);
    Alert.alert('Bill ID copied', c.txnRef);
  };

  return (
    <SafeAreaView style={[ui.safe, { backgroundColor: '#F5F4F2' }]} edges={['top']}>
      <View style={st.topBar}>
        <Pressable onPress={back} style={st.backBtn} accessibilityRole="button" accessibilityLabel="Back to Customer bills" hitSlop={6}>
          <Ionicons name="arrow-back" size={18} color={INK.ink} />
        </Pressable>
        <Text style={st.topTitle} pointerEvents="none">
          Bill receipt
        </Text>
        {m && (
          <View style={st.topPill}>
            <View style={[st.dot, { backgroundColor: m.dot }]} />
            <Text style={st.topPillText}>{m.pill}</Text>
          </View>
        )}
      </View>

      {!c || !m ? (
        <LoadGate state={state} what="Shop rewards" />
      ) : (
        <>
          <ScrollView contentContainerStyle={st.content}>
            <View style={st.hero}>
              <View style={[st.badge, { backgroundColor: m.badge.bg }]}>
                <Ionicons name={m.badge.icon} size={22} color={m.badge.fg} />
              </View>
              <Text style={[st.heroAmount, m.rolled && st.struck]}>{formatRupees(c.billAmount)}</Text>
              <Text style={st.heroTitle}>{m.title}</Text>
              <Text style={st.heroTime}>{formatDateTime(c.claimedAt)}</Text>
            </View>

            <View style={st.receipt}>
              <Section title="Customer details" open={open.customer} onToggle={() => setOpen(o => ({ ...o, customer: !o.customer }))}>
                <Row label="Customer" value={c.customerName ?? 'Customer'} />
                {!!c.customerPhoneMasked && <Row label="Phone" value={c.customerPhoneMasked} />}
                <Row label="Shop" value={c.businessName} />
                <Row label="Submitted" value={formatDateTime(c.claimedAt)} />
                {!!c.billNumber && <Row label="Bill no." value={c.billNumber} />}
              </Section>

              <View style={st.ticket}>
                <View style={[st.notch, { left: -9 }]} />
                <View style={st.ticketLine} />
                <View style={[st.notch, { right: -9 }]} />
              </View>

              <Section title="Payment & rewards" open={open.payment} onToggle={() => setOpen(o => ({ ...o, payment: !o.payment }))}>
                <View style={st.row}>
                  <Text style={st.rowLabel}>Bill ID</Text>
                  <Pressable onPress={copyId} style={st.copy} accessibilityRole="button" accessibilityLabel="Copy bill ID">
                    <Ionicons name="copy-outline" size={12} color={INK.ink} />
                    <Text style={st.copyText} numberOfLines={1}>
                      {c.txnRef}
                    </Text>
                  </Pressable>
                </View>
                <Row label="Amount entered" value={formatRupees(c.originalBillAmount)} strike={c.originalBillAmount !== c.billAmount} />
                <Row label="Current amount" value={formatRupees(c.billAmount)} strike={m.rolled} />
                <Row label="Points awarded" value={`${m.rolled ? 0 : formatPoints(c.points)} pts`} color={m.rolled ? INK.ink3 : PTS} />
                {c.merchantLiability != null && <Row label="Partner dues" value={m.rolled ? formatRupees(0) : formatRupees(c.merchantLiability)} />}
              </Section>
            </View>

            {m.canAct && !c.isLocked && (
              <Text style={st.note}>These points are already unlocked, so the bill can no longer be corrected or rolled back.</Text>
            )}
          </ScrollView>

          <View style={[st.footer, { paddingBottom: Math.max(insets.bottom, 12) + 6 }]}>
            {m.canAct && c.status === 'Pending' && (
              <Button label="Approve" variant="dark" onPress={approve} loading={busy === 'approve'} disabled={!!busy} style={{ flex: 1.2 }} />
            )}
            {canChange && (
              <>
                <Button label="Correct" variant="stone" onPress={() => openSheet('correct')} disabled={!!busy} style={{ flex: 1 }} />
                <Button label="Roll back" variant="dangerSoft" onPress={() => openSheet('rollback')} disabled={!!busy} style={{ flex: 1 }} />
              </>
            )}
            {!m.canAct && (
              <>
                <View style={st.settled}>
                  <Text style={st.settledText}>{m.rolled ? 'Points reversed' : m.kind === 'approved' ? 'Bill settled' : 'Review window ended'}</Text>
                </View>
                <Button label="Done" variant="dark" onPress={back} style={{ flex: 0.8 }} />
              </>
            )}
          </View>

          <Modal visible={sheet !== null} transparent animationType="slide" onRequestClose={() => setSheet(null)} statusBarTranslucent>
            <Pressable style={st.backdrop} onPress={() => setSheet(null)} accessibilityLabel="Close" />
            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={st.sheetWrap} pointerEvents="box-none">
              <View style={[st.sheet, { paddingBottom: Math.max(insets.bottom, 12) + 16 }]}>
                <View style={st.handle} />
                <View style={st.sheetHead}>
                  <Text style={st.sheetTitle}>{sheet === 'correct' ? 'Correct bill amount' : 'Roll back bill?'}</Text>
                  <Pressable onPress={() => setSheet(null)} style={st.close} accessibilityRole="button" accessibilityLabel="Close" hitSlop={8}>
                    <Ionicons name="close" size={14} color={INK.ink2} />
                  </Pressable>
                </View>

                {sheet === 'correct' ? (
                  <>
                    <Text style={st.inputLabel}>Revised bill amount (₹)</Text>
                    <View style={st.currency}>
                      <Text style={st.currencySym}>₹</Text>
                      <TextInput
                        value={amount}
                        onChangeText={t => setAmount(t.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1').slice(0, 10))}
                        keyboardType="decimal-pad"
                        style={st.amountInput}
                        autoFocus
                        selectTextOnFocus
                      />
                    </View>
                    <View style={st.preview}>
                      <View style={{ flex: 1 }}>
                        <Text style={st.pLabel}>Points</Text>
                        <Text style={[st.pVal, { color: PTS }]}>{formatPoints(newPoints)} pts</Text>
                      </View>
                      {duesRate !== null && (
                        <View style={{ flex: 1 }}>
                          <Text style={st.pLabel}>Partner dues</Text>
                          <Text style={st.pVal}>{formatRupees(Math.round(newAmount * duesRate * 100) / 100)}</Text>
                        </View>
                      )}
                    </View>
                  </>
                ) : (
                  <View style={st.warn}>
                    <Ionicons name="alert-circle-outline" size={17} color="#B91C1C" />
                    <Text style={st.warnText}>
                      Rolling back {c.customerName ?? 'this customer'}&apos;s {formatRupees(c.billAmount)} bill will reverse{' '}
                      <Text style={{ fontWeight: '700' }}>{formatPoints(c.points)} pts</Text>
                      {c.merchantLiability != null ? (
                        <>
                          {' '}and remove <Text style={{ fontWeight: '700' }}>{formatRupees(c.merchantLiability)}</Text> from partner dues
                        </>
                      ) : null}
                      .
                    </Text>
                  </View>
                )}

                <Text style={st.inputLabel}>Reason (the customer sees this)</Text>
                <View style={st.chips}>
                  {REASONS.map(r => (
                    <Chip key={r} label={r} active={reason === r} onPress={() => setReason(r)} />
                  ))}
                </View>
                <TextInput
                  value={reason}
                  onChangeText={t => setReason(t.slice(0, 500))}
                  placeholder="Or write a short reason"
                  placeholderTextColor={INK.ink3}
                  style={st.reason}
                />

                <View style={st.sheetActions}>
                  <Button label="Cancel" variant="stone" onPress={() => setSheet(null)} disabled={!!busy} style={{ flex: 1 }} />
                  {sheet === 'correct' ? (
                    <Button label="Save correction" variant="dark" onPress={correct} loading={busy === 'correct'} disabled={!!busy} style={{ flex: 1.2 }} />
                  ) : (
                    <Button label="Confirm roll back" variant="dangerSoft" onPress={rollback} loading={busy === 'rollback'} disabled={!!busy} style={{ flex: 1.2 }} />
                  )}
                </View>
              </View>
            </KeyboardAvoidingView>
          </Modal>
        </>
      )}
    </SafeAreaView>
  );
}

function Section({ title, open, onToggle, children }: { title: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <View style={{ paddingVertical: 2 }}>
      <Pressable onPress={onToggle} style={st.secHead} accessibilityRole="button" accessibilityState={{ expanded: open }}>
        <Text style={st.secTitle}>{title}</Text>
        <Ionicons name={open ? 'chevron-down' : 'chevron-forward'} size={15} color={INK.ink3} />
      </Pressable>
      {open && children}
    </View>
  );
}

function Row({ label, value, strike, color }: { label: string; value: string; strike?: boolean; color?: string }) {
  return (
    <View style={st.row}>
      <Text style={st.rowLabel}>{label}</Text>
      <Text style={[st.rowValue, color ? { color } : null, strike && st.rowStrike]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const st = StyleSheet.create({
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 6, paddingBottom: 8 },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: INK.border, alignItems: 'center', justifyContent: 'center' },
  topTitle: { position: 'absolute', left: 0, right: 0, textAlign: 'center', fontSize: 15.5, fontWeight: '600', color: INK.ink },
  topPill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: INK.border },
  topPillText: { fontSize: 11.5, fontWeight: '600', color: INK.ink2 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  content: { paddingHorizontal: 18, paddingBottom: 24 },
  hero: { alignItems: 'center', paddingTop: 14, paddingBottom: 20 },
  badge: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  heroAmount: { fontSize: 38, fontWeight: '700', letterSpacing: -1.1, color: INK.ink, marginBottom: 6 },
  struck: { color: INK.ink3, textDecorationLine: 'line-through' },
  heroTitle: { fontSize: 14, fontWeight: '600', color: INK.ink, marginBottom: 2 },
  heroTime: { fontSize: 12, color: INK.ink2 },
  receipt: { backgroundColor: '#FFFFFF', borderRadius: 22, borderWidth: 1, borderColor: INK.border, paddingVertical: 14, paddingHorizontal: 18, overflow: 'hidden' },
  secHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 6 },
  secTitle: { fontSize: 13, fontWeight: '600', color: INK.ink },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingVertical: 6.5 },
  rowLabel: { fontSize: 13, color: INK.ink2 },
  rowValue: { fontSize: 13, fontWeight: '600', color: INK.ink, flexShrink: 1, textAlign: 'right' },
  rowStrike: { color: INK.ink3, fontWeight: '500', textDecorationLine: 'line-through' },
  copy: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, borderColor: INK.border, backgroundColor: INK.inset, paddingVertical: 3.5, paddingHorizontal: 8, borderRadius: 7, flexShrink: 1 },
  copyText: { fontSize: 11.5, fontWeight: '600', color: INK.ink, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  ticket: { height: 20, marginVertical: 6, marginHorizontal: -19, justifyContent: 'center' },
  ticketLine: { marginHorizontal: 16, borderTopWidth: 1, borderStyle: 'dashed', borderColor: '#E2DFD9' },
  notch: { position: 'absolute', top: 2, width: 16, height: 16, borderRadius: 8, backgroundColor: '#F5F4F2', borderWidth: 1, borderColor: INK.border },
  note: { marginTop: 14, fontSize: 12.5, color: INK.ink2, textAlign: 'center', lineHeight: 18 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: INK.border, paddingHorizontal: 18, paddingTop: 12 },
  settled: { flex: 1, height: 48, borderRadius: 12, backgroundColor: INK.inset, alignItems: 'center', justifyContent: 'center' },
  settledText: { fontSize: 13.5, fontWeight: '600', color: INK.ink2 },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(20,20,19,0.36)' },
  sheetWrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 20, paddingTop: 10 },
  handle: { width: 36, height: 4, borderRadius: 2, backgroundColor: '#E4E1DB', alignSelf: 'center', marginBottom: 12 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  sheetTitle: { fontSize: 16.5, fontWeight: '700', letterSpacing: -0.3, color: INK.ink },
  close: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: INK.border, backgroundColor: INK.inset, alignItems: 'center', justifyContent: 'center' },
  inputLabel: { fontSize: 12, fontWeight: '500', color: INK.ink2, marginBottom: 6 },
  currency: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: INK.inset, borderWidth: 1, borderColor: INK.ink, borderRadius: 13, paddingHorizontal: 14, marginBottom: 14 },
  currencySym: { fontSize: 20, fontWeight: '600', color: INK.ink3 },
  amountInput: { flex: 1, fontSize: 22, fontWeight: '700', color: INK.ink, paddingVertical: 10 },
  preview: { flexDirection: 'row', gap: 10, backgroundColor: INK.inset, borderWidth: 1, borderColor: INK.border, borderRadius: 13, paddingVertical: 12, paddingHorizontal: 14, marginBottom: 16 },
  pLabel: { fontSize: 11, fontWeight: '500', color: INK.ink2, marginBottom: 2 },
  pVal: { fontSize: 15, fontWeight: '700', color: INK.ink },
  warn: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, backgroundColor: '#FDF2F2', borderWidth: 1, borderColor: '#FADADA', borderRadius: 13, padding: 12, marginBottom: 16 },
  warnText: { flex: 1, fontSize: 12.5, lineHeight: 18.5, color: '#991B1B' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  reason: { backgroundColor: INK.inset, borderRadius: 13, borderWidth: 1, borderColor: INK.border, paddingHorizontal: 14, paddingVertical: 11, fontSize: 14, color: INK.ink, marginBottom: 18 },
  sheetActions: { flexDirection: 'row', gap: 8 },
});
