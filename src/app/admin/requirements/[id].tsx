/**
 * Requirement detail — the post, photos, responses and comments. Admin can open / close / cancel it
 * and remove comments.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  ActionRow,
  AdminGate,
  AdminScreen,
  ago,
  Avatar,
  confirmAction,
  day,
  KV,
  ListCard,
  num,
  rupees,
  Section,
  StatusPill,
  useAdminLoad,
} from '@/components/admin/kit';
import { Button, Card } from '@/components/loyalty/ui';
import { C } from '@/lib/brand';
import { resolveImageUrl } from '@/lib/image-url';
import { deleteComment, getRequirement, setRequirementStatus } from '@/services/adminPortal';

export default function RequirementScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const state = useAdminLoad(() => getRequirement(id), [id]);
  const r = state.data;
  const d = r?.demand;

  const setStatus = (status: 'Open' | 'Closed' | 'Cancelled') =>
    confirmAction(`Mark as ${status.toLowerCase()}?`, d?.title ?? '', status === 'Open' ? 'Reopen' : status, () => setRequirementStatus(d!.demandId, status), state.silent, status === 'Cancelled');

  return (
    <AdminScreen title="Requirement" subtitle={d ? `#${d.demandId}` : undefined} fallback="/admin/requirements" scroll onRefresh={state.refresh} refreshing={state.refreshing}>
      {!d ? (
        <AdminGate {...state} onRetry={state.reload} />
      ) : (
        <>
          <Card style={{ gap: 8 }}>
            <ActionRow>
              <StatusPill status={d.status} />
              {!!d.categoryName && <StatusPill status={d.categoryName} tone="muted" />}
              {!!d.budget && <StatusPill status={`Budget ${rupees(d.budget)}`} tone="primary" />}
            </ActionRow>
            <Text style={st.title}>{d.title}</Text>
            {!!d.description && <Text style={st.body}>{d.description}</Text>}
            <Text style={st.meta}>
              {num(d.viewCount)} views · {num(d.likeCount)} likes · posted {ago(d.createdAt)}
            </Text>
          </Card>

          <ActionRow>
            {d.status !== 'Open' && <Button compact label="Reopen" icon="refresh-outline" onPress={() => setStatus('Open')} />}
            {d.status !== 'Closed' && <Button compact label="Close" icon="checkmark-done-outline" variant="navy" onPress={() => setStatus('Closed')} />}
            {d.status !== 'Cancelled' && <Button compact label="Cancel" icon="close-circle-outline" variant="dangerSoft" onPress={() => setStatus('Cancelled')} />}
          </ActionRow>

          {!!r.images?.length && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 16 }} contentContainerStyle={{ gap: 10 }}>
              {r.images.map((src, i) => (
                <Image key={i} source={{ uri: resolveImageUrl(src) }} style={st.photo} />
              ))}
            </ScrollView>
          )}

          <Section title="Customer">
            <KV
              rows={[
                [
                  'Name',
                  <Pressable onPress={() => router.push({ pathname: '/admin/customers/[id]', params: { id: String(d.userId) } })}>
                    <Text style={st.link}>{d.userName ?? `User #${d.userId}`}</Text>
                  </Pressable>,
                ],
                ['Phone', r.customerPhone],
                ['Email', r.customerEmail],
                ['Location', [r.address, d.city, d.state, r.pincode].filter(Boolean).join(', ')],
                ['Posted', day(d.createdAt)],
              ]}
            />
          </Section>

          <Section title={`Responses · ${r.responses?.length ?? 0}`}>
            {r.responses?.length ? (
              <View style={{ gap: 10 }}>
                {r.responses.map(x => (
                  <ListCard
                    key={x.responseId}
                    leading={<Avatar name={x.businessName} size={40} />}
                    title={x.businessName ?? 'Company'}
                    subtitle={x.message}
                    meta={ago(x.createdAt)}
                    right={<StatusPill status={x.status} />}
                    onPress={x.businessId ? () => router.push({ pathname: '/admin/companies/[id]', params: { id: String(x.businessId) } }) : undefined}
                  />
                ))}
              </View>
            ) : (
              <Text style={st.meta}>No responses yet.</Text>
            )}
          </Section>

          <Section title={`Comments · ${r.comments?.length ?? 0}`}>
            {r.comments?.length ? (
              <View style={{ gap: 10 }}>
                {r.comments.map(c => (
                  <ListCard
                    key={c.commentId}
                    leading={<Avatar name={c.userName} size={36} />}
                    title={c.userName ?? 'User'}
                    subtitle={c.comment}
                    meta={ago(c.createdAt)}
                    right={
                      <Pressable
                        hitSlop={8}
                        accessibilityLabel="Remove comment"
                        onPress={() => confirmAction('Remove this comment?', 'It will be hidden from the app.', 'Remove', () => deleteComment(c.commentId), state.silent, true)}>
                        <Ionicons name="trash-outline" size={20} color={C.danger} />
                      </Pressable>
                    }
                  />
                ))}
              </View>
            ) : (
              <Text style={st.meta}>No comments.</Text>
            )}
          </Section>
        </>
      )}
    </AdminScreen>
  );
}

const st = StyleSheet.create({
  title: { fontSize: 19, fontWeight: '800', color: C.fg, letterSpacing: -0.3 },
  body: { fontSize: 14.5, color: C.fg, lineHeight: 21 },
  meta: { fontSize: 12.5, color: C.mutedFg },
  photo: { width: 140, height: 100, borderRadius: 14, backgroundColor: C.muted },
  link: { fontSize: 13.5, fontWeight: '700', color: C.primary },
});
