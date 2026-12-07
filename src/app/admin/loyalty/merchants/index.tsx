/**
 * Merchants & dues — shops in the rewards programme, problems first; enrol an approved company.
 */
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';

import { AdminScreen, Avatar, HeaderButton, ListCard, num, PagedList, rupees, StatusPill, useSheet } from '@/components/admin/kit';
import { Banner } from '@/components/loyalty/ui';
import { type MerchantListItem, enrollMerchant, getMerchants } from '@/services/adminPortal';

type Extra = Awaited<ReturnType<typeof getMerchants>>;

export default function MerchantsScreen() {
  const router = useRouter();
  const sheet = useSheet();
  const [reloadKey, setReloadKey] = useState(0);
  const meta = useRef<Pick<Extra, 'enrollable' | 'defaults'> | null>(null);
  const [canEnrol, setCanEnrol] = useState(false);

  const enrol = () => {
    const m = meta.current;
    if (!m?.enrollable?.length) return;
    sheet.open({
      title: 'Enrol a company',
      fields: [
        {
          key: 'businessId',
          label: 'Company',
          type: 'select',
          required: true,
          options: m.enrollable.map(b => ({ label: b.city ? `${b.businessName} · ${b.city}` : b.businessName, value: String(b.businessId) })),
        },
        { key: 'amountLimit', label: 'Dues limit (₹)', type: 'decimal', hint: 'Rewards pause when the shop owes this much.' },
        { key: 'cycle', label: 'Settlement cycle (days)', type: 'number', hint: 'Rewards pause if dues are older than this.' },
      ],
      initial: { amountLimit: String(m.defaults?.amountLimit ?? ''), cycle: String(m.defaults?.settlementCycleDays ?? '') },
      submitLabel: 'Enrol',
      onSubmit: v =>
        enrollMerchant(Number(v.businessId), v.amountLimit ? Number(v.amountLimit) : undefined, v.cycle ? Number(v.cycle) : undefined),
      onDone: () => setReloadKey(x => x + 1),
    });
  };

  return (
    <AdminScreen
      title="Merchants & dues"
      subtitle="Shops where customers earn points"
      right={canEnrol ? <HeaderButton icon="add" label="Enrol a company" onPress={enrol} /> : undefined}>
      <PagedList<MerchantListItem>
        reloadKey={reloadKey}
        fetcher={async q => {
          const d = await getMerchants(q);
          meta.current = { enrollable: d.enrollable ?? [], defaults: d.defaults };
          setCanEnrol(!!d.enrollable?.length);
          const items = d.merchants ?? [];
          return { items, total: items.length, page: 1, totalPages: 1 };
        }}
        keyOf={m => m.account.businessId}
        tabs={[
          { key: '', label: 'All' },
          { key: 'Active', label: 'Active' },
          { key: 'Inactive', label: 'Paused' },
          { key: 'Suspended', label: 'Suspended' },
        ]}
        searchPlaceholder="Shop name or city"
        emptyTitle="No shops enrolled"
        emptyIcon="storefront-outline"
        header={
          canEnrol ? (
            <Banner icon="add-circle-outline" tone="primary" text={`${num(meta.current?.enrollable.length)} approved companies can be enrolled. Tap + to add one.`} />
          ) : undefined
        }
        renderItem={m => {
          const a = m.account;
          const used = a.amountLimit > 0 ? Math.min(1, a.outstandingAmount / a.amountLimit) : 0;
          return (
            <ListCard
              leading={<Avatar name={a.businessName} icon="storefront-outline" />}
              title={a.businessName}
              subtitle={`Owes ${rupees(a.outstandingAmount)} of ${rupees(a.amountLimit)} · ${Math.round(used * 100)}% used`}
              meta={[m.city, `${num(m.claims30)} claims in 30 days`, m.pendingReview ? `${num(m.pendingReview)} to review` : null].filter(Boolean).join(' · ')}
              right={<StatusPill status={a.isEnrolled ? a.loyaltyStatus : 'Unenrolled'} tone={a.isEnrolled ? undefined : 'muted'} />}
              onPress={() => router.push({ pathname: '/admin/loyalty/merchants/[id]', params: { id: String(a.businessId) } })}
            />
          );
        }}
      />
      {sheet.element}
    </AdminScreen>
  );
}
