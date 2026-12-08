/**
 * Claim detail — bill, points, rule, timeline, fraud flags; approve / correct / roll back.
 */
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  ActionRow,
  AdminGate,
  AdminScreen,
  Grid,
  KV,
  num,
  rupees,
  Section,
  Stat,
  StatusPill,
  useAdminLoad,
  useSheet,
  when,
} from '@/components/admin/kit';
import { Banner, Button, Card } from '@/components/loyalty/ui';
import { C, hoursLeft } from '@/lib/brand';
import { resolveImageUrl } from '@/lib/image-url';
import { approveClaim, correctClaim, getClaim, rollbackClaim } from '@/services/adminPortal';

const ACTION: Record<string, string> = {
  Created: 'Claim submitted',
  Approved: 'Approved',
  AutoApproved: 'Approved automatically',
  Corrected: 'Amount corrected',
  RolledBack: 'Rolled back',
};

export default function ClaimDetailScreen() {
  const router = useRouter();
  const { ref } = useLocalSearchParams<{ ref: string }>();
  const state = useAdminLoad(() => getClaim(ref), [ref]);
  const sheet = useSheet();
  const d = state.data;
  const t = d?.txn;
  const left = hoursLeft(t?.actionDeadline);
  const open = !!t && left > 0 && t.status !== 'RolledBack' && t.status !== 'Rejected' && t.status !== 'AutoApproved';

  return (
    <AdminScreen title={t?.txnRef ?? 'Claim'} subtitle={t?.businessName} fallback="/admin/loyalty/claims" scroll onRefresh={state.refresh} refreshing={state.refreshing}>
      {!t ? (
        <AdminGate {...state} onRetry={state.reload} />
      ) : (
        <>
          <Card style={st.hero}>
            <Text style={st.amount}>{rupees(t.billAmount)}</Text>
            {t.originalBillAmount !== t.billAmount && <Text style={st.was}>entered {rupees(t.originalBillAmount)}</Text>}
            <Text style={st.points}>{num(t.points)} points</Text>
            <View style={{ marginTop: 8, flexDirection: 'row', gap: 8 }}>
              <StatusPill status={t.status} />
              {open && <StatusPill status={`${left}h left to act`} tone="warning" />}
            </View>
          </Card>

          {!!d.flags?.length && (
            <Banner
              tone="danger"
              icon="shield-outline"
              text={d.flags.map(f => `${f.ruleCode} (${f.severity})${f.details ? ` — ${f.details}` : ''}`).join('\n')}
              style={{ marginTop: 12 }}
            />
          )}

          {open && (
            <ActionRow>
              {(t.status === 'Pending') && (
                <Button
                  compact
                  label="Approve"
                  icon="checkmark-circle-outline"
                  variant="success"
                  onPress={() =>
                    sheet.open({
                      title: 'Approve claim',
                      fields: [{ key: 'reason', label: 'Note (optional)', type: 'text', placeholder: 'e.g. Bill checked' }],
                      submitLabel: 'Approve',
                      onSubmit: v => approveClaim(t.txnRef, v.reason?.trim() || undefined),
                      onDone: state.silent,
                    })
                  }
                />
              )}
              <Button
                compact
                label="Correct amount"
                icon="create-outline"
                onPress={() =>
                  sheet.open({
                    title: 'Correct the bill amount',
                    fields: [
                      { key: 'amount', label: 'Correct bill amount (₹)', type: 'decimal', required: true },
                      { key: 'reason', label: 'Reason', type: 'text', required: true, placeholder: 'e.g. Bill was ₹800', hint: 'The customer sees this.' },
                    ],
                    initial: { amount: String(t.billAmount) },
                    submitLabel: 'Correct',
                    onSubmit: v => {
                      const amt = Number(v.amount);
                      if (!(amt > 0)) throw new Error('Enter a valid amount.');
                      return correctClaim(t.txnRef, amt, String(v.reason));
                    },
                    onDone: state.silent,
                  })
                }
              />
              <Button
                compact
                label="Roll back"
                icon="arrow-undo-outline"
                variant="dangerSoft"
                onPress={() =>
                  sheet.open({
                    title: 'Roll back this claim',
                    fields: [{ key: 'reason', label: 'Reason', type: 'text', required: true, placeholder: 'e.g. Fake bill', hint: 'All points are removed and the customer is told why.' }],
                    submitLabel: 'Roll back',
                    destructive: true,
                    onSubmit: v => rollbackClaim(t.txnRef, String(v.reason)),
                    onDone: state.silent,
                  })
                }
              />
            </ActionRow>
          )}

          <Section title="Customer & shop">
            <KV
              rows={[
                [
                  'Customer',
                  <Pressable onPress={() => router.push({ pathname: '/admin/customers/[id]', params: { id: String(t.userId) } })}>
                    <Text style={st.link}>{t.customerName ?? `User #${t.userId}`}</Text>
                  </Pressable>,
                ],
                ['Phone', t.customerPhone],
                [
                  'Shop',
                  <Pressable onPress={() => router.push({ pathname: '/admin/loyalty/merchants/[id]', params: { id: String(t.businessId) } })}>
                    <Text style={st.link}>{t.businessName ?? `Shop #${t.businessId}`}</Text>
                  </Pressable>,
                ],
                ['Bill number', t.billNumber],
              ]}
            />
          </Section>

          <Section title="Points & dues">
            <Grid>
              <Stat label="Points" value={num(t.points)} hint={t.originalPoints !== t.points ? `was ${num(t.originalPoints)}` : undefined} />
              <Stat tone="warning" label="Shop owes" value={rupees(t.merchantLiability)} />
            </Grid>
            <View style={{ marginTop: 10 }}>
              <KV
                rows={[
                  ['Rule', d.ruleName],
                  ['Rate', t.pointsPerRupeeApplied != null ? `${num(t.pointsPerRupeeApplied * 100)} pts per ₹100` : null],
                  ['Commission', t.commissionPercentApplied != null ? `${t.commissionPercentApplied}%` : null],
                  ['Claimed', when(t.claimedAt)],
                  ['Points unlock', when(t.lockUntil)],
                  ['Last moment to act', when(t.actionDeadline)],
                  ['Expires', d.batch?.expiresAt ? when(d.batch.expiresAt) : null],
                  ['Scratch card', d.card ? `${d.card.status}${d.card.bonusPoints ? ` · ${d.card.bonusPoints} pts` : ''}` : null],
                  ['Settlement', d.settlementRef],
                  ['Device', t.deviceId],
                  ['IP address', t.ipAddress],
                ]}
              />
            </View>
          </Section>

          {!!t.billImageUrl && (
            <Section title="Bill photo">
              <Image source={{ uri: resolveImageUrl(t.billImageUrl) }} style={st.bill} resizeMode="cover" />
            </Section>
          )}

          {!!d.history?.length && (
            <Section title="Timeline">
              <Card>
                {d.history.map((h, i) => (
                  <View key={i} style={st.step}>
                    <View style={st.dotCol}>
                      <View style={st.dot} />
                      {i < d.history!.length - 1 && <View style={st.line} />}
                    </View>
                    <View style={{ flex: 1, paddingBottom: 14 }}>
                      <Text style={st.stepTitle}>{ACTION[h.action] ?? h.action}</Text>
                      {h.oldBillAmount != null && h.newBillAmount != null && h.oldBillAmount !== h.newBillAmount && (
                        <Text style={st.stepMeta}>
                          {rupees(h.oldBillAmount)} → {rupees(h.newBillAmount)} · {num(h.oldPoints)} → {num(h.newPoints)} pts
                        </Text>
                      )}
                      {!!h.reason && <Text style={st.stepMeta}>“{h.reason}”</Text>}
                      <Text style={st.stepMeta}>
                        {[h.actorName, h.actorType].filter(Boolean).join(' · ')} · {when(h.createdAt)}
                      </Text>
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
  hero: { alignItems: 'center', paddingVertical: 22 },
  amount: { fontSize: 34, fontWeight: '800', color: C.fg, letterSpacing: -1 },
  was: { fontSize: 13, color: C.mutedFg, marginTop: 2, textDecorationLine: 'line-through' },
  points: { fontSize: 15, fontWeight: '700', color: C.primaryDark, marginTop: 4 },
  link: { fontSize: 13.5, fontWeight: '700', color: C.primaryDark },
  bill: { width: '100%', height: 260, borderRadius: 18, backgroundColor: C.muted },
  step: { flexDirection: 'row', gap: 12 },
  dotCol: { alignItems: 'center', width: 12 },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: C.primary, marginTop: 3 },
  line: { flex: 1, width: 2, backgroundColor: C.primarySoft, marginTop: 2 },
  stepTitle: { fontSize: 14.5, fontWeight: '700', color: C.fg },
  stepMeta: { fontSize: 12.5, color: C.mutedFg, marginTop: 2 },
});
