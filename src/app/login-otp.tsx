import { Redirect } from 'expo-router';

/** Sign-in is OTP-only now and lives at /login; this keeps old links working. */
export default function LoginOtpRedirect() {
  return <Redirect href="/login" />;
}
