/**
 * Requirements — customer posts, with status tabs, sort and search.
 */
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { AdminScreen, Avatar, day, ListCard, num, PagedList, rupees, StatusPill, Tabs } from '@/components/admin/kit';
import { resolveImageUrl } from '@/lib/image-url';
import { type DemandCard, getRequirements } from '@/services/adminPortal';

const SORTS = [
  { key: 'newest', label: 'Newest' },
  { key: 'responses', label: 'Most responses' },
  { key: 'popular', label: 'Popular' },
  { key: 'budget', label: 'Budget' },
  { key: 'oldest', label: 'Oldest' },
];

export default function RequirementsScreen() {
  const router = useRouter();
  const [sort, setSort] = useState('newest');
  return (
    <AdminScreen title="Requirements" subtitle="What customers are asking for">
      <PagedList<DemandCard>
        fetcher={getRequirements}
        keyOf={d => d.demandId}
        extra={{ sort }}
        tabs={[
          { key: '', label: 'All' },
          { key: 'Open', label: 'Open' },
          { key: 'Closed', label: 'Closed' },
          { key: 'Cancelled', label: 'Cancelled' },
        ]}
        header={<Tabs tabs={SORTS} value={sort} onChange={setSort} />}
        pageSize={24}
        searchPlaceholder="Title, description or customer"
        emptyTitle="No requirements"
        emptyIcon="document-text-outline"
        renderItem={d => (
          <ListCard
            leading={<Avatar icon="document-text-outline" image={resolveImageUrl(d.coverImage)} />}
            title={d.title}
            subtitle={[d.userName, d.categoryName, d.city].filter(Boolean).join(' · ')}
            meta={`${num(d.responseCount)} responses · ${num(d.commentCount)} comments · ${num(d.viewCount)} views · ${day(d.createdAt)}`}
            right={
              <>
                <StatusPill status={d.status} />
                {!!d.budget && <StatusPill status={rupees(d.budget)} tone="muted" />}
              </>
            }
            onPress={() => router.push({ pathname: '/admin/requirements/[id]', params: { id: String(d.demandId) } })}
          />
        )}
      />
    </AdminScreen>
  );
}
