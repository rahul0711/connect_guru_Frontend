/**
 * Global search across customers, companies and requirements.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, TextInput, View } from 'react-native';

import { AdminGate, AdminScreen, Avatar, k, ListCard, Section, StatusPill } from '@/components/admin/kit';
import { EmptyState } from '@/components/loyalty/ui';
import { getApiErrorMessage, isNotFound } from '@/lib/api-error';
import { C } from '@/lib/brand';
import { resolveImageUrl } from '@/lib/image-url';
import { globalSearch } from '@/services/adminPortal';

type Result = Awaited<ReturnType<typeof globalSearch>>;

export default function AdminSearchScreen() {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [res, setRes] = useState<Result>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notReady, setNotReady] = useState(false);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setRes(undefined);
      return;
    }
    let live = true;
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const d = await globalSearch(term);
        if (live) {
          setRes(d);
          setError(null);
        }
      } catch (err) {
        if (!live) return;
        if (isNotFound(err)) setNotReady(true);
        else setError(getApiErrorMessage(err));
      } finally {
        if (live) setLoading(false);
      }
    }, 350);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q]);

  const empty = res && !res.users.length && !res.businesses.length && !res.demands.length;

  return (
    <AdminScreen title="Search">
      <View style={{ paddingHorizontal: 16 }}>
        <View style={k.search}>
          <Ionicons name="search" size={18} color={C.mutedFg} />
          <TextInput
            value={q}
            onChangeText={setQ}
            autoFocus
            placeholder="Name, phone, email, company, requirement"
            placeholderTextColor={C.mutedFg}
            style={k.searchInput}
            returnKeyType="search"
            autoCorrect={false}
          />
          {loading && <ActivityIndicator color={C.primary} size="small" />}
        </View>
      </View>
      {notReady ? (
        <AdminGate loading={false} notReady error={null} onRetry={() => setNotReady(false)} />
      ) : (
        <ScrollView contentContainerStyle={[k.scroll, { paddingBottom: 40 }]} keyboardShouldPersistTaps="handled">
          {!!error && <Text style={[k.footer, { color: C.danger }]}>{error}</Text>}
          {!res && !loading && <EmptyState icon="search-outline" title="Search everything" text="Type at least 2 letters." />}
          {empty && <EmptyState icon="search-outline" title="No matches" text={`Nothing matches "${q.trim()}".`} />}
          {!!res?.users.length && (
            <Section title={`Customers · ${res.users.length}`}>
              <View style={{ gap: 10 }}>
                {res.users.map(u => (
                  <ListCard
                    key={u.userId}
                    leading={<Avatar name={u.fullName} />}
                    title={u.fullName}
                    subtitle={[u.phoneNumber, u.email].filter(Boolean).join(' · ')}
                    right={<StatusPill status={u.role} tone="muted" />}
                    onPress={() => router.push({ pathname: '/admin/customers/[id]', params: { id: String(u.userId) } })}
                  />
                ))}
              </View>
            </Section>
          )}
          {!!res?.businesses.length && (
            <Section title={`Companies · ${res.businesses.length}`}>
              <View style={{ gap: 10 }}>
                {res.businesses.map(b => (
                  <ListCard
                    key={b.businessId}
                    leading={<Avatar name={b.businessName} image={resolveImageUrl(b.coverImage)} />}
                    title={b.businessName}
                    subtitle={[b.ownerName, b.city].filter(Boolean).join(' · ')}
                    right={<StatusPill status={b.status} />}
                    onPress={() => router.push({ pathname: '/admin/companies/[id]', params: { id: String(b.businessId) } })}
                  />
                ))}
              </View>
            </Section>
          )}
          {!!res?.demands.length && (
            <Section title={`Requirements · ${res.demands.length}`}>
              <View style={{ gap: 10 }}>
                {res.demands.map(d => (
                  <ListCard
                    key={d.demandId}
                    leading={<Avatar icon="document-text-outline" />}
                    title={d.title}
                    subtitle={[d.userName, d.categoryName, d.city].filter(Boolean).join(' · ')}
                    right={<StatusPill status={d.status} />}
                    onPress={() => router.push({ pathname: '/admin/requirements/[id]', params: { id: String(d.demandId) } })}
                  />
                ))}
              </View>
            </Section>
          )}
        </ScrollView>
      )}
    </AdminScreen>
  );
}
