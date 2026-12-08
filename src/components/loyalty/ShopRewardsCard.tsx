/**
 * Shop rewards block on the business dashboard: dues & status card, quick actions,
 * and the bills waiting for review. Sits at the top of the business dashboard.
 */
import Ionicons from '@/components/Icon';
import { type Href, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Button, Card, IconBubble, useLoad } from '@/components/loyalty/ui';
import { CountUp, FadeIn, PressScale, Progress, Shine } from '@/components/motion';
import { C, formatDateTime, formatPoints, hoursLeft, initials } from '@/lib/brand';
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
      <FadeIn style={st.ink}>
        <View style={st.blob} />
        <View style={st.inkTop}>
          <View style={st.shopTile}>
            <Text style={st.shopTileText}>{initials(a.businessName)}</Text>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={st.inkShop} numberOfLines={1}>
              {a.businessName}
            </Text>
            <Text style={st.inkSub} numberOfLines={1}>
              Rewards partner · {a.pointsPer100Rupees} pts per ₹100
            </Text>
          </View>
          <View style={[st.status, { backgroundColor: active ? 'rgba(34,197,94,0.18)' : 'rgba(239,68,68,0.2)' }]}>
            <View style={[st.statusDot, { backgroundColor: active ? '#4ADE80' : '#C81E1E' }]} />
            <Text style={[st.statusText, { color: active ? '#86EFAC' : '#FCA5A5' }]}>{a.loyaltyStatus}</Text>
          </View>
        </View>
        <View style={st.inkRow}>
          <Text style={st.inkLabel}>Dues to Connect Guru</Text>
          <Text style={st.inkLabel}>Limit {formatRupees(a.amountLimit)}</Text>
        </View>
        <CountUp value={a.outstandingAmount} format={n => formatRupees(n)} style={st.inkAmount} />
        <View style={{ marginTop: 10 }}>
          <Progress value={used} colors={used >= 0.85 ? ['#C81E1E', '#C81E1E'] : ['#FF5B00', '#FF5B00']} />
        </View>
        <Text style={st.inkMeta}>{formatRupees(a.roomLeft)} left before rewards pause</Text>
        <Text style={st.inkNote}>
          {a.outstandingAmount > 0
            ? `Settle in ${a.settlementCycleDays} days to stay active${daysLeft !== null ? ` · ${daysLeft} day${daysLeft === 1 ? '' : 's'} left` : ''}`
            : a.statusMessage}
        </Text>
        {!active && <Text style={[st.inkNote, { color: '#FCA5A5' }]}>{a.statusMessage}</Text>}
        {a.outstandingAmount > 0 && (
          <PressScale onPress={() => router.push('/business/rewards/settle')} style={st.settleBtn} accessibilityRole="button">
            <Shine />
            <Text style={st.settleText}>Settle dues now</Text>
          </PressScale>
        )}
      </FadeIn>

      <FadeIn index={1} style={st.actions}>
        <Action icon="receipt-outline" label="Review bills" href="/business/rewards/bills" badge={a.pendingReviewCount} tint={C.primaryDark} bg={C.primarySoft} />
        <Action icon="qr-code-outline" label="My shop QR" href="/business/rewards/qr" tint={C.navy} bg={C.navySoft} />
        <Action icon="cash-outline" label="Settle dues" href="/business/rewards/settle" tint={C.success} bg={C.successSoft} />
        <Action icon="bar-chart-outline" label="Reports" href="/business/rewards/reports" tint="#000000" bg="#F5F6F6" />
      </FadeIn>

      {bills.length > 0 && (
        <Card style={{ marginTop: 12 }}>
          <View style={st.reviewHead}>
            <Text style={st.reviewTitle}>Needs your review</Text>
            <View style={st.windowPill}>
              <Text style={st.windowText}>{a.actionWindowHours}h window</Text>
            </View>
          </View>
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

function Action({ icon, label, href, badge, tint, bg }: { icon: IconName; label: string; href: Href; badge?: number; tint: string; bg: string }) {
  const router = useRouter();
  return (
    <PressScale onPress={() => router.push(href)} style={st.action} accessibilityRole="button">
      <View>
        <View style={[st.actionIcon, { backgroundColor: bg }]}>
          <Ionicons name={icon} size={22} color={tint} />
        </View>
        {!!badge && (
          <View style={st.badge}>
            <Text style={st.badgeText}>{badge > 99 ? '99+' : badge}</Text>
          </View>
        )}
      </View>
      <Text style={st.actionLabel} numberOfLines={2}>
        {label}
      </Text>
    </PressScale>
  );
}

const st = StyleSheet.create({
  wrap: { marginHorizontal: 16, marginTop: 12 },
  joinTitle: { fontSize: 16, fontWeight: '800', color: C.fg },
  joinText: { fontSize: 13, color: C.mutedFg, marginTop: 2, lineHeight: 18 },
  ink: { borderRadius: 26, padding: 18, backgroundColor: C.navy, overflow: 'hidden' },
  blob: { position: 'absolute', width: 220, height: 220, borderRadius: 110, backgroundColor: C.primary, opacity: 0.2, right: -80, top: -90 },
  inkTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  shopTile: { width: 48, height: 48, borderRadius: 14, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  shopTileText: { color: C.primaryDark, fontSize: 17, fontWeight: '800' },
  inkShop: { color: '#fff', fontSize: 18, fontWeight: '800' },
  inkSub: { color: C.navyMuted, fontSize: 12, fontWeight: '600', marginTop: 1 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  statusText: { fontSize: 12, fontWeight: '800' },
  inkLabel: { color: C.navyMuted, fontSize: 12.5, fontWeight: '700' },
  inkAmount: { color: '#fff', fontSize: 34, fontWeight: '800', letterSpacing: -0.8, marginTop: 2 },
  inkRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
  inkMeta: { color: C.navyMuted, fontSize: 12, marginTop: 8, fontWeight: '600' },
  inkNote: { color: '#FFEDE3', fontSize: 13, marginTop: 8, fontWeight: '600' },
  settleBtn: { marginTop: 14, height: 50, borderRadius: 16, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  settleText: { color: '#000000', fontSize: 15, fontWeight: '800' },
  actions: { flexDirection: 'row', marginTop: 12, gap: 8 },
  action: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
    backgroundColor: C.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.border,
    paddingVertical: 14,
    paddingHorizontal: 4,
  },
  actionIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  actionLabel: { fontSize: 12, fontWeight: '800', color: C.fg, textAlign: 'center' },
  reviewHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  reviewTitle: { fontSize: 16, fontWeight: '800', color: C.fg },
  windowPill: { backgroundColor: C.warningSoft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  windowText: { fontSize: 11.5, fontWeight: '800', color: C.warningFg },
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
  avatar: { width: 44, height: 44, borderRadius: 14, backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: C.primaryDark, fontWeight: '800' },
  billName: { fontSize: 14, fontWeight: '700', color: C.fg },
  billMeta: { fontSize: 12, color: C.mutedFg, marginTop: 1 },
});
