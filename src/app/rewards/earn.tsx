/**
 * Get rewards — after scanning: shows the shop, takes the bill amount and creates the claim.
 * When the shop can't give rewards right now (`canEarn = false`) it shows the "paused" screen.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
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
        <ShopCard preview={preview} active subtitle={`earn ${pct}% back`} />

        <Text style={st.label}>Enter your bill amount</Text>
        <Text style={[st.amount, !amount && { color: C.border }]} accessibilityLiveRegion="polite">
          ₹{amount ? Number(amount).toLocaleString('en-IN') : '0'}
        </Text>
        <View style={{ alignItems: 'center', marginTop: 6 }}>
          {belowMin ? (
            <Pill tone="danger" icon="alert-circle-outline" label={`Minimum bill is ${formatRupees(preview.minBillAmount)}`} />
          ) : (
            <Pill tone="primary" icon="sparkles" label={`You'll earn ${formatPoints(points)} points`} />
          )}
        </View>
        <Text style={st.note}>
          Enter the actual bill · the shop can check it within {preview.lockHours} hours
        </Text>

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
            <Ionicons name="add-circle-outline" size={18} color={C.primary} />
            <Text style={st.addBillText}>Add bill number (optional)</Text>
          </Pressable>
        )}

        <Keypad value={amount} onChange={setAmount} />
      </ScrollView>
      <View style={st.footer}>
        <GradientButton
          label="Get rewards"
          icon="gift-outline"
          onPress={submit}
          loading={submitting}
          disabled={bill <= 0 || belowMin || points < 1}
        />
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
          <Ionicons name="pause" size={34} color={C.danger} />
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
        <Button label="Back to home" onPress={() => router.dismissTo('/home')} style={{ marginTop: 10 }} />
      </View>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  content: { padding: 20, paddingTop: 4, paddingBottom: 24 },
  shop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  shopImg: { width: 52, height: 52, borderRadius: 16, backgroundColor: C.muted },
  shopInitials: { backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center' },
  shopInitialsText: { color: C.primary, fontWeight: '800', fontSize: 18 },
  shopName: { fontSize: 17, fontWeight: '800', color: C.fg },
  shopMeta: { fontSize: 13, color: C.mutedFg, marginTop: 2 },
  label: { textAlign: 'center', color: C.mutedFg, fontSize: 15, marginTop: 24, fontWeight: '600' },
  amount: { textAlign: 'center', fontSize: 48, fontWeight: '800', color: C.fg, letterSpacing: -1, marginTop: 4 },
  note: { textAlign: 'center', color: C.mutedFg, fontSize: 13, marginTop: 10 },
  addBill: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginVertical: 12 },
  addBillText: { color: C.primary, fontWeight: '700', fontSize: 14 },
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
  pausedIcon: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: C.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginTop: 32,
  },
  pausedTitle: { fontSize: 24, fontWeight: '800', color: C.fg, textAlign: 'center', marginTop: 16 },
  pausedText: { fontSize: 15, color: C.mutedFg, textAlign: 'center', marginTop: 8, lineHeight: 22 },
});
