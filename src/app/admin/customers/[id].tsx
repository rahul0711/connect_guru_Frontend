/**
 * Customer profile — details, activity counts, rewards wallet, and admin actions
 * (activate / deactivate, set a new password, give bonus points).
 */
import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';

import {
  ActionRow,
  AdminGate,
  AdminScreen,
  Avatar,
  confirmAction,
  day,
  Grid,
  KV,
  ListCard,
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
import { formatDateOnly } from '@/lib/format';
import { creditWallet, getCustomer, setCustomerPassword, setCustomerStatus } from '@/services/adminPortal';

export default function CustomerScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const state = useAdminLoad(() => getCustomer(id), [id]);
  const sheet = useSheet();
  const d = state.data?.detail;
  const loyalty = state.data?.loyalty;
  const u = d?.user;

  return (
    <AdminScreen
      title={u?.fullName ?? 'Customer'}
      subtitle={u ? `${u.role} · ID ${u.userId}` : undefined}
      fallback="/admin/customers"
      scroll
      onRefresh={state.refresh}
      refreshing={state.refreshing}>
      {!u ? (
        <AdminGate {...state} onRetry={state.reload} />
      ) : (
        <>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Avatar name={u.fullName} size={56} />
            <View style={{ flex: 1, gap: 6 }}>
              <ActionRow>
                <StatusPill status={u.status} />
                <StatusPill status={u.role} tone="navy" />
                {d?.isOtpAccount && <StatusPill status="OTP login" tone="muted" />}
              </ActionRow>
            </View>
          </Card>

          <ActionRow>
            <Button
              compact
              label={u.status === 'Active' ? 'Deactivate' : 'Activate'}
              icon={u.status === 'Active' ? 'ban-outline' : 'checkmark-circle-outline'}
              variant={u.status === 'Active' ? 'dangerSoft' : 'success'}
              onPress={() =>
                confirmAction(
                  u.status === 'Active' ? 'Deactivate this user?' : 'Activate this user?',
                  u.status === 'Active' ? `${u.fullName} won't be able to log in.` : `${u.fullName} will be able to log in again.`,
                  u.status === 'Active' ? 'Deactivate' : 'Activate',
                  () => setCustomerStatus(u.userId, u.status === 'Active' ? 'Inactive' : 'Active'),
                  state.silent,
                  u.status === 'Active',
                )
              }
            />
            <Button
              compact
              label="Set password"
              icon="key-outline"
              onPress={() =>
                sheet.open({
                  title: 'Set a new password',
                  fields: [{ key: 'pw', label: 'New password', type: 'password', required: true, hint: 'At least 6 characters. They can log in with it straight away.' }],
                  submitLabel: 'Set password',
                  onSubmit: v => {
                    if (String(v.pw).length < 6) throw new Error('Use at least 6 characters.');
                    return setCustomerPassword(u.userId, String(v.pw));
                  },
                })
              }
            />
            {loyalty && (
              <Button
                compact
                label="Bonus points"
                icon="gift-outline"
                variant="soft"
                onPress={() =>
                  sheet.open({
                    title: `Give bonus points to ${u.fullName}`,
                    fields: [
                      { key: 'points', label: 'Points', type: 'number', required: true, hint: '1 – 10,00,000. Available immediately.' },
                      { key: 'reason', label: 'Reason', type: 'text', required: true, placeholder: 'e.g. Sorry for the delay' },
                    ],
                    submitLabel: 'Give points',
                    onSubmit: v => creditWallet(u.userId, Number(v.points), String(v.reason)),
                    onDone: state.silent,
                  })
                }
              />
            )}
          </ActionRow>

          <Section title="Details">
            <KV
              rows={[
                ['Phone', u.phoneNumber],
                ['Email', u.email],
                ['City', [u.city, u.state].filter(Boolean).join(', ')],
                ['Address', [d?.address, d?.pincode].filter(Boolean).join(' – ')],
                ['Gender', d?.gender],
                ['Date of birth', d?.dateOfBirth ? formatDateOnly(d.dateOfBirth) : null],
                ['Joined', day(u.createdAt)],
                ['Last updated', d?.updatedAt ? when(d.updatedAt) : null],
                ['Password', d?.passwordIsLegacy ? 'Old format (converts on next login)' : null],
              ]}
            />
          </Section>

          {loyalty && (
            <Section title="Rewards wallet">
              <Grid>
                <Stat icon="sparkles-outline" label="Available" value={num(loyalty.wallet.availablePoints)} />
                <Stat icon="lock-closed-outline" tone="warning" label="Locked" value={num(loyalty.wallet.lockedPoints)} />
                <Stat icon="trending-up-outline" tone="success" label="Earned (lifetime)" value={num(loyalty.wallet.lifetimeEarned)} />
                <Stat icon="ticket-outline" tone="navy" label="Redeemed" value={num(loyalty.wallet.lifetimeRedeemed)} />
              </Grid>
              {!!loyalty.openFlags && (
                <View style={{ marginTop: 10 }}>
                  <StatusPill status={`${loyalty.openFlags} open fraud flag${loyalty.openFlags > 1 ? 's' : ''}`} tone="danger" />
                </View>
              )}
              {!!loyalty.claims?.length && (
                <View style={{ gap: 10, marginTop: 12 }}>
                  {loyalty.claims.slice(0, 5).map(c => (
                    <ListCard
                      key={c.txnRef}
                      leading={<Avatar icon="receipt-outline" size={40} />}
                      title={`${c.businessName ?? 'Shop'} · ${rupees(c.billAmount)}`}
                      subtitle={`${num(c.points)} pts · ${when(c.claimedAt)}`}
                      right={<StatusPill status={c.status} />}
                      onPress={() => router.push({ pathname: '/admin/loyalty/claims/[ref]', params: { ref: c.txnRef } })}
                    />
                  ))}
                </View>
              )}
            </Section>
          )}

          {d?.ownedBusiness && (
            <Section title="Owns">
              <ListCard
                leading={<Avatar name={d.ownedBusiness.businessName} />}
                title={d.ownedBusiness.businessName}
                subtitle={[d.ownedBusiness.city, d.ownedBusiness.categories].filter(Boolean).join(' · ')}
                right={<StatusPill status={d.ownedBusiness.status} />}
                onPress={() => router.push({ pathname: '/admin/companies/[id]', params: { id: String(d.ownedBusiness!.businessId) } })}
              />
            </Section>
          )}

          {!!d?.demands?.length && (
            <Section title={`Requirements · ${d.demands.length}`}>
              <View style={{ gap: 10 }}>
                {d.demands.slice(0, 10).map(r => (
                  <ListCard
                    key={r.demandId}
                    leading={<Avatar icon="document-text-outline" size={40} />}
                    title={r.title}
                    subtitle={[r.categoryName, `${num(r.responseCount)} responses`, day(r.createdAt)].filter(Boolean).join(' · ')}
                    right={<StatusPill status={r.status} />}
                    onPress={() => router.push({ pathname: '/admin/requirements/[id]', params: { id: String(r.demandId) } })}
                  />
                ))}
              </View>
            </Section>
          )}

          {!!d?.reviews?.length && (
            <Section title={`Reviews · ${d.reviews.length}`}>
              <View style={{ gap: 10 }}>
                {d.reviews.slice(0, 10).map(r => (
                  <ListCard
                    key={r.reviewId}
                    leading={<Avatar icon="star" size={40} />}
                    title={`${'★'.repeat(Math.round(r.rating))}${'☆'.repeat(5 - Math.round(r.rating))} · ${r.businessName ?? ''}`}
                    subtitle={r.comment}
                    meta={day(r.createdAt)}
                  />
                ))}
              </View>
            </Section>
          )}
        </>
      )}
      {sheet.element}
    </AdminScreen>
  );
}
