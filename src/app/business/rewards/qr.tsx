/**
 * My shop QR — the counter QR customers scan to earn points. Print a standee, share, add or switch off QRs.
 */
import Ionicons from '@/components/Icon';
import { tabScrollProps } from '@/lib/tab-bar';
import * as Print from 'expo-print';
import { useState } from 'react';
import { Image, RefreshControl, ScrollView, Share, StyleSheet, Text, View, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Alert } from '@/components/AppAlert';
import { BottomTabBar } from '@/components/BottomTabBar';
import {
  Banner,
  Button,
  Chip,
  EmptyState,
  LoadGate,
  QrCode,
  qrSvg,
  ScreenHeader,
  s as ui,
  useLoad,
} from '@/components/loyalty/ui';
import { FadeIn, PressScale } from '@/components/motion';
import { getApiErrorMessage } from '@/lib/api-error';
import { C, SHADOW } from '@/lib/brand';
import { createMerchantQr, deactivateMerchantQr, getMerchantAccount, getMerchantQrCodes, type MerchantQr } from '@/services/loyalty';

const esc = (t: string) => t.replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]!);

export default function ShopQrScreen() {
  const account = useLoad(getMerchantAccount);
  const qrs = useLoad(getMerchantQrCodes);
  const [selectedId, setSelectedId] = useState<number>();
  const [busy, setBusy] = useState<'add' | 'off' | 'print' | null>(null);

  const list = (qrs.data ?? []).filter(q => q.isActive);
  const qr = list.find(q => q.qrCodeId === selectedId) ?? list[0];
  const shop = account.data?.businessName ?? '';
  const pct = account.data?.pointsPer100Rupees;
  const tagline = pct ? `Scan & earn ${pct}% back` : 'Scan & earn rewards';

  const refresh = () => {
    account.refresh();
    qrs.refresh();
  };

  const print = async (q: MerchantQr) => {
    setBusy('print');
    try {
      await Print.printAsync({
        html: `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  body{font-family:-apple-system,Roboto,Helvetica,Arial,sans-serif;margin:0;display:flex;justify-content:center;padding:40px 0;}
  .card{width:420px;border-radius:32px;background:linear-gradient(150deg,#000000,#000000);color:#fff;text-align:center;padding:36px 32px;}
  .brand{letter-spacing:3px;font-size:14px;font-weight:800;color:#FF5B00;}
  .qr{background:#fff;border-radius:24px;padding:24px;margin:24px auto;width:300px;height:300px;}
  .qr svg{width:100%;height:100%;}
  h1{font-size:28px;margin:0 0 6px;}
  p{margin:4px 0;color:#9FA4A6;font-size:16px;}
  .tag{color:#fff;font-weight:700;font-size:20px;}
  .note{margin-top:20px;font-size:13px;color:#9FA4A6;}
</style></head><body><div class="card">
  <div class="brand">CONNECTGURU REWARDS</div>
  <div class="qr">${qrSvg(q.qrPayload)}</div>
  <h1>${esc(shop)}</h1>
  <p class="tag">${esc(tagline)}</p>
  <p>Pay first, then scan this QR with the ConnectGuru app</p>
  <p class="note">${esc(q.label)} · ID ${esc(q.qrToken)}</p>
</div></body></html>`,
      });
    } catch (err) {
      // Closing the print dialog isn't an error worth showing.
      if (!String((err as Error)?.message ?? '').toLowerCase().includes('cancel')) {
        Alert.alert("Couldn't open printing", getApiErrorMessage(err));
      }
    } finally {
      setBusy(null);
    }
  };

  const share = (q: MerchantQr) =>
    Share.share({
      title: `${shop} — ConnectGuru Rewards`,
      message: `${tagline} at ${shop}! Pay at the counter, then scan our ConnectGuru QR in the app.\nShop code: ${q.qrToken}`,
    }).catch(() => {});

  const add = async () => {
    setBusy('add');
    try {
      const created = await createMerchantQr(`Counter ${list.length + 1}`);
      qrs.setData([...(qrs.data ?? []), created]);
      setSelectedId(created.qrCodeId);
    } catch (err) {
      Alert.alert("Couldn't add a QR", getApiErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const switchOff = (q: MerchantQr) =>
    Alert.alert(`Switch off "${q.label}"?`, 'Printed copies of this QR stop working immediately. This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Switch off',
        style: 'destructive',
        onPress: async () => {
          setBusy('off');
          try {
            await deactivateMerchantQr(q.qrCodeId);
            qrs.setData((qrs.data ?? []).filter(x => x.qrCodeId !== q.qrCodeId));
            setSelectedId(undefined);
          } catch (err) {
            Alert.alert("Couldn't switch off", getApiErrorMessage(err));
          } finally {
            setBusy(null);
          }
        },
      },
    ]);

  return (
    <SafeAreaView style={ui.safe} edges={['top']}>
      <ScreenHeader title="My shop QR" fallback="/business" />
      {!qrs.data ? (
        <LoadGate state={qrs} what="Shop rewards" />
      ) : (
        <ScrollView {...tabScrollProps}
          contentContainerStyle={st.content}
          refreshControl={<RefreshControl refreshing={qrs.refreshing} onRefresh={refresh} tintColor={C.primary} />}>
          {list.length > 1 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 14 }}>
              {list.map(q => (
                <Chip key={q.qrCodeId} label={q.label} active={q.qrCodeId === qr?.qrCodeId} onPress={() => setSelectedId(q.qrCodeId)} />
              ))}
            </ScrollView>
          )}

          {!qr ? (
            <EmptyState
              icon="qr-code-outline"
              title="No active QR"
              text="Add a QR for your billing counter."
              action={{ label: 'Add QR', onPress: add }}
            />
          ) : (
            <>
              <FadeIn style={st.card}>
                <View style={st.blob} />
                <View style={st.brandRow}>
                  <Image source={require('@/assets/logo/logo-small.webp')} style={st.brandLogo} />
                  <Text style={st.brand}>
                    Connect<Text style={{ color: C.primaryLight }}>Guru</Text> Rewards
                  </Text>
                </View>
                <View style={st.qrBox}>
                  <QrCode value={qr.qrPayload} size={220} color={C.navy} />
                  <View style={st.logo}>
                    <Text style={st.logoText}>cg</Text>
                  </View>
                </View>
                <Text style={st.shop} numberOfLines={1}>
                  {shop}
                </Text>
                <Text style={st.tag}>
                  {tagline} · ID {qr.qrToken.slice(0, 6)}…
                </Text>
                <Text style={st.label}>{qr.label}</Text>
              </FadeIn>

              <FadeIn index={1} style={st.actions}>
                <PressScale style={st.tile} onPress={() => print(qr)} disabled={busy === 'print'} accessibilityRole="button" accessibilityLabel="Print standee">
                  {busy === 'print' ? <ActivityIndicator color={C.primary} /> : <Ionicons name="document-text-outline" size={22} color={C.primary} />}
                  <Text style={st.tileText}>Print standee</Text>
                </PressScale>
                <PressScale style={st.tile} onPress={() => share(qr)} accessibilityRole="button" accessibilityLabel="Share">
                  <Ionicons name="share-social-outline" size={22} color={C.primary} />
                  <Text style={st.tileText}>Share</Text>
                </PressScale>
              </FadeIn>
              <Text style={st.hint}>Print standee → choose "Save as PDF" in the print screen to download it.</Text>

              <Banner
                tone="warning"
                icon="alert-circle-outline"
                text="Keep this QR at your billing counter. Customers scan it only after paying you."
                style={{ marginTop: 16 }}
              />

              <View style={st.manage}>
                <Button label="Add another QR" icon="add" variant="soft" onPress={add} loading={busy === 'add'} compact style={{ flex: 1 }} />
                <Button
                  label="Switch off"
                  icon="power"
                  variant="dangerSoft"
                  onPress={() => switchOff(qr)}
                  loading={busy === 'off'}
                  compact
                  style={{ flex: 1 }}
                />
              </View>
            </>
          )}
        </ScrollView>
      )}
      <BottomTabBar active="myqr" variant="business" />
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 128 },
  card: { borderRadius: 28, padding: 24, alignItems: 'center', backgroundColor: C.navy, overflow: 'hidden', marginTop: 4 },
  blob: { position: 'absolute', width: 200, height: 200, borderRadius: 100, backgroundColor: C.primary, opacity: 0.2, right: -70, top: -60 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandLogo: { width: 28, height: 28, borderRadius: 8, backgroundColor: '#fff' },
  brand: { color: '#fff', fontWeight: '800', fontSize: 16 },
  qrBox: { backgroundColor: '#fff', borderRadius: 24, padding: 18, marginTop: 16, alignItems: 'center', justifyContent: 'center' },
  logo: {
    position: 'absolute',
    width: 50,
    height: 50,
    borderRadius: 14,
    backgroundColor: C.primary,
    borderWidth: 4,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: { color: '#000000', fontWeight: '900', fontSize: 16 },
  shop: { color: '#fff', fontSize: 22, fontWeight: '800', marginTop: 18 },
  tag: { color: '#FFFFFF', fontSize: 14, marginTop: 4, fontWeight: '600' },
  label: { color: '#9FA4A6', fontSize: 12, marginTop: 4 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 16 },
  tile: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: C.card, borderRadius: 20, borderWidth: 1, borderColor: C.border, paddingVertical: 16, ...SHADOW },
  tileText: { fontSize: 13, fontWeight: '800', color: C.fg },
  hint: { fontSize: 12, color: C.mutedFg, textAlign: 'center', marginTop: 8 },
  manage: { flexDirection: 'row', gap: 10, marginTop: 16 },
});
