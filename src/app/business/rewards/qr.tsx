/**
 * My shop QR — the counter QR customers scan to earn points. Print a standee, share, add or switch off QRs.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Print from 'expo-print';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { RefreshControl, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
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
import { getApiErrorMessage } from '@/lib/api-error';
import { C, GRADIENT_INK } from '@/lib/brand';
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
  .card{width:420px;border-radius:32px;background:linear-gradient(150deg,#212C4C,#0B1023);color:#fff;text-align:center;padding:36px 32px;}
  .brand{letter-spacing:3px;font-size:14px;font-weight:800;color:#F06B00;}
  .qr{background:#fff;border-radius:24px;padding:24px;margin:24px auto;width:300px;height:300px;}
  .qr svg{width:100%;height:100%;}
  h1{font-size:28px;margin:0 0 6px;}
  p{margin:4px 0;color:#B8C0D4;font-size:16px;}
  .tag{color:#fff;font-weight:700;font-size:20px;}
  .note{margin-top:20px;font-size:13px;color:#8A93A8;}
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
        Alert.alert("Couldn't open printing", getApiErrorMessage(err, 'Please try again.'));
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
        <ScrollView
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
              <LinearGradient {...GRADIENT_INK} style={st.card}>
                <Text style={st.brand}>CONNECTGURU REWARDS</Text>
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
              </LinearGradient>

              <View style={st.actions}>
                <Button label="Print standee" icon="print-outline" onPress={() => print(qr)} loading={busy === 'print'} style={{ flex: 1 }} compact />
                <Button label="Share" icon="share-social-outline" onPress={() => share(qr)} style={{ flex: 1 }} compact />
              </View>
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
  content: { paddingHorizontal: 20, paddingBottom: 120 },
  card: { borderRadius: 28, padding: 24, alignItems: 'center' },
  brand: { color: '#F06B00', fontWeight: '800', letterSpacing: 2.5, fontSize: 13 },
  qrBox: { backgroundColor: '#fff', borderRadius: 24, padding: 18, marginTop: 18, alignItems: 'center', justifyContent: 'center' },
  logo: {
    position: 'absolute',
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: C.primary,
    borderWidth: 4,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: { color: '#fff', fontWeight: '900', fontSize: 16 },
  shop: { color: '#fff', fontSize: 22, fontWeight: '800', marginTop: 18 },
  tag: { color: '#B8C0D4', fontSize: 14, marginTop: 4 },
  label: { color: '#8A93A8', fontSize: 12, marginTop: 4 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 16 },
  hint: { fontSize: 12, color: C.mutedFg, textAlign: 'center', marginTop: 8 },
  manage: { flexDirection: 'row', gap: 10, marginTop: 16 },
});
