/**
 * Inquiries — messages customers sent to companies.
 */
import { useRouter } from 'expo-router';

import { AdminScreen, ago, Avatar, ListCard, PagedList, StatusPill } from '@/components/admin/kit';
import { getInquiries, type InquiryRow } from '@/services/adminPortal';

export default function InquiriesScreen() {
  const router = useRouter();
  return (
    <AdminScreen title="Inquiries" subtitle="Customer enquiries to companies">
      <PagedList<InquiryRow>
        fetcher={getInquiries}
        keyOf={r => r.inquiryId}
        autoTabs
        searchPlaceholder="Company, customer or phone"
        emptyTitle="No inquiries yet"
        emptyIcon="mail-outline"
        renderItem={r => (
          <ListCard
            leading={<Avatar name={r.userName} />}
            title={`${r.userName ?? 'Customer'} → ${r.businessName ?? 'Company'}`}
            subtitle={r.message}
            meta={[r.userPhone, ago(r.createdAt)].filter(Boolean).join(' · ')}
            right={<StatusPill status={r.status} />}
            onPress={() => router.push({ pathname: '/admin/companies/[id]', params: { id: String(r.businessId) } })}
          />
        )}
      />
    </AdminScreen>
  );
}
