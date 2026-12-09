import { useState } from 'react';
/**
 * Reward detail — picture, stock and codes; edit, live / hide, add voucher codes, delete.
 */
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Image, StyleSheet, Text, View } from 'react-native';

import {
  ActionRow,
  AdminGate,
  AdminScreen,
  confirmAction,
  day,
  Grid,
  KV,
  num,
  rupees,
  runAction,
  Section,
  Stat,
  StatusPill,
  useAdminLoad,
  useSheet,
} from '@/components/admin/kit';
import { fulfilLabel, rewardFields, rewardFormData, rewardInitial } from '@/components/admin/rewardForm';
import { Banner, Button, Card } from '@/components/loyalty/ui';
import { C } from '@/lib/brand';
import { resolveImageUrl } from '@/lib/image-url';
import { addRewardCodes, deleteReward, getRewardAdmin, getRewardsAdmin, saveReward, setRewardActive } from '@/services/adminPortal';

export default function RewardDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const state = useAdminLoad(async () => {
    const [detail, lists] = await Promise.all([getRewardAdmin(id), getRewardsAdmin({})]);
    return { ...detail, meta: { categories: lists.categories ?? [], businesses: lists.businesses ?? [], fulfilmentTypes: lists.fulfilmentTypes ?? [] } };
  }, [id]);
  const sheet = useSheet();
  const r = state.data?.item;
  const codes = state.data?.codes;
  const [imgFailed, setImgFailed] = useState(false);
  const img = imgFailed ? undefined : resolveImageUrl(r?.imageUrl);
  const isVoucher = r?.fulfilmentType === 'VoucherCode';

  return (
    <AdminScreen title={r?.title ?? 'Reward'} subtitle={r?.categoryName} fallback="/admin/loyalty/rewards" scroll onRefresh={state.refresh} refreshing={state.refreshing}>
      {!r || !state.data ? (
        <AdminGate {...state} onRetry={state.reload} />
      ) : (
        <>
          <Card style={{ padding: 0, overflow: 'hidden' }}>
            {img ? <Image source={{ uri: img }} style={st.img} resizeMode="cover" onError={() => setImgFailed(true)} /> : <View style={[st.img, st.noImg]}><Text style={st.muted}>No picture</Text></View>}
            <View style={{ padding: 16, gap: 6 }}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <StatusPill status={r.isActive ? 'Live' : 'Hidden'} tone={r.isActive ? 'success' : 'muted'} />
                <StatusPill status={fulfilLabel(r.fulfilmentType)} tone="navy" />
              </View>
              <Text style={st.title}>{r.title}</Text>
              <Text style={st.cost}>
                {num(r.pointsCost)} points{r.mrpAmount ? `  ·  worth ${rupees(r.mrpAmount)}` : ''}
              </Text>
              {!!r.description && <Text style={st.desc}>{r.description}</Text>}
            </View>
          </Card>

          {isVoucher && (codes?.available ?? 0) === 0 && (
            <Banner tone="danger" icon="warning-outline" text="No voucher codes left. Customers see “out of stock” until you add codes." style={{ marginTop: 12 }} />
          )}

          <ActionRow>
            <Button
              compact
              icon="create-outline"
              label="Edit"
              onPress={() =>
                sheet.open({
                  title: 'Edit reward',
                  fields: rewardFields(state.data!.meta, true),
                  initial: rewardInitial(r),
                  onSubmit: v => saveReward(rewardFormData(v), r.rewardItemId),
                  onDone: state.silent,
                })
              }
            />
            <Button
              compact
              icon={r.isActive ? 'eye-off-outline' : 'eye-outline'}
              variant={r.isActive ? 'outline' : 'success'}
              label={r.isActive ? 'Hide' : 'Make live'}
              onPress={() => runAction(() => setRewardActive(r.rewardItemId, !r.isActive), state.silent)}
            />
            {isVoucher && (
              <Button
                compact
                icon="add-circle-outline"
                label="Add codes"
                onPress={() =>
                  sheet.open({
                    title: 'Add voucher codes',
                    fields: [
                      { key: 'codes', label: 'Codes', type: 'multiline', required: true, placeholder: 'One code per line', hint: 'Duplicates are skipped.' },
                      { key: 'expiresAt', label: 'Codes expire on', type: 'date' },
                    ],
                    submitLabel: 'Add codes',
                    onSubmit: v => addRewardCodes(r.rewardItemId, String(v.codes).trim(), v.expiresAt || undefined),
                    onDone: state.silent,
                  })
                }
              />
            )}
            <Button
              compact
              icon="trash-outline"
              variant="dangerSoft"
              label="Delete"
              onPress={() =>
                confirmAction(
                  'Delete this reward?',
                  'Rewards a customer has already taken can’t be deleted. Hide them instead.',
                  'Delete',
                  () => deleteReward(r.rewardItemId),
                  () => router.back(),
                  true,
                )
              }
            />
          </ActionRow>

          <Section title="Stock">
            <Grid>
              <Stat icon="people-outline" label="Taken" value={num(r.redeemedCount)} />
              <Stat
                icon="cube-outline"
                tone="navy"
                label="Left"
                value={isVoucher ? num(r.codesAvailable ?? codes?.available) : r.remaining != null ? num(r.remaining) : 'Unlimited'}
                hint={r.stockQuantity != null ? `of ${num(r.stockQuantity)}` : undefined}
              />
            </Grid>
          </Section>

          {isVoucher && codes && (
            <Section title="Voucher codes">
              <Grid>
                <Stat tone="success" label="Available" value={num(codes.available)} />
                <Stat tone="primary" label="Given out" value={num(codes.assigned)} />
                <Stat tone="muted" label="Expired" value={num(codes.expired)} />
                <Stat tone="danger" label="Void" value={num(codes.void)} />
              </Grid>
            </Section>
          )}

          <Section title="Details">
            <KV
              rows={[
                ['Category', r.categoryName],
                ['Partner shop', r.partnerName],
                ['Limit per customer', r.perUserLimit != null ? num(r.perUserLimit) : 'No limit'],
                ['Available', r.validFrom || r.validTo ? `${r.validFrom ? day(r.validFrom) : 'Now'} – ${r.validTo ? day(r.validTo) : 'no end'}` : 'Always'],
                ['Display order', r.displayOrder != null ? String(r.displayOrder) : null],
              ]}
            />
          </Section>

          {!!r.terms && (
            <Section title="Terms">
              <Card>
                <Text style={st.desc}>{r.terms}</Text>
              </Card>
            </Section>
          )}
        </>
      )}
      {sheet.element}
    </AdminScreen>
  );
}

const st = StyleSheet.create({
  img: { width: '100%', height: 190, backgroundColor: C.muted },
  noImg: { alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, fontWeight: '800', color: C.fg, letterSpacing: -0.3 },
  cost: { fontSize: 15, fontWeight: '700', color: C.primaryDark },
  desc: { fontSize: 14, color: C.fg, lineHeight: 21 },
  muted: { fontSize: 13, color: C.mutedFg },
});
