import Ionicons from '@/components/Icon';
import { HOME } from '@/lib/app-variant';
import { SkeletonDetail } from '@/components/Skeleton';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Alert } from '@/components/AppAlert';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getApiErrorMessage, isNotFound } from '@/lib/api-error';
import { type BusinessAnalytics, getMyBusinessAnalytics } from '@/services/business';

const ORANGE = '#FF5B00';
const TEXT = '#000000';
const SECONDARY = '#5E6466';
const BG = '#F5F6F6';
const CARD = '#FFFFFF';
const BORDER = '#E4E6E7';
const RANGES = [7, 30, 90] as const;

/** "2026-12-03" → "3 Dec" */
function shortDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export default function BusinessAnalyticsScreen() {
  const router = useRouter();
  const [days, setDays] = useState<(typeof RANGES)[number]>(30);
  const [data, setData] = useState<BusinessAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  const load = useCallback(async (d: number) => {
    try {
      setData(await getMyBusinessAnalytics(d));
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

  const daily = data?.daily ?? [];
  const maxViews = Math.max(1, ...daily.map(d => d.views));

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => (router.canGoBack() ? router.back() : router.replace(HOME))} style={styles.backBtn} hitSlop={8}>
          <Ionicons name="arrow-back" size={22} color="#000000" />
        </Pressable>
        <Text style={styles.headerTitle}>Business Analytics</Text>
        <View style={{ width: 30 }} />
      </View>

      <View style={styles.rangeRow}>
        {RANGES.map(r => (
          <Pressable key={r} style={[styles.rangeBtn, days === r && styles.rangeBtnOn]} onPress={() => setDays(r)}>
            <Text style={[styles.rangeText, days === r && styles.rangeTextOn]}>{r} days</Text>
          </Pressable>
        ))}
      </View>

      {loading ? (
        <View style={styles.center}>
          <SkeletonDetail />
        </View>
      ) : unavailable || !data ? (
        <View style={styles.center}>
          <Ionicons name="bar-chart-outline" size={32} color={'#000000'} />
          <Text style={styles.emptyText}>
            {unavailable ? 'Analytics will be available soon' : 'No analytics yet'}
          </Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scroll}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                load(days);
              }}
              tintColor={ORANGE}
            />
          }>
          <View style={styles.totalsRow}>
            <View style={styles.totalCard}>
              <Text style={styles.totalNum}>{data.totalViews}</Text>
              <Text style={styles.totalLabel}>Profile Views</Text>
            </View>
            <View style={styles.totalCard}>
              <Text style={styles.totalNum}>{data.totalInquiries}</Text>
              <Text style={styles.totalLabel}>Inquiries</Text>
            </View>
            <View style={styles.totalCard}>
              <Text style={styles.totalNum}>{data.totalDemandResponses}</Text>
              <Text style={styles.totalLabel}>Quotes Sent</Text>
            </View>
          </View>
          <Text style={styles.note}>Views count customers opening your business page. Your own visits are not counted.</Text>

          <Text style={styles.sectionTitle}>Views per day</Text>
          <View style={styles.chartCard}>
            {daily.length === 0 ? (
              <Text style={styles.emptyText}>No data for this period.</Text>
            ) : (
              [...daily].reverse().map(d => (
                <View key={d.date} style={styles.barRow}>
                  <Text style={styles.barDate}>{shortDate(d.date)}</Text>
                  <View style={styles.barTrack}>
                    <View style={[styles.barFill, { width: `${(d.views / maxViews) * 100}%` }]} />
                  </View>
                  <Text style={styles.barValue}>{d.views}</Text>
                  <Text style={styles.barInq}>{d.inquiries ?`${d.inquiries}` :''}</Text>
                </View>
              ))
            )}
          </View>
        </ScrollView>
      )}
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
    backgroundColor: CARD,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F6F6',
  },
  backBtn: { padding: 4, width: 30 },
  headerTitle: { fontSize: 17, fontWeight: '700', color: TEXT, letterSpacing: -0.3 },
  rangeRow: { flexDirection: 'row', gap: 8, padding: 16, paddingBottom: 4 },
  rangeBtn: { flex: 1, paddingVertical: 9, borderRadius: 20, alignItems: 'center', backgroundColor: '#F5F6F6' },
  rangeBtnOn: { backgroundColor: ORANGE },
  rangeText: { fontSize: 13, fontWeight: '700', color: SECONDARY },
  rangeTextOn: { color: '#000000' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  emptyIcon: { fontSize: 40, marginBottom: 10 },
  emptyText: { color: SECONDARY, fontSize: 14, fontWeight: '600' },
  scroll: { padding: 16, paddingBottom: 40 },
  totalsRow: { flexDirection: 'row', gap: 10 },
  totalCard: {
    flex: 1,
    backgroundColor: CARD,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: BORDER,
  },
  totalNum: { fontSize: 22, fontWeight: '900', color: TEXT },
  totalLabel: { fontSize: 11, color: SECONDARY, fontWeight: '600', marginTop: 2 },
  note: { fontSize: 11, color: SECONDARY, marginTop: 8 },
  sectionTitle: { fontSize: 13, fontWeight: '800', color: SECONDARY, textTransform: 'uppercase', marginTop: 20, marginBottom: 10 },
  chartCard: { backgroundColor: CARD, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: BORDER },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  barDate: { width: 48, fontSize: 11, color: SECONDARY, fontWeight: '600' },
  barTrack: { flex: 1, height: 10, borderRadius: 5, backgroundColor: '#F5F6F6', overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: ORANGE, borderRadius: 5 },
  barValue: { width: 30, fontSize: 11, fontWeight: '800', color: TEXT, textAlign: 'right' },
  barInq: { width: 34, fontSize: 10, color: SECONDARY },
});
