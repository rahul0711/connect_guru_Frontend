/**
 * Small building blocks shared by the rewards screens (customer, shop owner and support).
 */
import Ionicons from '@/components/Icon';
import { SkeletonList } from '@/components/Skeleton';
import { HOME } from '@/lib/app-variant';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import qrcode from 'qrcode-generator';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  type StyleProp,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';

import { getApiErrorMessage, isNotFound } from '@/lib/api-error';
import { PressScale, Shine } from '@/components/motion';
import { C, SHADOW } from '@/lib/brand';

type IconName = keyof typeof Ionicons.glyphMap;
export type Tone = 'primary' | 'success' | 'warning' | 'danger' | 'muted' | 'navy' | 'info';

const TONES: Record<Tone, { bg: string; fg: string }> = {
  primary: { bg: C.primarySoft, fg: C.primary },
  success: { bg: C.successSoft, fg: C.success },
  warning: { bg: C.warningSoft, fg: C.warningFg },
  danger: { bg: C.dangerSoft, fg: C.danger },
  muted: { bg: C.muted, fg: C.mutedFg },
  navy: { bg: C.navy, fg: '#FFFFFF' },
  info: { bg: C.infoSoft, fg: C.info },
};

export const toneColors = (t: Tone) => TONES[t];

// ─────────────────────────── Data loading ───────────────────────────

export type LoadState<T> = {
  data: T | undefined;
  loading: boolean;
  refreshing: boolean;
  /** The endpoint isn't on the server yet (404) — show "coming soon" instead of an error. */
  notReady: boolean;
  /** Server message for `notReady`, when it sent one. */
  notReadyMessage?: string;
  error: string | null;
  reload: () => void;
  refresh: () => void;
  setData: (d: T) => void;
};

/**
 * Loads `fn` when the screen is focused (and again on pull-to-refresh).
 * A 404 is reported as `notReady` because the rewards API may not be deployed yet.
 */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[] = []): LoadState<T> {
  const [data, setData] = useState<T>();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notReady, setNotReady] = useState(false);
  const [notReadyMessage, setNotReadyMessage] = useState<string>();
  const seq = useRef(0);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(fn, deps);

  const load = useCallback(
    async (mode: 'initial' | 'refresh' | 'silent') => {
      const id = ++seq.current;
      if (mode === 'initial') setLoading(true);
      if (mode === 'refresh') setRefreshing(true);
      try {
        const d = await run();
        if (id !== seq.current) return;
        setData(d);
        setError(null);
        setNotReady(false);
      } catch (err) {
        if (id !== seq.current) return;
        if (isNotFound(err)) {
          setNotReady(true);
          const msg = (err as any)?.response?.data?.message;
          setNotReadyMessage(typeof msg === 'string' && msg ? msg : undefined);
        } else {
          setError(getApiErrorMessage(err));
        }
      } finally {
        if (id === seq.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [run],
  );

  const loaded = useRef(false);
  useFocusEffect(
    useCallback(() => {
      load(loaded.current ? 'silent' : 'initial');
      loaded.current = true;
    }, [load]),
  );

  return {
    data,
    loading,
    refreshing,
    notReady,
    notReadyMessage,
    error,
    reload: () => load('initial'),
    refresh: () => load('refresh'),
    setData,
  };
}

// ─────────────────────────── Layout ───────────────────────────

export function ScreenHeader({
  title,
  subtitle,
  back = true,
  fallback = HOME,
  right,
}: {
  title: string;
  subtitle?: string;
  back?: boolean;
  fallback?: Href;
  right?: ReactNode;
}) {
  const router = useRouter();
  return (
    <View style={s.header}>
      {back && (
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace(fallback))}
          style={s.backBtn}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Go back">
          <Ionicons name="arrow-back" size={22} color={C.fg} />
        </Pressable>
      )}
      <View style={{ flex: 1 }}>
        <Text style={[s.headerTitle, !back && { fontSize: 30 }]} numberOfLines={1} accessibilityRole="header">
          {title}
        </Text>
        {!!subtitle && (
          <Text style={s.headerSub} numberOfLines={1}>
            {subtitle}
          </Text>
        )}
      </View>
      {right}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function SectionLabel({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={style}>
      <Text style={s.sectionLabel}>{children}</Text>
    </View>
  );
}

export function Pill({ label, tone = 'muted', icon }: { label: string; tone?: Tone; icon?: IconName }) {
  const t = TONES[tone];
  return (
    <View style={[s.pill, { backgroundColor: t.bg }]}>
      {icon && <Ionicons name={icon} size={12} color={t.fg} />}
      <Text style={[s.pillText, { color: t.fg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

export function Banner({
  text,
  tone = 'muted',
  icon = 'information-circle-outline',
  style,
}: {
  text: string;
  tone?: Tone;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
}) {
  const t = TONES[tone];
  return (
    <View style={[s.banner, { backgroundColor: t.bg }, style]}>
      <Ionicons name={icon} size={18} color={tone === 'muted' ? C.fg : t.fg} style={{ marginTop: 1 }} />
      <Text style={[s.bannerText, { color: tone === 'muted' ? C.mutedFg : t.fg }]}>{text}</Text>
    </View>
  );
}

export function IconBubble({ icon, tone = 'primary', size = 44 }: { icon: IconName; tone?: Tone; size?: number }) {
  const t = TONES[tone];
  return (
    <View style={[s.bubble, { width: size, height: size, borderRadius: size / 2, backgroundColor: t.bg }]}>
      <Ionicons name={icon} size={size * 0.45} color={t.fg} />
    </View>
  );
}

// ─────────────────────────── Buttons ───────────────────────────

export function GradientButton({
  label,
  onPress,
  disabled,
  loading,
  icon,
  style,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
}) {
  const off = disabled || loading;
  return (
    <PressScale
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityState={{ disabled: off, busy: loading }}
      style={[s.btnShadow, { opacity: off ? 0.55 : 1 }, style]}>
      <View style={[s.btn, { backgroundColor: C.primary, overflow: 'hidden' }]}>
        {!off && <Shine />}
        {loading ? (
          <ActivityIndicator color="#000000" />
        ) : (
          <>
            {icon && <Ionicons name={icon} size={18} color="#000000" />}
            <Text style={s.btnText}>{label}</Text>
          </>
        )}
      </View>
    </PressScale>
  );
}

export function Button({
  label,
  onPress,
  variant = 'outline',
  disabled,
  loading,
  icon,
  style,
  compact,
}: {
  label: string;
  onPress: () => void;
  variant?: 'outline' | 'navy' | 'success' | 'primary' | 'dark' | 'stone' | 'dangerSoft' | 'soft' | 'ghostLight';
  disabled?: boolean;
  loading?: boolean;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
}) {
  const v = {
    outline: { bg: C.card, fg: C.fg, border: C.border },
    navy: { bg: C.navy, fg: '#fff', border: C.navy },
    success: { bg: C.success, fg: '#fff', border: C.success },
    primary: { bg: C.primary, fg: C.onPrimary, border: C.primary },
    dark: { bg: '#18181B', fg: '#FFFFFF', border: '#18181B' },
    stone: { bg: '#F3F1ED', fg: '#18181B', border: '#F3F1ED' },
    dangerSoft: { bg: C.dangerSoft, fg: C.danger, border: C.dangerSoft },
    soft: { bg: C.primarySoft, fg: C.primaryDark, border: C.primarySoft },
    ghostLight: { bg: 'transparent', fg: '#FFFFFF', border: 'rgba(255,255,255,0.3)' },
  }[variant];
  const off = disabled || loading;
  return (
    <PressScale
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityState={{ disabled: off, busy: loading }}
      style={[s.btn, compact && s.btnCompact, { backgroundColor: v.bg, borderColor: v.border, borderWidth: 1, opacity: off ? 0.55 : 1 }, style]}>
      {loading ? (
        <ActivityIndicator color={v.fg} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={compact ? 16 : 18} color={v.fg} />}
          <Text style={[s.btnText, compact && { fontSize: 14 }, { color: v.fg }]} numberOfLines={1}>
            {label}
          </Text>
        </>
      )}
    </PressScale>
  );
}

export function Segmented<K extends string>({
  options,
  value,
  onChange,
}: {
  options: { key: K; label: string; count?: number }[];
  value: K;
  onChange: (k: K) => void;
}) {
  return (
    <View style={s.seg} accessibilityRole="tablist">
      {options.map(o => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            onPress={() => onChange(o.key)}
            style={[s.segItem, on && s.segItemOn]}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}>
            <Text style={[s.segText, on && s.segTextOn]} numberOfLines={1}>
              {o.label}
            </Text>
            {o.count != null && (
              <View style={[s.segCount, on && s.segCountOn]}>
                <Text style={[s.segCountText, on && { color: C.fg }]}>{o.count}</Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

export function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={[s.chip, active && s.chipOn]}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}>
      <Text style={[s.chipText, active && s.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

// ─────────────────────────── States ───────────────────────────

export function LoadingView() {
  return <SkeletonList />;
}

export function EmptyState({
  icon = 'sparkles-outline',
  title,
  text,
  action,
}: {
  icon?: IconName;
  title: string;
  text?: string;
  action?: { label: string; onPress: () => void };
}) {
  return (
    <View style={s.empty}>
      <IconBubble icon={icon} size={64} />
      <Text style={s.emptyTitle}>{title}</Text>
      {!!text && <Text style={s.emptyText}>{text}</Text>}
      {action && <Button label={action.label} onPress={action.onPress} style={{ marginTop: 16, alignSelf: 'center' }} compact />}
    </View>
  );
}

/** Loading / not-deployed / error states for a `useLoad` result. Returns null when data is ready. */
export function LoadGate<T>({ state, what = 'Rewards' }: { state: LoadState<T>; what?: string }) {
  if (state.loading && state.data === undefined) return <LoadingView />;
  if (state.notReady && state.data === undefined)
    return (
      <EmptyState
        icon="time-outline"
        title={`${what} are coming soon`}
        text={state.notReadyMessage ?? `${what} aren't available on your account yet. Please check back soon.`}
        action={{ label: 'Check again', onPress: state.reload }}
      />
    );
  if (state.error && state.data === undefined)
    return (
      <EmptyState
        icon="cloud-offline-outline"
        title="Couldn't load"
        text={state.error}
        action={{ label: 'Try again', onPress: state.reload }}
      />
    );
  return null;
}

// ─────────────────────────── Keypad ───────────────────────────

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', 'del'] as const;

/** Numeric keypad for amounts (up to `max`, 2 decimals not supported — bills are whole rupees here). */
export function Keypad({ value, onChange, max = 1000000 }: { value: string; onChange: (v: string) => void; max?: number }) {
  const press = (k: (typeof KEYS)[number]) => {
    if (k === 'del') return onChange(value.slice(0, -1));
    const next = (value + k).replace(/^0+/, '');
    if (!next) return onChange('');
    if (Number(next) > max) return;
    onChange(next);
  };
  return (
    <View style={s.keypad}>
      {KEYS.map(k => (
        <Pressable
          key={k}
          onPress={() => press(k)}
          onLongPress={k === 'del' ? () => onChange('') : undefined}
          style={({ pressed }) => [s.key, pressed && { backgroundColor: C.border, transform: [{ scale: 0.96 }] }]}
          accessibilityRole="button"
          accessibilityLabel={k === 'del' ? 'Delete' : k}>
          {k === 'del' ? (
            <Ionicons name="backspace-outline" size={24} color={C.fg} />
          ) : (
            <Text style={s.keyText}>{k}</Text>
          )}
        </Pressable>
      ))}
    </View>
  );
}

// ─────────────────────────── QR code ───────────────────────────

/** Draws `value` as a QR code with plain Views (dark runs merged per row). */
export function QrCode({ value, size = 220, color = C.fg }: { value: string; size?: number; color?: string }) {
  const rows = useMemo(() => {
    const qr = qrcode(0, 'H');
    qr.addData(value);
    qr.make();
    const n = qr.getModuleCount();
    const out: { y: number; runs: [number, number][] }[] = [];
    for (let r = 0; r < n; r++) {
      const runs: [number, number][] = [];
      let start = -1;
      for (let c = 0; c <= n; c++) {
        const dark = c < n && qr.isDark(r, c);
        if (dark && start < 0) start = c;
        if (!dark && start >= 0) {
          runs.push([start, c - start]);
          start = -1;
        }
      }
      out.push({ y: r, runs });
    }
    return { n, out };
  }, [value]);
  const cell = size / rows.n;
  return (
    <View style={{ width: size, height: size }} accessible accessibilityLabel="QR code">
      {rows.out.map(row =>
        row.runs.map(([x, w]) => (
          <View
            key={`${row.y}-${x}`}
            style={{
              position: 'absolute',
              left: x * cell,
              top: row.y * cell,
              width: w * cell + 0.5,
              height: cell + 0.5,
              backgroundColor: color,
            }}
          />
        )),
      )}
    </View>
  );
}

/** SVG markup of a QR code (for printing). */
export function qrSvg(value: string, cellSize = 8): string {
  const qr = qrcode(0, 'H');
  qr.addData(value);
  qr.make();
  return qr.createSvgTag({ cellSize, margin: 0, scalable: true });
}

// ─────────────────────────── Styles ───────────────────────────

export const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 10, paddingBottom: 12, gap: 10 },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: C.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: C.border,
  },
  headerTitle: { fontSize: 22, fontWeight: '800', color: C.fg, letterSpacing: -0.4 },
  headerSub: { fontSize: 13, color: C.mutedFg, marginTop: 1 },
  card: {
    backgroundColor: C.card,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: C.border,
    ...SHADOW,
  },
  sectionLabel: { fontSize: 12, fontWeight: '800', color: C.mutedFg, letterSpacing: 1, textTransform: 'uppercase' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
  pillText: { fontSize: 12, fontWeight: '700' },
  banner: { flexDirection: 'row', gap: 10, padding: 14, borderRadius: 18, alignItems: 'flex-start' },
  bannerText: { flex: 1, fontSize: 14, lineHeight: 20 },
  bubble: { alignItems: 'center', justifyContent: 'center' },
  btnShadow: {
    borderRadius: 16,
    shadowColor: C.primaryDark,
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 5,
  },
  btn: {
    minHeight: 52,
    borderRadius: 16,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  btnCompact: { minHeight: 44, paddingHorizontal: 16, borderRadius: 14 },
  btnText: { color: '#000000', fontSize: 15, fontWeight: '800' },
  seg: { flexDirection: 'row', backgroundColor: '#EAE7E2', borderRadius: 14, padding: 4 },
  segItem: { flex: 1, paddingVertical: 9, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, borderRadius: 10.5 },
  segItemOn: { backgroundColor: '#FFFFFF', elevation: 1, shadowColor: '#141413', shadowOpacity: 0.06, shadowRadius: 2, shadowOffset: { width: 0, height: 1 } },
  segText: { fontSize: 14, fontWeight: '600', color: '#6E6B66' },
  segTextOn: { color: C.fg },
  segCount: { borderRadius: 999, paddingHorizontal: 6, paddingVertical: 1.5, backgroundColor: 'rgba(20,20,19,0.06)' },
  segCountOn: { backgroundColor: '#F3F1ED' },
  segCountText: { fontSize: 11, fontWeight: '600', color: '#6E6B66' },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
  },
  chipOn: { backgroundColor: C.navy, borderColor: C.navy },
  chipText: { fontSize: 14, fontWeight: '700', color: C.fg },
  chipTextOn: { color: '#fff' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  empty: { alignItems: 'center', justifyContent: 'center', padding: 32, paddingTop: 48 },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: C.fg, marginTop: 16, textAlign: 'center' },
  emptyText: { fontSize: 14, color: C.mutedFg, marginTop: 6, textAlign: 'center', lineHeight: 20 },
  keypad: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
  key: { width: '32%', height: 52, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: C.muted },
  keyText: { fontSize: 24, fontWeight: '800', color: C.fg },
});

/**
 * A paged list (`{ items, page, pageSize, total }`): first page via useLoad, then more pages as
 * the user scrolls (FlatList onEndReached={paged.loadMore}). Pull-to-refresh starts over.
 */
export function usePaged<T>(
  fetchPage: (page: number, pageSize: number) => Promise<{ items: T[]; total: number }>,
  pageSize = 20,
  deps: unknown[] = [],
) {
  const state = useLoad(() => fetchPage(1, pageSize), deps);
  const [more, setMore] = useState<T[]>([]);
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const first = state.data;
  useEffect(() => {
    // A fresh first page (load, refresh or silent reload) resets the extra pages.
    setMore([]);
    setPage(1);
  }, [first]);
  const items = [...(first?.items ?? []), ...more];
  const total = first?.total ?? 0;
  const hasMore = !!first && items.length < total;
  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const next = await fetchPage(page + 1, pageSize);
      setMore(m => [...m, ...next.items]);
      setPage(p => p + 1);
    } catch {
      // Keep what's loaded; pull to refresh retries.
    } finally {
      setLoadingMore(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadingMore, hasMore, page, pageSize, ...deps]);
  return { state, items, total, hasMore, loadMore, loadingMore };
}
