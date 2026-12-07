/**
 * Settlements — shops paying their reward dues.
 */
import { useRouter } from 'expo-router';

import { AdminScreen, Avatar, ListCard, num, PagedList, rupees, StatusPill, day, when } from '@/components/admin/kit';
import { type SettlementRow, getSettlements } from '@/services/adminPortal';

export default function SettlementsScreen() {
  const router = useRouter();
  return (
    <AdminScreen title="Settlements" subtitle="Dues paid by shops">
      <PagedList<SettlementRow>
        fetcher={getSettlements}
        keyOf={s => s.merchantSettlementId}
        tabs={[
          { key: '', label: 'All' },
          { key: 'Paid', label: 'Paid' },
          { key: 'Created', label: 'Started' },
          { key: 'Failed', label: 'Failed' },
          { key: 'Cancelled', label: 'Cancelled' },
        ]}
        searchPlaceholder="Reference or shop"
        emptyTitle="No settlements yet"
        emptyIcon="cash-outline"
        renderItem={s => (
          <ListCard
            leading={<Avatar name={s.businessName} icon="storefront-outline" />}
            title={`${s.businessName ?? `Shop #${s.businessId}`} · ${rupees(s.amount)}`}
            subtitle={`${num(s.transactionCount)} claims${s.periodFrom ? ` · ${day(s.periodFrom)} – ${day(s.periodTo)}` : ''}`}
            meta={[s.settlementRef, s.paymentGateway, when(s.paidAt ?? s.createdAt)].filter(Boolean).join(' · ')}
            right={<StatusPill status={s.status} />}
            onPress={() => router.push({ pathname: '/admin/loyalty/merchants/[id]', params: { id: String(s.businessId) } })}
          />
        )}
      />
    </AdminScreen>
  );
}
