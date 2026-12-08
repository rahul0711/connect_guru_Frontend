/**
 * Admin UI kit — screen frame, paged lists with search and status tabs, stat tiles, charts,
 * key/value cards and a form sheet. Built on the rewards design tokens so the admin area
 * matches the rest of the app.
 */
import Ionicons from '@/components/Icon';
import * as ImagePicker from 'expo-image-picker';
import { type Href, useFocusEffect, useRouter } from 'expo-router';
import { type ReactElement, type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  type StyleProp,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Alert } from '@/components/AppAlert';
import { Button, Card, EmptyState, GradientButton, LoadingView, Pill, type Tone } from '@/components/loyalty/ui';
import { getApiErrorMessage, isNotFound } from '@/lib/api-error';
import { C, parseIst } from '@/lib/brand';
import type { ActionResult, Page, Query } from '@/services/adminPortal';

type IconName = keyof typeof Ionicons.glyphMap;

// ─────────────────────────── Formatting ───────────────────────────

export const num = (n?: number | null) => (n == null || !Number.isFinite(n) ? '0' : Math.round(n).toLocaleString('en-IN'));
export const rupees = (n?: number | null) =>
  n == null || !Number.isFinite(n) ? '₹0' : `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
/** ₹1.2L / ₹3.4Cr for tiles */
export const rupeesShort = (n?: number | null) => {
  const v = n ?? 0;
  if (v >= 1e7) return `₹${(v / 1e7).toFixed(1)}Cr`;
  if (v >= 1e5) return `₹${(v / 1e5).toFixed(1)}L`;
  if (v >= 1e3) return `₹${(v / 1e3).toFixed(1)}K`;
  return rupees(v);
};
export const when = (iso?: string | null) => {
  if (!iso) return '—';
  const d = parseIst(iso);
  if (!Number.isFinite(d.getTime())) return '—';
  return `${d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' })}, ${d.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
  })}`;
};
export const day = (iso?: string | null) => {
  if (!iso) return '—';
  const d = parseIst(iso);
  return Number.isFinite(d.getTime()) ? d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
};
export const ago = (iso?: string | null) => {
  if (!iso) return '';
  const s = Math.max(0, (Date.now() - parseIst(iso).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}d ago`;
  return day(iso);
};

// ─────────────────────────── Status pill ───────────────────────────

const STATUS_TONE: Record<string, Tone> = {
  Active: 'success',
  Approved: 'success',
  AutoApproved: 'success',
  Paid: 'success',
  Success: 'success',
  Fulfilled: 'success',
  Resolved: 'success',
  Accepted: 'success',
  Open: 'primary',
  Confirmed: 'primary',
  Created: 'warning',
  Pending: 'warning',
  InProgress: 'warning',
  Corrected: 'warning',
  ToReview: 'warning',
  High: 'danger',
  Inactive: 'danger',
  Rejected: 'danger',
  RolledBack: 'danger',
  Failed: 'danger',
  Suspended: 'danger',
  Closed: 'muted',
  Cancelled: 'muted',
  Refunded: 'muted',
  Dismissed: 'muted',
  Low: 'muted',
  Normal: 'muted',
};
const STATUS_LABEL: Record<string, string> = {
  AutoApproved: 'Auto-approved',
  RolledBack: 'Rolled back',
  InProgress: 'In progress',
  ToReview: 'To review',
};
export const statusLabel = (s: string) => STATUS_LABEL[s] ?? s;
export const StatusPill = ({ status, tone }: { status?: string | null; tone?: Tone }) =>
  status ? <Pill tone={tone ?? STATUS_TONE[status] ?? 'muted'} label={statusLabel(status)} /> : null;

// ─────────────────────────── Screen frame ───────────────────────────

export function AdminScreen({
  title,
  subtitle,
  right,
  children,
  fallback = '/admin',
  scroll = false,
  onRefresh,
  refreshing = false,
}: {
  title: string;
  subtitle?: string;
  right?: ReactNode;
  children: ReactNode;
  fallback?: Href;
  /** Wrap the content in a ScrollView (detail screens). Lists pass false and bring their own. */
  scroll?: boolean;
  onRefresh?: () => void;
  refreshing?: boolean;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return (
    <SafeAreaView style={k.safe} edges={['top']}>
      <View style={k.header}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace(fallback))}
          style={k.iconBtn}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Go back">
          <Ionicons name="arrow-back" size={21} color={C.fg} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={k.title} numberOfLines={1} accessibilityRole="header">
            {title}
          </Text>
          {!!subtitle && (
            <Text style={k.subtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          )}
        </View>
        {right}
      </View>
      {scroll ? (
        <ScrollView
          contentContainerStyle={[k.scroll, { paddingBottom: insets.bottom + 28 }]}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} /> : undefined
          }>
          {children}
        </ScrollView>
      ) : (
        <View style={{ flex: 1 }}>{children}</View>
      )}
    </SafeAreaView>
  );
}

export function HeaderButton({ icon, onPress, label }: { icon: IconName; onPress: () => void; label: string }) {
  return (
    <Pressable onPress={onPress} style={k.iconBtn} hitSlop={8} accessibilityRole="button" accessibilityLabel={label}>
      <Ionicons name={icon} size={20} color={C.fg} />
    </Pressable>
  );
}

/** Loading / not-deployed / error states for detail screens. */
export function AdminGate({ loading, notReady, error, onRetry }: { loading: boolean; notReady: boolean; error: string | null; onRetry: () => void }) {
  if (loading) return <LoadingView />;
  if (notReady)
    return (
      <EmptyState
        icon="cloud-upload-outline"
        title="Not available yet"
        text="This admin feature isn't on the server yet. It will work as soon as the backend update is deployed."
        action={{ label: 'Check again', onPress: onRetry }}
      />
    );
  if (error) return <EmptyState icon="cloud-offline-outline" title="Couldn't load" text={error} action={{ label: 'Try again', onPress: onRetry }} />;
  return null;
}

/** A 404 with no API envelope = the route itself isn't on the server yet (vs. "record not found"). */
const notDeployed = (err: unknown) => isNotFound(err) && (err as any)?.response?.data?.success === undefined;

/** Load one object for a detail screen (reloads on focus). */
export function useAdminLoad<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T>();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notReady, setNotReady] = useState(false);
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
        if (notDeployed(err)) setNotReady(true);
        else setError(getApiErrorMessage(err, 'Could not load. Please try again.'));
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
    setData,
    loading: loading && data === undefined,
    refreshing,
    error: data === undefined ? error : null,
    notReady: data === undefined && notReady,
    reload: () => load('initial'),
    refresh: () => load('refresh'),
    silent: () => load('silent'),
  };
}

/** Run an admin action: show the server's message, then refresh. */
export async function runAction<T>(fn: () => Promise<ActionResult<T>>, after?: (r: ActionResult<T>) => void, title = 'Done') {
  try {
    const r = await fn();
    Alert.alert(title, r.message);
    after?.(r);
    return r;
  } catch (err) {
    Alert.alert('Not done', getApiErrorMessage(err));
    return undefined;
  }
}

/** "Are you sure?" then run. */
export function confirmAction<T>(
  title: string,
  text: string,
  confirmLabel: string,
  fn: () => Promise<ActionResult<T>>,
  after?: () => void,
  destructive = false,
) {
  Alert.alert(title, text, [
    { text: 'Cancel', style: 'cancel' },
    { text: confirmLabel, style: destructive ? 'destructive' : 'default', onPress: () => runAction(fn, after) },
  ]);
}

// ─────────────────────────── Paged list ───────────────────────────

export type Tab = { key: string; label: string };

export function PagedList<T>({
  fetcher,
  renderItem,
  keyOf,
  tabs,
  tabParam = 'status',
  initialTab = '',
  search = true,
  searchPlaceholder = 'Search',
  pageSize = 25,
  extra,
  header,
  emptyTitle = 'Nothing here',
  emptyIcon = 'file-tray-outline',
  reloadKey = 0,
  autoTabs = false,
}: {
  fetcher: (q: Query) => Promise<Page<T>>;
  renderItem: (item: T, index: number) => ReactElement;
  keyOf: (item: T) => string | number;
  /** Status tabs. Counts come from the page's `counts` ("" = All). */
  tabs?: Tab[];
  tabParam?: string;
  initialTab?: string;
  search?: boolean;
  searchPlaceholder?: string;
  pageSize?: number;
  /** Extra query values (filters) — changing them reloads. */
  extra?: Query;
  header?: ReactNode;
  emptyTitle?: string;
  emptyIcon?: IconName;
  /** Bump to force a reload (after an action). */
  reloadKey?: number;
  /** Build the status tabs from the server's `counts` keys (when the values aren't fixed). */
  autoTabs?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState(initialTab);
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [items, setItems] = useState<T[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState<Record<string, number>>();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [more, setMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notReady, setNotReady] = useState(false);
  const seq = useRef(0);
  const extraKey = JSON.stringify(extra ?? {});

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 350);
    return () => clearTimeout(t);
  }, [q]);

  const load = useCallback(
    async (p: number, mode: 'initial' | 'refresh' | 'more' | 'silent') => {
      const id = ++seq.current;
      if (mode === 'initial') setLoading(true);
      if (mode === 'refresh') setRefreshing(true);
      if (mode === 'more') setMore(true);
      try {
        const res = await fetcher({ ...(extra ?? {}), [tabParam]: tab || undefined, q: debounced || undefined, page: p, pageSize });
        if (id !== seq.current) return;
        setItems(prev => (p === 1 ? res.items : [...prev, ...res.items]));
        setPage(res.page || p);
        setTotalPages(res.totalPages || 1);
        setTotal(res.total ?? res.items.length);
        if (res.counts) setCounts(res.counts);
        setError(null);
        setNotReady(false);
      } catch (err) {
        if (id !== seq.current) return;
        if (notDeployed(err)) setNotReady(true);
        else setError(getApiErrorMessage(err, 'Could not load. Please try again.'));
      } finally {
        if (id === seq.current) {
          setLoading(false);
          setRefreshing(false);
          setMore(false);
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tab, debounced, extraKey, tabParam, pageSize],
  );

  useEffect(() => {
    load(1, 'initial');
  }, [load]);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    load(1, 'silent');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey]);
  // Refresh quietly when coming back from a detail screen.
  const focused = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (focused.current) load(1, 'silent');
      focused.current = true;
    }, [load]),
  );

  const shownTabs =
    tabs ??
    (autoTabs && counts && Object.keys(counts).some(x => x)
      ? [{ key: '', label: 'All' }, ...Object.keys(counts).filter(x => x).map(x => ({ key: x, label: statusLabel(x) }))]
      : undefined);

  const top = (
    <View style={{ gap: 10, paddingBottom: 4 }}>
      {search && (
        <View style={k.search}>
          <Ionicons name="search" size={18} color={C.mutedFg} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder={searchPlaceholder}
            placeholderTextColor={C.mutedFg}
            style={k.searchInput}
            returnKeyType="search"
            autoCorrect={false}
          />
          {!!q && (
            <Pressable onPress={() => setQ('')} hitSlop={8} accessibilityLabel="Clear search">
              <Ionicons name="close-circle" size={18} color={C.mutedFg} />
            </Pressable>
          )}
        </View>
      )}
      {shownTabs && <Tabs tabs={shownTabs} value={tab} onChange={setTab} counts={counts} />}
      {header}
    </View>
  );

  if (notReady && !items.length)
    return (
      <View style={{ flex: 1, paddingHorizontal: 16 }}>
        <AdminGate loading={false} notReady error={null} onRetry={() => load(1, 'initial')} />
      </View>
    );

  return (
    <FlatList
      data={items}
      keyExtractor={i => String(keyOf(i))}
      renderItem={({ item, index }) => renderItem(item, index)}
      contentContainerStyle={[k.list, { paddingBottom: insets.bottom + 24 }]}
      ListHeaderComponent={top}
      ListHeaderComponentStyle={{ marginBottom: 4 }}
      ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
      onEndReachedThreshold={0.4}
      onEndReached={() => {
        if (!loading && !more && page < totalPages) load(page + 1, 'more');
      }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(1, 'refresh')} tintColor={C.primary} />}
      keyboardShouldPersistTaps="handled"
      ListFooterComponent={
        more ? (
          <ActivityIndicator color={C.primary} style={{ marginVertical: 16 }} />
        ) : items.length > 0 ? (
          <Text style={k.footer}>
            {num(items.length)} of {num(total)}
          </Text>
        ) : null
      }
      ListEmptyComponent={
        loading ? (
          <ActivityIndicator color={C.primary} style={{ marginTop: 48 }} size="large" />
        ) : error ? (
          <EmptyState icon="cloud-offline-outline" title="Couldn't load" text={error} action={{ label: 'Try again', onPress: () => load(1, 'initial') }} />
        ) : (
          <EmptyState icon={emptyIcon} title={debounced ? 'No matches' : emptyTitle} text={debounced ? `Nothing matches "${debounced}".` : undefined} />
        )
      }
    />
  );
}

export function Tabs({
  tabs,
  value,
  onChange,
  counts,
}: {
  tabs: Tab[];
  value: string;
  onChange: (k: string) => void;
  counts?: Record<string, number>;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
      {tabs.map(t => {
        const on = t.key === value;
        const n = counts?.[t.key];
        return (
          <Pressable
            key={t.key || 'all'}
            onPress={() => onChange(t.key)}
            style={[k.tab, on && k.tabOn]}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}>
            <Text style={[k.tabText, on && k.tabTextOn]}>{t.label}</Text>
            {n != null && (
              <View style={[k.tabCount, on && k.tabCountOn]}>
                <Text style={[k.tabCountText, on && { color: C.navy }]}>{n > 999 ? '999+' : n}</Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

// ─────────────────────────── Rows, tiles, sections ───────────────────────────

export function Avatar({ name, image, size = 44, icon }: { name?: string | null; image?: string; size?: number; icon?: IconName }) {
  const initials = (name ?? '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(w => w[0]?.toUpperCase() ?? '')
    .join('');
  return (
    <View style={[k.avatar, { width: size, height: size, borderRadius: size / 2.6 }]}>
      {image ? (
        <Image source={{ uri: image }} style={{ width: size, height: size, borderRadius: size / 2.6 }} />
      ) : icon ? (
        <Ionicons name={icon} size={size * 0.46} color={C.primary} />
      ) : (
        <Text style={[k.avatarText, { fontSize: size * 0.36 }]}>{initials || '?'}</Text>
      )}
    </View>
  );
}

export function ListCard({
  title,
  subtitle,
  meta,
  right,
  leading,
  onPress,
  children,
}: {
  title: string;
  subtitle?: string | null;
  meta?: string | null;
  right?: ReactNode;
  leading?: ReactNode;
  onPress?: () => void;
  children?: ReactNode;
}) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => pressed && { opacity: 0.85 }}>
      <Card style={k.row}>
        <View style={k.rowTop}>
          {leading}
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={k.rowTitle} numberOfLines={1}>
              {title}
            </Text>
            {!!subtitle && (
              <Text style={k.rowSub} numberOfLines={2}>
                {subtitle}
              </Text>
            )}
            {!!meta && (
              <Text style={k.rowMeta} numberOfLines={1}>
                {meta}
              </Text>
            )}
          </View>
          {right != null && <View style={{ alignItems: 'flex-end', gap: 6 }}>{right}</View>}
          {onPress && <Ionicons name="chevron-forward" size={18} color={C.border} />}
        </View>
        {children}
      </Card>
    </Pressable>
  );
}

export function Stat({
  label,
  value,
  hint,
  icon,
  tone = 'primary',
  onPress,
  style,
}: {
  label: string;
  value: string;
  hint?: ReactNode;
  icon?: IconName;
  tone?: Tone;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = { primary: C.primary, success: C.success, warning: C.warning, danger: C.danger, muted: C.mutedFg, navy: C.navy, info: C.info }[tone];
  const bg = { primary: C.primarySoft, success: C.successSoft, warning: C.warningSoft, danger: C.dangerSoft, muted: C.muted, navy: C.muted, info: C.infoSoft }[tone];
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => [k.stat, style, pressed && { opacity: 0.85 }]}>
      {icon && (
        <View style={[k.statIcon, { backgroundColor: bg }]}>
          <Ionicons name={icon} size={17} color={colors} />
        </View>
      )}
      <Text style={k.statValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={k.statLabel} numberOfLines={1}>
        {label}
      </Text>
      {typeof hint === 'string' ? <Text style={k.statHint}>{hint}</Text> : hint}
    </Pressable>
  );
}

export const Grid = ({ children }: { children: ReactNode }) => <View style={k.grid}>{children}</View>;

/** ▲ 12% vs previous period */
export function Trend({ now, prev, label = 'vs last week' }: { now: number; prev: number; label?: string }) {
  if (!prev && !now) return <Text style={k.statHint}>No change {label}</Text>;
  const up = now >= prev;
  const pct = prev ? Math.round(((now - prev) / prev) * 100) : 100;
  return (
    <Text style={[k.statHint, { color: up ? C.success : C.danger }]}>
      {up ? '▲' : '▼'} {Math.abs(pct)}% {label}
    </Text>
  );
}

export function Section({ title, action, children, style }: { title: string; action?: { label: string; onPress: () => void }; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ marginTop: 22 }, style]}>
      <View style={k.sectionHead}>
        <Text style={k.sectionTitle}>{title}</Text>
        {action && (
          <Pressable onPress={action.onPress} hitSlop={8}>
            <Text style={k.sectionAction}>{action.label}</Text>
          </Pressable>
        )}
      </View>
      {children}
    </View>
  );
}

export function KV({ rows }: { rows: [string, ReactNode][] }) {
  const shown = rows.filter(([, v]) => v !== null && v !== undefined && v !== '' && v !== false);
  return (
    <Card style={{ paddingVertical: 6 }}>
      {shown.map(([label, value], i) => (
        <View key={label} style={[k.kv, i > 0 && k.kvBorder]}>
          <Text style={k.kvLabel}>{label}</Text>
          {typeof value === 'string' || typeof value === 'number' ? (
            <Text style={k.kvValue} selectable>
              {value}
            </Text>
          ) : (
            value
          )}
        </View>
      ))}
    </Card>
  );
}

/** Simple vertical bars for a daily series. */
export function Bars({ values, labels, height = 110, color = C.primary }: { values: number[]; labels?: [string, string]; height?: number; color?: string }) {
  const max = Math.max(1, ...values);
  return (
    <View>
      <View style={[k.bars, { height }]} accessibilityLabel="Chart">
        {values.map((v, i) => (
          <View key={i} style={k.barCol}>
            <View style={{ height: `${Math.max(v > 0 ? 3 : 0, (v / max) * 100)}%`, backgroundColor: color, borderRadius: 3 }} />
          </View>
        ))}
      </View>
      {labels && (
        <View style={k.axis}>
          <Text style={k.axisText}>{labels[0]}</Text>
          <Text style={k.axisText}>{labels[1]}</Text>
        </View>
      )}
    </View>
  );
}

/** Horizontal share bars, e.g. status mix. */
export function ShareBars({ data }: { data: { label: string; value: number; color?: string }[] }) {
  const total = Math.max(1, data.reduce((a, b) => a + b.value, 0));
  return (
    <View style={{ gap: 10 }}>
      {data.map(d => (
        <View key={d.label}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={k.shareLabel}>{d.label}</Text>
            <Text style={k.shareValue}>{num(d.value)}</Text>
          </View>
          <View style={k.shareTrack}>
            <View style={[k.shareFill, { width: `${(d.value / total) * 100}%`, backgroundColor: d.color ?? C.primary }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

export function ActionRow({ children }: { children: ReactNode }) {
  return <View style={k.actions}>{children}</View>;
}

// ─────────────────────────── Form sheet ───────────────────────────

export type Field =
  | { key: string; label: string; type: 'text' | 'multiline' | 'password' | 'number' | 'decimal' | 'date'; placeholder?: string; required?: boolean; hint?: string }
  | { key: string; label: string; type: 'select'; options: { label: string; value: string }[]; required?: boolean; hint?: string }
  | { key: string; label: string; type: 'switch'; hint?: string }
  | { key: string; label: string; type: 'image'; hint?: string };

export type FormValues = Record<string, any>;

/**
 * A bottom sheet form. `onSubmit` returns an ActionResult; the sheet shows the server message
 * and closes on success, or keeps the input and shows the error.
 */
export function FormSheet({
  visible,
  title,
  fields,
  initial,
  submitLabel = 'Save',
  destructive,
  onClose,
  onSubmit,
  onDone,
}: {
  visible: boolean;
  title: string;
  fields: Field[];
  initial?: FormValues;
  submitLabel?: string;
  destructive?: boolean;
  onClose: () => void;
  onSubmit: (v: FormValues) => Promise<ActionResult<unknown>>;
  onDone?: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [values, setValues] = useState<FormValues>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setValues(initial ?? {});
      setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const set = (key: string, v: unknown) => setValues(p => ({ ...p, [key]: v }));

  const submit = async () => {
    for (const f of fields) {
      if ('required' in f && f.required && (values[f.key] === undefined || String(values[f.key]).trim() === '')) {
        setError(`${f.label} is required.`);
        return;
      }
      if (f.type === 'date' && values[f.key] && !/^\d{4}-\d{2}-\d{2}$/.test(String(values[f.key]).trim())) {
        setError(`${f.label} must look like 2026-12-31.`);
        return;
      }
    }
    setBusy(true);
    setError(null);
    try {
      const r = await onSubmit(values);
      onClose();
      Alert.alert('Done', r.message);
      onDone?.();
    } catch (err: any) {
      // Validation errors thrown by the screen (new Error('…')) show as-is; API errors get the server message.
      setError(err?.isAxiosError ? getApiErrorMessage(err) : err?.message || getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const pickImage = async (key: string) => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (!res.canceled && res.assets?.[0]) set(key, { uri: res.assets[0].uri, mimeType: res.assets[0].mimeType ?? 'image/jpeg' });
  };

  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <Pressable style={k.overlay} onPress={onClose}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ maxHeight: '92%' }}>
          <Pressable style={[k.sheet, { paddingBottom: insets.bottom + 16 }]} onPress={e => e.stopPropagation()}>
            <View style={k.grabber} />
            <View style={k.sheetHead}>
              <Text style={k.sheetTitle}>{title}</Text>
              <Pressable onPress={onClose} style={k.iconBtn} hitSlop={8} accessibilityLabel="Close">
                <Ionicons name="close" size={20} color={C.fg} />
              </Pressable>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 14, paddingBottom: 8 }}>
              {fields.map(f => (
                <View key={f.key}>
                  {f.type !== 'switch' && (
                    <Text style={k.fieldLabel}>
                      {f.label}
                      {'required' in f && f.required ? ' *' : ''}
                    </Text>
                  )}
                  {f.type === 'select' ? (
                    <View style={k.options}>
                      {f.options.map(o => {
                        const on = String(values[f.key] ?? '') === o.value;
                        return (
                          <Pressable key={o.value} onPress={() => set(f.key, o.value)} style={[k.option, on && k.optionOn]}>
                            <Text style={[k.optionText, on && { color: '#fff' }]}>{o.label}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  ) : f.type === 'switch' ? (
                    <View style={k.switchRow}>
                      <Text style={[k.fieldLabel, { marginBottom: 0, flex: 1 }]}>{f.label}</Text>
                      <Switch
                        value={!!values[f.key]}
                        onValueChange={v => set(f.key, v)}
                        trackColor={{ true: C.primary, false: C.border }}
                        thumbColor="#fff"
                      />
                    </View>
                  ) : f.type === 'image' ? (
                    <Pressable onPress={() => pickImage(f.key)} style={k.imagePick}>
                      {values[f.key]?.uri || typeof values[f.key] === 'string' ? (
                        <Image source={{ uri: values[f.key]?.uri ?? values[f.key] }} style={k.imagePreview} />
                      ) : (
                        <>
                          <Ionicons name="image-outline" size={22} color={C.primary} />
                          <Text style={k.imagePickText}>Choose image</Text>
                        </>
                      )}
                    </Pressable>
                  ) : (
                    <TextInput
                      value={values[f.key] == null ? '' : String(values[f.key])}
                      onChangeText={v => set(f.key, v)}
                      placeholder={'placeholder' in f ? f.placeholder : f.type === 'date' ? 'YYYY-MM-DD' : undefined}
                      placeholderTextColor={C.mutedFg}
                      secureTextEntry={f.type === 'password'}
                      multiline={f.type === 'multiline'}
                      keyboardType={f.type === 'number' ? 'number-pad' : f.type === 'decimal' ? 'decimal-pad' : f.type === 'date' ? 'numbers-and-punctuation' : 'default'}
                      autoCapitalize={f.type === 'password' ? 'none' : 'sentences'}
                      style={[k.input, f.type === 'multiline' && { minHeight: 96, textAlignVertical: 'top' }]}
                    />
                  )}
                  {!!f.hint && <Text style={k.fieldHint}>{f.hint}</Text>}
                </View>
              ))}
              {!!error && (
                <View style={k.formError}>
                  <Ionicons name="alert-circle" size={18} color={C.danger} />
                  <Text style={k.formErrorText}>{error}</Text>
                </View>
              )}
            </ScrollView>
            {destructive ? (
              <Button label={submitLabel} variant="dangerSoft" onPress={submit} loading={busy} style={{ marginTop: 12 }} />
            ) : (
              <GradientButton label={submitLabel} onPress={submit} loading={busy} style={{ marginTop: 12 }} />
            )}
          </Pressable>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
}

/** State helper for a single FormSheet: `open(config)` / `sheet` props. */
export function useSheet() {
  const [cfg, setCfg] = useState<Omit<Parameters<typeof FormSheet>[0], 'visible' | 'onClose'> | null>(null);
  return {
    open: (c: Omit<Parameters<typeof FormSheet>[0], 'visible' | 'onClose'>) => setCfg(c),
    element: cfg ? <FormSheet {...cfg} visible onClose={() => setCfg(null)} /> : null,
  };
}

// ─────────────────────────── Styles ───────────────────────────

export const k = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12 },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 20, fontWeight: '800', color: C.fg, letterSpacing: -0.4 },
  subtitle: { fontSize: 12.5, color: C.mutedFg, marginTop: 1 },
  scroll: { paddingHorizontal: 16 },
  list: { paddingHorizontal: 16, flexGrow: 1 },
  footer: { textAlign: 'center', color: C.mutedFg, fontSize: 12, marginVertical: 16 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: C.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 14,
    height: 46,
  },
  searchInput: { flex: 1, fontSize: 15, color: C.fg, paddingVertical: 0 },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    height: 36,
    borderRadius: 999,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
  },
  tabOn: { backgroundColor: C.navy, borderColor: C.navy },
  tabText: { fontSize: 13.5, fontWeight: '700', color: C.fg },
  tabTextOn: { color: '#fff' },
  tabCount: { minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 6, backgroundColor: C.muted, alignItems: 'center', justifyContent: 'center' },
  tabCountOn: { backgroundColor: '#fff' },
  tabCountText: { fontSize: 11, fontWeight: '800', color: C.mutedFg },
  avatar: { backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarText: { color: C.primaryDark, fontWeight: '800' },
  row: { padding: 14 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowTitle: { fontSize: 15.5, fontWeight: '700', color: C.fg },
  rowSub: { fontSize: 13, color: C.mutedFg, marginTop: 2, lineHeight: 18 },
  rowMeta: { fontSize: 12, color: C.mutedFg, marginTop: 3 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  stat: {
    flexGrow: 1,
    flexBasis: '46%',
    backgroundColor: C.card,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E4E6E7',
  },
  statIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  statValue: { fontSize: 22, fontWeight: '800', color: C.fg, letterSpacing: -0.5 },
  statLabel: { fontSize: 12.5, color: C.mutedFg, marginTop: 2, fontWeight: '600' },
  statHint: { fontSize: 11.5, color: C.mutedFg, marginTop: 4, fontWeight: '600' },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  sectionTitle: { fontSize: 12, fontWeight: '800', color: C.mutedFg, letterSpacing: 1.2, textTransform: 'uppercase' },
  sectionAction: { fontSize: 13, fontWeight: '700', color: C.primaryDark },
  kv: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 16, paddingVertical: 11 },
  kvBorder: { borderTopWidth: 1, borderTopColor: C.muted },
  kvLabel: { fontSize: 13.5, color: C.mutedFg },
  kvValue: { fontSize: 13.5, color: C.fg, fontWeight: '700', flexShrink: 1, textAlign: 'right' },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  barCol: { flex: 1, height: '100%', justifyContent: 'flex-end' },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  axisText: { fontSize: 11, color: C.mutedFg },
  shareLabel: { fontSize: 13, color: C.fg, fontWeight: '600' },
  shareValue: { fontSize: 13, color: C.fg, fontWeight: '800' },
  shareTrack: { height: 8, borderRadius: 4, backgroundColor: C.muted, marginTop: 6, overflow: 'hidden' },
  shareFill: { height: 8, borderRadius: 4 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  overlay: { flex: 1, backgroundColor: 'rgba(15,22,36,0.5)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: C.bg, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 20, paddingTop: 8 },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: C.border, marginBottom: 8 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  sheetTitle: { fontSize: 19, fontWeight: '800', color: C.fg, flex: 1 },
  fieldLabel: { fontSize: 13, fontWeight: '700', color: C.fg, marginBottom: 6 },
  fieldHint: { fontSize: 12, color: C.mutedFg, marginTop: 5 },
  input: {
    backgroundColor: C.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: C.fg,
  },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  optionOn: { backgroundColor: C.navy, borderColor: C.navy },
  optionText: { fontSize: 13.5, fontWeight: '700', color: C.fg },
  switchRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 14, borderWidth: 1, borderColor: C.border, paddingHorizontal: 14, paddingVertical: 8 },
  imagePick: {
    height: 120,
    borderRadius: 16,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: C.border,
    backgroundColor: C.card,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    overflow: 'hidden',
  },
  imagePickText: { fontSize: 13, fontWeight: '700', color: C.primaryDark },
  imagePreview: { width: '100%', height: '100%' },
  formError: { flexDirection: 'row', gap: 8, backgroundColor: C.dangerSoft, borderRadius: 12, padding: 12 },
  formErrorText: { flex: 1, color: C.danger, fontSize: 13.5, lineHeight: 19 },
});
