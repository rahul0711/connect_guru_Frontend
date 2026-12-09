import Ionicons from '@/components/Icon';
import { SkeletonDetail } from '@/components/Skeleton';
import { Alert } from '@/components/AppAlert';
import { HOME } from '@/lib/app-variant';
import { C } from '@/lib/brand';
import { getApiErrorMessage, isNotFound } from '@/lib/api-error';
import { type BusinessAnalytics, getMyBusinessAnalytics } from '@/services/business';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const RANGES = [7, 30, 90] as const;

/** "2026-12-03" -> "3 Dec" */
function shortDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
}

export default function BusinessAnalyticsScreen() {
  const router = useRouter();
  const [days, setDays] = useState<(typeof RANGES)[number]>(7);
  const [data, setData] = useState<BusinessAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  const load = useCallback(async (range: number) => {
    try {
      setData(await getMyBusinessAnalytics(range));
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

  const daily = data?.daily ? [...data.daily].reverse() : [];

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => (router.canGoBack() ? router.back() : router.replace(HOME))}
          style={styles.backBtn}
          hitSlop={8}>
          <Ionicons name="arrow-back" size={23} color={C.fg} />
        </Pressable>
        <View style={styles.headerText}>
          <Text style={styles.headerTitle} accessibilityRole="header">
            Business Analytics
          </Text>
          <Text style={styles.headerSubtitle}>Track how customers discover your business</Text>
        </View>
      </View>

      <View style={styles.rangeWrap}>
        <View style={styles.rangeRow}>
          {RANGES.map(range => (
            <Pressable
              key={range}
              accessibilityRole="button"
              accessibilityState={{ selected: days === range }}
              style={[styles.rangeBtn, days === range && styles.rangeBtnOn]}
              onPress={() => setDays(range)}>
              <Text style={[styles.rangeText, days === range && styles.rangeTextOn]}>
                {range} days
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <SkeletonDetail />
        </View>
      ) : unavailable || !data ? (
        <View style={styles.center}>
          <Ionicons name="bar-chart-outline" size={32} color={C.fg} />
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
              tintColor={C.primary}
            />
          }>
          <View style={styles.visibilityCard}>
            <View>
              <Text style={styles.visibilityLabel}>Business visibility</Text>
              <Text style={styles.visibilityValue}>{data.totalViews}</Text>
              <Text style={styles.visibilityUnit}>
                Profile {data.totalViews === 1 ? 'View' : 'Views'}
              </Text>
            </View>
            <View style={styles.visibilityMark} />
          </View>

          <View style={styles.totalsRow}>
            <View style={styles.totalCard}>
              <View style={styles.metricIcon}>
                <Ionicons name="eye-outline" size={19} color={C.primaryDark} />
              </View>
              <Text style={styles.totalNum}>{data.totalViews}</Text>
              <Text style={styles.totalLabel}>Profile Views</Text>
            </View>
            <View style={styles.totalCard}>
              <View style={styles.metricIcon}>
                <Ionicons name="chatbubble-outline" size={18} color={C.primaryDark} />
              </View>
              <Text style={styles.totalNum}>{data.totalInquiries}</Text>
              <Text style={styles.totalLabel}>Inquiries</Text>
            </View>
            <View style={styles.totalCard}>
              <View style={styles.metricIcon}>
                <Ionicons name="document-text-outline" size={18} color={C.primaryDark} />
              </View>
              <Text style={styles.totalNum}>{data.totalDemandResponses}</Text>
              <Text style={styles.totalLabel}>Quotes Sent</Text>
            </View>
          </View>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Views per day</Text>
            <Text style={styles.sectionPeriod}>Last {days} days</Text>
          </View>
          <View style={styles.dailyCard}>
            {daily.length === 0 ? (
              <Text style={styles.emptyText}>No data for this period.</Text>
            ) : (
              daily.map(day => (
                <View key={day.date} style={styles.dailyRow}>
                  <Text style={styles.dailyDate}>{shortDate(day.date)}</Text>
                  <Text
                    style={[
                      styles.dailyValue,
                      day.views > 0 ? styles.dailyValueActive : styles.dailyValueZero,
                    ]}>
                    {day.views}
                  </Text>
                </View>
              ))
            )}
          </View>

          <View style={styles.note}>
            <View style={styles.noteIcon}>
              <Ionicons name="information-outline" size={18} color={C.primaryDark} />
            </View>
            <Text style={styles.noteText}>
              Views count customers opening your business page. Your own visits are not counted.
            </Text>
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: C.card,
  },
  backBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 4,
  },
  headerText: { flex: 1 },
  headerTitle: { fontSize: 20, lineHeight: 24, fontWeight: '800', color: C.fg, letterSpacing: -0.4 },
  headerSubtitle: { fontSize: 13, lineHeight: 18, color: C.mutedFg, marginTop: 2 },
  rangeWrap: { paddingHorizontal: 16, paddingVertical: 12, backgroundColor: C.card },
  rangeRow: {
    flexDirection: 'row',
    minHeight: 44,
    padding: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
  },
  rangeBtn: {
    flex: 1,
    minHeight: 36,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rangeBtnOn: { backgroundColor: C.primary },
  rangeText: { fontSize: 14, fontWeight: '700', color: C.mutedFg },
  rangeTextOn: { color: C.onPrimary },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  emptyText: {
    color: C.mutedFg,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    paddingVertical: 16,
  },
  scroll: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 40 },
  visibilityCard: {
    minHeight: 132,
    borderRadius: 18,
    backgroundColor: C.fg,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  visibilityLabel: { color: C.navyMuted, fontSize: 13, fontWeight: '700' },
  visibilityValue: {
    color: C.card,
    fontSize: 34,
    lineHeight: 40,
    fontWeight: '800',
    letterSpacing: -0.8,
    marginTop: 4,
  },
  visibilityUnit: { color: C.card, fontSize: 15, fontWeight: '700' },
  visibilityMark: { width: 10, height: 52, borderRadius: 5, backgroundColor: C.primary },
  totalsRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  totalCard: {
    flex: 1,
    minWidth: 0,
    backgroundColor: C.card,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: C.border,
  },
  metricIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.primarySoft,
  },
  totalNum: { fontSize: 24, lineHeight: 30, fontWeight: '800', color: C.fg, marginTop: 10 },
  totalLabel: {
    minHeight: 32,
    fontSize: 12,
    lineHeight: 16,
    color: C.mutedFg,
    fontWeight: '600',
    marginTop: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: 24,
    marginBottom: 8,
  },
  sectionTitle: { fontSize: 18, lineHeight: 24, fontWeight: '800', color: C.fg },
  sectionPeriod: { fontSize: 12, color: C.mutedFg, fontWeight: '600' },
  dailyCard: {
    backgroundColor: C.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 16,
  },
  dailyRow: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.border,
  },
  dailyDate: { fontSize: 15, color: C.fg, fontWeight: '700' },
  dailyValue: { width: 44, fontSize: 16, fontWeight: '800', textAlign: 'right' },
  dailyValueActive: { color: C.primaryDark },
  dailyValueZero: { color: C.mutedFg },
  note: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginTop: 16,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: C.primarySoft,
  },
  noteIcon: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noteText: { flex: 1, color: C.fg, fontSize: 13, lineHeight: 18, fontWeight: '600' },
});
