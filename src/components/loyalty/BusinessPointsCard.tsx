/**
 * Company page: the viewer's reward points with this company.
 *
 * - Customer (or a business user visiting another shop): points earned here, how many are still
 *   locked, visits, and their total balance to spend. Points live in one wallet, so the balance is
 *   shared across all shops; "earned here" is added up from the user's own claims.
 * - Owner viewing their own company: points their shop gave customers in the last 30 days and
 *   the dues room left.
 *
 * Renders nothing when rewards aren't available (not logged in, endpoint not deployed, shop not enrolled).
 */
import Ionicons from '@/components/Icon';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useLoad } from '@/components/loyalty/ui';
import { formatDateTime, formatPoints, GRADIENT_INK } from '@/lib/brand';
import { formatRupees } from '@/lib/format';
import { type Claim, getMerchantAccount, getMerchantReport, getMyClaims, getWallet } from '@/services/loyalty';

const NOT_COUNTED = new Set(['RolledBack', 'Rejected']);

/** All of the user's claims at one shop (claims are paged, newest first; stops after 500). */
async function claimsAt(businessId: number): Promise<Claim[]> {
  const out: Claim[] = [];
  for (let page = 1; page <= 5; page++) {
    const p = await getMyClaims(page, 100);
    out.push(...p.items.filter(c => Number(c.businessId) === businessId));
    if (page * p.pageSize >= p.total || !p.items.length) break;
  }
  return out;
}

export function BusinessPointsCard({ businessId, businessName, isOwner }: { businessId: number; businessName: string; isOwner: boolean }) {
  if (!businessId) return null;
  return isOwner ? <OwnerCard businessId={businessId} /> : <CustomerCard businessId={businessId} businessName={businessName} />;
}

function CustomerCard({ businessId, businessName }: { businessId: number; businessName: string }) {
  const router = useRouter();
  const state = useLoad(async () => {
    const [wallet, claims] = await Promise.all([getWallet(), claimsAt(businessId)]);
    return { wallet, claims };
  }, [businessId]);
  if (!state.data) return null;
  const { wallet, claims } = state.data;
  const counted = claims.filter(c => !NOT_COUNTED.has(String(c.status)));
  const earned = counted.reduce((n, c) => n + (c.points || 0), 0);
  const locked = counted.filter(c => c.isLocked).reduce((n, c) => n + (c.points || 0), 0);
  const last = claims[0]?.claimedAt;

  return (
    <LinearGradient {...GRADIENT_INK} style={st.card}>
      <View style={st.head}>
        <View style={st.icon}>
          <Ionicons name="sparkles" size={18} color="#fff" />
        </View>
        <Text style={st.title} numberOfLines={1}>
          Your points at {businessName}
        </Text>
      </View>

      <View style={st.row}>
        <View style={{ flex: 1 }}>
          <Text style={st.big}>
            {formatPoints(earned)} <Text style={st.unit}>pts</Text>
          </Text>
          <Text style={st.caption}>
            earned here · {counted.length} {counted.length === 1 ? 'visit' : 'visits'}
            {locked > 0 ? ` · ${formatPoints(locked)} locked` : ''}
          </Text>
        </View>
        <View style={st.divider} />
        <View style={{ flex: 1, paddingLeft: 14 }}>
          <Text style={st.mid}>
            {formatPoints(wallet.availablePoints)} <Text style={st.unit}>pts</Text>
          </Text>
          <Text style={st.caption}>left to spend{wallet.availableValueInRupees ? ` · ${formatRupees(wallet.availableValueInRupees)}` : ''}</Text>
        </View>
      </View>

      {last ? <Text style={st.foot}>Last visit {formatDateTime(last)}</Text> : <Text style={st.foot}>Scan this shop's QR after paying to earn points.</Text>}

      <View style={st.actions}>
        <Pressable onPress={() => router.push('/rewards/scan')} style={({ pressed }) => [st.btn, st.btnMain, pressed && { opacity: 0.85 }]}>
          <Ionicons name="scan" size={16} color="#000000" />
          <Text style={[st.btnText, st.btnMainText]}>Scan & earn</Text>
        </Pressable>
        <Pressable onPress={() => router.push('/rewards')} style={({ pressed }) => [st.btn, pressed && { opacity: 0.85 }]}>
          <Ionicons name="gift-outline" size={16} color="#fff" />
          <Text style={st.btnText}>Redeem</Text>
        </Pressable>
      </View>
    </LinearGradient>
  );
}

function OwnerCard({ businessId }: { businessId: number }) {
  const router = useRouter();
  const state = useLoad(async () => {
    const account = await getMerchantAccount();
    if (Number(account.businessId) !== businessId || account.loyaltyStatus === 'NotEnrolled') return null;
    const report = await getMerchantReport(30);
    return { account, report };
  }, [businessId]);
  if (!state.data) return null;
  const { account, report } = state.data;

  return (
    <LinearGradient {...GRADIENT_INK} style={st.card}>
      <View style={st.head}>
        <View style={st.icon}>
          <Ionicons name="storefront" size={17} color="#fff" />
        </View>
        <Text style={st.title}>Your shop's reward points</Text>
      </View>
      <View style={st.row}>
        <View style={{ flex: 1 }}>
          <Text style={st.big}>
            {formatPoints(report.pointsIssued)} <Text style={st.unit}>pts</Text>
          </Text>
          <Text style={st.caption}>
            given in 30 days · {report.uniqueCustomers} {report.uniqueCustomers === 1 ? 'customer' : 'customers'}
          </Text>
        </View>
        <View style={st.divider} />
        <View style={{ flex: 1, paddingLeft: 14 }}>
          <Text style={st.mid}>{formatRupees(account.roomLeft)}</Text>
          <Text style={st.caption}>left before the dues limit</Text>
        </View>
      </View>
      <Text style={st.foot}>
        {account.pointsPer100Rupees} pts per ₹100 · {report.pendingReview} {report.pendingReview === 1 ? 'bill' : 'bills'} to review
      </Text>
      <View style={st.actions}>
        <Pressable onPress={() => router.push('/business/rewards/bills')} style={({ pressed }) => [st.btn, st.btnMain, pressed && { opacity: 0.85 }]}>
          <Ionicons name="receipt-outline" size={16} color="#000000" />
          <Text style={[st.btnText, st.btnMainText]}>Bills</Text>
        </Pressable>
        <Pressable onPress={() => router.push('/business/rewards/qr')} style={({ pressed }) => [st.btn, pressed && { opacity: 0.85 }]}>
          <Ionicons name="qr-code-outline" size={16} color="#fff" />
          <Text style={st.btnText}>My QR</Text>
        </Pressable>
      </View>
    </LinearGradient>
  );
}

const st = StyleSheet.create({
  card: { borderRadius: 20, padding: 16, marginTop: 14, gap: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { width: 32, height: 32, borderRadius: 10, backgroundColor: 'rgba(255,91,0,0.9)', alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, color: '#fff', fontSize: 14.5, fontWeight: '800' },
  row: { flexDirection: 'row', alignItems: 'center' },
  big: { color: '#fff', fontSize: 28, fontWeight: '800', letterSpacing: -0.6 },
  mid: { color: '#fff', fontSize: 20, fontWeight: '800', letterSpacing: -0.4 },
  unit: { fontSize: 13, color: '#9FA4A6', fontWeight: '700' },
  caption: { color: '#9FA4A6', fontSize: 12, marginTop: 2 },
  divider: { width: 1, alignSelf: 'stretch', backgroundColor: 'rgba(255,255,255,0.15)' },
  foot: { color: '#9FA4A6', fontSize: 12 },
  actions: { flexDirection: 'row', gap: 10 },
  btn: {
    flex: 1,
    height: 40,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  btnMain: { backgroundColor: '#FF5B00' },
  btnText: { color: '#fff', fontSize: 13.5, fontWeight: '800' },
  btnMainText: { color: '#000000' },
});
