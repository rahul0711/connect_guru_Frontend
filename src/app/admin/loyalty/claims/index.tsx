/**
 * Reward claims — the transaction audit list (to review, by status, flagged only).
 */
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { AdminScreen, Avatar, ListCard, num, PagedList, rupees, StatusPill, Tabs, when } from '@/components/admin/kit';
import { hoursLeft } from '@/lib/brand';
import { type AdminClaim, getClaims } from '@/services/adminPortal';

export default function ClaimsScreen() {
  const router = useRouter();
  const [flagged, setFlagged] = useState('');
  return (
    <AdminScreen title="Reward claims" subtitle="Bills customers submitted for points">
      <PagedList<AdminClaim>
        fetcher={getClaims}
        keyOf={c => c.txnRef}
        initialTab="ToReview"
        extra={{ flagged: flagged || undefined }}
        tabs={[
          { key: 'ToReview', label: 'To review' },
          { key: '', label: 'All' },
          { key: 'Pending', label: 'Pending' },
          { key: 'Approved', label: 'Approved' },
          { key: 'AutoApproved', label: 'Auto-approved' },
          { key: 'Corrected', label: 'Corrected' },
          { key: 'RolledBack', label: 'Rolled back' },
          { key: 'Rejected', label: 'Rejected' },
        ]}
        header={
          <Tabs
            tabs={[
              { key: '', label: 'All claims' },
              { key: 'true', label: 'Fraud-flagged only' },
            ]}
            value={flagged}
            onChange={setFlagged}
          />
        }
        searchPlaceholder="Reference, customer, phone or shop"
        emptyTitle="No claims here"
        emptyIcon="receipt-outline"
        renderItem={c => {
          const left = hoursLeft(c.actionDeadline);
          return (
            <ListCard
              leading={<Avatar name={c.customerName} />}
              title={`${c.customerName ?? 'Customer'} · ${rupees(c.billAmount)}`}
              subtitle={`${c.businessName ?? 'Shop'} · ${num(c.points)} pts`}
              meta={`${c.txnRef} · ${when(c.claimedAt)}${left > 0 && ['Pending', 'Approved', 'Corrected'].includes(c.status) ? ` · ${left}h left to act` : ''}`}
              right={<StatusPill status={c.status} />}
              onPress={() => router.push({ pathname: '/admin/loyalty/claims/[ref]', params: { ref: c.txnRef } })}
            />
          );
        }}
      />
    </AdminScreen>
  );
}
