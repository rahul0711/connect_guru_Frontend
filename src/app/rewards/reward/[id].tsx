/**
 * Redeem reward — reward details, "You have − Cost = Left", delivery details for physical rewards.
 */
import Ionicons from '@/components/Icon';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Alert } from '@/components/AppAlert';
import {
  Banner,
  Card,
  GradientButton,
  LoadGate,
  Pill,
  ScreenHeader,
  SectionLabel,
  s as ui,
  useLoad,
} from '@/components/loyalty/ui';
import { getApiErrorMessage } from '@/lib/api-error';
import { C, formatPoints, formatShortDate, GRADIENT_PRIMARY } from '@/lib/brand';
import { formatRupees } from '@/lib/format';
import { resolveImageUrl } from '@/lib/image-url';
import { getReward, getWallet, redeemReward } from '@/services/loyalty';

export default function RewardDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const reward = useLoad(() => getReward(Number(id)), [id]);
  const wallet = useLoad(getWallet);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [busy, setBusy] = useState(false);

  const r = reward.data;
  const have = wallet.data?.availablePoints ?? 0;
  const locked = wallet.data?.lockedPoints ?? 0;

  const redeem = async () => {
    if (!r) return;
    if (r.needsDeliveryAddress) {
      if (!name.trim() || !/^\d{10}$/.test(phone.replace(/\D/g, '').slice(-10)) || address.trim().length < 10) {
        Alert.alert('Delivery details needed', 'Enter your name, a 10-digit phone number and the full delivery address.');
        return;
      }
    }
    setBusy(true);
    try {
      const red = await redeemReward({
        rewardItemId: r.rewardItemId,
        quantity: 1,
        ...(r.needsDeliveryAddress
          ? { deliveryName: name.trim(), deliveryPhone: phone.trim(), deliveryAddress: address.trim() }
          : {}),
      });
      router.replace({ pathname: '/rewards/redemption/[ref]', params: { ref: red.redemptionRef, fresh: '1' } });
    } catch (err) {
      Alert.alert("Couldn't redeem", getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const enough = have >= (r?.pointsCost ?? Infinity);
  const [imgFailed, setImgFailed] = useState(false);
  const img = imgFailed ? undefined : resolveImageUrl(r?.imageUrl);

  return (
    <SafeAreaView style={ui.safe} edges={['top', 'bottom']}>
      <ScreenHeader title="Redeem reward" fallback="/rewards" />
      {!r ? (
        <LoadGate state={reward} what="Rewards" />
      ) : (
        <>
          <ScrollView contentContainerStyle={st.content} keyboardShouldPersistTaps="handled">
            <LinearGradient {...GRADIENT_PRIMARY} style={st.hero}>
              {img ? (
                <Image source={{ uri: img }} style={st.heroImg} onError={() => setImgFailed(true)} />
              ) : (
                <Ionicons name="gift" size={56} color="#fff" />
              )}
            </LinearGradient>
            <View style={{ marginTop: 16, gap: 6 }}>
              <Pill tone="primary" label={r.categoryName} />
              <Text style={st.title}>{r.title}</Text>
              <Text style={st.meta}>
                {[
                  r.partnerName,
                  r.validTo ? `Valid till ${formatShortDate(r.validTo)}` : null,
                  r.mrpAmount ? `Worth ${formatRupees(r.mrpAmount)}` : null,
                  r.remaining != null ? `${r.remaining} left` : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
              {!!r.description && <Text style={st.desc}>{r.description}</Text>}
            </View>

            <Card style={st.maths}>
              <Maths label="You have" value={formatPoints(have)} />
              <Text style={st.op}>−</Text>
              <Maths label="Cost" value={formatPoints(r.pointsCost)} />
              <Text style={st.op}>=</Text>
              <Maths label="Left" value={enough ? formatPoints(have - r.pointsCost) : '—'} highlight={enough} />
            </Card>

            {!enough && wallet.data && (
              <Banner
                tone="warning"
                icon="alert-circle-outline"
                text={`You need ${formatPoints(r.pointsCost - have)} more points for this reward.`}
                style={{ marginTop: 12 }}
              />
            )}
            {locked > 0 && (
              <Banner
                icon="lock-closed-outline"
                text="Locked points can't be used until the shop's 48-hour check is done."
                style={{ marginTop: 12 }}
              />
            )}

            {r.needsDeliveryAddress && (
              <Card style={{ marginTop: 16, gap: 10 }}>
                <SectionLabel>Deliver to</SectionLabel>
                <TextInput value={name} onChangeText={setName} placeholder="Full name" placeholderTextColor={C.mutedFg} style={st.input} />
                <TextInput
                  value={phone}
                  onChangeText={t => setPhone(t.replace(/[^\d+ ]/g, '').slice(0, 15))}
                  placeholder="Phone number"
                  placeholderTextColor={C.mutedFg}
                  keyboardType="phone-pad"
                  style={st.input}
                />
                <TextInput
                  value={address}
                  onChangeText={t => setAddress(t.slice(0, 500))}
                  placeholder="House, street, area, city, PIN code"
                  placeholderTextColor={C.mutedFg}
                  multiline
                  style={[st.input, { minHeight: 80, textAlignVertical: 'top' }]}
                />
              </Card>
            )}

            {!!r.terms && (
              <Card style={{ marginTop: 16 }}>
                <SectionLabel>Terms</SectionLabel>
                <Text style={st.terms}>{r.terms}</Text>
              </Card>
            )}
          </ScrollView>
          <View style={st.footer}>
            <GradientButton
              label={!r.inStock ? 'Out of stock' : 'Confirm & redeem'}
              onPress={() =>
                Alert.alert('Redeem this reward?', `${formatPoints(r.pointsCost)} points will be used for ${r.title}.`, [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Redeem', onPress: redeem },
                ])
              }
              loading={busy}
              disabled={!r.inStock || !enough}
            />
          </View>
        </>
      )}
    </SafeAreaView>
  );
}

function Maths({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <View style={{ alignItems: 'center', flex: 1 }}>
      <Text style={[st.mathsValue, highlight && { color: C.primaryDark }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={st.mathsLabel}>{label}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 24 },
  hero: { height: 170, borderRadius: 24, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  heroImg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  title: { fontSize: 24, fontWeight: '800', color: C.fg, letterSpacing: -0.4 },
  meta: { fontSize: 14, color: C.mutedFg },
  desc: { fontSize: 15, color: C.fg, lineHeight: 22, marginTop: 4 },
  maths: { flexDirection: 'row', alignItems: 'center', marginTop: 18, paddingVertical: 18 },
  mathsValue: { fontSize: 20, fontWeight: '800', color: C.fg },
  mathsLabel: { fontSize: 12, color: C.mutedFg, marginTop: 2 },
  op: { fontSize: 20, color: C.mutedFg, fontWeight: '700' },
  input: {
    backgroundColor: C.bg,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: C.fg,
  },
  terms: { fontSize: 13, color: C.mutedFg, lineHeight: 19, marginTop: 6 },
  footer: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12 },
});
