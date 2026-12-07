/**
 * Company profile — details, counts, approve / reject / suspend, and the rewards card
 * (enrol in the rewards programme, or open the merchant account).
 */
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  ActionRow,
  AdminGate,
  AdminScreen,
  Avatar,
  confirmAction,
  day,
  Grid,
  KV,
  num,
  rupees,
  Section,
  Stat,
  StatusPill,
  useAdminLoad,
  useSheet,
  when,
} from '@/components/admin/kit';
import { Button, Card } from '@/components/loyalty/ui';
import { C } from '@/lib/brand';
import { resolveImageUrl } from '@/lib/image-url';
import { approveCompany, enrollMerchant, getCompany, rejectCompany, suspendCompany } from '@/services/adminPortal';

export default function CompanyScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const state = useAdminLoad(() => getCompany(id), [id]);
  const sheet = useSheet();
  const row = state.data?.detail.row;
  const biz = state.data?.detail.business;
  const loyalty = state.data?.loyalty;
  const images = state.data?.detail.images ?? [];

  return (
    <AdminScreen
      title={row?.businessName ?? 'Company'}
      subtitle={row ? `Owner: ${row.ownerName ?? '—'}` : undefined}
      fallback="/admin/companies"
      scroll
      onRefresh={state.refresh}
      refreshing={state.refreshing}>
      {!row ? (
        <AdminGate {...state} onRetry={state.reload} />
      ) : (
        <>
          <Card style={st.head}>
            <Avatar name={row.businessName} image={resolveImageUrl(row.coverImage)} size={60} />
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={st.cats} numberOfLines={2}>
                {row.categories || 'No category'}
              </Text>
              <ActionRow>
                <StatusPill status={row.status} />
                <StatusPill status={row.isPro ? (row.planName ?? 'Pro') : 'Free plan'} tone={row.isPro ? 'navy' : 'muted'} />
              </ActionRow>
            </View>
          </Card>

          <ActionRow>
            {row.status !== 'Approved' && (
              <Button
                compact
                label="Approve"
                icon="checkmark-circle-outline"
                variant="success"
                onPress={() =>
                  confirmAction('Approve this company?', `${row.businessName} will appear in the app.`, 'Approve', () => approveCompany(row.businessId), state.silent)
                }
              />
            )}
            {row.status !== 'Rejected' && (
              <Button
                compact
                label="Reject"
                icon="close-circle-outline"
                variant="dangerSoft"
                onPress={() =>
                  sheet.open({
                    title: `Reject ${row.businessName}`,
                    fields: [{ key: 'reason', label: 'Reason', type: 'multiline', required: true, placeholder: 'e.g. Documents unclear', hint: 'The owner sees this reason.' }],
                    submitLabel: 'Reject company',
                    destructive: true,
                    onSubmit: v => rejectCompany(row.businessId, String(v.reason).slice(0, 500)),
                    onDone: state.silent,
                  })
                }
              />
            )}
            {row.status === 'Approved' && (
              <Button
                compact
                label="Suspend"
                icon="pause-circle-outline"
                variant="dangerSoft"
                onPress={() =>
                  confirmAction('Suspend this company?', 'It will be hidden from the app until approved again.', 'Suspend', () => suspendCompany(row.businessId), state.silent, true)
                }
              />
            )}
          </ActionRow>

          {!!images.length && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 16 }} contentContainerStyle={{ gap: 10 }}>
              {images.map((im, i) => (
                <Image key={i} source={{ uri: resolveImageUrl(im.imageUrl) }} style={st.photo} />
              ))}
            </ScrollView>
          )}

          <Section title="Performance">
            <Grid>
              <Stat icon="star-outline" label={`Rating · ${num(row.reviewCount)} reviews`} value={row.rating ? row.rating.toFixed(1) : '—'} />
              <Stat icon="eye-outline" tone="navy" label="Views" value={num(row.viewCount)} />
              <Stat icon="chatbox-ellipses-outline" tone="success" label="Responses sent" value={num(row.responseCount)} />
              <Stat icon="people-outline" tone="warning" label="Followers" value={num(row.followerCount)} />
            </Grid>
          </Section>

          <Section title="Details">
            <KV
              rows={[
                ['Phone', row.phoneNumber],
                ['WhatsApp', biz?.whatsAppNumber],
                ['Email', row.email],
                ['Address', [biz?.address, row.city, row.state].filter(Boolean).join(', ')],
                ['Website', biz?.website],
                ['Hours', biz?.openingTime && biz?.closingTime ? `${biz.openingTime} – ${biz.closingTime}` : null],
                ['Working days', biz?.workingDays],
                ['Plan', row.planName ? `${row.planName}${row.planPrice ? ` · ${rupees(row.planPrice)}` : ''}` : 'Free'],
                ['Registered', day(row.createdAt)],
                ['Approved', biz?.approvedAt ? when(biz.approvedAt) : null],
                ['Rejection reason', biz?.rejectionReason],
              ]}
            />
            {!!row.description && (
              <Card style={{ marginTop: 10 }}>
                <Text style={st.desc}>{row.description}</Text>
              </Card>
            )}
          </Section>

          <Section title="Rewards programme">
            {loyalty?.account?.isEnrolled ? (
              <Card style={{ gap: 12 }}>
                <View style={st.rewardsHead}>
                  <StatusPill status={loyalty.account.loyaltyStatus} />
                  <Text style={st.rewardsMeta}>{num(loyalty.pointsPer100Rupees)} pts per ₹100</Text>
                </View>
                <View style={st.dues}>
                  <View style={{ flex: 1 }}>
                    <Text style={st.duesLabel}>Dues now</Text>
                    <Text style={st.duesValue}>{rupees(loyalty.account.outstandingAmount)}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={st.duesLabel}>Limit</Text>
                    <Text style={st.duesValue}>{rupees(loyalty.account.amountLimit)}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={st.duesLabel}>To review</Text>
                    <Text style={st.duesValue}>{num(loyalty.pendingReview)}</Text>
                  </View>
                </View>
                <Button
                  compact
                  label="Open merchant account"
                  icon="storefront-outline"
                  variant="navy"
                  onPress={() => router.push({ pathname: '/admin/loyalty/merchants/[id]', params: { id: String(row.businessId) } })}
                />
              </Card>
            ) : (
              <Card style={{ gap: 10 }}>
                <Text style={st.desc}>
                  {row.status === 'Approved'
                    ? 'Not in the rewards programme. Enrol it so customers can earn points here.'
                    : 'Only approved companies can join the rewards programme.'}
                </Text>
                {row.status === 'Approved' && (
                  <Button
                    compact
                    label="Enrol in rewards"
                    icon="gift-outline"
                    variant="soft"
                    onPress={() =>
                      sheet.open({
                        title: `Enrol ${row.businessName}`,
                        fields: [
                          { key: 'limit', label: 'Dues limit (₹)', type: 'decimal', hint: 'Leave empty to use the default.' },
                          { key: 'cycle', label: 'Settlement cycle (days)', type: 'number', hint: 'Leave empty to use the default.' },
                        ],
                        submitLabel: 'Enrol',
                        onSubmit: v => enrollMerchant(row.businessId, v.limit ? Number(v.limit) : undefined, v.cycle ? Number(v.cycle) : undefined),
                        onDone: state.silent,
                      })
                    }
                  />
                )}
              </Card>
            )}
          </Section>
        </>
      )}
      {sheet.element}
    </AdminScreen>
  );
}

const st = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  cats: { fontSize: 13.5, color: C.mutedFg, fontWeight: '600' },
  photo: { width: 150, height: 100, borderRadius: 14, backgroundColor: C.muted },
  desc: { fontSize: 14, color: C.fg, lineHeight: 20 },
  rewardsHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rewardsMeta: { fontSize: 13, color: C.mutedFg, fontWeight: '600' },
  dues: { flexDirection: 'row', backgroundColor: C.bg, borderRadius: 14, padding: 12 },
  duesLabel: { fontSize: 12, color: C.mutedFg },
  duesValue: { fontSize: 16, fontWeight: '800', color: C.fg, marginTop: 2 },
});
