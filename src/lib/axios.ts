import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import { router } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// ── Base URL ──────────────────────────────────────────────
export const BASE_URL = 'https://api.connectguru.in/api/';

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

// ── Auth token, kept in memory and persisted in SecureStore (AsyncStorage on web) ──
const TOKEN_KEY = 'auth_token';
const USER_KEY = 'user_data';
const USE_SECURE_STORE = Platform.OS !== 'web';
let authToken: string | null | undefined;
let tokenLoadPromise: Promise<string | null> | null = null;
let handlingUnauthorized = false;

export async function getAuthToken(): Promise<string | null> {
  if (authToken !== undefined) return authToken;
  if (!tokenLoadPromise) {
    tokenLoadPromise = (async () => {
      let token: string | null = null;
      if (USE_SECURE_STORE) {
        token = await SecureStore.getItemAsync(TOKEN_KEY).catch(() => null);
        // Migrate legacy plaintext token out of AsyncStorage on upgrade.
        if (!token) {
          const legacy = await AsyncStorage.getItem(TOKEN_KEY).catch(() => null);
          if (legacy) {
            await SecureStore.setItemAsync(TOKEN_KEY, legacy).catch(() => {});
            await AsyncStorage.removeItem(TOKEN_KEY).catch(() => {});
            token = legacy;
          }
        }
      } else {
        token = await AsyncStorage.getItem(TOKEN_KEY).catch(() => null);
      }
      authToken = token;
      return token;
    })().finally(() => {
      tokenLoadPromise = null;
    });
  }
  return tokenLoadPromise;
}

export async function saveAuthToken(token: string) {
  authToken = token;
  clearApiCache();
  if (USE_SECURE_STORE) {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
    await AsyncStorage.removeItem(TOKEN_KEY).catch(() => {});
  } else {
    await AsyncStorage.setItem(TOKEN_KEY, token);
  }
}

/** Sign-out: forget the token, the saved user and every cached response. */
export async function clearSession() {
  authToken = null;
  clearApiCache();
  await Promise.all([
    USE_SECURE_STORE ? SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => {}) : Promise.resolve(),
    AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]).catch(() => {}),
  ]);
}

// ── Request interceptor: attach token if present ──────────
api.interceptors.request.use(
  async (config) => {
    const token = await getAuthToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

// ── Response interceptor: dev logging and 401 session expiry ─────────────────────
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (__DEV__) {
      // console.log (not warn/error): warnings show a LogBox toast in dev that
      // covers bottom buttons. Screens show their own Alert for handled errors.
      console.log('[API Error]', error?.response?.data ?? error.message);
    }

    const status = error?.response?.status;
    const reqUrl = String(error?.config?.url ?? '').replace(/^\/+/, '').toLowerCase();
    const hadAuthHeader = Boolean(error?.config?.headers?.Authorization);

    if (status === 401 && hadAuthHeader && !reqUrl.startsWith('auth/') && !handlingUnauthorized) {
      handlingUnauthorized = true;
      clearSession()
        .catch(() => {})
        .finally(() => {
          try {
            router.replace('/');
          } catch {
            // Router may not be mounted yet during early boot.
          }
          setTimeout(() => {
            handlingUnauthorized = false;
          }, 2000);
        });
    }

    return Promise.reject(error);
  },
);

// ── GET de-duplication + cache for catalogue data (stale-while-revalidate) ──────────────
// Identical GETs in flight share one request. Catalogue lists are kept in memory for 60 s and
// also saved on the phone: when a screen opens, the last saved copy is returned instantly and a
// fresh copy is fetched in the background for next time (the /businesses endpoint is slow).
// Any write (POST/PUT/PATCH/DELETE) or pull-to-refresh clears both.
const CACHE_TTL_MS = 60_000;
const DISK_PREFIX = 'api_cache:';
const DISK_MAX_AGE_MS = 24 * 60 * 60_000;
const CACHEABLE = [/^\/?categories\/?$/i, /^\/?businesses\/?$/i, /^\/?advertisements\/?$/i, /^\/?following\/?$/i];
const inflight = new Map<string, Promise<any>>();
const cache = new Map<string, { at: number; res: any }>();
const defaultAdapter = axios.getAdapter(api.defaults.adapter);

/** Only small, list-style requests are saved on the phone (not every search query). */
const persistable = (params: any) =>
  Object.keys(params ?? {}).every(k => ['page', 'pageSize', 'placement'].includes(k));

const slim = (res: any) => ({ data: res.data, status: res.status, statusText: res.statusText, headers: {} });

function fetchFresh(config: any, key: string, cacheable: boolean, persist: boolean) {
  const pending = inflight.get(key);
  if (pending) return pending;
  const t0 = Date.now();
  const p = defaultAdapter(config)
    .then(res => {
      if (__DEV__) console.log(`[API] GET ${config.url} ${Date.now() - t0}ms`);
      if (cacheable) {
        cache.set(key, { at: Date.now(), res });
        if (persist) AsyncStorage.setItem(DISK_PREFIX + key, JSON.stringify({ at: Date.now(), res: slim(res) })).catch(() => {});
      }
      return res;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

api.defaults.adapter = async config => {
  const method = (config.method ?? 'get').toLowerCase();
  if (method !== 'get') {
    // A write only invalidates lists under the same top-level path (e.g. POST /following/12 → /following).
    const top = String(config.url ?? '').replace(/^\/+/, '').split(/[/?]/)[0];
    clearApiCache(top);
    const t0 = Date.now();
    const res = await defaultAdapter(config);
    if (__DEV__) console.log(`[API] ${method.toUpperCase()} ${config.url} ${Date.now() - t0}ms`);
    return res;
  }
  const key = `${config.url}?${JSON.stringify(config.params ?? {})}|${String(config.headers?.Authorization ?? '')}`;
  const cacheable = CACHEABLE.some(r => r.test(config.url ?? ''));
  const persist = cacheable && persistable(config.params);

  if (cacheable) {
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < CACHE_TTL_MS) return { ...hit.res, config };
    if (persist && !hit) {
      const saved = await AsyncStorage.getItem(DISK_PREFIX + key).catch(() => null);
      if (saved) {
        try {
          const { at, res } = JSON.parse(saved);
          if (Date.now() - at < DISK_MAX_AGE_MS) {
            cache.set(key, { at: 0, res }); // shown now, but counts as stale
            fetchFresh(config, key, true, true).catch(() => {}); // refresh in the background
            return { ...res, config, request: {} };
          }
        } catch {}
      }
    }
  }
  const res = await fetchFresh(config, key, cacheable, persist);
  return { ...res, config };
};

/** Forget cached responses, in memory and on the phone (pull-to-refresh, writes, sign-in/out). */
export function clearApiCache(onlyPath?: string) {
  const matches = (key: string) => !onlyPath || key.replace(/^\/+/, '').toLowerCase().startsWith(onlyPath.toLowerCase());
  for (const k of [...cache.keys()]) if (matches(k)) cache.delete(k);
  AsyncStorage.getAllKeys()
    .then(keys => {
      const mine = keys.filter(k => k.startsWith(DISK_PREFIX) && matches(k.slice(DISK_PREFIX.length)));
      if (mine.length) return AsyncStorage.multiRemove(mine);
    })
    .catch(() => {});
}

/** Start loading the home screen's lists early (e.g. during the welcome intro). */
export function prefetchHome() {
  for (const [url, params] of [['/categories'], ['/businesses'], ['/advertisements', { placement: 'Home' }]] as const) {
    api.get(url, { params }).catch(() => {});
  }
}

export default api;
