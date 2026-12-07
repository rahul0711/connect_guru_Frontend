/**
 * Live activity — everything happening on the platform, newest first, filterable by kind.
 */
import type Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AdminGate, AdminScreen, ago, Avatar, k, ListCard, Tabs } from '@/components/admin/kit';
import { getApiErrorMessage, isNotFound } from '@/lib/api-error';
import { C } from '@/lib/brand';
import { type ActivityItem, getActivity } from '@/services/adminPortal';

type IconName = keyof typeof Ionicons.glyphMap;
const KIND: Record<string, { label: string; icon: IconName; verb: string }> = {
  signup: { label: 'Sign-ups', icon: 'person-add-outline', verb: 'joined ConnectGuru' },
  business: { label: 'Companies', icon: 'business-outline', verb: 'registered a company' },
  demand: { label: 'Requirements', icon: 'document-text-outline', verb: 'posted a requirement' },
  response: { label: 'Responses', icon: 'chatbox-ellipses-outline', verb: 'replied to a requirement' },
  review: { label: 'Reviews', icon: 'star-outline', verb: 'wrote a review' },
  inquiry: { label: 'Inquiries', icon: 'mail-outline', verb: 'sent an inquiry' },
  payment: { label: 'Payments', icon: 'cash-outline', verb: 'made a payment' },
  comment: { label: 'Comments', icon: 'chatbubble-outline', verb: 'commented' },
  follow: { label: 'Follows', icon: 'heart-outline', verb: 'followed a company' },
};

export default function ActivityScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [kind, setKind] = useState('');
  const [kinds, setKinds] = useState<string[]>(Object.keys(KIND));
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [more, setMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notReady, setNotReady] = useState(false);

  const load = useCallback(
    async (p: number, mode: 'initial' | 'refresh' | 'more') => {
      if (mode === 'initial') setLoading(true);
      if (mode === 'refresh') setRefreshing(true);
      if (mode === 'more') setMore(true);
      try {
        const d = await getActivity(kind || undefined, p);
        setItems(prev => (p === 1 ? d.items : [...prev, ...d.items]));
        setPage(p);
        setHasMore(d.hasMore);
        if (d.kinds?.length) setKinds(d.kinds);
        setError(null);
        setNotReady(false);
      } catch (err) {
        if (isNotFound(err)) setNotReady(true);
        else setError(getApiErrorMessage(err));
      } finally {
        setLoading(false);
        setRefreshing(false);
        setMore(false);
      }
    },
    [kind],
  );

  useEffect(() => {
    load(1, 'initial');
  }, [load]);

  const open = (a: ActivityItem) => {
    if (a.kind === 'demand' && a.refId) router.push({ pathname: '/admin/requirements/[id]', params: { id: String(a.refId) } });
    else if (a.businessId) router.push({ pathname: '/admin/companies/[id]', params: { id: String(a.businessId) } });
    else if (a.userId) router.push({ pathname: '/admin/customers/[id]', params: { id: String(a.userId) } });
  };

  return (
    <AdminScreen title="Live activity" subtitle="Everything happening on ConnectGuru">
      {(loading && !items.length) || (notReady && !items.length) || (error && !items.length) ? (
        <AdminGate loading={loading} notReady={notReady} error={error} onRetry={() => load(1, 'initial')} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(a, i) => `${a.kind}-${a.refId ?? i}-${a.at}`}
          contentContainerStyle={[k.list, { paddingBottom: insets.bottom + 24 }]}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          ListHeaderComponent={
            <View style={{ marginBottom: 12 }}>
              <Tabs
                tabs={[{ key: '', label: 'All' }, ...kinds.map(x => ({ key: x, label: KIND[x]?.label ?? x }))]}
                value={kind}
                onChange={setKind}
              />
            </View>
          }
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(1, 'refresh')} tintColor={C.primary} />}
          onEndReachedThreshold={0.4}
          onEndReached={() => hasMore && !more && load(page + 1, 'more')}
          ListFooterComponent={more ? <ActivityIndicator color={C.primary} style={{ margin: 16 }} /> : null}
          ListEmptyComponent={<Text style={[k.footer, { marginTop: 40 }]}>No activity yet.</Text>}
          renderItem={({ item }) => {
            const meta = KIND[item.kind] ?? { icon: 'ellipse-outline' as IconName, verb: item.kind };
            const who = item.userName ?? item.businessName ?? 'Someone';
            return (
              <ListCard
                leading={<Avatar icon={meta.icon} size={42} />}
                title={`${who} ${meta.verb}`}
                subtitle={[item.refText, item.userName && item.businessName ? item.businessName : null].filter(Boolean).join(' · ') || null}
                meta={ago(item.at)}
                onPress={item.refId || item.businessId || item.userId ? () => open(item) : undefined}
              />
            );
          }}
        />
      )}
    </AdminScreen>
  );
}
