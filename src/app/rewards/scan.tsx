/**
 * Scan & earn — reads the shop's ConnectGuru QR and opens the bill-amount screen.
 * A typed-code fallback covers phones without camera permission or a damaged QR.
 */
import Ionicons from '@/components/Icon';
import { HOME } from '@/lib/app-variant';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Lottie } from '@/components/Lottie';
import { Button, GradientButton } from '@/components/loyalty/ui';
import { C } from '@/lib/brand';

export default function ScanScreen() {
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [manual, setManual] = useState(false);
  const [code, setCode] = useState('');
  const [active, setActive] = useState(true);
  const handled = useRef(false);

  // Re-arm the scanner whenever the screen comes back into view.
  useFocusEffect(
    useCallback(() => {
      handled.current = false;
      setActive(true);
      return () => {
        setActive(false);
        setTorch(false);
      };
    }, []),
  );

  const open = (raw: string) => {
    const value = raw.trim();
    if (!value || handled.current) return;
    handled.current = true;
    router.push({ pathname: '/rewards/earn', params: { code: value } });
  };

  const back = () => (router.canGoBack() ? router.back() : router.replace(HOME));

  const granted = permission?.granted;

  return (
    <SafeAreaView style={st.safe} edges={['top', 'bottom']}>
      <View style={st.top}>
        <Pressable onPress={back} style={st.roundBtn} hitSlop={8} accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="arrow-back" size={22} color="#fff" />
        </Pressable>
        <Text style={st.title}>Scan & earn</Text>
        {granted && !manual ? (
          <Pressable
            onPress={() => setTorch(t => !t)}
            style={[st.roundBtn, torch && { backgroundColor: C.primary }]}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={torch ? 'Turn torch off' : 'Turn torch on'}>
            <Ionicons name={torch ? 'flashlight' : 'flashlight-outline'} size={20} color={torch ? '#000000' : '#fff'} />
          </Pressable>
        ) : (
          <View style={{ width: 44 }} />
        )}
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {manual ? (
          <View style={st.manual}>
            <Text style={st.manualTitle}>Enter the shop code</Text>
            <Text style={st.manualText}>Type the code printed under the QR on the shop's standee.</Text>
            <TextInput
              value={code}
              onChangeText={setCode}
              placeholder="Shop QR code"
              placeholderTextColor="#9FA4A6"
              autoCapitalize="none"
              autoCorrect={false}
              style={st.input}
              returnKeyType="go"
              onSubmitEditing={() => open(code)}
            />
            <GradientButton label="Continue" onPress={() => open(code)} disabled={code.trim().length < 16} />
            {code.length > 0 && code.trim().length < 16 && (
              <Text style={st.hint}>The code is at least 16 characters long.</Text>
            )}
          </View>
        ) : !permission ? (
          <View style={{ flex: 1 }} />
        ) : !granted ? (
          <View style={st.manual}>
            <Ionicons name="camera-outline" size={48} color="#fff" style={{ alignSelf: 'center' }} />
            <Text style={[st.manualTitle, { textAlign: 'center' }]}>Allow the camera to scan</Text>
            <Text style={[st.manualText, { textAlign: 'center' }]}>
              ConnectGuru uses the camera only to read the shop's rewards QR code.
            </Text>
            <GradientButton label="Allow camera" onPress={requestPermission} />
          </View>
        ) : (
          <View style={st.cameraWrap}>
            {active && (
              <CameraView
                style={StyleSheet.absoluteFill}
                facing="back"
                enableTorch={torch}
                barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                onBarcodeScanned={r => open(r.data)}
              />
            )}
            <View style={st.frame} pointerEvents="none">
              <View style={[st.corner, st.tl]} />
              <View style={[st.corner, st.tr]} />
              <View style={[st.corner, st.bl]} />
              <View style={[st.corner, st.br]} />
              <ScanLine />
            </View>
            <Text style={st.point}>Point at the ConnectGuru QR on the shop counter</Text>
          </View>
        )}

        <View style={st.bottom}>
          <View style={st.warn}>
            <Ionicons name="warning-outline" size={20} color={C.warningFg} />
            <Text style={st.warnText}>
              Pay the shop first by cash, UPI or card. Connect Guru never takes your payment, it only gives you points.
            </Text>
          </View>
          <Button
            label={manual ? 'Scan the QR instead' : 'Enter code instead'}
            icon={manual ? 'scan-outline' : 'keypad-outline'}
            onPress={() => {
              setManual(m => !m);
              handled.current = false;
            }}
            variant="outline"
            compact
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const FRAME = 250;

/** The design's scan beam (Lottie) sweeping the frame while the camera looks for a QR. */
function ScanLine() {
  return <Lottie name="scanBeam" size={FRAME} style={StyleSheet.absoluteFill} />;
}
const st = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#000000' },
  scanLine: { position: 'absolute', left: 14, right: 14, top: 0, height: 3, borderRadius: 2 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 8 },
  roundBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { color: '#fff', fontSize: 18, fontWeight: '800' },
  cameraWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', margin: 16, borderRadius: 28 },
  frame: { width: FRAME, height: FRAME },
  corner: { position: 'absolute', width: 44, height: 44, borderColor: C.primary },
  tl: { top: 0, left: 0, borderTopWidth: 5, borderLeftWidth: 5, borderTopLeftRadius: 22 },
  tr: { top: 0, right: 0, borderTopWidth: 5, borderRightWidth: 5, borderTopRightRadius: 22 },
  bl: { bottom: 0, left: 0, borderBottomWidth: 5, borderLeftWidth: 5, borderBottomLeftRadius: 22 },
  br: { bottom: 0, right: 0, borderBottomWidth: 5, borderRightWidth: 5, borderBottomRightRadius: 22 },
  point: {
    position: 'absolute',
    bottom: 24,
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
    paddingHorizontal: 24,
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowRadius: 6,
  },
  manual: { flex: 1, justifyContent: 'center', padding: 24, gap: 14 },
  manualTitle: { color: '#fff', fontSize: 22, fontWeight: '800' },
  manualText: { color: '#9FA4A6', fontSize: 15, lineHeight: 21 },
  input: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    color: '#fff',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  hint: { color: '#9FA4A6', fontSize: 13, textAlign: 'center' },
  bottom: { margin: 12, padding: 16, gap: 12, backgroundColor: '#fff', borderRadius: 26 },
  warn: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: C.warningSoft,
    borderRadius: 16,
    padding: 14,
    alignItems: 'flex-start',
  },
  warnText: { flex: 1, color: C.warningFg, fontSize: 13.5, fontWeight: '700', lineHeight: 20 },
});
