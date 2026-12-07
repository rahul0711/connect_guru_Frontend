/**
 * Companies — every business, with status tabs, plan filter and search.
 */
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { AdminScreen, Avatar, day, ListCard, num, PagedList, StatusPill, Tabs } from '@/components/admin/kit';
import { resolveImageUrl } from '@/lib/image-url';
import { type BusinessRow, getCompanies } from '@/services/adminPortal';

export default function CompaniesScreen() {
  const router = useRouter();
  const [plan, setPlan] = useState('');
  return (
    <AdminScreen title="Companies" subtitle="Businesses, shops and vendors">
      <PagedList<BusinessRow>
        fetcher={getCompanies}
        keyOf={b => b.businessId}
        extra={{ plan: plan || undefined }}
        tabs={[
          { key: '', label: 'All' },
          { key: 'Pending', label: 'Pending' },
          { key: 'Approved', label: 'Approved' },
          { key: 'Rejected', label: 'Rejected' },
          { key: 'Suspended', label: 'Suspended' },
        ]}
        header={
          <Tabs
            tabs={[
              { key: '', label: 'Any plan' },
              { key: 'pro', label: 'Paid plan' },
              { key: 'free', label: 'Free plan' },
            ]}
            value={plan}
            onChange={setPlan}
          />
        }
        pageSize={24}
        searchPlaceholder="Name, owner, phone or city"
        emptyTitle="No companies"
        emptyIcon="business-outline"
        renderItem={b => (
          <ListCard
            leading={<Avatar name={b.businessName} image={resolveImageUrl(b.coverImage)} />}
            title={b.businessName}
            subtitle={[b.ownerName, b.city, b.categories].filter(Boolean).join(' · ')}
            meta={`★ ${b.rating ? b.rating.toFixed(1) : '—'} · ${num(b.responseCount)} responses · ${num(b.inquiryCount)} inquiries · ${day(b.createdAt)}`}
            right={
              <>
                <StatusPill status={b.status} />
                {b.isPro && <StatusPill status={b.planName ?? 'Pro'} tone="navy" />}
              </>
            }
            onPress={() => router.push({ pathname: '/admin/companies/[id]', params: { id: String(b.businessId) } })}
          />
        )}
      />
    </AdminScreen>
  );
}
