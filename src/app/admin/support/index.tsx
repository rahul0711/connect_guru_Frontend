/**
 * Support tickets — customer and shop questions, newest activity first.
 */
import { useRouter } from 'expo-router';

import { AdminScreen, ago, Avatar, ListCard, num, PagedList, StatusPill, statusLabel } from '@/components/admin/kit';
import { type AdminTicket, getTicketsAdmin } from '@/services/adminPortal';

const PRIORITY_TONE = { High: 'danger', Normal: 'muted', Low: 'muted' } as const;

export default function SupportTicketsScreen() {
  const router = useRouter();
  return (
    <AdminScreen title="Support tickets" subtitle="Questions from customers and shops">
      <PagedList<AdminTicket>
        fetcher={getTicketsAdmin}
        keyOf={t => t.ticketRef}
        initialTab="Open"
        tabs={[
          { key: 'Open', label: 'Open' },
          { key: 'InProgress', label: 'In progress' },
          { key: 'Resolved', label: 'Resolved' },
          { key: 'Closed', label: 'Closed' },
          { key: '', label: 'All' },
        ]}
        searchPlaceholder="Reference, subject or name"
        emptyTitle="No tickets here"
        emptyIcon="help-buoy-outline"
        renderItem={t => (
          <ListCard
            leading={<Avatar name={t.userName ?? t.businessName} />}
            title={t.subject}
            subtitle={`${t.userName ?? t.businessName ?? 'User'} · ${statusLabel(t.category)}`}
            meta={`${t.ticketRef} · ${num(t.messageCount)} message${t.messageCount === 1 ? '' : 's'} · ${ago(t.updatedAt)}`}
            right={
              <>
                <StatusPill status={t.status} />
                {t.priority !== 'Normal' && <StatusPill status={t.priority} tone={PRIORITY_TONE[t.priority as keyof typeof PRIORITY_TONE]} />}
              </>
            }
            onPress={() => router.push({ pathname: '/admin/support/[ref]', params: { ref: t.ticketRef } })}
          />
        )}
      />
    </AdminScreen>
  );
}
