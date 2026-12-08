/**
 * Sign in with a mobile number and a one-time code (the only way to sign in).
 * Step 1: mobile number → send code. Step 2: six boxes, filled from the SMS automatically
 * (Android consent prompt / keyboard autofill / iOS "From Messages"), verified as soon as all six
 * digits are in. A wrong code shakes the boxes, shows the error and lets the user retry.
 */
import Ionicons from '@/components/Icon';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown, FadeInRight, FadeOutLeft } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Alert } from '@/components/AppAlert';
import { KeyboardAwareScrollView } from '@/components/keyboard-aware-scroll-view';
import { OtpInput } from '@/components/OtpInput';
import { enterApp, IS_VENDOR_APP } from '@/lib/app-variant';
import { C } from '@/lib/brand';
import { F } from '@/lib/fonts';
import { loginOtp, sendOtp } from '@/services/auth';
import { TOUCH } from '@/theme';
import { useBottomSafeHeight } from '@/hooks/useBottomSafeHeight';

const OTP_LENGTH = 6;
const RESEND_SECONDS = 60;
const SIGN_UP = IS_VENDOR_APP ? ('/register' as const) : ('/register-otp' as const);

type Step = 'mobile' | 'otp';

export default function LoginScreen() {
  const router = useRouter();

  const [step, setStep] = useState<Step>('mobile');
  const [mobile, setMobile] = useState('');
  const [code, setCode] = useState('');
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [error, setError] = useState('');
  const [shakeKey, setShakeKey] = useState(0);
  const [listenKey, setListenKey] = useState(0);
  const busy = useRef(false);
  const bottomSafe = useBottomSafeHeight();

  // Resend countdown
  useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => setCountdown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  const isValidMobile = /^[6-9]\d{9}$/.test(mobile);

  const requestCode = async (isResend: boolean) => {
    if (!isValidMobile) {
      Alert.alert('Invalid number', 'Enter a valid 10-digit Indian mobile number (starts with 6–9).');
      return;
    }
    try {
      setSending(true);
      const res = await sendOtp(mobile);
      if (res.success) {
        setCode('');
        setError('');
        setStep('otp');
        setCountdown(RESEND_SECONDS);
        setListenKey(k => k + 1);
        if (isResend) Alert.alert('Code sent again', `A new code was sent to +91 ${mobile}. The previous one no longer works.`);
      } else {
        Alert.alert(isResend ? "Couldn't resend" : "Couldn't send the code", res.message || 'Please try again.');
      }
    } catch (err: any) {
      const status = err?.response?.status;
      const msg = err?.response?.data?.message;
      if (status === 502) Alert.alert('SMS not sent', "Couldn't send the code right now. Please try again in a moment.");
      else if (status === 400) Alert.alert('Invalid number', msg || 'Phone number format is invalid.');
      else Alert.alert('Something went wrong', msg || 'Please try again.');
    } finally {
      setSending(false);
    }
  };

  const wrongCode = (message: string) => {
    setError(message);
    setShakeKey(k => k + 1);
    // Let the shake play on the wrong digits, then clear them for the retry.
    setTimeout(() => setCode(''), 450);
  };

  const verify = async (otp: string) => {
    if (busy.current || otp.length !== OTP_LENGTH) return;
    busy.current = true;
    setError('');
    try {
      setVerifying(true);
      const res = await loginOtp({ mobileNumber: mobile, otp });
      if (res.success && res.data?.token) {
        await enterApp(router, res.data.role);
      } else {
        wrongCode(res.message || "That code didn't work. Check it and try again.");
      }
    } catch (err: any) {
      const status = err?.response?.status;
      const msg = err?.response?.data?.message || '';
      if (status === 404) {
        Alert.alert('No account yet', 'There is no account for this mobile number. Would you like to sign up?', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Sign up', onPress: () => router.replace(SIGN_UP) },
        ]);
      } else if (status === 400) {
        wrongCode(msg || 'Wrong or expired code. Check the SMS and try again.');
      } else {
        Alert.alert('Something went wrong', msg || 'Please try again.');
      }
    } finally {
      setVerifying(false);
      busy.current = false;
    }
  };

  const backToMobile = () => {
    setStep('mobile');
    setCode('');
    setError('');
  };

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={st.safe}>
      <KeyboardAwareScrollView
        contentContainerStyle={[st.scroll, { paddingBottom: bottomSafe + 16 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={st.back}
          hitSlop={8}
          onPress={() => (step === 'otp' ? backToMobile() : router.canGoBack() ? router.back() : router.replace('/'))}>
          <Ionicons name="arrow-back" size={22} color={C.fg} />
        </Pressable>

        <Animated.View entering={FadeInDown.duration(380)} style={st.brand}>
          <Image source={require('@/assets/logo/logo-small.webp')} style={st.logo} contentFit="contain" />
          <Text style={st.wordmark}>
            Connect<Text style={{ color: C.primaryDark }}>Guru</Text>
            {IS_VENDOR_APP ? <Text style={st.vendorTag}> Vendor</Text> : null}
          </Text>
        </Animated.View>

        {step === 'mobile' ? (
          <Animated.View key="mobile" entering={FadeInRight.duration(260)} exiting={FadeOutLeft.duration(180)}>
            <Text style={st.title}>Sign in</Text>
            <Text style={st.subtitle}>Enter your mobile number. We'll send you a 6-digit code.</Text>

            <Text style={st.label}>Mobile number</Text>
            <View style={st.phoneRow}>
              <Text style={st.prefix}>+91</Text>
              <View style={st.divider} />
              <TextInput
                style={st.phoneInput}
                placeholder="98765 43210"
                placeholderTextColor={C.mutedFg}
                value={mobile}
                onChangeText={t => setMobile(t.replace(/\D/g, '').slice(0, 10))}
                keyboardType="phone-pad"
                autoComplete="tel-national"
                textContentType="telephoneNumber"
                maxLength={10}
                autoFocus
                returnKeyType="done"
                onSubmitEditing={() => isValidMobile && requestCode(false)}
                accessibilityLabel="Mobile number"
              />
              {isValidMobile && <Ionicons name="checkmark-circle" size={20} color={C.success} />}
            </View>

            <Pressable
              accessibilityRole="button"
              style={({ pressed }) => [st.primary, (!isValidMobile || sending) && st.disabled, pressed && st.pressed]}
              onPress={() => requestCode(false)}
              disabled={!isValidMobile || sending}>
              {sending ? <ActivityIndicator color={C.onPrimary} /> : <Text style={st.primaryText}>Send code</Text>}
            </Pressable>
          </Animated.View>
        ) : (
          <Animated.View key="otp" entering={FadeInRight.duration(260)} exiting={FadeOutLeft.duration(180)}>
            <Text style={st.title}>Enter the code</Text>
            <View style={st.sentRow}>
              <Text style={st.subtitle}>
                Sent to <Text style={st.sentNumber}>+91 {mobile}</Text>
              </Text>
              <Pressable onPress={backToMobile} hitSlop={10} accessibilityRole="button" accessibilityLabel="Change mobile number">
                <Text style={st.link}>Change</Text>
              </Pressable>
            </View>

            <View style={st.otpWrap}>
              <OtpInput
                value={code}
                onChange={c => {
                  setCode(c);
                  if (error && c.length > 0) setError('');
                }}
                onComplete={verify}
                error={!!error}
                shakeKey={shakeKey}
                listenKey={listenKey}
              />
            </View>

            <View style={st.statusRow} accessibilityLiveRegion="polite">
              {error ? (
                <View style={st.errorRow}>
                  <Ionicons name="alert-circle" size={16} color={C.danger} />
                  <Text style={st.errorText}>{error}</Text>
                </View>
              ) : verifying ? (
                <View style={st.errorRow}>
                  <ActivityIndicator size="small" color={C.fg} />
                  <Text style={st.hint}>Checking the code…</Text>
                </View>
              ) : (
                <Text style={st.hint}>The code fills in by itself when the SMS arrives.</Text>
              )}
            </View>

            <Pressable
              accessibilityRole="button"
              style={({ pressed }) => [st.primary, (code.length !== OTP_LENGTH || verifying) && st.disabled, pressed && st.pressed]}
              onPress={() => verify(code)}
              disabled={code.length !== OTP_LENGTH || verifying}>
              {verifying ? <ActivityIndicator color={C.onPrimary} /> : <Text style={st.primaryText}>Verify & sign in</Text>}
            </Pressable>

            <View style={st.resendRow}>
              {countdown > 0 ? (
                <Text style={st.hint}>
                  Resend code in <Text style={st.countdown}>{countdown}s</Text>
                </Text>
              ) : (
                <Pressable onPress={() => requestCode(true)} disabled={sending} hitSlop={10} style={st.resendBtn} accessibilityRole="button">
                  <Text style={st.link}>{sending ? 'Sending…' : 'Resend code'}</Text>
                </Pressable>
              )}
            </View>
          </Animated.View>
        )}

        <View style={st.footer}>
          <Text style={st.hint}>New to Connect Guru? </Text>
          <Pressable onPress={() => router.replace(SIGN_UP)} hitSlop={10} accessibilityRole="button">
            <Text style={st.link}>Sign up</Text>
          </Pressable>
        </View>
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.card },
  scroll: { flexGrow: 1, paddingHorizontal: 24, paddingBottom: 32, width: '100%', maxWidth: 480, alignSelf: 'center' },
  back: { width: TOUCH, height: TOUCH, justifyContent: 'center', marginTop: 4 },

  brand: { alignItems: 'center', marginTop: 8, marginBottom: 28 },
  logo: { width: 72, height: 72 },
  wordmark: { marginTop: 8, fontSize: 22, fontFamily: F.extraBold, color: C.fg, letterSpacing: -0.4 },
  vendorTag: { fontFamily: F.semiBold, color: C.mutedFg, fontSize: 16 },

  title: { fontSize: 26, fontFamily: F.extraBold, color: C.fg, letterSpacing: -0.5 },
  subtitle: { fontSize: 14, fontFamily: F.regular, color: C.mutedFg, marginTop: 6, lineHeight: 20 },
  sentRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  sentNumber: { fontFamily: F.semiBold, color: C.fg },

  label: { fontSize: 13, fontFamily: F.semiBold, color: C.fg, marginTop: 24, marginBottom: 8 },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 56,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.bg,
  },
  prefix: { fontSize: 16, fontFamily: F.semiBold, color: C.fg },
  divider: { width: 1, height: 24, backgroundColor: C.border },
  phoneInput: { flex: 1, fontSize: 17, fontFamily: F.semiBold, color: C.fg, paddingVertical: 0, letterSpacing: 0.5 },

  otpWrap: { marginTop: 24 },
  statusRow: { minHeight: 44, justifyContent: 'center', marginTop: 8 },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  errorText: { flex: 1, fontSize: 13, fontFamily: F.semiBold, color: C.danger, lineHeight: 18 },
  hint: { fontSize: 13, fontFamily: F.regular, color: C.mutedFg },

  primary: {
    marginTop: 20,
    minHeight: 54,
    borderRadius: 999,
    backgroundColor: C.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { fontSize: 16, fontFamily: F.semiBold, color: C.onPrimary },
  disabled: { backgroundColor: C.border },
  pressed: { opacity: 0.88, transform: [{ scale: 0.99 }] },

  resendRow: { alignItems: 'center', marginTop: 12, minHeight: TOUCH, justifyContent: 'center' },
  resendBtn: { minHeight: TOUCH, justifyContent: 'center', paddingHorizontal: 12 },
  countdown: { fontFamily: F.semiBold, color: C.fg },
  link: { fontSize: 14, fontFamily: F.semiBold, color: C.primaryDark },

  footer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 'auto', paddingTop: 24, minHeight: TOUCH },
});
