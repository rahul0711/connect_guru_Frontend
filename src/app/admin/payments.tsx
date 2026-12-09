/**
 * Payments — revenue, plan mix, active subscriptions and every plan payment.
 */
import { useState } from 'react';
import { Redirect } from 'expo-router';
import { FEATURES } from '@/lib/features';
import { Text, View } from 'react-native';

import {
  AdminScreen,
  Avatar,
  Bars,
  Grid,
  k,
  ListCard,
  PagedList,
  rupees,
  rupeesShort,
  Section,
  ShareBars,
  Stat,
  StatusPill,
  when,
} from '@/components/admin/kit';
import { Card } from '@/components/loyalty/ui';
import { C } from '@/lib/brand';
import { fromA, getPaymentsOverview, type PaymentRow, type PaymentsOverview } from '@/services/adminPortal';

/** Hidden while FEATURES.subscriptions is off (admin plan management / plan payments). */
export default function PaymentsScreenGate() {
  if (!FEATURES.subscriptions) return <Redirect href="/admin" />;
  return <PaymentsScreen />;
}

function PaymentsScreen() {
  const [ov, setOv] = useState<PaymentsOverview>();

  const header = ov && (
    <View style={{ gap: 12 }}>
      <Grid>
        <Stat icon="cash-outline" tone="success" label="Total revenue" value={rupeesShort(ov.revenueTotal)} />
        <Stat icon="calendar-outline" label="This month" value={rupeesShort(ov.revenueThisMonth)} />
      </Grid>
      {!!ov.revenueByMonth?.length && (
        <Card>
          <Bars values={ov.revenueByMonth.map(m => m.amount)} color={C.success} height={80} />
          <View style={{ flexDirection: 'row', marginTop: 6 }}>
            {ov.revenueByMonth.map(m => (
              <Text key={m.label} style={[k.axisText, { flex: 1, textAlign: 'center' }]}>
                {m.label}
              </Text>
            ))}
          </View>
        </Card>
      )}
      {ov.planMix && Object.keys(ov.planMix).length > 0 && (
        <Card>
          <Text style={[k.sectionTitle, { marginBottom: 10 }]}>Plan mix</Text>
          <ShareBars data={Object.entries(ov.planMix).map(([label, value]) => ({ label, value, color: label === 'Free' ? C.mutedFg : C.primary }))} />
        </Card>
      )}
      {!!ov.activeSubscriptions?.length && (
        <Section title={`Active subscriptions · ${ov.activeSubscriptions.length}`} style={{ marginTop: 4 }}>
          <View style={{ gap: 10 }}>
            {ov.activeSubscriptions.slice(0, 5).map(s => (
              <ListCard
                key={s.subscriptionId}
                leading={<Avatar name={s.businessName} size={40} />}
                title={s.businessName ?? 'Company'}
                subtitle={`${s.planName ?? ''}${s.price ? ` · ${rupees(s.price)}` : ''}`}
                meta={s.endDate ? `Until ${when(s.endDate)}` : null}
                right={<StatusPill status={s.status ?? 'Active'} />}
              />
            ))}
          </View>
        </Section>
      )}
      <Text style={[k.sectionTitle, { marginTop: 8 }]}>All payments</Text>
    </View>
  );

  return (
    <AdminScreen title="Payments" subtitle="Plan payments and subscriptions">
      <PagedList<PaymentRow>
        fetcher={async q => {
          const d = await getPaymentsOverview(q);
          setOv(d);
          const page = fromA<PaymentRow>({ result: d.payments } as any);
          return {
            ...page,
            counts: { '': d.successCount + d.failedCount + d.pendingCount, Success: d.successCount, Failed: d.failedCount, Pending: d.pendingCount },
          };
        }}
        keyOf={p => p.paymentId}
        tabs={[
          { key: '', label: 'All' },
          { key: 'Success', label: 'Success' },
          { key: 'Pending', label: 'Pending' },
          { key: 'Failed', label: 'Failed' },
        ]}
        header={header}
        searchPlaceholder="Company, plan or order ID"
        emptyTitle="No payments yet"
        emptyIcon="cash-outline"
        renderItem={p => (
          <ListCard
            leading={<Avatar icon="card-outline" />}
            title={`${p.businessName ?? 'Company'} · ${p.planName ?? ''}`}
            subtitle={[p.orderId, p.paymentIdFromGateway].filter(Boolean).join(' · ')}
            meta={when(p.paidAt ?? p.createdAt)}
            right={
              <>
                <Text style={{ fontSize: 15.5, fontWeight: '800', color: C.fg }}>{rupees(p.amount)}</Text>
                <StatusPill status={p.status} />
              </>
            }
          />
        )}
      />
    </AdminScreen>
  );
}
