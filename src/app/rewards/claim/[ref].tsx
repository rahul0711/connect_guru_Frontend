/**
 * A reward claim: the "Points earned" screen right after Get rewards (`fresh=1`),
 * and the claim detail opened from the wallet or a notification.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Alert } from '@/components/AppAlert';
import { useBottomSafeHeight } from '@/hooks/useBottomSafeHeight';
import {
  Banner,
  Button,
  Card,
  GradientButton,
  LoadGate,
  Pill,
  ScreenHeader,
  SectionLabel,
  s as ui,
  useLoad,
} from '@/components/loyalty/ui';
import { claimStatus } from '@/components/loyalty/status';
import { getApiErrorMessage } from '@/lib/api-error';
import { C, formatDateTime, parseIst, formatPoints, GRADIENT_INK, GRADIENT_PRIMARY } from '@/lib/brand';
import { formatRupees } from '@/lib/format';
import { resolveImageUrl } from '@/lib/image-url';
import { getStoredUser } from '@/lib/session';
import { type Claim, getClaim, type ScratchCard, scratchCard, uploadBillImage } from '@/services/loyalty';

const HISTORY_LABEL: Record<string, string> = {
  Created: 'Bill submitted',
  Approved: 'Approved by the shop',
  AutoApproved: 'Approved automatically',
  Corrected: 'Amount corrected by the shop',
  RolledBack: 'Rolled back by the shop',
};

export default function ClaimScreen() {
  const router = useRouter();
  const { ref, fresh, message } = useLocalSearchParams<{ ref: string; fresh?: string; message?: string }>();
  const state = useLoad(() => getClaim(ref), [ref]);
  const [firstName, setFirstName] = useState('');
  const [uploading, setUploading] = useState(false);
  const bottomSafe = useBottomSafeHeight();

  useEffect(() => {
    getStoredUser().then(u => setFirstName(u?.fullName?.trim().split(/\s+/)[0] ?? ''));
  }, []);

  const claim = state.data;
  const isFresh = fresh === '1';

  const addBillPhoto = async () => {
    if (!claim) return;
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission needed', 'Allow photo access to attach your bill.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (res.canceled || !res.assets?.[0]) return;
    const asset = res.assets[0];
    if (asset.fileSize && asset.fileSize > 5 * 1024 * 1024) {
      Alert.alert('Photo too large', 'Please choose a photo under 5 MB.');
      return;
    }
    setUploading(true);
    try {
      const updated = await uploadBillImage(claim.txnRef, asset.uri, asset.mimeType ?? 'image/jpeg');
      state.setData({ ...claim, ...updated });
      Alert.alert('Bill photo added', 'The shop can now see your bill.');
    } catch (err) {
      Alert.alert("Couldn't upload", getApiErrorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  const gate = <LoadGate state={state} what="Claim details" />;

  return (
    <SafeAreaView
      style={[ui.safe, isFresh && claim && { backgroundColor: C.primary }]}
      edges={isFresh && claim ? ['top'] : ['top', 'bottom']}>
      {!(isFresh && claim) && <ScreenHeader title="Reward details" fallback="/rewards" />}
      {!claim ? (
        gate
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingBottom: 24 }}
          refreshControl={<RefreshControl refreshing={state.refreshing} onRefresh={state.refresh} tintColor={C.primary} />}>
          {isFresh ? (
            <LinearGradient {...GRADIENT_PRIMARY} style={st.hero}>
              <View style={st.check}>
                <Ionicons name="checkmark" size={44} color={C.primary} />
              </View>
              <Text style={st.heroTitle}>Congratulations{firstName ? `, ${firstName}` : ''}!</Text>
              <Text style={st.heroPoints}>+{formatPoints(claim.points)} points</Text>
              <Text style={st.heroSub}>
                from {claim.businessName} · bill {formatRupees(claim.billAmount)}
              </Text>
              {!!message && <Text style={st.heroMsg}>{message}</Text>}
            </LinearGradient>
          ) : (
            <Summary claim={claim} />
          )}

          <View style={[st.body, isFresh && st.bodyFresh]}>
            <LockCard claim={claim} />

            {(claim.status === 'Corrected' || claim.status === 'RolledBack') && !!claim.actionReason && (
              <Banner
                tone={claim.status === 'RolledBack' ? 'danger' : 'warning'}
                icon="alert-circle-outline"
                text={`Shop's note: ${claim.actionReason}`}
              />
            )}

            {claim.scratchCard && claim.scratchCard.status !== 'Cancelled' && (
              <ScratchCardView card={claim.scratchCard} onScratched={c => state.setData({ ...claim, scratchCard: c })} />
            )}

            {claim.billImageUrl ? (
              <Card>
                <SectionLabel>Bill photo</SectionLabel>
                <Image source={{ uri: resolveImageUrl(claim.billImageUrl) }} style={st.billImg} resizeMode="cover" />
              </Card>
            ) : (
              claim.status === 'Pending' && (
                <Button
                  label="Add bill photo (optional)"
                  icon="camera-outline"
                  onPress={addBillPhoto}
                  loading={uploading}
                />
              )
            )}

            {!isFresh && !!claim.history?.length && (
              <Card>
                <SectionLabel style={{ marginBottom: 8 }}>Timeline</SectionLabel>
                {claim.history.map((h, i) => (
                  <View key={i} style={st.histRow}>
                    <View style={st.histDot} />
                    <View style={{ flex: 1 }}>
                      <Text style={st.histTitle}>{HISTORY_LABEL[h.action] ?? h.action}</Text>
                      {h.oldBillAmount != null && h.newBillAmount != null && h.oldBillAmount !== h.newBillAmount && (
                        <Text style={st.histMeta}>
                          {formatRupees(h.oldBillAmount)} → {formatRupees(h.newBillAmount)} · {formatPoints(h.oldPoints)} →{' '}
                          {formatPoints(h.newPoints)} pts
                        </Text>
                      )}
                      {!!h.reason && <Text style={st.histMeta}>{h.reason}</Text>}
                      <Text style={st.histMeta}>{formatDateTime(h.createdAt)}</Text>
                    </View>
                  </View>
                ))}
              </Card>
            )}

            {!isFresh && (
              <Button
                label="Get help with this bill"
                icon="help-buoy-outline"
                onPress={() =>
                  router.push({ pathname: '/support/new', params: { txnRef: claim.txnRef, category: 'Points' } })
                }
              />
            )}
          </View>
        </ScrollView>
      )}
      {isFresh && claim && (
        <View style={[st.freshFooter, { paddingBottom: 12 + bottomSafe }]}>
          <Button label="Home" onPress={() => router.dismissTo('/home')} style={{ flex: 1 }} />
          <Button label="View wallet" variant="navy" onPress={() => router.replace('/rewards')} style={{ flex: 1 }} />
        </View>
      )}
    </SafeAreaView>
  );
}

function Summary({ claim }: { claim: Claim }) {
  const status = claimStatus(claim.status);
  return (
    <View style={{ paddingHorizontal: 20 }}>
      <Card style={{ alignItems: 'center', paddingVertical: 22 }}>
        <Text style={st.sumShop}>{claim.businessName}</Text>
        <Text style={st.sumPoints}>{formatPoints(claim.points)} pts</Text>
        <Text style={st.sumBill}>
          Bill {formatRupees(claim.billAmount)}
          {claim.originalBillAmount !== claim.billAmount ? ` (was ${formatRupees(claim.originalBillAmount)})` : ''}
        </Text>
        <View style={{ marginTop: 10 }}>
          <Pill tone={status.tone} label={status.label} />
        </View>
        <Text style={st.ref}>
          {claim.txnRef} · {formatDateTime(claim.claimedAt)}
        </Text>
      </Card>
    </View>
  );
}

function LockCard({ claim }: { claim: Claim }) {
  if (claim.status === 'RolledBack' || claim.status === 'Rejected') return null;
  const reviewed = claim.status !== 'Pending' || !claim.canMerchantAct;
  const steps = [
    { label: 'Submitted', done: true },
    { label: 'Shop review', done: reviewed },
    { label: 'Unlocks', done: !claim.isLocked },
  ];
  const hours = Math.max(0, Math.round((parseIst(claim.lockUntil).getTime() - parseIst(claim.claimedAt).getTime()) / 3_600_000));
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={st.lockIcon}>
          <Ionicons name={claim.isLocked ? 'lock-closed' : 'lock-open'} size={20} color={claim.isLocked ? C.warningFg : C.success} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={st.lockTitle}>{claim.isLocked ? `Locked for ${hours} hours` : 'Points unlocked'}</Text>
          <Text style={st.lockSub}>
            {claim.isLocked ? `Usable from ${formatDateTime(claim.lockUntil)}` : 'Ready to use in the rewards marketplace'}
          </Text>
        </View>
      </View>
      <View style={st.steps}>
        {steps.map((step, i) => (
          <View key={step.label} style={st.step}>
            <View style={[st.stepBar, step.done && { backgroundColor: C.primary }, i === 0 && { marginLeft: 0 }]} />
            <Text style={[st.stepLabel, step.done && { color: C.fg }]}>{step.label}</Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

function ScratchCardView({ card, onScratched }: { card: ScratchCard; onScratched: (c: ScratchCard) => void }) {
  const [busy, setBusy] = useState(false);
  const scratch = async () => {
    setBusy(true);
    try {
      const res = await scratchCard(card.scratchCardId);
      onScratched(res);
      Alert.alert(
        res.bonusPoints ? `You won ${formatPoints(res.bonusPoints)} points!` : 'Better luck next time',
        res.message ?? (res.bonusPoints ? 'Bonus points unlock with your bill points.' : 'No bonus this time.'),
      );
    } catch (err) {
      Alert.alert("Couldn't scratch the card", getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  const open = card.status === 'Unscratched';
  return (
    <LinearGradient {...GRADIENT_INK} style={st.scratch}>
      <View style={st.scratchIcon}>
        <Ionicons name="gift" size={22} color="#fff" />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={st.scratchTitle}>Scratch & win</Text>
        <Text style={st.scratchSub}>
          {open
            ? 'Bonus card unlocked'
            : card.status === 'Scratched'
              ? card.bonusPoints
                ? `You won ${formatPoints(card.bonusPoints)} bonus points`
                : 'No bonus this time'
              : 'This card has expired'}
        </Text>
      </View>
      {open && <Button label="Scratch" variant="soft" onPress={scratch} loading={busy} compact />}
    </LinearGradient>
  );
}

const st = StyleSheet.create({
  hero: { alignItems: 'center', paddingTop: 36, paddingBottom: 56, paddingHorizontal: 24 },
  check: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  heroTitle: { color: '#fff', fontSize: 24, fontWeight: '800', textAlign: 'center' },
  heroPoints: { color: '#fff', fontSize: 44, fontWeight: '800', marginTop: 6, letterSpacing: -1 },
  heroSub: { color: 'rgba(255,255,255,0.9)', fontSize: 15, marginTop: 4, textAlign: 'center' },
  heroMsg: { color: 'rgba(255,255,255,0.85)', fontSize: 13, marginTop: 10, textAlign: 'center' },
  body: { paddingHorizontal: 20, gap: 14, paddingTop: 4 },
  bodyFresh: { backgroundColor: C.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, marginTop: -28, paddingTop: 20 },
  freshFooter: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 12, backgroundColor: C.bg },
  sumShop: { fontSize: 15, color: C.mutedFg, fontWeight: '600' },
  sumPoints: { fontSize: 38, fontWeight: '800', color: C.fg, marginTop: 4, letterSpacing: -1 },
  sumBill: { fontSize: 14, color: C.mutedFg, marginTop: 2 },
  ref: { fontSize: 12, color: C.mutedFg, marginTop: 12 },
  lockIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.warningSoft, alignItems: 'center', justifyContent: 'center' },
  lockTitle: { fontSize: 16, fontWeight: '800', color: C.fg },
  lockSub: { fontSize: 13, color: C.mutedFg, marginTop: 2 },
  steps: { flexDirection: 'row', marginTop: 16, gap: 6 },
  step: { flex: 1 },
  stepBar: { height: 6, borderRadius: 3, backgroundColor: C.muted },
  stepLabel: { fontSize: 12, color: C.mutedFg, marginTop: 6, fontWeight: '600' },
  scratch: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 20, padding: 16 },
  scratchIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' },
  scratchTitle: { color: '#fff', fontSize: 16, fontWeight: '800' },
  scratchSub: { color: '#B8C0D4', fontSize: 13, marginTop: 2 },
  billImg: { width: '100%', height: 220, borderRadius: 14, marginTop: 10, backgroundColor: C.muted },
  histRow: { flexDirection: 'row', gap: 12, paddingVertical: 8 },
  histDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.primary, marginTop: 5 },
  histTitle: { fontSize: 14, fontWeight: '700', color: C.fg },
  histMeta: { fontSize: 12, color: C.mutedFg, marginTop: 2 },
});
