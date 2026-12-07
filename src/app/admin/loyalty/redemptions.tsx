/**
 * Redemptions — rewards customers have taken; fulfil Physical/Digital ones or cancel and refund.
 */
import { useState } from 'react';
import { Text, View } from 'react-native';

import {
  AdminScreen,
  Avatar,
  confirmAction,
  ListCard,
  num,
  PagedList,
  StatusPill,
  statusLabel,
  useSheet,
  when,
} from '@/components/admin/kit';
import { Button } from '@/components/loyalty/ui';
import { C } from '@/lib/brand';
import { resolveImageUrl } from '@/lib/image-url';
import { type AdminRedemption, cancelRedemptionAdmin, fulfilRedemption, getRedemptionsAdmin } from '@/services/adminPortal';

export default function RedemptionsScreen() {
  const sheet = useSheet();
  const [reloadKey, setReloadKey] = useState(0);
  const reload = () => setReloadKey(x => x + 1);

  return (
    <AdminScreen title="Redemptions" subtitle="Rewards customers have taken">
      <PagedList<AdminRedemption>
        fetcher={getRedemptionsAdmin}
        reloadKey={reloadKey}
        keyOf={r => r.redemptionRef}
        initialTab="Confirmed"
        tabs={[
          { key: 'Confirmed', label: 'To fulfil' },
          { key: '', label: 'All' },
          { key: 'Fulfilled', label: 'Fulfilled' },
          { key: 'Cancelled', label: 'Cancelled' },
          { key: 'Refunded', label: 'Refunded' },
        ]}
        searchPlaceholder="Reference, customer or reward"
        emptyTitle="Nothing to fulfil"
        emptyIcon="ticket-outline"
        renderItem={r => {
          const address = [r.deliveryName, r.deliveryPhone, r.deliveryAddress].filter(Boolean).join(' · ');
          const open = r.status === 'Confirmed';
          return (
            <ListCard
              leading={<Avatar name={r.rewardTitle} image={resolveImageUrl(r.rewardImageUrl)} icon="gift-outline" />}
              title={r.quantity > 1 ? `${r.rewardTitle} × ${r.quantity}` : r.rewardTitle}
              subtitle={`${r.customerName ?? `User #${r.userId}`}${r.customerPhone ? ` · ${r.customerPhone}` : ''} · ${num(r.pointsSpent)} pts`}
              meta={`${r.redemptionRef} · ${statusLabel(r.fulfilmentType)} · ${when(r.createdAt)}`}
              right={<StatusPill status={r.status} />}>
              {!!address && <Text style={{ fontSize: 13, color: C.fg, marginTop: 10, lineHeight: 19 }}>Deliver to: {address}</Text>}
              {!!r.cancelReason && <Text style={{ fontSize: 12.5, color: C.danger, marginTop: 8 }}>Cancelled: {r.cancelReason}</Text>}
              {open && (
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
                  <Button
                    compact
                    variant="success"
                    icon="checkmark-done-outline"
                    label="Mark sent"
                    style={{ flex: 1 }}
                    onPress={() => confirmAction('Mark as sent?', `${r.rewardTitle} for ${r.customerName ?? 'the customer'}. They will be notified.`, 'Mark sent', () => fulfilRedemption(r.redemptionRef), reload)}
                  />
                  <Button
                    compact
                    variant="dangerSoft"
                    icon="arrow-undo-outline"
                    label="Cancel & refund"
                    style={{ flex: 1 }}
                    onPress={() =>
                      sheet.open({
                        title: 'Cancel and refund points',
                        fields: [{ key: 'reason', label: 'Reason (optional)', type: 'text', placeholder: 'e.g. Out of stock' }],
                        submitLabel: 'Cancel & refund',
                        destructive: true,
                        onSubmit: v => cancelRedemptionAdmin(r.redemptionRef, v.reason?.trim() || undefined),
                        onDone: reload,
                      })
                    }
                  />
                </View>
              )}
            </ListCard>
          );
        }}
      />
      {sheet.element}
    </AdminScreen>
  );
}
