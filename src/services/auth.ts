import AsyncStorage from '@react-native-async-storage/async-storage';

import api, { saveAuthToken } from '@/lib/axios';

export type RegisterPayload = {
  fullName: string;
  phoneNumber: string;
  password?: string;
  email?: string;
  dateOfBirth?: string;
  gender?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  pincode?: string;
  role: 'User' | 'Business';
};

export type RegisterResponse = {
  success: boolean;
  message: string;
  data?: {
    token?: string;
    user?: Record<string, unknown>;
  };
};

// ── Register ─────────────────────────────────────────────────
export async function registerUser(payload: RegisterPayload): Promise<RegisterResponse> {
  const response = await api.post<RegisterResponse>('/auth/register', payload);

  // Persist token & user data locally if returned
  if (response.data?.data?.token) {
    await saveAuthToken(response.data.data.token);
  }
  if (response.data?.data?.user) {
    await AsyncStorage.setItem('user_data', JSON.stringify(response.data.data.user));
  }

  return response.data;
}

// ── Login types ───────────────────────────────────────────────
export type LoginPayload = {
  email: string;   // accepts email OR phone number
  password: string;
};

export type LoginData = {
  token: string;
  userId: number;
  fullName: string;
  email: string;
  role: string;
  expiresAt: string;
};

export type LoginResponse = {
  success: boolean;
  message: string;
  data?: LoginData;
};

// ── Login ─────────────────────────────────────────────────────
export async function loginUser(payload: LoginPayload): Promise<LoginResponse> {
  const response = await api.post<LoginResponse>('/auth/login', payload);

  const d = response.data?.data;
  if (d?.token) {
    await saveAuthToken(d.token);
    await AsyncStorage.setItem(
      'user_data',
      JSON.stringify({
        userId: d.userId,
        fullName: d.fullName,
        email: d.email,
        role: d.role,
        expiresAt: d.expiresAt,
      }),
    );
  }

  return response.data;
}

// ────────────────────────────────────────────────────────────────
// OTP Auth
// ────────────────────────────────────────────────────────────────

export type SendOtpResponse = {
  success: boolean;
  message: string;
};

/** POST /api/Auth/send-otp */
export async function sendOtp(mobileNumber: string): Promise<SendOtpResponse> {
  const response = await api.post<SendOtpResponse>('/Auth/send-otp', { mobileNumber });
  return response.data;
}

export type RegisterOtpPayload = {
  fullName: string;
  mobileNumber: string;
  otp: string;
  gender?: string;
  dateOfBirth?: string;
  email?: string;
  /** Customer app sign-up always creates a 'User' account. */
  role?: 'User' | 'Business';
};

/** POST /api/Auth/register-otp */
export async function registerOtp(payload: RegisterOtpPayload): Promise<LoginResponse> {
  const response = await api.post<LoginResponse>('/Auth/register-otp', payload);

  const d = response.data?.data;
  if (d?.token) {
    await saveAuthToken(d.token);
    await AsyncStorage.setItem(
      'user_data',
      JSON.stringify({
        userId: d.userId,
        fullName: d.fullName,
        email: d.email,
        role: d.role,
        expiresAt: d.expiresAt,
      }),
    );
  }

  return response.data;
}

export type LoginOtpPayload = {
  mobileNumber: string;
  otp: string;
};

/** POST /api/Auth/login-otp */
export async function loginOtp(payload: LoginOtpPayload): Promise<LoginResponse> {
  const response = await api.post<LoginResponse>('/Auth/login-otp', payload);

  const d = response.data?.data;
  if (d?.token) {
    await saveAuthToken(d.token);
    await AsyncStorage.setItem(
      'user_data',
      JSON.stringify({
        userId: d.userId,
        fullName: d.fullName,
        email: d.email,
        role: d.role,
        expiresAt: d.expiresAt,
      }),
    );
  }

  return response.data;
}

// ────────────────────────────────────────────────────────────────
// Forgot / reset password (OTP to mobile)
// ────────────────────────────────────────────────────────────────

/** POST /api/auth/forgot-password — same message whether or not the number is registered */
export async function forgotPassword(mobileNumber: string): Promise<SendOtpResponse> {
  const response = await api.post<SendOtpResponse>('/auth/forgot-password', { mobileNumber });
  return response.data;
}

export type ResetPasswordPayload = {
  mobileNumber: string;
  otp: string;
  /** min 8 chars */
  newPassword: string;
};

/** POST /api/auth/reset-password — 400 "Invalid or expired OTP." */
export async function resetPassword(payload: ResetPasswordPayload): Promise<SendOtpResponse> {
  const response = await api.post<SendOtpResponse>('/auth/reset-password', payload);
  return response.data;
}
