/**
 * Responses — company replies to customer requirements.
 */
import { useRouter } from 'expo-router';

import { AdminScreen, ago, Avatar, ListCard, PagedList, StatusPill } from '@/components/admin/kit';
import { getResponses, type ResponseRow } from '@/services/adminPortal';

export default function ResponsesScreen() {
  const router = useRouter();
  return (
    <AdminScreen title="Responses" subtitle="Company replies to requirements">
      <PagedList<ResponseRow>
        fetcher={getResponses}
        keyOf={r => r.responseId}
        autoTabs
        searchPlaceholder="Company, customer or requirement"
        emptyTitle="No responses yet"
        emptyIcon="chatbox-ellipses-outline"
        renderItem={r => (
          <ListCard
            leading={<Avatar name={r.businessName} />}
            title={`${r.businessName ?? 'Company'} → ${r.customerName ?? 'Customer'}`}
            subtitle={r.message}
            meta={`${r.demandTitle ?? `Requirement #${r.demandId}`} · ${ago(r.createdAt)}`}
            right={<StatusPill status={r.status} />}
            onPress={() => router.push({ pathname: '/admin/requirements/[id]', params: { id: String(r.demandId) } })}
          />
        )}
      />
    </AdminScreen>
  );
}
