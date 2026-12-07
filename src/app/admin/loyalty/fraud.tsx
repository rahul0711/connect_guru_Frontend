/**
 * Fraud monitor — automatic flags on claims; dismiss, confirm or re-open.
 */
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { AdminScreen, Avatar, ListCard, PagedList, runAction, StatusPill, statusLabel, when } from '@/components/admin/kit';
import { Button } from '@/components/loyalty/ui';
import { C } from '@/lib/brand';
import { type FraudFlag, getFraud, reviewFraud } from '@/services/adminPortal';

const SEVERITY_TONE = { High: 'danger', Medium: 'warning', Low: 'muted' } as const;

export default function FraudScreen() {
  const router = useRouter();
  const [reloadKey, setReloadKey] = useState(0);
  const reload = () => setReloadKey(x => x + 1);
  const review = (f: FraudFlag, status: 'Dismissed' | 'Confirmed' | 'Open') => runAction(() => reviewFraud(f.fraudFlagId, status), reload);

  return (
    <AdminScreen title="Fraud monitor" subtitle="Claims the system flagged">
      <PagedList<FraudFlag>
        fetcher={getFraud}
        reloadKey={reloadKey}
        keyOf={f => f.fraudFlagId}
        initialTab="Open"
        search={false}
        tabs={[
          { key: 'Open', label: 'Open' },
          { key: 'Confirmed', label: 'Confirmed' },
          { key: 'Dismissed', label: 'Dismissed' },
          { key: 'All', label: 'All' },
        ]}
        emptyTitle="No flags here"
        emptyIcon="shield-checkmark-outline"
        renderItem={f => (
          <ListCard
            leading={<Avatar icon="shield-outline" name={f.customerName} />}
            title={statusLabel(f.ruleCode)}
            subtitle={[f.customerName, f.businessName].filter(Boolean).join(' at ')}
            meta={[f.txnRef, when(f.createdAt)].filter(Boolean).join(' · ')}
            right={
              <>
                <StatusPill status={f.severity} tone={SEVERITY_TONE[f.severity as keyof typeof SEVERITY_TONE]} />
                {f.status !== 'Open' && <StatusPill status={f.status} />}
              </>
            }
            onPress={f.txnRef ? () => router.push({ pathname: '/admin/loyalty/claims/[ref]', params: { ref: f.txnRef! } }) : undefined}>
            {!!f.details && <Text style={{ fontSize: 13, color: C.fg, marginTop: 10, lineHeight: 19 }}>{f.details}</Text>}
            {f.reviewedAt && <Text style={{ fontSize: 12, color: C.mutedFg, marginTop: 6 }}>Reviewed {when(f.reviewedAt)}</Text>}
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
              {f.status === 'Open' ? (
                <>
                  <Button compact icon="close-outline" label="False alarm" style={{ flex: 1 }} onPress={() => review(f, 'Dismissed')} />
                  <Button compact icon="alert-circle-outline" variant="dangerSoft" label="Confirm fraud" style={{ flex: 1 }} onPress={() => review(f, 'Confirmed')} />
                </>
              ) : (
                <Button compact icon="refresh-outline" label="Re-open" style={{ flex: 1 }} onPress={() => review(f, 'Open')} />
              )}
            </View>
            {f.status === 'Confirmed' && f.txnRef && (
              <Text style={{ fontSize: 12, color: C.mutedFg, marginTop: 8 }}>Open the claim to roll back its points.</Text>
            )}
          </ListCard>
        )}
      />
    </AdminScreen>
  );
}
