/**
 * Get rewards — after scanning: shows the shop, takes the bill amount and creates the claim.
 * When the shop can't give rewards right now (`canEarn = false`) it shows the "paused" screen.
 */
import Ionicons from '@/components/Icon';
import { HOME } from '@/lib/app-variant';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Alert } from '@/components/AppAlert';
import {
  Banner,
  Button,
  Card,
  EmptyState,
  GradientButton,
  Keypad,
  LoadingView,
  Pill,
  ScreenHeader,
  s as ui,
} from '@/components/loyalty/ui';
import { Lottie } from '@/components/Lottie';
import { FadeIn, SlideToConfirm } from '@/components/motion';
import { getApiErrorMessage, isNotFound } from '@/lib/api-error';
import { C, formatPoints, initials } from '@/lib/brand';
import { formatRupees } from '@/lib/format';
import { resolveImageUrl } from '@/lib/image-url';
import { createClaim, newRequestId, previewQr, type QrPreview } from '@/services/loyalty';

export default function EarnScreen() {
  const router = useRouter();
  const { code } = useLocalSearchParams<{ code?: string }>();
  const [preview, setPreview] = useState<QrPreview>();
  const [loadError, setLoadError] = useState<string>();
  const [amount, setAmount] = useState('');
  const [billNo, setBillNo] = useState('');
  const [showBillNo, setShowBillNo] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  // One id per "Get rewards" attempt, so a retry after a network error never claims twice.
  const requestId = useRef<string | null>(null);

  useEffect(() => {
    if (!code) {
      setLoadError('No QR code was read. Please scan again.');
      return;
    }
    let live = true;
    previewQr(code)
      .then(p => live && setPreview(p))
      .catch(err => {
        if (!live) return;
        const status = err?.response?.status;
        const serverMsg = err?.response?.data?.message;
        if (status === 400) setLoadError(serverMsg || "This isn't a ConnectGuru rewards QR.");
        else if (isNotFound(err)) setLoadError(serverMsg || "This QR isn't active, or rewards aren't available yet.");
        else setLoadError(getApiErrorMessage(err));
      });
    return () => {
      live = false;
    };
  }, [code]);

  // A changed amount or bill number is a new attempt.
  useEffect(() => {
    requestId.current = null;
  }, [amount, billNo]);

  const scanAgain = () => router.replace('/rewards/scan');

  if (loadError) {
    return (
      <SafeAreaView style={ui.safe} edges={['top', 'bottom']}>
        <ScreenHeader title="Get rewards" />
        <EmptyState icon="qr-code-outline" title="Couldn't open this QR" text={loadError} action={{ label: 'Scan again', onPress: scanAgain }} />
      </SafeAreaView>
    );
  }

  if (!preview) {
    return (
      <SafeAreaView style={ui.safe} edges={['top', 'bottom']}>
        <ScreenHeader title="Get rewards" />
        <LoadingView />
      </SafeAreaView>
    );
  }

  if (!preview.canEarn) return <Paused preview={preview} onScanAgain={scanAgain} />;

  const bill = Number(amount) || 0;
  const points = Math.floor((bill * preview.pointsPer100Rupees) / 100);
  const belowMin = bill > 0 && bill < preview.minBillAmount;
  const pct = preview.pointsPer100Rupees; // points per ₹100 ≈ % back when 1 pt = ₹1

  const submit = async () => {
    if (!code || bill <= 0 || belowMin) return;
    requestId.current ??= newRequestId();
    setSubmitting(true);
    try {
      const { claim, message } = await createClaim({
        qrCode: code,
        billAmount: bill,
        billNumber: billNo.trim() || undefined,
        clientRequestId: requestId.current,
      });
      router.replace({
        pathname: '/rewards/claim/[ref]',
        params: { ref: claim.txnRef, fresh: '1', ...(message ? { message } : {}) },
      });
    } catch (err) {
      Alert.alert("Couldn't add your points", getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={ui.safe} edges={['top', 'bottom']}>
      <ScreenHeader title="Get rewards" />
      <ScrollView contentContainerStyle={st.content} keyboardShouldPersistTaps="handled">
        <FadeIn>
          <ShopCard preview={preview} active subtitle={`earn ${pct}% back`} />
        </FadeIn>

        <Text style={st.label}>Enter your bill amount</Text>
        <Text style={[st.amount, !amount && { color: C.border }]} accessibilityLiveRegion="polite">
          ₹{amount ? Number(amount).toLocaleString('en-IN') : '0'}
        </Text>
        <View style={{ alignItems: 'center', marginTop: 8 }}>
          {belowMin ? (
            <Pill tone="danger" icon="alert-circle-outline" label={`Minimum bill is ${formatRupees(preview.minBillAmount)}`} />
          ) : (
            <View style={st.earnPill}>
              <View style={st.earnDot}>
                <Ionicons name="sparkles" size={13} color="#000000" />
              </View>
              <Text style={st.earnText}>You'll earn {formatPoints(points)} points</Text>
            </View>
          )}
        </View>

        {showBillNo ? (
          <TextInput
            value={billNo}
            onChangeText={t => setBillNo(t.slice(0, 60))}
            placeholder="Bill / invoice number (optional)"
            placeholderTextColor={C.mutedFg}
            style={st.input}
            autoCapitalize="characters"
          />
        ) : (
          <Pressable onPress={() => setShowBillNo(true)} style={st.addBill} hitSlop={6}>
            <Ionicons name="add-circle-outline" size={18} color={C.primaryDark} />
            <Text style={st.addBillText}>Add bill number (optional)</Text>
          </Pressable>
        )}
      </ScrollView>

      <View style={st.sheet}>
        <Text style={st.note}>Enter the exact bill. The shop can check it within {preview.lockHours} hours.</Text>
        <Keypad value={amount} onChange={setAmount} />
        <View style={{ marginTop: 12 }}>
          <SlideToConfirm
            label={points > 0 ? `Slide to get ${formatPoints(points)} points` : 'Enter your bill amount'}
            onConfirm={submit}
            loading={submitting}
            disabled={bill <= 0 || belowMin || points < 1}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

function ShopCard({ preview, active, subtitle }: { preview: QrPreview; active: boolean; subtitle?: string }) {
  const img = resolveImageUrl(preview.imageUrl);
  const meta = [preview.categories, preview.city, subtitle].filter(Boolean).join(' · ');
  return (
    <Card style={st.shop}>
      {img ? (
        <Image source={{ uri: img }} style={st.shopImg} />
      ) : (
        <View style={[st.shopImg, st.shopInitials]}>
          <Text style={st.shopInitialsText}>{initials(preview.businessName)}</Text>
        </View>
      )}
      <View style={{ flex: 1 }}>
        <Text style={st.shopName} numberOfLines={1}>
          {preview.businessName}
        </Text>
        {!!meta && (
          <Text style={st.shopMeta} numberOfLines={2}>
            {meta}
          </Text>
        )}
      </View>
      <Pill tone={active ? 'success' : 'danger'} label={active ? 'Active' : 'Paused'} />
    </Card>
  );
}

function Paused({ preview, onScanAgain }: { preview: QrPreview; onScanAgain: () => void }) {
  const router = useRouter();
  return (
    <SafeAreaView style={ui.safe} edges={['top', 'bottom']}>
      <ScreenHeader title="Scan result" />
      <ScrollView contentContainerStyle={st.content}>
        <ShopCard preview={preview} active={false} />
        <View style={st.pausedIcon}>
          <Lottie name="pulse" size={200} style={st.pulse} />
          <View style={st.pausedInner}>
            <Ionicons name="storefront-outline" size={30} color={C.fg} />
          </View>
          <View style={st.pausedBadge}>
            <Ionicons name="pause" size={14} color="#FFFFFF" />
          </View>
        </View>
        <Text style={st.pausedTitle}>Rewards paused here</Text>
        <Text style={st.pausedText}>{preview.message}</Text>
        <Banner
          tone="success"
          icon="shield-checkmark-outline"
          text="Your payment to the shop is safe and not affected."
          style={{ marginTop: 20 }}
        />
      </ScrollView>
      <View style={st.footer}>
        <GradientButton label="Scan another QR" icon="scan-outline" onPress={onScanAgain} />
        <Button label="Back to home" onPress={() => router.dismissTo(HOME)} style={{ marginTop: 10 }} />
      </View>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  content: { padding: 20, paddingTop: 4, paddingBottom: 24 },
  shop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  shopImg: { width: 52, height: 52, borderRadius: 16, backgroundColor: C.muted },
  shopInitials: { backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center' },
  shopInitialsText: { color: C.primaryDark, fontWeight: '800', fontSize: 18 },
  shopName: { fontSize: 17, fontWeight: '800', color: C.fg },
  shopMeta: { fontSize: 13, color: C.mutedFg, marginTop: 2 },
  label: { textAlign: 'center', color: C.mutedFg, fontSize: 14, marginTop: 26, fontWeight: '700' },
  amount: { textAlign: 'center', fontSize: 48, fontWeight: '800', color: C.fg, letterSpacing: -1.2, marginTop: 4 },
  earnPill: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.navy, borderRadius: 999, paddingLeft: 6, paddingRight: 16, paddingVertical: 6 },
  earnDot: { width: 26, height: 26, borderRadius: 13, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' },
  earnText: { color: '#fff', fontSize: 14, fontWeight: '800' },
  note: { textAlign: 'center', color: C.mutedFg, fontSize: 12, fontWeight: '600', marginBottom: 12 },
  sheet: {
    backgroundColor: C.card,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
    shadowColor: '#000000',
    shadowOpacity: 0.12,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: -10 },
    elevation: 12,
  },
  addBill: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginVertical: 14 },
  addBillText: { color: C.primaryDark, fontWeight: '700', fontSize: 14 },
  input: {
    backgroundColor: C.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 15,
    color: C.fg,
    marginVertical: 12,
  },
  footer: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12 },
  pulse: { position: 'absolute', left: -48, top: -48 },
  pausedInner: { width: 70, height: 70, borderRadius: 35, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  pausedBadge: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: C.danger,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pausedIcon: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: C.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginTop: 32,
  },
  pausedTitle: { fontSize: 24, fontWeight: '800', color: C.fg, textAlign: 'center', marginTop: 16 },
  pausedText: { fontSize: 15, color: C.mutedFg, textAlign: 'center', marginTop: 8, lineHeight: 22 },
});
