/**
 * Home: points balance card (when the rewards wallet is available) and the two main actions —
 * Scan & earn, and Post a requirement (which used to be on the bottom bar).
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useLoad } from '@/components/loyalty/ui';
import { C, formatPoints, GRADIENT_INK } from '@/lib/brand';
import { getWallet } from '@/services/loyalty';

export function HomeRewardsCard({ userName, refreshKey = 0 }: { userName?: string; refreshKey?: number }) {
  const router = useRouter();
  const wallet = useLoad(getWallet, [refreshKey]);
  const w = wallet.data;
  const first = userName?.includes('@') ? '' : (userName?.trim().split(/\s+/)[0] ?? '');

  return (
    <View style={st.wrap}>
      {w && (
        <Pressable onPress={() => router.push('/rewards')} accessibilityRole="button" accessibilityLabel={`Your balance ${w.availablePoints} points. Open rewards`}>
          <LinearGradient {...GRADIENT_INK} style={st.card}>
            <View style={{ flex: 1 }}>
              <Text style={st.hi}>{first ? `Hi ${first}, your balance` : 'Your balance'}</Text>
              <Text style={st.points}>
                {formatPoints(w.availablePoints)} <Text style={st.pts}>pts</Text>
              </Text>
              <View style={st.pills}>
                {w.lockedPoints > 0 && (
                  <View style={st.pill}>
                    <Ionicons name="lock-closed" size={11} color="#FFD9B8" />
                    <Text style={st.pillText}>{formatPoints(w.lockedPoints)} locked</Text>
                  </View>
                )}
                {w.expiringSoonPoints > 0 && (
                  <View style={[st.pill, { backgroundColor: 'rgba(219,43,51,0.25)' }]}>
                    <Ionicons name="time" size={11} color="#FFB4A8" />
                    <Text style={[st.pillText, { color: '#FFB4A8' }]}>{formatPoints(w.expiringSoonPoints)} expiring</Text>
                  </View>
                )}
              </View>
            </View>
            <View style={st.gift}>
              <Ionicons name="gift" size={26} color="#fff" />
            </View>
          </LinearGradient>
        </Pressable>
      )}
      <View style={st.actions}>
        <Pressable onPress={() => router.push('/rewards/scan')} style={({ pressed }) => [st.action, pressed && { opacity: 0.8 }]} accessibilityRole="button">
          <Ionicons name="scan" size={20} color={C.primary} />
          <Text style={st.actionText}>Scan & earn</Text>
        </Pressable>
        <Pressable onPress={() => router.push('/create-demand')} style={({ pressed }) => [st.action, pressed && { opacity: 0.8 }]} accessibilityRole="button">
          <Ionicons name="add-circle-outline" size={20} color={C.primary} />
          <Text style={st.actionText}>Post a requirement</Text>
        </Pressable>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { marginHorizontal: 16, marginTop: 12, gap: 10 },
  card: { borderRadius: 22, padding: 18, flexDirection: 'row', alignItems: 'center' },
  hi: { color: '#B8C0D4', fontSize: 14 },
  points: { color: '#fff', fontSize: 32, fontWeight: '800', letterSpacing: -0.8, marginTop: 2 },
  pts: { fontSize: 16, color: '#B8C0D4', fontWeight: '700' },
  pills: { flexDirection: 'row', gap: 6, marginTop: 8, flexWrap: 'wrap' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(240,107,0,0.22)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  pillText: { color: '#FFD9B8', fontSize: 12, fontWeight: '700' },
  gift: { width: 54, height: 54, borderRadius: 18, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', gap: 10 },
  action: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#fff',
    borderRadius: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  actionText: { fontSize: 14, fontWeight: '700', color: C.fg },
});
