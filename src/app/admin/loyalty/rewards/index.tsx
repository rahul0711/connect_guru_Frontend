/**
 * Rewards marketplace — what customers can spend points on; categories; add a reward.
 */
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { AdminScreen, Avatar, confirmAction, HeaderButton, ListCard, num, PagedList, rupees, Section, StatusPill, useSheet } from '@/components/admin/kit';
import { fulfilLabel, type RewardMeta, rewardFields, rewardFormData, rewardInitial } from '@/components/admin/rewardForm';
import { C } from '@/lib/brand';
import { resolveImageUrl } from '@/lib/image-url';
import { type RewardCategory, type RewardItem, deleteRewardCategory, getRewardsAdmin, saveReward, saveRewardCategory } from '@/services/adminPortal';

export default function RewardsAdminScreen() {
  const router = useRouter();
  const sheet = useSheet();
  const [reloadKey, setReloadKey] = useState(0);
  const reload = () => setReloadKey(x => x + 1);
  const meta = useRef<RewardMeta | null>(null);
  const [cats, setCats] = useState<RewardCategory[] | null>(null);

  const addReward = () => {
    const m = meta.current;
    if (!m) return;
    if (!m.categories.length) return Alert.alert('Add a category first', 'Every reward belongs to a category.');
    sheet.open({
      title: 'New reward',
      fields: rewardFields(m, false),
      initial: rewardInitial(),
      submitLabel: 'Add reward',
      onSubmit: v => saveReward(rewardFormData(v)),
      onDone: reload,
    });
  };

  const categoryForm = (c?: RewardCategory) =>
    sheet.open({
      title: c ? 'Edit category' : 'New category',
      fields: [
        { key: 'name', label: 'Name', type: 'text', required: true, placeholder: 'e.g. Gift Vouchers' },
        { key: 'displayOrder', label: 'Display order', type: 'number' },
        { key: 'isActive', label: 'Shown in the app', type: 'switch' },
      ],
      initial: c ? { name: c.name, displayOrder: c.displayOrder != null ? String(c.displayOrder) : '', isActive: c.isActive } : { isActive: true },
      onSubmit: v =>
        saveRewardCategory({ name: String(v.name).trim(), displayOrder: v.displayOrder ? Number(v.displayOrder) : undefined, isActive: !!v.isActive }, c?.rewardCategoryId),
      onDone: reload,
    });

  const categoryMenu = (c: RewardCategory) =>
    Alert.alert(c.name, c.isActive ? 'Shown in the app' : 'Hidden', [
      { text: 'Edit', onPress: () => categoryForm(c) },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => confirmAction('Delete category?', `“${c.name}” can only be deleted when no rewards use it.`, 'Delete', () => deleteRewardCategory(c.rewardCategoryId), reload, true),
      },
      { text: 'Close', style: 'cancel' },
    ]);

  return (
    <AdminScreen
      title="Rewards marketplace"
      subtitle="What customers spend points on"
      right={cats ? <HeaderButton icon="add" label="Add reward" onPress={addReward} /> : undefined}>
      <PagedList<RewardItem>
        reloadKey={reloadKey}
        fetcher={async q => {
          const d = await getRewardsAdmin(q);
          meta.current = { categories: d.categories ?? [], businesses: d.businesses ?? [], fulfilmentTypes: d.fulfilmentTypes ?? [] };
          setCats(d.categories ?? []);
          const items = d.items ?? [];
          return { items, total: items.length, page: 1, totalPages: 1 };
        }}
        keyOf={r => r.rewardItemId}
        tabParam="categoryId"
        tabs={cats && cats.length ? [{ key: '', label: 'All' }, ...cats.map(c => ({ key: String(c.rewardCategoryId), label: c.name }))] : undefined}
        searchPlaceholder="Search rewards"
        emptyTitle="No rewards yet"
        emptyIcon="gift-outline"
        header={
          cats ? (
            <Section title="Categories" action={{ label: 'Add', onPress: () => categoryForm() }} style={{ marginTop: 4 }}>
              <View style={st.chips}>
                {cats.map(c => (
                  <Pressable key={c.rewardCategoryId} onPress={() => categoryMenu(c)} style={[st.chip, !c.isActive && { opacity: 0.55 }]}>
                    <Text style={st.chipText}>{c.name}</Text>
                  </Pressable>
                ))}
                {!cats.length && <Text style={st.muted}>No categories yet.</Text>}
              </View>
            </Section>
          ) : undefined
        }
        renderItem={r => {
          const lowCodes = r.fulfilmentType === 'VoucherCode' && (r.codesAvailable ?? 0) === 0;
          return (
            <ListCard
              leading={<Avatar name={r.title} image={resolveImageUrl(r.imageUrl)} icon="gift-outline" size={52} />}
              title={r.title}
              subtitle={`${num(r.pointsCost)} pts${r.mrpAmount ? ` · worth ${rupees(r.mrpAmount)}` : ''} · ${fulfilLabel(r.fulfilmentType)}`}
              meta={[
                r.categoryName,
                r.fulfilmentType === 'VoucherCode' ? `${num(r.codesAvailable)} codes left` : r.remaining != null ? `${num(r.remaining)} left` : 'Unlimited',
                `${num(r.redeemedCount)} taken`,
              ]
                .filter(Boolean)
                .join(' · ')}
              right={
                <>
                  <StatusPill status={r.isActive ? 'Live' : 'Hidden'} tone={r.isActive ? 'success' : 'muted'} />
                  {lowCodes && <StatusPill status="No codes" tone="danger" />}
                </>
              }
              onPress={() => router.push({ pathname: '/admin/loyalty/rewards/[id]', params: { id: String(r.rewardItemId) } })}
            />
          );
        }}
      />
      {sheet.element}
    </AdminScreen>
  );
}

const st = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, height: 34, borderRadius: 17, backgroundColor: C.card, borderWidth: 1, borderColor: C.border, justifyContent: 'center' },
  chipText: { fontSize: 13.5, fontWeight: '700', color: C.fg },
  muted: { fontSize: 13, color: C.mutedFg },
});
