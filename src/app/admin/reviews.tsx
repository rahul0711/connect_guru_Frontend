/**
 * Reviews — star rating breakdown and every review, with delete.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, Text } from 'react-native';

import { AdminScreen, ago, Avatar, confirmAction, ListCard, PagedList, ShareBars, Tabs } from '@/components/admin/kit';
import { Card } from '@/components/loyalty/ui';
import { C } from '@/lib/brand';
import { deleteReview, getReviews, type ReviewRow } from '@/services/adminPortal';

export default function ReviewsScreen() {
  const [rating, setRating] = useState('');
  const [breakdown, setBreakdown] = useState<Record<string, number>>();
  const [reloadKey, setReloadKey] = useState(0);

  return (
    <AdminScreen title="Reviews" subtitle="What customers say about companies">
      <PagedList<ReviewRow>
        fetcher={async q => {
          const r = await getReviews(q);
          if (r.ratingBreakdown) setBreakdown(r.ratingBreakdown);
          return r;
        }}
        keyOf={r => r.reviewId}
        extra={{ rating: rating || undefined }}
        reloadKey={reloadKey}
        searchPlaceholder="Company, customer or text"
        header={
          <>
            {breakdown && (
              <Card>
                <ShareBars
                  data={['5', '4', '3', '2', '1'].map(s => ({
                    label: `${s} ★`,
                    value: breakdown[s] ?? 0,
                    color: Number(s) >= 4 ? C.success : Number(s) === 3 ? C.warning : C.danger,
                  }))}
                />
              </Card>
            )}
            <Tabs
              tabs={[{ key: '', label: 'All ratings' }, ...['5', '4', '3', '2', '1'].map(s => ({ key: s, label: `${s} ★` }))]}
              value={rating}
              onChange={setRating}
            />
          </>
        }
        emptyTitle="No reviews yet"
        emptyIcon="star-outline"
        renderItem={r => (
          <ListCard
            leading={<Avatar name={r.userName} />}
            title={r.businessName ?? 'Company'}
            subtitle={r.comment || 'No comment'}
            meta={`${r.userName ?? 'Customer'} · ${ago(r.createdAt)}`}
            right={
              <>
                <Text style={{ color: C.warning, fontWeight: '800', fontSize: 13 }}>
                  {'★'.repeat(Math.round(r.rating))}
                  <Text style={{ color: C.border }}>{'★'.repeat(5 - Math.round(r.rating))}</Text>
                </Text>
                <Pressable
                  hitSlop={8}
                  accessibilityLabel="Delete review"
                  onPress={() =>
                    confirmAction('Delete this review?', "The company's rating is recalculated.", 'Delete', () => deleteReview(r.reviewId), () => setReloadKey(x => x + 1), true)
                  }>
                  <Ionicons name="trash-outline" size={19} color={C.danger} />
                </Pressable>
              </>
            }
          />
        )}
      />
    </AdminScreen>
  );
}
