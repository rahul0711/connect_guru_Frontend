import Ionicons from '@/components/Icon';
import { HOME } from '@/lib/app-variant';
import { SkeletonDetail } from '@/components/Skeleton';
import { useRouter } from 'expo-router';
import { ArrowDown, ArrowUp } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Alert } from '@/components/AppAlert';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { getApiErrorMessage, isNotFound } from '@/lib/api-error';
import { C } from '@/lib/brand';
import { type BusinessAnalytics, getMyBusinessAnalytics } from '@/services/business';

const RANGES = [7, 30, 90] as const;
type Range = (typeof RANGES)[number];
/** The API allows 7–90 days, so a "previous period" exists only when twice the range fits. */
const MAX_API_DAYS = 90;

const INQ = { fg: '#232323', bg: '#F0F0F2' };

/** "2026-12-03" → "3 Dec" */
function shortDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

/** Smooth path through points (Catmull-Rom → cubic Bézier). */
function smoothPath(pts: { x: number; y: number }[]): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M${pts[0].x},${pts[0].y}`;
  let d = `M${pts[0].x},${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C${c1x},${c1y} ${c2x},${c2y} ${p2.x},${p2.y}`;
  }
  return d;
}

type Loaded = { current: BusinessAnalytics; previousViews: number | null };

export default function BusinessAnalyticsScreen() {
  const router = useRouter();
  const [days, setDays] = useState<Range>(7);
  const [data, setData] = useState<Loaded | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  const load = useCallback(async (d: Range) => {
    try {
      const canCompare = d * 2 <= MAX_API_DAYS;
      const [current, both] = await Promise.all([
        getMyBusinessAnalytics(d),
        canCompare ? getMyBusinessAnalytics(d * 2).catch(() => null) : Promise.resolve(null),
      ]);
      if (!current) {
        setData(null);
      } else {
        const previousViews = both ? Math.max(0, both.totalViews - current.totalViews) : null;
        setData({ current, previousViews });
      }
      setUnavailable(false);
    } catch (err) {
      if (isNotFound(err)) setUnavailable(true);
      else Alert.alert('Analytics', getApiErrorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    load(days);
  }, [days, load]);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace(HOME));

  return (
    <SafeAreaView style={st.safe}>
      <View style={st.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={goBack} style={st.backBtn} hitSlop={10}>
          <Ionicons name="arrow-back" size={24} color={C.fg} />
        </Pressable>
        <Text style={st.title}>Business Analytics</Text>
        <View style={st.backBtn} />
      </View>
      <Text style={st.subtitle}>Track how customers discover your business</Text>

      <View style={st.segment} accessibilityRole="tablist">
        {RANGES.map(r => {
          const on = days === r;
          return (
            <Pressable
              key={r}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={[st.segBtn, on && st.segBtnOn]}
              onPress={() => setDays(r)}>
              <Text style={[st.segText, on && st.segTextOn]}>{r} days</Text>
            </Pressable>
          );
        })}
      </View>

      {loading && !data ? (
        <View style={st.center}>
          <SkeletonDetail />
        </View>
      ) : unavailable || !data ? (
        <View style={st.center}>
          <Ionicons name="bar-chart-outline" size={32} color={C.fg} />
          <Text style={st.emptyText}>{unavailable ? 'Analytics will be available soon' : 'No analytics yet'}</Text>
        </View>
      ) : (
        <ScrollView
          style={{ opacity: loading ? 0.5 : 1 }}
          contentContainerStyle={st.scroll}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                load(days);
              }}
              tintColor={C.primary}
              colors={[C.primary]}
            />
          }>
          <HeroCard data={data.current} previousViews={data.previousViews} days={days} />

          <View style={st.statsRow}>
            <StatCard icon="eye-outline" fg={C.primary} bg={C.primarySoft} value={data.current.totalViews} label="Profile Views" />
            <StatCard icon="chatbox-ellipses-outline" fg={INQ.fg} bg={INQ.bg} value={data.current.totalInquiries} label="Inquiries" />
            <StatCard
              icon="document-text-outline"
              fg={C.success}
              bg={C.successSoft}
              value={data.current.totalDemandResponses}
              label="Quotes Sent"
            />
          </View>

          <Text style={st.sectionTitle}>Views per day</Text>
          <DailyList daily={data.current.daily} />

          <View style={st.note}>
            <Ionicons name="information-circle-outline" size={22} color={C.primary} />
            <Text style={st.noteText}>Views count customers opening your business page. Your own visits are not counted.</Text>
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

// ───────────────────────── Hero (dark visibility card) ─────────────────────────

const HERO_H = 128;

function HeroCard({ data, previousViews, days }: { data: BusinessAnalytics; previousViews: number | null; days: number }) {
  const { width } = useWindowDimensions();
  const cardW = width - 32;
  const views = data.totalViews;

  // Change vs the previous period of the same length
  let badge: { text: string; tone: 'up' | 'down' | 'flat' } | null = null;
  if (previousViews !== null) {
    if (previousViews === 0) badge = views > 0 ? { text: 'New', tone: 'up' } : { text: '0%', tone: 'flat' };
    else {
      const pct = Math.round(((views - previousViews) / previousViews) * 100);
      badge = { text: `${pct > 0 ? '+' : ''}${pct}%`, tone: pct > 0 ? 'up' : pct < 0 ? 'down' : 'flat' };
    }
  }
  const tone = badge?.tone === 'down' ? { fg: C.danger, bg: C.dangerSoft } : badge?.tone === 'flat' ? { fg: C.fg, bg: '#E4E6E7' } : { fg: C.success, bg: '#CFF5DD' };

  // Sparkline: running total of views across the period, so it ends at the headline number.
  const sorted = [...(data.daily ?? [])].sort((a, b) => a.date.localeCompare(b.date));
  let run = 0;
  const cumulative = sorted.map(d => (run += d.views));
  const chartW = Math.round(cardW * 0.46);
  const chartH = HERO_H - 34;
  const padTop = 14;
  const max = Math.max(1, run);
  const n = Math.max(1, cumulative.length - 1);
  const pts =
    cumulative.length > 1
      ? cumulative.map((v, i) => ({ x: (i / n) * (chartW - 14), y: padTop + (1 - v / max) * (chartH - padTop - 6) }))
      : [
          { x: 0, y: chartH - 6 },
          { x: chartW - 14, y: views > 0 ? padTop : chartH - 6 },
        ];
  const line = smoothPath(pts);
  const last = pts[pts.length - 1];
  const area = `${line} L${last.x},${HERO_H} L${pts[0].x},${HERO_H} Z`;

  return (
    <View style={st.hero}>
      <Svg style={StyleSheet.absoluteFill} width={cardW} height={HERO_H}>
        <Defs>
          <RadialGradient id="glow" cx={cardW * 0.98} cy={0} rx={cardW * 0.5} ry={HERO_H * 1.3} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={C.primary} stopOpacity={0.85} />
            <Stop offset="0.45" stopColor="#7A2A00" stopOpacity={0.45} />
            <Stop offset="1" stopColor="#000000" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x={0} y={0} width={cardW} height={HERO_H} fill="url(#glow)" />
      </Svg>

      <Svg style={st.spark} width={chartW} height={HERO_H}>
        <Defs>
          <LinearGradient id="area" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={C.primary} stopOpacity={0.45} />
            <Stop offset="1" stopColor={C.primary} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Path d={area} fill="url(#area)" />
        <Path d={line} stroke={C.primary} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <Circle cx={last.x} cy={last.y} r={6} fill="#FFFFFF" stroke={C.primary} strokeWidth={3} />
      </Svg>

      <View style={st.heroText}>
        <Text style={st.heroLabel}>Business visibility</Text>
        <Text style={st.heroValue} numberOfLines={1} adjustsFontSizeToFit>
          {views.toLocaleString('en-IN')} Profile {views === 1 ? 'View' : 'Views'}
        </Text>
        <View style={st.heroCompare}>
          {badge ? (
            <>
              <View style={[st.badge, { backgroundColor: tone.bg }]}>
                {badge.tone === 'down' ? (
                  <ArrowDown size={15} color={tone.fg} strokeWidth={2.5} />
                ) : badge.tone === 'up' ? (
                  <ArrowUp size={15} color={tone.fg} strokeWidth={2.5} />
                ) : null}
                <Text style={[st.badgeText, { color: tone.fg }]}>{badge.text}</Text>
              </View>
              <Text style={st.heroMuted}>vs previous {days} days</Text>
            </>
          ) : (
            <Text style={st.heroMuted}>in the last {days} days</Text>
          )}
        </View>
      </View>
    </View>
  );
}

// ───────────────────────── Stat cards + daily list ─────────────────────────

function StatCard({ icon, fg, bg, value, label }: { icon: string; fg: string; bg: string; value: number; label: string }) {
  return (
    <View style={st.stat} accessible accessibilityLabel={`${value} ${label}`}>
      <View style={[st.statIcon, { backgroundColor: bg }]}>
        <Ionicons name={icon as any} size={20} color={fg} />
      </View>
      <Text style={st.statValue} numberOfLines={1} adjustsFontSizeToFit>
        {value.toLocaleString('en-IN')}
      </Text>
      <Text style={st.statLabel} numberOfLines={1} adjustsFontSizeToFit>
        {label}
      </Text>
    </View>
  );
}

function DailyList({ daily }: { daily: BusinessAnalytics['daily'] }) {
  const rows = [...(daily ?? [])].sort((a, b) => b.date.localeCompare(a.date)); // newest first
  const max = Math.max(1, ...rows.map(d => d.views));
  return (
    <View style={st.listCard}>
      {rows.length === 0 ? (
        <Text style={[st.emptyText, { textAlign: 'center', paddingVertical: 12 }]}>No data for this period.</Text>
      ) : (
        rows.map(d => (
          <View key={d.date} style={st.row} accessible accessibilityLabel={`${shortDate(d.date)}: ${d.views} views`}>
            <Text style={st.rowDate}>{shortDate(d.date)}</Text>
            <View style={st.track}>
              {d.views > 0 && <View style={[st.fill, { width: `${(d.views / max) * 100}%` }]} />}
            </View>
            <Text style={st.rowValue}>{d.views}</Text>
          </View>
        ))
      )}
    </View>
  );
}

const st = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingTop: 10 },
  backBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, fontWeight: '800', color: C.fg, letterSpacing: -0.4 },
  subtitle: { fontSize: 14, color: C.mutedFg, textAlign: 'center', marginTop: 2 },

  segment: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 18,
    marginBottom: 4,
    padding: 3,
    borderRadius: 999,
    backgroundColor: '#EFEFF1',
  },
  segBtn: { flex: 1, height: 40, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  segBtnOn: { backgroundColor: '#FFFFFF', elevation: 2, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
  segText: { fontSize: 15, fontWeight: '600', color: '#636366' },
  segTextOn: { color: C.fg, fontWeight: '700' },

  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 8 },
  emptyText: { color: C.mutedFg, fontSize: 14, fontWeight: '600' },
  scroll: { padding: 16, paddingTop: 16, paddingBottom: 40 },

  hero: { height: HERO_H, borderRadius: 22, backgroundColor: '#0B0B0B', overflow: 'hidden' },
  spark: { position: 'absolute', right: 0, top: 0 },
  heroText: { flex: 1, justifyContent: 'center', paddingHorizontal: 18 },
  heroLabel: { fontSize: 14, color: '#D9DCDD', fontWeight: '600' },
  heroValue: { fontSize: 26, color: '#FFFFFF', fontWeight: '800', letterSpacing: -0.5, marginTop: 4, maxWidth: '70%' },
  heroCompare: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  badgeText: { fontSize: 13, fontWeight: '800' },
  heroMuted: { fontSize: 13, color: C.navyMuted },

  statsRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
  stat: { flex: 1, backgroundColor: C.card, borderRadius: 18, borderWidth: 1, borderColor: C.border, padding: 14, paddingBottom: 16 },
  statIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  statValue: { fontSize: 24, fontWeight: '800', color: C.fg, marginTop: 12 },
  statLabel: { fontSize: 13, color: C.mutedFg, marginTop: 2 },

  sectionTitle: { fontSize: 20, fontWeight: '800', color: C.fg, letterSpacing: -0.4, marginTop: 24, marginBottom: 12 },
  listCard: { backgroundColor: C.card, borderRadius: 18, borderWidth: 1, borderColor: C.border, paddingHorizontal: 18, paddingVertical: 10 },
  row: { flexDirection: 'row', alignItems: 'center', height: 32, gap: 12 },
  rowDate: { width: 52, fontSize: 14, color: C.fg },
  track: { flex: 1, height: 10, borderRadius: 5, backgroundColor: '#EDEEEF', overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 5, backgroundColor: '#232323' },
  rowValue: { width: 28, textAlign: 'right', fontSize: 14, fontWeight: '800', color: C.fg },

  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 20,
    padding: 14,
    borderRadius: 16,
    backgroundColor: C.primarySoft,
  },
  noteText: { flex: 1, fontSize: 13, lineHeight: 19, color: C.fg },
});
