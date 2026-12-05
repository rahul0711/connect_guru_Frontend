/**
 * Shop rewards block on the business dashboard: dues & status card, quick actions,
 * and the bills waiting for review. Sits above the existing leads list.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { type Href, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Card, IconBubble, Pill, SectionLabel, useLoad } from '@/components/loyalty/ui';
import { C, formatDateTime, formatPoints, GRADIENT_INK, hoursLeft, initials } from '@/lib/brand';
import { formatRupees } from '@/lib/format';
import { getMerchantAccount, getMerchantClaims } from '@/services/loyalty';

type IconName = keyof typeof Ionicons.glyphMap;

export function ShopRewardsCard({ refreshKey = 0 }: { refreshKey?: number }) {
  const router = useRouter();
  const account = useLoad(getMerchantAccount, [refreshKey]);
  const enrolled = !!account.data && account.data.loyaltyStatus !== 'NotEnrolled';
  const review = useLoad(
    () => (enrolled ? getMerchantClaims('ToReview', 1, 3) : Promise.resolve(undefined)),
    [enrolled, refreshKey],
  );

  if (account.loading && !account.data) return null;
  // Errors other than "not enrolled" stay quiet here — the leads below must keep working.
  if (account.error && !account.data) return null;

  if (account.notReady || !enrolled) {
    return (
      <Card style={st.wrap}>
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <IconBubble icon="gift-outline" />
          <View style={{ flex: 1 }}>
            <Text style={st.joinTitle}>ConnectGuru Rewards</Text>
            <Text style={st.joinText}>
              Give customers points on every bill and bring them back. Ask us to enrol your shop.
            </Text>
          </View>
        </View>
        <Button
          label="Ask to join"
          icon="chatbubble-ellipses-outline"
          compact
          style={{ marginTop: 12 }}
          onPress={() =>
            router.push({
              pathname: '/support/new',
              params: { category: 'Account', asMerchant: '1', subject: 'Enrol my shop in ConnectGuru Rewards' },
            })
          }
        />
      </Card>
    );
  }

  const a = account.data!;
  const active = a.loyaltyStatus === 'Active';
  const used = a.amountLimit > 0 ? Math.min(1, a.outstandingAmount / a.amountLimit) : 0;
  const daysLeft = a.dueBy ? Math.ceil(hoursLeft(a.dueBy) / 24) : null;
  const bills = review.data?.items ?? [];

  return (
    <View style={st.wrap}>
      <LinearGradient {...GRADIENT_INK} style={st.ink}>
        <View style={st.inkTop}>
          <Text style={st.inkShop} numberOfLines={1}>
            {a.businessName}
          </Text>
          <Pill tone={active ? 'success' : 'danger'} label={a.loyaltyStatus} />
        </View>
        <Text style={st.inkLabel}>Dues to ConnectGuru</Text>
        <Text style={st.inkAmount}>{formatRupees(a.outstandingAmount)}</Text>
        <View style={st.bar}>
          <View style={[st.barFill, { width: `${used * 100}%`, backgroundColor: used >= 0.85 ? '#FF6B5B' : C.primary }]} />
        </View>
        <View style={st.inkRow}>
          <Text style={st.inkMeta}>Limit {formatRupees(a.amountLimit)}</Text>
          <Text style={st.inkMeta}>{formatRupees(a.roomLeft)} room left</Text>
        </View>
        <Text style={st.inkNote}>
          {a.outstandingAmount > 0
            ? `Settle in ${a.settlementCycleDays} days to stay active${daysLeft !== null ? ` · ${daysLeft} day${daysLeft === 1 ? '' : 's'} left` : ''}`
            : a.statusMessage}
        </Text>
        {!active && <Text style={[st.inkNote, { color: '#FFB4A8' }]}>{a.statusMessage}</Text>}
      </LinearGradient>

      <View style={st.actions}>
        <Action icon="receipt-outline" label="Review bills" href="/business/rewards/bills" badge={a.pendingReviewCount} />
        <Action icon="qr-code-outline" label="My shop QR" href="/business/rewards/qr" />
        <Action icon="wallet-outline" label="Settle dues" href="/business/rewards/settle" />
        <Action icon="bar-chart-outline" label="Reports" href="/business/rewards/reports" />
      </View>

      {bills.length > 0 && (
        <Card style={{ marginTop: 12 }}>
          <SectionLabel style={{ marginBottom: 6 }}>Needs your review · {a.actionWindowHours}h window</SectionLabel>
          {bills.map(b => (
            <View key={b.txnRef} style={st.billRow}>
              <View style={st.avatar}>
                <Text style={st.avatarText}>{initials(b.customerName)}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={st.billName} numberOfLines={1}>
                  {b.customerName ?? 'Customer'} · {formatRupees(b.billAmount)}
                </Text>
                <Text style={st.billMeta}>
                  {formatPoints(b.points)} pts · {formatDateTime(b.claimedAt)}
                </Text>
              </View>
              <Button
                label="Review"
                variant="soft"
                compact
                onPress={() => router.push({ pathname: '/business/rewards/bill/[ref]', params: { ref: b.txnRef } })}
              />
            </View>
          ))}
        </Card>
      )}
    </View>
  );
}

function Action({ icon, label, href, badge }: { icon: IconName; label: string; href: Href; badge?: number }) {
  const router = useRouter();
  return (
    <Pressable onPress={() => router.push(href)} style={({ pressed }) => [st.action, pressed && { opacity: 0.75 }]} accessibilityRole="button">
      <View>
        <IconBubble icon={icon} size={46} />
        {!!badge && (
          <View style={st.badge}>
            <Text style={st.badgeText}>{badge > 99 ? '99+' : badge}</Text>
          </View>
        )}
      </View>
      <Text style={st.actionLabel} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

const st = StyleSheet.create({
  wrap: { marginHorizontal: 16, marginTop: 12 },
  joinTitle: { fontSize: 16, fontWeight: '800', color: C.fg },
  joinText: { fontSize: 13, color: C.mutedFg, marginTop: 2, lineHeight: 18 },
  ink: { borderRadius: 22, padding: 18 },
  inkTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  inkShop: { color: '#fff', fontSize: 16, fontWeight: '800', flex: 1 },
  inkLabel: { color: '#8A93A8', fontSize: 13, marginTop: 14 },
  inkAmount: { color: '#fff', fontSize: 34, fontWeight: '800', letterSpacing: -0.8 },
  bar: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.12)', marginTop: 12, overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 4 },
  inkRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  inkMeta: { color: '#B8C0D4', fontSize: 12 },
  inkNote: { color: '#FFD9B8', fontSize: 13, marginTop: 10, fontWeight: '600' },
  actions: { flexDirection: 'row', marginTop: 14, gap: 6 },
  action: { flex: 1, alignItems: 'center', gap: 6 },
  actionLabel: { fontSize: 12, fontWeight: '700', color: C.fg, textAlign: 'center' },
  badge: {
    position: 'absolute',
    top: -4,
    right: -6,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: C.danger,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: '#fff',
  },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  billRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  avatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: C.primary, fontWeight: '800' },
  billName: { fontSize: 14, fontWeight: '700', color: C.fg },
  billMeta: { fontSize: 12, color: C.mutedFg, marginTop: 1 },
});
