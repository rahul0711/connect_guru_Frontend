import Ionicons from '@/components/Icon';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Alert } from '@/components/AppAlert';
import { SafeAreaView } from 'react-native-safe-area-context';

import { KeyboardAwareScrollView } from '@/components/keyboard-aware-scroll-view';
import { getApiErrorMessage } from '@/lib/api-error';
import { forgotPassword, resetPassword } from '@/services/auth';

const ORANGE = '#FF5B00';
const ORANGE_TEXT = '#B83E00'; // orange text on light backgrounds (WCAG AA)
const TEXT = '#000000';
const SECONDARY = '#5E6466';
const BORDER = '#E4E6E7';
const PLACEHOLDER = '#5E6466';
const BG = '#FFFFFF';
const RESEND_SECONDS = 60;
const MIN_PASSWORD = 8;

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [step, setStep] = useState<'mobile' | 'reset'>('mobile');
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [sending, setSending] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [countdown, setCountdown] = useState(0);

  useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => setCountdown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  const isValidMobile = /^[6-9]\d{9}$/.test(mobile);

  const handleSendOtp = async () => {
    if (!isValidMobile) {
      Alert.alert('Invalid Number', 'Enter a valid 10-digit Indian mobile number (starts with 6–9).');
      return;
    }
    try {
      setSending(true);
      const res = await forgotPassword(mobile);
      setOtp('');
      setStep('reset');
      setCountdown(RESEND_SECONDS);
      Alert.alert('OTP Sent', res.message || 'If this number is registered, an OTP has been sent.');
    } catch (err) {
      Alert.alert('Could Not Send OTP', getApiErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  const handleReset = async () => {
    if (!/^\d{4,8}$/.test(otp.trim())) {
      Alert.alert('Invalid OTP', 'Please enter the OTP sent to your mobile.');
      return;
    }
    if (newPassword.length < MIN_PASSWORD) {
      Alert.alert('Weak Password', `Password must be at least ${MIN_PASSWORD} characters.`);
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Passwords Do Not Match', 'Please re-enter the same password in both fields.');
      return;
    }
    try {
      setResetting(true);
      const res = await resetPassword({ mobileNumber: mobile, otp: otp.trim(), newPassword });
      Alert.alert('Password Reset', res.message || 'Your password has been changed. Please log in.', [
        { text: 'Login', onPress: () => router.replace('/login') },
      ]);
    } catch (err) {
      Alert.alert('Reset Failed', getApiErrorMessage(err));
    } finally {
      setResetting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Go back"
          onPress={() => (step === 'reset' ? setStep('mobile') : router.back())}
          style={styles.backBtn}
          hitSlop={8}>
          <Ionicons name="arrow-back" size={22} color="#000000" />
        </Pressable>
        <Text style={styles.headerTitle}>Forgot Password</Text>
        <View style={{ width: 30 }} />
      </View>

      <KeyboardAwareScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {step === 'mobile' ? (
          <>
            <Text style={styles.title}>Reset your password</Text>
            <Text style={styles.subtitle}>Enter your registered mobile number. We'll send you an OTP.</Text>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Mobile Number</Text>
              <View style={styles.inputRow}>
                <Text style={styles.prefix}>+91</Text>
                <TextInput
                  style={styles.input}
                  placeholder="10-digit mobile number"
                  placeholderTextColor={PLACEHOLDER}
                  value={mobile}
                  onChangeText={t => setMobile(t.replace(/[^0-9]/g, '').slice(0, 10))}
                  keyboardType="phone-pad"
                  maxLength={10}
                />
              </View>
            </View>

            <Pressable
              style={({ pressed }) => [styles.btnPrimary, (sending || !isValidMobile) && styles.btnDisabled, pressed && { opacity: 0.88 }]}
              onPress={handleSendOtp}
              disabled={sending}>
              {sending ? <ActivityIndicator color="#000000" /> : <Text style={styles.btnPrimaryText}>Send OTP</Text>}
            </Pressable>
          </>
        ) : (
          <>
            <Text style={styles.title}>Enter OTP & new password</Text>
            <Text style={styles.subtitle}>OTP sent to +91 {mobile}</Text>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>OTP</Text>
              <View style={styles.inputRow}>
                <TextInput
                  style={[styles.input, styles.otpInput]}
                  placeholder="Enter OTP"
                  placeholderTextColor={PLACEHOLDER}
                  value={otp}
                  onChangeText={t => setOtp(t.replace(/[^0-9]/g, '').slice(0, 6))}
                  keyboardType="number-pad"
                  maxLength={6}
                  autoComplete="sms-otp"
                  textContentType="oneTimeCode"
                />
              </View>
              <Pressable onPress={handleSendOtp} disabled={countdown > 0 || sending} style={styles.resendRow}>
                <Text style={[styles.resendText, (countdown > 0 || sending) && { color: SECONDARY }]}>
                  {countdown > 0 ? `Resend OTP in ${countdown}s` : 'Resend OTP'}
                </Text>
              </Pressable>
              <Text style={styles.hint}>After 5 wrong attempts the OTP expires — tap "Resend OTP" for a new one.</Text>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>New Password</Text>
              <View style={styles.inputRow}>
                <TextInput
                  style={styles.input}
                  placeholder={`At least ${MIN_PASSWORD} characters`}
                  placeholderTextColor={PLACEHOLDER}
                  value={newPassword}
                  onChangeText={setNewPassword}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                />
                <Pressable onPress={() => setShowPassword(v => !v)}>
                  <Text style={styles.inputIcon}>{showPassword ?'' :''}</Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Confirm Password</Text>
              <View style={styles.inputRow}>
                <TextInput
                  style={styles.input}
                  placeholder="Re-enter new password"
                  placeholderTextColor={PLACEHOLDER}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                />
              </View>
            </View>

            <Pressable
              style={({ pressed }) => [styles.btnPrimary, resetting && styles.btnDisabled, pressed && { opacity: 0.88 }]}
              onPress={handleReset}
              disabled={resetting}>
              {resetting ? <ActivityIndicator color="#000000" /> : <Text style={styles.btnPrimaryText}>Reset Password</Text>}
            </Pressable>
          </>
        )}
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BG },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F6F6',
  },
  backBtn: { padding: 4, width: 30 },
  headerTitle: { fontSize: 17, fontWeight: '700', color: TEXT, letterSpacing: -0.3 },
  scroll: { padding: 24, paddingBottom: 40 },
  title: { fontSize: 22, fontWeight: '800', color: TEXT, letterSpacing: -0.4 },
  subtitle: { fontSize: 14, color: SECONDARY, marginTop: 6, marginBottom: 24, lineHeight: 20 },
  fieldGroup: { marginBottom: 16 },
  label: { fontSize: 13, fontWeight: '700', color: TEXT, marginBottom: 6 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 14,
    paddingHorizontal: 14,
    backgroundColor: '#F5F6F6',
  },
  prefix: { fontSize: 15, fontWeight: '700', color: TEXT, marginRight: 8 },
  input: { flex: 1, paddingVertical: 13, fontSize: 15, color: TEXT },
  otpInput: { letterSpacing: 6, fontWeight: '700' },
  inputIcon: { fontSize: 18, paddingLeft: 8 },
  resendRow: { alignSelf: 'flex-end', marginTop: 8 },
  resendText: { color: ORANGE_TEXT, fontSize: 13, fontWeight: '700' },
  hint: { fontSize: 11, color: SECONDARY, marginTop: 6 },
  btnPrimary: {
    backgroundColor: ORANGE,
    borderRadius: 50,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 8,
  },
  btnPrimaryText: { color: '#000000', fontSize: 15, fontWeight: '800' },
  btnDisabled: { opacity: 0.5 },
});
