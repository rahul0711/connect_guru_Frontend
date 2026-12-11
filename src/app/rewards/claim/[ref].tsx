/**
 * A reward claim: the "Points earned" screen right after Get rewards (`fresh=1`),
 * and the claim detail opened from the wallet or a notification.
 */
import Ionicons from '@/components/Icon';
import { HOME } from '@/lib/app-variant';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Alert } from '@/components/AppAlert';
import { Lottie } from '@/components/Lottie';
import { CountUp } from '@/components/motion';
import { useBottomSafeHeight } from '@/hooks/useBottomSafeHeight';
import {
  Banner,
  Button,
  Card,
  LoadGate,
  Pill,
  ScreenHeader,
  SectionLabel,
  s as ui,
  useLoad,
} from '@/components/loyalty/ui';
import { claimStatus } from '@/components/loyalty/status';
import { PointsEarned } from '@/components/loyalty/PointsEarned';
import { getApiErrorMessage, apiMessage } from '@/lib/api-error';
import { C, formatDateTime, parseIst, formatPoints, GRADIENT_INK } from '@/lib/brand';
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
      Alert.alert('Bill photo added', apiMessage(updated as any));
    } catch (err) {
      Alert.alert("Couldn't upload", getApiErrorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  const gate = <LoadGate state={state} what="Claim details" />;

  if (isFresh && claim)
    return (
      <PointsEarned
        claim={claim}
        firstName={firstName}
        message={message}
        onScratched={c => state.setData({ ...claim, scratchCard: c })}
        onAddBillPhoto={addBillPhoto}
        uploading={uploading}
        onHome={() => router.dismissTo(HOME)}
        onWallet={() => router.replace('/rewards')}
      />
    );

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
            <View style={st.hero}>
              <View style={[st.ring, { width: 260, height: 260, right: -70, top: -90 }]} />
              <View style={[st.ring, { width: 170, height: 170, left: -60, bottom: -50 }]} />
              <View style={st.lottieBox}>
                <Lottie name="sparkleBurst" size={240} style={st.burst} />
                <Lottie name="successCheck" size={130} />
              </View>
              <Animated.Text entering={FadeInDown.delay(260).duration(400)} style={st.heroTitle}>
                Congratulations{firstName ? `, ${firstName}` : ''}!
              </Animated.Text>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', marginTop: 6 }}>
                <CountUp value={claim.points} format={n => `+${formatPoints(n)}`} style={st.heroPoints} duration={1100} />
                <Text style={st.heroPoints}> points</Text>
              </View>
              <Text style={st.heroSub}>
                from {claim.businessName} · bill {formatRupees(claim.billAmount)}
              </Text>
              {!!message && <Text style={st.heroMsg}>{message}</Text>}
            </View>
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
          <Button label="Home" onPress={() => router.dismissTo(HOME)} style={{ flex: 1 }} />
          <Button label="View wallet" variant="primary" onPress={() => router.replace('/rewards')} style={{ flex: 1 }} />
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
  const steps: { label: string; done: boolean; icon: keyof typeof Ionicons.glyphMap }[] = [
    { label: 'Submitted', done: true, icon: 'checkmark-circle-outline' },
    { label: 'Shop review', done: reviewed, icon: 'time-outline' },
    { label: 'Unlocks', done: !claim.isLocked, icon: 'lock-closed-outline' },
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
        {steps.map((step, i) => {
          const color = step.done ? C.success : i === steps.findIndex(x => !x.done) ? C.warningFg : C.mutedFg;
          return (
            <View key={step.label} style={st.step}>
              {i > 0 && <View style={[st.stepLine, step.done && { backgroundColor: C.success }]} />}
              <Ionicons name={step.done ? 'checkmark-circle-outline' : step.icon} size={15} color={color} />
              <Text style={[st.stepLabel, { color }]} numberOfLines={1}>
                {step.label}
              </Text>
            </View>
          );
        })}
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
        <Ionicons name="gift" size={22} color="#000000" />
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
  hero: { alignItems: 'center', paddingTop: 24, paddingBottom: 64, paddingHorizontal: 24, backgroundColor: C.primary, overflow: 'hidden' },
  ring: { position: 'absolute', borderRadius: 999, backgroundColor: '#fff', opacity: 0.1 },
  check: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  // Animated.Text isn't routed through AppText, so it names its font file itself.
  heroTitle: { color: '#000000', fontSize: 15, fontFamily: 'Inter_600SemiBold', textAlign: 'center', marginTop: 8 },
  heroPoints: { color: '#000000', fontSize: 44, fontWeight: '800', letterSpacing: -1.2 },
  heroSub: { color: '#000000', fontSize: 14, fontWeight: '600', marginTop: 4, textAlign: 'center' },
  heroMsg: { color: '#000000', fontSize: 13, marginTop: 10, textAlign: 'center' },
  lottieBox: { width: 150, height: 150, alignItems: 'center', justifyContent: 'center' },
  burst: { position: 'absolute', left: -45, top: -45 },
  body: { paddingHorizontal: 20, gap: 14, paddingTop: 4 },
  bodyFresh: { backgroundColor: C.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, marginTop: -28, paddingTop: 20 },
  freshFooter: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 12, backgroundColor: C.bg },
  sumShop: { fontSize: 15, color: C.mutedFg, fontWeight: '600' },
  sumPoints: { fontSize: 38, fontWeight: '800', color: C.fg, marginTop: 4, letterSpacing: -1 },
  sumBill: { fontSize: 14, color: C.mutedFg, marginTop: 2 },
  ref: { fontSize: 12, color: C.mutedFg, marginTop: 12 },
  lockIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: C.warningSoft, alignItems: 'center', justifyContent: 'center' },
  lockTitle: { fontSize: 16, fontWeight: '800', color: C.fg },
  lockSub: { fontSize: 13, color: C.mutedFg, marginTop: 2 },
  steps: { flexDirection: 'row', alignItems: 'center', marginTop: 14 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 4, flex: 1 },
  stepLine: { flex: 1, height: 1.5, backgroundColor: C.border, marginRight: 6, minWidth: 8 },
  stepLabel: { fontSize: 12, fontWeight: '800', flexShrink: 1 },
  scratch: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 20, padding: 16 },
  scratchIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' },
  scratchTitle: { color: '#fff', fontSize: 16, fontWeight: '800' },
  scratchSub: { color: '#9FA4A6', fontSize: 13, marginTop: 2 },
  billImg: { width: '100%', height: 220, borderRadius: 14, marginTop: 10, backgroundColor: C.muted },
  histRow: { flexDirection: 'row', gap: 12, paddingVertical: 8 },
  histDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.primary, marginTop: 5 },
  histTitle: { fontSize: 14, fontWeight: '700', color: C.fg },
  histMeta: { fontSize: 12, color: C.mutedFg, marginTop: 2 },
});
