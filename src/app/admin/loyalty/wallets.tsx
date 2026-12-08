/**
 * Wallets — customer point balances; give bonus points.
 */
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AdminScreen, Avatar, ListCard, num, PagedList, rupees, useSheet, when } from '@/components/admin/kit';
import { Button } from '@/components/loyalty/ui';
import { C } from '@/lib/brand';
import { type WalletRow, creditWallet, getWallets } from '@/services/adminPortal';

export default function WalletsScreen() {
  const router = useRouter();
  const sheet = useSheet();
  const [reloadKey, setReloadKey] = useState(0);

  return (
    <AdminScreen title="Wallets" subtitle="Customer point balances">
      <PagedList<WalletRow>
        fetcher={getWallets}
        reloadKey={reloadKey}
        keyOf={w => w.userId}
        searchPlaceholder="Name or phone"
        emptyTitle="No wallets yet"
        emptyIcon="wallet-outline"
        renderItem={w => (
          <ListCard
            leading={<Avatar name={w.customerName} />}
            title={w.customerName ?? `User #${w.userId}`}
            subtitle={w.phoneNumber}
            meta={w.nextUnlockAt && w.lockedPoints > 0 ? `Next unlock ${when(w.nextUnlockAt)}` : null}
            right={
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={st.pts}>{num(w.availablePoints)}</Text>
                <Text style={st.small}>{w.availableValueInRupees != null ? rupees(w.availableValueInRupees) : 'pts'}</Text>
              </View>
            }
            onPress={() => router.push({ pathname: '/admin/customers/[id]', params: { id: String(w.userId) } })}>
            <View style={st.stats}>
              <Mini label="Locked" value={num(w.lockedPoints)} />
              <Mini label="Earned" value={num(w.lifetimeEarned)} />
              <Mini label="Redeemed" value={num(w.lifetimeRedeemed)} />
              <Mini label="Expired" value={num(w.lifetimeExpired)} />
            </View>
            <Button
              compact
              icon="add-circle-outline"
              label="Give bonus points"
              style={{ marginTop: 12 }}
              onPress={() =>
                sheet.open({
                  title: `Bonus points for ${w.customerName ?? 'customer'}`,
                  fields: [
                    { key: 'points', label: 'Points', type: 'number', required: true, hint: '1 to 10,00,000. Available immediately.' },
                    { key: 'reason', label: 'Reason', type: 'text', required: true, placeholder: 'e.g. Sorry for the delay', hint: 'The customer sees this.' },
                  ],
                  submitLabel: 'Give points',
                  onSubmit: async v => {
                    const p = Number(v.points);
                    if (!Number.isInteger(p) || p < 1 || p > 1000000) throw new Error('Points must be 1 to 10,00,000.');
                    return creditWallet(w.userId, p, String(v.reason).trim());
                  },
                  onDone: () => setReloadKey(x => x + 1),
                })
              }
            />
          </ListCard>
        )}
      />
      {sheet.element}
    </AdminScreen>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={st.miniValue}>{value}</Text>
      <Text style={st.small}>{label}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  pts: { fontSize: 18, fontWeight: '800', color: C.primaryDark },
  small: { fontSize: 11.5, color: C.mutedFg, fontWeight: '600' },
  stats: { flexDirection: 'row', marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: C.muted },
  miniValue: { fontSize: 14.5, fontWeight: '800', color: C.fg },
});
