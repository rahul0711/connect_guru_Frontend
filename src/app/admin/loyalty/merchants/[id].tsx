/**
 * Merchant detail — dues, earning rule, QR codes, limits, suspend / remove, claims, settlements, ledger.
 */
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import {
  ActionRow,
  AdminGate,
  AdminScreen,
  confirmAction,
  Grid,
  KV,
  ListCard,
  num,
  rupees,
  Section,
  Stat,
  StatusPill,
  statusLabel,
  useAdminLoad,
  useSheet,
  when,
} from '@/components/admin/kit';
import { Button, Card, QrCode } from '@/components/loyalty/ui';
import { C } from '@/lib/brand';
import {
  createMerchantQr,
  getMerchant,
  revokeMerchantQr,
  setMerchantLimits,
  suspendMerchant,
  unenrollMerchant,
  unsuspendMerchant,
} from '@/services/adminPortal';

export default function MerchantDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const state = useAdminLoad(() => getMerchant(id), [id]);
  const sheet = useSheet();
  const d = state.data;
  const a = d?.account;
  const bid = Number(id);
  const used = a && a.amountLimit > 0 ? Math.min(1, a.outstandingAmount / a.amountLimit) : 0;
  const activeQrs = (d?.qrCodes ?? []).filter(q => q.isActive);
  const oldQrs = (d?.qrCodes ?? []).filter(q => !q.isActive);

  return (
    <AdminScreen title={a?.businessName ?? 'Merchant'} subtitle="Rewards account" fallback="/admin/loyalty/merchants" scroll onRefresh={state.refresh} refreshing={state.refreshing}>
      {!a ? (
        <AdminGate {...state} onRetry={state.reload} />
      ) : (
        <>
          <Card style={{ gap: 12 }}>
            <View style={st.row}>
              <View style={{ flex: 1 }}>
                <Text style={st.label}>Owes now</Text>
                <Text style={st.big}>{rupees(a.outstandingAmount)}</Text>
              </View>
              <StatusPill status={a.isEnrolled ? a.loyaltyStatus : 'Unenrolled'} tone={a.isEnrolled ? undefined : 'muted'} />
            </View>
            <View style={st.track}>
              <View style={[st.fill, { width: `${used * 100}%`, backgroundColor: used >= 0.9 ? C.danger : used >= 0.7 ? C.warning : C.success }]} />
            </View>
            <Text style={st.caption}>
              {rupees(a.roomLeft)} left of the {rupees(a.amountLimit)} limit · {a.settlementCycleDays}-day cycle
              {a.dueBy ? ` · due by ${when(a.dueBy)}` : ''}
            </Text>
            {a.loyaltyStatus !== 'Active' && a.inactiveReason && (
              <Text style={[st.caption, { color: C.danger }]}>
                Paused: {a.inactiveReason === 'AmountLimit' ? 'dues limit reached' : a.inactiveReason === 'DateLimit' ? 'dues are overdue' : 'set by admin'}
                {a.inactiveSince ? ` since ${when(a.inactiveSince)}` : ''}
              </Text>
            )}
          </Card>

          {a.isEnrolled && (
            <ActionRow>
              <Button
                compact
                icon="options-outline"
                label="Change limits"
                onPress={() =>
                  sheet.open({
                    title: 'Dues limit & cycle',
                    fields: [
                      { key: 'limit', label: 'Dues limit (₹)', type: 'decimal', required: true },
                      { key: 'cycle', label: 'Settlement cycle (days)', type: 'number', required: true, hint: '1 to 365 days' },
                    ],
                    initial: { limit: String(a.amountLimit), cycle: String(a.settlementCycleDays) },
                    onSubmit: async v => {
                      const limit = Number(v.limit);
                      const cycle = Number(v.cycle);
                      if (!(limit >= 0)) throw new Error('Enter a valid limit.');
                      if (!(cycle >= 1 && cycle <= 365)) throw new Error('The cycle must be 1 to 365 days.');
                      return setMerchantLimits(bid, limit, cycle);
                    },
                    onDone: state.silent,
                  })
                }
              />
              {a.loyaltyStatus === 'Suspended' ? (
                <Button
                  compact
                  icon="play-outline"
                  variant="success"
                  label="Lift suspension"
                  onPress={() => confirmAction('Lift suspension?', 'Customers can earn points at this shop again.', 'Lift', () => unsuspendMerchant(bid), state.silent)}
                />
              ) : (
                <Button
                  compact
                  icon="pause-outline"
                  variant="dangerSoft"
                  label="Suspend"
                  onPress={() =>
                    sheet.open({
                      title: 'Suspend rewards',
                      fields: [{ key: 'reason', label: 'Reason (optional)', type: 'text', placeholder: 'e.g. Complaints' }],
                      submitLabel: 'Suspend',
                      destructive: true,
                      onSubmit: v => suspendMerchant(bid, v.reason?.trim() || undefined),
                      onDone: state.silent,
                    })
                  }
                />
              )}
              <Button
                compact
                icon="exit-outline"
                variant="dangerSoft"
                label="Remove"
                onPress={() =>
                  confirmAction(
                    'Remove from rewards?',
                    `${a.businessName} leaves the programme and its QR codes stop working.`,
                    'Remove',
                    () => unenrollMerchant(bid),
                    state.silent,
                    true,
                  )
                }
              />
            </ActionRow>
          )}

          <Section title="Earning">
            <Grid>
              <Stat icon="sparkles-outline" label="Points per ₹100" value={num(d.pointsPer100Rupees ?? d.effectiveRule?.pointsPer100Rupees)} hint={d.effectiveRule?.ruleName ?? 'No rule applies'} />
              <Stat
                icon="receipt-outline"
                tone="warning"
                label="Claims to review"
                value={num(d.pendingReview)}
                onPress={() => router.push('/admin/loyalty/claims')}
              />
            </Grid>
            {!d.effectiveRule && (
              <Text style={[st.caption, { color: C.danger, marginTop: 8 }]}>No active rule applies, so customers can't earn here. Add a Global rule.</Text>
            )}
          </Section>

          {a.isEnrolled && (
            <Section
              title={`QR codes · ${activeQrs.length} active`}
              action={{
                label: 'New QR',
                onPress: () =>
                  sheet.open({
                    title: 'New QR code',
                    fields: [{ key: 'label', label: 'Label (optional)', type: 'text', placeholder: 'e.g. Counter 2' }],
                    submitLabel: 'Create',
                    onSubmit: v => createMerchantQr(bid, v.label?.trim() || undefined),
                    onDone: state.silent,
                  }),
              }}>
              <View style={{ gap: 12 }}>
                {activeQrs.map(q => (
                  <Card key={q.qrCodeId} style={st.qrCard}>
                    <View style={st.qrBox}>
                      <QrCode value={q.qrPayload} size={180} />
                    </View>
                    <Text style={st.qrShop}>{a.businessName}</Text>
                    <Text style={st.caption}>
                      {q.label} · since {when(q.createdAt)}
                    </Text>
                    <Button
                      compact
                      icon="close-circle-outline"
                      variant="dangerSoft"
                      label="Deactivate"
                      style={{ marginTop: 10 }}
                      onPress={() =>
                        confirmAction('Deactivate this QR?', `"${q.label}" can no longer be scanned. This can't be undone.`, 'Deactivate', () => revokeMerchantQr(bid, q.qrCodeId), state.silent, true)
                      }
                    />
                  </Card>
                ))}
                {!activeQrs.length && <Text style={st.caption}>No active QR codes.</Text>}
                {oldQrs.length > 0 && (
                  <Text style={st.caption}>
                    Deactivated: {oldQrs.map(q => q.label).join(', ')}
                  </Text>
                )}
              </View>
            </Section>
          )}

          <Section title="Account">
            <KV
              rows={[
                ['Company status', a.businessStatus ? statusLabel(a.businessStatus) : null],
                ['Owing since', a.outstandingSince ? when(a.outstandingSince) : null],
                ['Last settled', a.lastSettledAt ? when(a.lastSettledAt) : 'Never'],
                ['Enrolled', a.createdAt ? when(a.createdAt) : null],
              ]}
            />
          </Section>

          {!!d.recentClaims?.length && (
            <Section title="Recent claims">
              <View style={{ gap: 10 }}>
                {d.recentClaims.map(c => (
                  <ListCard
                    key={c.txnRef}
                    title={`${c.customerName ?? 'Customer'} · ${rupees(c.billAmount)}`}
                    subtitle={`${num(c.points)} pts · ${c.txnRef}`}
                    meta={when(c.claimedAt)}
                    right={<StatusPill status={c.status} />}
                    onPress={() => router.push({ pathname: '/admin/loyalty/claims/[ref]', params: { ref: c.txnRef } })}
                  />
                ))}
              </View>
            </Section>
          )}

          {!!d.settlements?.length && (
            <Section title="Settlements">
              <View style={{ gap: 10 }}>
                {d.settlements.map(s => (
                  <ListCard
                    key={s.merchantSettlementId}
                    title={rupees(s.amount)}
                    subtitle={`${num(s.transactionCount)} claims · ${s.settlementRef}`}
                    meta={when(s.paidAt ?? s.createdAt)}
                    right={<StatusPill status={s.status} />}
                  />
                ))}
              </View>
            </Section>
          )}

          {!!d.ledger?.length && (
            <Section title="Dues ledger">
              <Card style={{ paddingVertical: 4 }}>
                {d.ledger.map((l, i) => (
                  <View key={i} style={[st.ledger, i > 0 && st.border]}>
                    <View style={{ flex: 1 }}>
                      <Text style={st.ledgerTitle}>{statusLabel(l.entryType)}</Text>
                      <Text style={st.caption}>{[l.reference, l.note, when(l.createdAt)].filter(Boolean).join(' · ')}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={[st.ledgerAmt, { color: l.amount < 0 ? C.success : C.fg }]}>
                        {l.amount < 0 ? '−' : '+'}
                        {rupees(Math.abs(l.amount))}
                      </Text>
                      <Text style={st.caption}>bal {rupees(l.balanceAfter)}</Text>
                    </View>
                  </View>
                ))}
              </Card>
            </Section>
          )}

          {!!d.statusHistory?.length && (
            <Section title="Status history">
              <Card style={{ paddingVertical: 4 }}>
                {d.statusHistory.map((h, i) => (
                  <View key={i} style={[st.ledger, i > 0 && st.border]}>
                    <View style={{ flex: 1 }}>
                      <Text style={st.ledgerTitle}>
                        {h.fromStatus && h.toStatus ? `${statusLabel(h.fromStatus)} → ${statusLabel(h.toStatus)}` : statusLabel(h.status ?? h.toStatus ?? '')}
                      </Text>
                      <Text style={st.caption}>{[h.reason, when(h.createdAt)].filter(Boolean).join(' · ')}</Text>
                    </View>
                  </View>
                ))}
              </Card>
            </Section>
          )}
        </>
      )}
      {sheet.element}
    </AdminScreen>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  label: { fontSize: 12.5, fontWeight: '700', color: C.mutedFg, textTransform: 'uppercase', letterSpacing: 0.6 },
  big: { fontSize: 30, fontWeight: '800', color: C.fg, letterSpacing: -0.8, marginTop: 2 },
  track: { height: 8, borderRadius: 4, backgroundColor: C.muted, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  caption: { fontSize: 12.5, color: C.mutedFg, lineHeight: 18 },
  qrCard: { alignItems: 'center', paddingVertical: 20 },
  qrBox: { padding: 12, backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: C.border },
  qrShop: { fontSize: 16, fontWeight: '800', color: C.fg, marginTop: 12 },
  ledger: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  border: { borderTopWidth: 1, borderTopColor: C.muted },
  ledgerTitle: { fontSize: 14, fontWeight: '700', color: C.fg },
  ledgerAmt: { fontSize: 14.5, fontWeight: '800' },
});
