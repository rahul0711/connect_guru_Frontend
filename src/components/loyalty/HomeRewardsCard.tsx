/**
 * Customer home, top part (design "V7 · Customer app · Home"):
 * greeting + city pill, "scratch card is ready" strip, the navy points card with progress to the
 * next reward and the Scan & earn button, then four quick actions.
 * The points parts only show when the rewards wallet loads; the greeting and actions always show.
 */
import Ionicons from '@/components/Icon';
import { type Href, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { useLoad } from '@/components/loyalty/ui';
import { CountUp, FadeIn, PressScale, Progress, Shine } from '@/components/motion';
import { C, formatPoints } from '@/lib/brand';
import { getRewards, getWallet } from '@/services/loyalty';

type IconName = keyof typeof Ionicons.glyphMap;

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

export function HomeRewardsCard({
  userName,
  refreshKey = 0,
  city,
  onCityPress,
}: {
  userName?: string;
  refreshKey?: number;
  city?: string;
  onCityPress?: () => void;
}) {
  const router = useRouter();
  const wallet = useLoad(getWallet, [refreshKey]);
  // Cheapest reward above the balance = the next goal. Hidden if the marketplace can't load.
  const rewards = useLoad(() => getRewards(), [refreshKey]);
  const w = wallet.data;
  const name = userName?.includes('@') ? '' : (userName?.trim() ?? '');

  const avail = w?.availablePoints ?? 0;
  const inStock = (rewards.data ?? []).filter(r => r.inStock !== false).sort((a, b) => a.pointsCost - b.pointsCost);
  const next = inStock.find(r => r.pointsCost > avail);
  const affordable = inStock.filter(r => r.pointsCost <= avail).length;
  const progress = next ? avail / next.pointsCost : inStock.length ? 1 : 0;
  const goal = next
    ? `${formatPoints(next.pointsCost - avail)} pts to ${next.title}`
    : affordable
      ? `You can redeem ${affordable} ${affordable === 1 ? 'reward' : 'rewards'} now`
      : null;

  const actions: { label: string; icon: IconName; tint: string; bg: string; href: Href }[] = [
    { label: 'Scan', icon: 'scan-outline', tint: C.primaryDark, bg: C.primarySoft, href: '/rewards/scan' },
    { label: 'Wallet', icon: 'wallet-outline', tint: C.navy, bg: C.navySoft, href: '/rewards' },
    { label: 'Rewards', icon: 'gift-outline', tint: '#000000', bg: '#F5F6F6', href: '/rewards' },
    { label: 'Browse', icon: 'grid-outline', tint: C.success, bg: C.successSoft, href: '/categories' },
  ];

  return (
    <View style={st.wrap}>
      <FadeIn style={st.greetRow}>
        <View style={{ flex: 1 }}>
          <Text style={st.greet}>{greeting()}</Text>
          {!!name && (
            <Text style={st.name} numberOfLines={1}>
              {name}
            </Text>
          )}
        </View>
        {onCityPress && (
          <PressScale onPress={onCityPress} style={st.cityPill} accessibilityRole="button" accessibilityLabel="Change city">
            <Ionicons name="location-outline" size={14} color={C.primary} />
            <Text style={st.cityText} numberOfLines={1}>
              {city || 'Set city'}
            </Text>
          </PressScale>
        )}
      </FadeIn>

      {!!w?.unscratchedCards && (
        <FadeIn index={1}>
          <PressScale onPress={() => router.push('/rewards')} style={st.scratch} accessibilityRole="button">
            <View style={st.scratchIcon}>
              <Ionicons name="gift" size={22} color="#000000" />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={st.scratchTitle}>
                {w.unscratchedCards === 1 ? 'Scratch card is ready' : `${w.unscratchedCards} scratch cards are ready`}
              </Text>
              <Text style={st.scratchSub}>A bonus is waiting for you</Text>
            </View>
            <View style={st.scratchBtn}>
              <Text style={st.scratchBtnText}>Scratch</Text>
            </View>
          </PressScale>
        </FadeIn>
      )}

      {w && (
        <FadeIn index={2}>
          <PressScale onPress={() => router.push('/rewards')} style={st.card} accessibilityRole="button" accessibilityLabel={`Your points ${avail}. Open wallet`}>
            <View style={st.blob} />
            <View style={st.cardTop}>
              <View style={{ flex: 1 }}>
                <Text style={st.cardLabel}>Your points</Text>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', marginTop: 4 }}>
                  <CountUp value={avail} style={st.points} />
                  <Text style={st.pts}> pts</Text>
                </View>
                {(w.lockedPoints > 0 || w.expiringSoonPoints > 0) && (
                  <View style={st.pills}>
                    {w.lockedPoints > 0 && (
                      <View style={st.pill}>
                        <Ionicons name="lock-closed" size={11} color={C.primaryLight} />
                        <Text style={st.pillText}>{formatPoints(w.lockedPoints)} locked</Text>
                      </View>
                    )}
                    {w.expiringSoonPoints > 0 && (
                      <View style={[st.pill, { backgroundColor: 'rgba(220,38,38,0.25)' }]}>
                        <Ionicons name="time" size={11} color="#FCA5A5" />
                        <Text style={[st.pillText, { color: '#FCA5A5' }]}>{formatPoints(w.expiringSoonPoints)} expiring</Text>
                      </View>
                    )}
                  </View>
                )}
              </View>
              <View style={st.crown}>
                <Ionicons name="trophy-outline" size={24} color={C.primaryLight} />
              </View>
            </View>

            {goal && (
              <View>
                <Progress value={progress} />
                <Text style={st.goal} numberOfLines={1}>
                  {goal}
                </Text>
              </View>
            )}

            <PressScale onPress={() => router.push('/rewards/scan')} style={st.scanBtn} accessibilityRole="button">
              <Shine />
              <Ionicons name="scan" size={20} color="#000000" />
              <Text style={st.scanText}>Scan & earn points</Text>
            </PressScale>
          </PressScale>
        </FadeIn>
      )}

      <FadeIn index={3} style={st.actions}>
        {actions.map(a => (
          <PressScale key={a.label} onPress={() => router.push(a.href)} style={st.action} accessibilityRole="button">
            <View style={[st.actionIcon, { backgroundColor: a.bg }]}>
              <Ionicons name={a.icon} size={24} color={a.tint} />
            </View>
            <Text style={st.actionText}>{a.label}</Text>
          </PressScale>
        ))}
      </FadeIn>
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { marginHorizontal: 16, marginTop: 16, gap: 16 },
  greetRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  greet: { fontSize: 13, color: C.mutedFg, fontWeight: '700' },
  name: { fontSize: 26, fontWeight: '800', color: C.fg, letterSpacing: -0.6, marginTop: 2 },
  cityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: 140,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 999,
  },
  cityText: { fontSize: 12, fontWeight: '700', color: C.fg, flexShrink: 1 },

  scratch: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.navy, borderRadius: 20, paddingVertical: 12, paddingHorizontal: 14 },
  scratchIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' },
  scratchTitle: { fontSize: 14, fontWeight: '800', color: '#fff' },
  scratchSub: { fontSize: 12, fontWeight: '600', color: C.navyMuted, marginTop: 1 },
  scratchBtn: { height: 38, paddingHorizontal: 14, borderRadius: 12, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  scratchBtnText: { fontSize: 13, fontWeight: '800', color: C.navy },

  card: { backgroundColor: C.navy, borderRadius: 26, padding: 20, gap: 14, overflow: 'hidden' },
  blob: { position: 'absolute', width: 220, height: 220, borderRadius: 110, backgroundColor: C.primary, opacity: 0.2, right: -80, top: -90 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start' },
  cardLabel: { fontSize: 13, color: C.navyMuted, fontWeight: '700' },
  points: { color: '#fff', fontSize: 40, fontWeight: '800', letterSpacing: -1.2 },
  pts: { fontSize: 18, color: C.primaryLight, fontWeight: '800' },
  pills: { flexDirection: 'row', gap: 6, marginTop: 8, flexWrap: 'wrap' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,91,0,0.25)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  pillText: { color: C.primaryLight, fontSize: 11.5, fontWeight: '700' },
  crown: { width: 52, height: 52, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  goal: { fontSize: 13, fontWeight: '700', color: '#FFFFFF', marginTop: 8 },
  scanBtn: {
    height: 50,
    borderRadius: 16,
    backgroundColor: C.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    overflow: 'hidden',
  },
  scanText: { color: '#000000', fontSize: 15, fontWeight: '800' },

  actions: { flexDirection: 'row', justifyContent: 'space-between' },
  action: { width: 72, alignItems: 'center', gap: 7 },
  actionIcon: { width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  actionText: { fontSize: 12, fontWeight: '700', color: C.fg },
});
