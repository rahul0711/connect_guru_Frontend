/**
 * Rewards overview — points, claims, merchants, to-do counts and the 30-day chart.
 */
import { useRouter } from 'expo-router';
import { View } from 'react-native';

import {
  AdminGate,
  AdminScreen,
  Avatar,
  Bars,
  Grid,
  ListCard,
  num,
  rupees,
  rupeesShort,
  Section,
  Stat,
  StatusPill,
  useAdminLoad,
  when,
} from '@/components/admin/kit';
import { Card } from '@/components/loyalty/ui';
import { C } from '@/lib/brand';
import { getLoyaltyOverview } from '@/services/adminPortal';

const short = (iso: string) => new Date(iso.slice(0, 10)).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });

export default function LoyaltyOverviewScreen() {
  const router = useRouter();
  const state = useAdminLoad(getLoyaltyOverview);
  const o = state.data;

  return (
    <AdminScreen title="Rewards overview" subtitle={o ? `1 point = ${rupees(o.pointValue)}` : undefined} scroll onRefresh={state.refresh} refreshing={state.refreshing}>
      {!o ? (
        <AdminGate {...state} onRetry={state.reload} />
      ) : (
        <>
          <Grid>
            <Stat icon="receipt-outline" tone="warning" label="Claims to review" value={num(o.pendingReview)} onPress={() => router.push('/admin/loyalty/claims')} />
            <Stat icon="ticket-outline" label="Redemptions to fulfil" value={num(o.redemptionsToFulfil)} onPress={() => router.push('/admin/loyalty/redemptions')} />
            <Stat icon="shield-outline" tone="danger" label="Open fraud flags" value={num(o.openFraudFlags)} onPress={() => router.push('/admin/loyalty/fraud')} />
            <Stat icon="help-buoy-outline" tone="navy" label="Open tickets" value={num(o.openTickets)} onPress={() => router.push('/admin/support')} />
          </Grid>

          <Section title="Claims">
            <Grid>
              <Stat label="Today" value={num(o.claimsToday)} />
              <Stat label="Last 7 days" value={num(o.claims7)} />
              <Stat label="Last 30 days" value={num(o.claims30)} hint={`Bills ${rupeesShort(o.billTotal30)}`} />
              <Stat label="Corrected / rolled back (30d)" value={`${num(o.corrected30)} / ${num(o.rolledBack30)}`} />
            </Grid>
          </Section>

          {!!o.daily?.length && (
            <Section title="Points · last 30 days">
              <Card style={{ gap: 14 }}>
                <View>
                  <Bars values={o.daily.map(x => x.credited)} height={80} />
                </View>
                <View>
                  <Bars values={o.daily.map(x => x.redeemed)} height={50} color={C.navy} labels={[short(o.daily[0].date), short(o.daily[o.daily.length - 1].date)]} />
                </View>
                <View style={{ flexDirection: 'row', gap: 14 }}>
                  <StatusPill status="Credited" tone="primary" />
                  <StatusPill status="Redeemed" tone="navy" />
                </View>
              </Card>
            </Section>
          )}

          <Section title="Points">
            <Grid>
              <Stat icon="sparkles-outline" label="Issued" value={num(o.pointsIssued)} />
              <Stat icon="wallet-outline" tone="success" label="Available" value={num(o.pointsAvailable)} />
              <Stat icon="lock-closed-outline" tone="warning" label="Locked" value={num(o.pointsLocked)} />
              <Stat icon="ticket-outline" tone="navy" label="Redeemed" value={num(o.pointsRedeemed)} />
              <Stat icon="time-outline" tone="muted" label="Expired" value={num(o.pointsExpired)} />
              <Stat icon="arrow-undo-outline" tone="danger" label="Reversed" value={num(o.pointsReversed)} />
            </Grid>
          </Section>

          <Section title="Merchants" action={{ label: 'View all', onPress: () => router.push('/admin/loyalty/merchants') }}>
            <Grid>
              <Stat icon="storefront-outline" label="Enrolled" value={num(o.merchantsEnrolled)} hint={`${num(o.merchantsActive)} active`} />
              <Stat icon="pause-outline" tone="danger" label="Paused / suspended" value={`${num(o.merchantsInactive)} / ${num(o.merchantsSuspended)}`} />
              <Stat icon="cash-outline" tone="warning" label="Dues outstanding" value={rupeesShort(o.totalOutstanding)} />
              <Stat icon="checkmark-done-outline" tone="success" label="Settled (30 days)" value={rupeesShort(o.settled30)} onPress={() => router.push('/admin/loyalty/settlements')} />
            </Grid>
          </Section>

          {!!o.atRiskMerchants?.length && (
            <Section title="Close to their dues limit">
              <View style={{ gap: 10 }}>
                {o.atRiskMerchants.map((m, i) => {
                  const a = m.account ?? (m as any);
                  return (
                    <ListCard
                      key={a.businessId ?? i}
                      leading={<Avatar name={a.businessName} size={40} />}
                      title={a.businessName ?? 'Shop'}
                      subtitle={`${rupees(a.outstandingAmount)} of ${rupees(a.amountLimit)}`}
                      right={a.loyaltyStatus ? <StatusPill status={a.loyaltyStatus} /> : undefined}
                      onPress={() => router.push({ pathname: '/admin/loyalty/merchants/[id]', params: { id: String(a.businessId) } })}
                    />
                  );
                })}
              </View>
            </Section>
          )}

          {!!o.recentClaims?.length && (
            <Section title="Recent claims" action={{ label: 'All claims', onPress: () => router.push('/admin/loyalty/claims') }}>
              <View style={{ gap: 10 }}>
                {o.recentClaims.slice(0, 8).map(c => (
                  <ListCard
                    key={c.txnRef}
                    leading={<Avatar name={c.customerName} size={40} />}
                    title={`${c.customerName ?? 'Customer'} · ${rupees(c.billAmount)}`}
                    subtitle={`${c.businessName ?? ''} · ${num(c.points)} pts`}
                    meta={when(c.claimedAt)}
                    right={<StatusPill status={c.status} />}
                    onPress={() => router.push({ pathname: '/admin/loyalty/claims/[ref]', params: { ref: c.txnRef } })}
                  />
                ))}
              </View>
            </Section>
          )}

          <Section title="Marketplace">
            <Grid>
              <Stat icon="gift-outline" label="Live rewards" value={num(o.liveRewards)} onPress={() => router.push('/admin/loyalty/rewards')} />
              <Stat icon="people-outline" tone="navy" label="Customers with points" value={num(o.customersWithPoints)} onPress={() => router.push('/admin/loyalty/wallets')} />
            </Grid>
          </Section>
        </>
      )}
    </AdminScreen>
  );
}
