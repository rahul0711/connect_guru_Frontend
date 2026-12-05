import AsyncStorage from '@react-native-async-storage/async-storage';

export type StoredUser = {
  userId?: number;
  fullName?: string;
  email?: string;
  role?: string;
  expiresAt?: string;
};

/** The logged-in user saved by login/register (`user_data`), or null. */
export async function getStoredUser(): Promise<StoredUser | null> {
  try {
    const raw = await AsyncStorage.getItem('user_data');
    return raw ? (JSON.parse(raw) as StoredUser) : null;
  } catch {
    return null;
  }
}
