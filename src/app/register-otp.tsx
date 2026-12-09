import Ionicons from '@/components/Icon';
import { useRouter } from 'expo-router';
import { apiMessage, getApiErrorMessage } from '@/lib/api-error';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { enterApp, IS_VENDOR_APP } from '@/lib/app-variant';
import { Redirect } from 'expo-router';
import { Alert } from '@/components/AppAlert';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';

import { KeyboardAwareScrollView } from '@/components/keyboard-aware-scroll-view';
import { OtpInput } from '@/components/OtpInput';
import { registerOtp, sendOtp } from '@/services/auth';

const ORANGE = '#FF5B00';
const ORANGE_TEXT = '#B83E00'; // orange text on light backgrounds (WCAG AA)
const BORDER = '#E4E6E7';
const PLACEHOLDER = '#5E6466';
const TEXT = '#000000';
const SECONDARY = '#5E6466';
const BG = '#FFFFFF';
const GREEN = '#166534';

const OTP_LENGTH = 6;
const RESEND_SECONDS = 60;

type Gender = 'Male' | 'Female' | 'Other';
type Step = 'details' | 'otp';

const GENDERS: Gender[] = ['Male', 'Female', 'Other'];

export default function RegisterOtpScreen() {
  // Vendor app: shop accounts are created on /register (role Business), never here.
  if (IS_VENDOR_APP) return <Redirect href="/register" />;
  return <CustomerRegisterOtp />;
}

function CustomerRegisterOtp() {
  const router = useRouter();

  // ── Steps ──────────────────────────────────────────────────
  const [step, setStep] = useState<Step>('details');

  // ── Registration fields ────────────────────────────────────
  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [gender, setGender] = useState<Gender | ''>('');
  const [dob, setDob] = useState(''); // YYYY-MM-DD
  const [genderPickerVisible, setGenderPickerVisible] = useState(false);

  // ── OTP state ──────────────────────────────────────────────
  const [otpValue, setOtpValue] = useState('');
  const [otpError, setOtpError] = useState('');
  const [shakeKey, setShakeKey] = useState(0);
  const [listenKey, setListenKey] = useState(0);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [resendCountdown, setResendCountdown] = useState(0);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── Countdown ──────────────────────────────────────────────
  useEffect(() => {
    if (resendCountdown <= 0) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }
    timerRef.current = setInterval(() => {
      setResendCountdown(prev => {
        if (prev <= 1) { clearInterval(timerRef.current!); return 0; }
        return prev - 1;
      });
    }, 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [resendCountdown]);

  const isValidMobile = /^[6-9]\d{9}$/.test(mobile);
  const isValidName = fullName.trim().length >= 2;

  // ── Send OTP ───────────────────────────────────────────────
  const handleSendOtp = async () => {
    if (!isValidName) { Alert.alert('Name Required', 'Please enter your full name (at least 2 characters).'); return; }
    if (!isValidMobile) { Alert.alert('Invalid Number', 'Enter a valid 10-digit Indian mobile number (starts with 6–9).'); return; }

    try {
      setSendingOtp(true);
      const res = await sendOtp(mobile);
      if (res.success) {
        setOtpValue(''); setOtpError('');
        setStep('otp');
        setResendCountdown(RESEND_SECONDS);
        setListenKey(k => k + 1);
      } else {
        Alert.alert('Failed to Send OTP', apiMessage(res));
      }
    } catch (err: any) {
      const status = err?.response?.status;
      const msg = err?.response?.data?.message;
      if (status === 502) {
        Alert.alert('SMS Delivery Failed', getApiErrorMessage(err));
      } else if (status === 400) {
        Alert.alert('Invalid Number', getApiErrorMessage(err));
      } else {
        Alert.alert('Error', getApiErrorMessage(err));
      }
    } finally {
      setSendingOtp(false);
    }
  };

  // ── Resend OTP ─────────────────────────────────────────────
  const handleResend = async () => {
    if (resendCountdown > 0) return;
    try {
      setSendingOtp(true);
      const res = await sendOtp(mobile);
      if (res.success) {
        setOtpValue(''); setOtpError('');
        setResendCountdown(RESEND_SECONDS);
        Alert.alert('OTP Resent', 'A fresh OTP was sent to +91 ' + mobile + '.\nThe previous OTP is now invalid.');
        setListenKey(k => k + 1);
      }
    } catch (err: any) {
      Alert.alert('Error', getApiErrorMessage(err));
    } finally {
      setSendingOtp(false);
    }
  };

  const isOtpComplete = otpValue.length === OTP_LENGTH;

  // ── Register ───────────────────────────────────────────────
  const handleRegister = async () => {
    if (!isOtpComplete) { Alert.alert('Incomplete OTP', 'Please enter all 6 digits.'); return; }

    try {
      setRegistering(true);

      const payload: any = {
        fullName: fullName.trim(),
        mobileNumber: mobile,
        otp: otpValue,
        role: 'User', // customer app: customer accounts only
      };
      if (email.trim()) payload.email = email.trim();
      if (gender) payload.gender = gender;
      if (dob.trim()) payload.dateOfBirth = dob.trim();

      const res = await registerOtp(payload);

      if (res.success && res.data?.token) {
        Alert.alert(
          'Welcome to Connect Guru',
          apiMessage(res),
          [
            {
              text: 'Complete Profile',
              onPress: () => {
                enterApp(router, res.data!.role);
              },
            },
          ],
        );
      } else {
        Alert.alert('Registration Failed', apiMessage(res));
      }
    } catch (err: any) {
      const status = err?.response?.status;
      const msg = getApiErrorMessage(err);
      if (status === 409) {
        Alert.alert(
          'Account Already Exists',
          getApiErrorMessage(err),
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Login Instead', onPress: () => router.replace('/login') },
          ],
        );
      } else if (status === 400) {
        setOtpError(getApiErrorMessage(err));
        setShakeKey(k => k + 1);
        setTimeout(() => setOtpValue(''), 450);
      } else {
        Alert.alert('Error', getApiErrorMessage(err));
      }
    } finally {
      setRegistering(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={{ flex: 1 }}>
        <KeyboardAwareScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>

          {/* ── Back ── */}
          <Pressable accessibilityRole="button" accessibilityLabel="Go back"
            style={styles.backBtn}
            onPress={() => {
              if (step === 'otp') { setStep('details'); setOtpValue(''); setOtpError(''); }
              else router.back();
            }}>
            <Ionicons name="arrow-back" size={22} color="#000000" />
          </Pressable>

          {/* ── Header ── */}
          <View style={styles.headerSection}>
            <Image
              source={require('@/assets/logo/logo-small.webp')}
              style={styles.logo}
              contentFit="contain"
              accessibilityLabel="Connect Guru logo"
            />
            <Text style={styles.wordmark}>
              Connect<Text style={{ color: ORANGE_TEXT }}>Guru</Text>
            </Text>
            <Text style={styles.title}>
              {step === 'details' ? 'Create Account' : 'Verify Your Number'}
            </Text>
            <Text style={styles.subtitle}>
              {step === 'details'
                ? 'Join ConnectGuru — no password needed!'
                : `OTP sent to +91 ${mobile}\nEnter the 6-digit code to confirm`}
            </Text>
          </View>

          {/* ── Step Indicator ── */}
          <View style={styles.stepRow}>
            <View style={styles.stepItem}>
              <View style={[styles.stepDot, styles.stepDotActive]}><Text style={styles.stepDotText}>1</Text></View>
              <Text style={[styles.stepLabel, styles.stepLabelActive]}>Details</Text>
            </View>
            <View style={[styles.stepLine, step === 'otp' && styles.stepLineActive]} />
            <View style={styles.stepItem}>
              <View style={[styles.stepDot, step === 'otp' && styles.stepDotActive]}>
                <Text style={[styles.stepDotText, step === 'otp' && styles.stepDotTextActive]}>2</Text>
              </View>
              <Text style={[styles.stepLabel, step === 'otp' && styles.stepLabelActive]}>Verify</Text>
            </View>
          </View>

          {/* ══════ STEP 1: Registration Details ══════ */}
          {step === 'details' && (
            <>
              {/* Full Name */}
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Full Name <Text style={styles.required}>*</Text></Text>
                <View style={styles.inputRow}>
                  <TextInput
                    style={styles.input}
                    placeholder="Rahul Sharma"
                    placeholderTextColor={PLACEHOLDER}
                    value={fullName}
                    onChangeText={setFullName}
                    autoCapitalize="words"
                    returnKeyType="next"
                  />
                  <Ionicons name="person-outline" size={17} color={'#000000'} />
                </View>
              </View>

              {/* Mobile Number */}
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Mobile Number <Text style={styles.required}>*</Text></Text>
                <View style={styles.inputRow}>
                  <View style={styles.countryCodeBox}>
                    <Text style={styles.countryCode}>🇮🇳 +91</Text>
                  </View>
                  <View style={styles.dividerV} />
                  <TextInput
                    style={styles.input}
                    placeholder="9876543210"
                    placeholderTextColor={PLACEHOLDER}
                    value={mobile}
                    onChangeText={setMobile}
                    keyboardType="phone-pad"
                    maxLength={10}
                  />
                  {isValidMobile && <Ionicons name="checkmark" size={19} color={GREEN} />}
                </View>
              </View>

              {/* Email (optional) */}
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Email <Text style={styles.optional}>(optional)</Text></Text>
                <View style={styles.inputRow}>
                  <TextInput
                    style={styles.input}
                    placeholder="rahul@example.com"
                    placeholderTextColor={PLACEHOLDER}
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                  />
                  <Ionicons name="mail-outline" size={17} color={'#000000'} />
                </View>
              </View>

              {/* Gender (optional) */}
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Gender <Text style={styles.optional}>(optional)</Text></Text>
                <Pressable
                  style={[styles.inputRow, styles.pickerRow]}
                  onPress={() => setGenderPickerVisible(true)}>
                  <Text style={[styles.input, { paddingVertical: Platform.OS === 'ios' ? 14 : 11, color: gender ? TEXT : PLACEHOLDER }]}>
                    {gender || 'Select gender'}
                  </Text>
                  <Text style={styles.inputIcon}>▾</Text>
                </Pressable>
              </View>

              {/* Date of Birth (optional) */}
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Date of Birth <Text style={styles.optional}>(optional)</Text></Text>
                <View style={styles.inputRow}>
                  <TextInput
                    style={styles.input}
                    placeholder="YYYY-MM-DD  (e.g. 1995-05-15)"
                    placeholderTextColor={PLACEHOLDER}
                    value={dob}
                    onChangeText={setDob}
                    keyboardType="numbers-and-punctuation"
                    maxLength={10}
                  />
                  <Ionicons name="cake-outline" size={17} color={'#000000'} />
                </View>
              </View>

              {/* Submit → Send OTP */}
              <Pressable
                style={({ pressed }) => [styles.btn, (!isValidName || !isValidMobile || sendingOtp) && styles.btnDisabled, pressed && styles.btnPressed]}
                onPress={handleSendOtp}
                disabled={!isValidName || !isValidMobile || sendingOtp}>
                {sendingOtp
                  ? <ActivityIndicator color="#000000" />
                  : <Text style={styles.btnText}>Send OTP →</Text>}
              </Pressable>

              {/* Footer */}
              <View style={styles.footerRow}>
                <Text style={styles.footerText}>Already have an account? </Text>
                <Pressable onPress={() => router.replace('/login')}>
                  <Text style={styles.footerLink}>Login with OTP</Text>
                </Pressable>
              </View>
              {/* <View style={[styles.footerRow, { marginTop: 8 }]}>
                <Text style={styles.footerText}>Prefer email/password? </Text>
                <Pressable onPress={() => router.replace('/register')}>
                  <Text style={styles.footerLink}>Classic Sign Up</Text>
                </Pressable>
              </View> */}
            </>
          )}

          {/* ══════ STEP 2: OTP Verification ══════ */}
          {step === 'otp' && (
            <>
              <View style={styles.otpBoxRow}>
                <OtpInput
                  value={otpValue}
                  onChange={c => { setOtpValue(c); if (otpError && c) setOtpError(''); }}
                  error={!!otpError}
                  shakeKey={shakeKey}
                  listenKey={listenKey}
                />
                {otpError ? (
                  <View style={styles.otpErrorRow} accessibilityLiveRegion="polite">
                    <Ionicons name="alert-circle" size={16} color="#C81E1E" />
                    <Text style={styles.otpErrorText}>{otpError}</Text>
                  </View>
                ) : null}
              </View>

              {/* Resend */}
              <View style={styles.resendRow}>
                {resendCountdown > 0 ? (
                  <Text style={styles.resendCountdown}>
                    Resend in <Text style={{ color: ORANGE_TEXT, fontWeight: '700' }}>{resendCountdown}s</Text>
                  </Text>
                ) : (
                  <Pressable onPress={handleResend} disabled={sendingOtp}>
                    <Text style={styles.resendLink}>{sendingOtp ?'Sending...' :'Resend OTP'}</Text>
                  </Pressable>
                )}
              </View>

              <Text style={styles.otpNote}>
                 Each OTP is single-use and expires in 5 minutes. Resending invalidates the previous OTP.
              </Text>

              {/* Register button */}
              <Pressable
                style={({ pressed }) => [styles.btn, (!isOtpComplete || registering) && styles.btnDisabled, pressed && styles.btnPressed]}
                onPress={handleRegister}
                disabled={!isOtpComplete || registering}>
                {registering
                  ? <ActivityIndicator color="#000000" />
                  :<Text style={styles.btnText}>Create Account</Text>}
              </Pressable>

              <Pressable
                style={styles.changeNumberBtn}
                onPress={() => { setStep('details'); setOtpValue(''); setOtpError(''); }}>
                <Text style={styles.changeNumberText}>← Edit details / Change number</Text>
              </Pressable>
            </>
          )}

        </KeyboardAwareScrollView>
      </View>

      {/* ── Gender Picker Modal ── */}
      <Modal visible={genderPickerVisible} transparent animationType="fade">
        <Pressable style={styles.modalOverlay} onPress={() => setGenderPickerVisible(false)}>
          <View style={styles.pickerModal}>
            <Text style={styles.pickerTitle}>Select Gender</Text>
            {GENDERS.map(g => (
              <Pressable
                key={g}
                style={[styles.pickerOption, gender === g && styles.pickerOptionActive]}
                onPress={() => { setGender(g); setGenderPickerVisible(false); }}>
                <Text style={[styles.pickerOptionText, gender === g && styles.pickerOptionTextActive]}>
                  {g === 'Male' ?'Male' : g === 'Female' ?'Female' :'Other'}
                </Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BG },
  scroll: { paddingHorizontal: 24, paddingBottom: 48 },

  backBtn: { marginTop: 8, alignSelf: 'flex-start', padding: 4, marginBottom: 4 },

  /* Header */
  headerSection: { alignItems: 'center', marginTop: 8, marginBottom: 4 },
  logo: { width: 72, height: 72 },
  wordmark: { fontSize: 18, fontWeight: '800', color: TEXT, marginTop: 6, marginBottom: 14, letterSpacing: -0.2 },
  title: { fontSize: 24, fontWeight: '800', color: TEXT, textAlign: 'center', letterSpacing: -0.3 },
  subtitle: { fontSize: 13, color: SECONDARY, textAlign: 'center', marginTop: 6, lineHeight: 20 },

  /* Step Indicator */
  stepRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginVertical: 22, gap: 0 },
  stepItem: { alignItems: 'center', gap: 4 },
  stepDot: {
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: BORDER, justifyContent: 'center', alignItems: 'center',
  },
  stepDotActive: { backgroundColor: ORANGE },
  stepDotText: { fontSize: 12, fontWeight: '700', color: SECONDARY },
  stepDotTextActive: { color: '#000000' },
  stepLine: { width: 50, height: 3, backgroundColor: BORDER, marginHorizontal: 6, marginBottom: 14 },
  stepLineActive: { backgroundColor: ORANGE },
  stepLabel: { fontSize: 10, fontWeight: '600', color: SECONDARY },
  stepLabelActive: { color: ORANGE_TEXT },

  /* Fields */
  fieldGroup: { marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '600', color: TEXT, marginBottom: 6 },
  required: { color: '#C81E1E' },
  optional: { color: SECONDARY, fontWeight: '400', fontSize: 11 },
  inputRow: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1.5, borderColor: BORDER, borderRadius: 14,
    paddingHorizontal: 14, backgroundColor: '#F5F6F6', height: 52,
  },
  pickerRow: { height: 52 },
  countryCodeBox: { paddingRight: 10 },
  countryCode: { fontSize: 14, fontWeight: '600', color: TEXT },
  dividerV: { width: 1, height: 22, backgroundColor: BORDER, marginRight: 10 },
  input: { flex: 1, fontSize: 15, color: TEXT, paddingVertical: 0 },
  inputIcon: { fontSize: 16, marginLeft: 6 },
  checkIcon: { fontSize: 18, color: GREEN, fontWeight: '700' },

  /* OTP Boxes */
  otpBoxRow: { marginBottom: 20 },
  otpErrorRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 },
  otpErrorText: { flex: 1, fontSize: 13, fontWeight: '600', color: '#C81E1E', lineHeight: 18 },
  otpBox: {
    width: 46, height: 56, borderRadius: 12,
    borderWidth: 1.5, borderColor: BORDER, backgroundColor: '#F5F6F6',
    textAlign: 'center', fontSize: 22, fontWeight: '800', color: TEXT,
  },
  otpBoxFilled: { borderColor: ORANGE, backgroundColor: '#FFEDE3' },

  /* Resend */
  resendRow: { alignItems: 'center', marginBottom: 10 },
  resendCountdown: { fontSize: 13, color: SECONDARY },
  resendLink: { fontSize: 13, color: ORANGE_TEXT, fontWeight: '700' },
  otpNote: { fontSize: 11, color: SECONDARY, textAlign: 'center', marginBottom: 20, lineHeight: 17 },

  changeNumberBtn: { alignItems: 'center', marginTop: 16 },
  changeNumberText: { fontSize: 13, color: SECONDARY, fontWeight: '600' },

  /* Button */
  btn: {
    backgroundColor: ORANGE, borderRadius: 50, paddingVertical: 16, alignItems: 'center',
    shadowColor: ORANGE, shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 6,
  },
  btnDisabled: { backgroundColor: '#E4E6E7', shadowOpacity: 0 },
  btnPressed: { opacity: 0.85 },
  btnText: { color: '#000000', fontSize: 16, fontWeight: '700', letterSpacing: 0.3 },

  /* Footer */
  footerRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 20 },
  footerText: { fontSize: 13, color: SECONDARY },
  footerLink: { fontSize: 13, color: ORANGE_TEXT, fontWeight: '700' },

  /* Gender Modal */
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 30 },
  pickerModal: { backgroundColor: '#FFF', borderRadius: 20, overflow: 'hidden' },
  pickerTitle: { fontSize: 15, fontWeight: '700', color: TEXT, padding: 16, borderBottomWidth: 1, borderBottomColor: BORDER },
  pickerOption: { padding: 16, borderBottomWidth: 1, borderBottomColor: BORDER },
  pickerOptionActive: { backgroundColor: '#FFEDE3' },
  pickerOptionText: { fontSize: 15, color: TEXT },
  pickerOptionTextActive: { color: ORANGE_TEXT, fontWeight: '700' },
});
