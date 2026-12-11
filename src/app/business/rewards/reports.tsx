/**
 * Shop rewards report — bill total & points for a period, a tappable daily bar chart,
 * bills / customers / repeat summary, dues and adjustments, and a daily breakdown sheet.
 */
import { useState } from 'react';
import { Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import Ionicons from '@/components/Icon';
import { LoadGate, ScreenHeader, Segmented, s as ui, useLoad } from '@/components/loyalty/ui';
import { C, formatPoints, formatShortDate } from '@/lib/brand';
import { formatRupees } from '@/lib/format';
import { getMerchantReport } from '@/services/loyalty';

const INK = '#18181B';
const MUTED = '#8E8E93';
const MUTED2 = '#636366';
const LINE = '#ECECEE';
const PLOT_H = 140;

type Day = { date: string; claims: number; billTotal: number; points: number };

const short = (n: number) => (n >= 1000 ? `₹${Math.round((n / 1000) * 10) / 10}k` : `₹${Math.round(n)}`);
const billWord = (n: number) => (n === 1 ? 'bill' : 'bills');

export default function ShopReportsScreen() {
  const insets = useSafeAreaInsets();
  const [days, setDays] = useState<'7' | '30' | '90'>('30');
  const report = useLoad(() => getMerchantReport(Number(days)), [days]);
  const r = report.data;
  const daily: Day[] = r?.daily ?? [];
  const [sel, setSel] = useState<number | null>(null);
  const [sheet, setSheet] = useState(false);

  // Default selection: the most recent day with bills.
  const lastActive = daily.reduce((acc, d, i) => (d.billTotal > 0 ? i : acc), daily.length - 1);
  const selIdx = sel != null && sel < daily.length ? sel : lastActive;
  const selDay = daily[selIdx];
  const maxBill = Math.max(1, ...daily.map(d => d.billTotal));
  const repeatPct = r && r.uniqueCustomers > 0 ? Math.round((r.repeatCustomers / r.uniqueCustomers) * 100) : 0;
  const active = [...daily].filter(d => d.billTotal > 0).reverse();

  const changeRange = (k: '7' | '30' | '90') => {
    setSel(null);
    setDays(k);
  };

  return (
    <SafeAreaView style={[ui.safe, { backgroundColor: '#F7F7F8' }]} edges={['top']}>
      <ScreenHeader title="Rewards report" fallback="/business" />
      <View style={{ paddingHorizontal: 18, marginBottom: 14 }}>
        <Segmented
          value={days}
          onChange={changeRange}
          options={[
            { key: '7', label: '7 days' },
            { key: '30', label: '30 days' },
            { key: '90', label: '90 days' },
          ]}
        />
      </View>
      {!r ? (
        <LoadGate state={report} what="Reports" />
      ) : (
        <ScrollView
          contentContainerStyle={[st.content, { paddingBottom: insets.bottom + 28 }]}
          refreshControl={<RefreshControl refreshing={report.refreshing} onRefresh={report.refresh} tintColor={C.primary} />}>
          {/* Hero: KPIs + chart */}
          <View style={[st.card, { paddingHorizontal: 18, paddingTop: 18 }]}>
            <View style={st.kpiRow}>
              <View>
                <Text style={st.kpiLabel}>Bill total</Text>
                <Text style={st.kpiValue}>{formatRupees(r.billTotal)}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={st.kpiLabel}>Points given</Text>
                <Text style={st.kpiValue}>{formatPoints(r.pointsIssued)}</Text>
              </View>
            </View>

            {selDay && (
              <View style={st.selStrip}>
                <View style={st.selLeft}>
                  <View style={[st.selDot, selDay.billTotal <= 0 && st.selDotOff]} />
                  <Text style={st.selDate}>{formatShortDate(selDay.date)}</Text>
                </View>
                <Text style={st.selRight} numberOfLines={1}>
                  {selDay.billTotal > 0 ? (
                    <>
                      <Text style={st.selStrong}>{formatRupees(selDay.billTotal)}</Text> · {selDay.claims} {billWord(selDay.claims)} ·{' '}
                      {formatPoints(selDay.points)} pts
                    </>
                  ) : (
                    <>
                      <Text style={st.selStrong}>₹0</Text> · No bills recorded
                    </>
                  )}
                </Text>
              </View>
            )}

            {daily.length > 0 && (
              <>
                <View style={st.plot}>
                  <View style={st.yAxis}>
                    <Text style={st.axisText}>{short(maxBill)}</Text>
                    <Text style={st.axisText}>{short(maxBill / 2)}</Text>
                    <Text style={st.axisText}>₹0</Text>
                  </View>
                  <View style={st.bars}>
                    <View style={st.guides} pointerEvents="none">
                      <View style={st.guide} />
                      <View style={st.guide} />
                      <View style={st.guide} />
                    </View>
                    {daily.map((d, i) => {
                      const on = i === selIdx;
                      const h = d.billTotal > 0 ? Math.max(18, Math.round((d.billTotal / maxBill) * PLOT_H)) : 8;
                      return (
                        <Pressable
                          key={d.date}
                          onPress={() => setSel(i)}
                          style={st.slot}
                          accessibilityRole="button"
                          accessibilityLabel={`${formatShortDate(d.date)}: ${formatRupees(d.billTotal)}`}>
                          <View
                            style={[
                              st.capsule,
                              { height: h, width: daily.length > 40 ? 4 : daily.length > 20 ? 7 : 11 },
                              d.billTotal > 0 && st.capsuleData,
                              on && st.capsuleOn,
                            ]}
                          />
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
                <View style={st.xAxis}>
                  <Text style={st.axisText}>{formatShortDate(daily[0].date)}</Text>
                  <Text style={st.axisText}>{formatShortDate(daily[Math.floor(daily.length / 2)].date)}</Text>
                  <Text style={st.axisText}>{formatShortDate(daily[daily.length - 1].date)}</Text>
                </View>
              </>
            )}

            <Pressable onPress={() => setSheet(true)} style={({ pressed }) => [st.footerBtn, pressed && { backgroundColor: '#FAFAFB' }]} accessibilityRole="button">
              <Text style={st.footerText}>View daily breakdown</Text>
              <Ionicons name="chevron-forward" size={16} color={MUTED2} />
            </Pressable>
          </View>

          {/* Bills / customers / repeat */}
          <View style={[st.card, st.bento]}>
            <Bento label="Bills" value={formatPoints(r.claims)} sub={r.claims > 0 ? `${formatRupees(Math.round(r.billTotal / r.claims))} avg` : '—'} />
            <Bento label="Customers" value={formatPoints(r.uniqueCustomers)} sub="Unique" divider />
            <Bento
              label="Repeat"
              value={formatPoints(r.repeatCustomers)}
              sub="Returning"
              divider
              pill={r.uniqueCustomers > 0 ? `${repeatPct}%` : undefined}
            />
          </View>

          {/* Dues & adjustments */}
          <View style={st.card}>
            <View style={st.listRow}>
              <View style={st.rowLeft}>
                <View style={[st.rowIcon, { backgroundColor: '#FFF1E8' }]}>
                  <Ionicons name="wallet-outline" size={17} color={C.primaryDark} />
                </View>
                <View>
                  <Text style={st.rowTitle}>Dues added</Text>
                  <Text style={st.rowSub}>Platform rewards fee</Text>
                </View>
              </View>
              <Text style={st.rowAmount}>{formatRupees(r.duesAdded)}</Text>
            </View>
            <View style={[st.listRow, { borderTopWidth: 1, borderTopColor: LINE }]}>
              <View style={st.rowLeft}>
                <View style={[st.rowIcon, { backgroundColor: '#F3F3F6' }]}>
                  <Ionicons name="create-outline" size={17} color={MUTED2} />
                </View>
                <Text style={st.rowTitle}>Bill adjustments</Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <Text style={[st.adj, r.corrected > 0 ? st.adjAmber : st.adjNeutral]}>{r.corrected} Corrected</Text>
                <Text style={[st.adj, st.adjNeutral]}>{r.rolledBack} Rolled back</Text>
              </View>
            </View>
          </View>
        </ScrollView>
      )}

      <Modal visible={sheet} transparent animationType="slide" onRequestClose={() => setSheet(false)} statusBarTranslucent>
        <Pressable style={st.backdrop} onPress={() => setSheet(false)} accessibilityLabel="Close" />
        <View style={[st.sheet, { paddingBottom: insets.bottom + 16 }]}>
          <View style={st.handle} />
          <View style={st.sheetHead}>
            <View>
              <Text style={st.sheetTitle}>Daily breakdown</Text>
              {daily.length > 0 && r && (
                <Text style={st.sheetSub}>
                  {formatShortDate(daily[0].date)} – {formatShortDate(daily[daily.length - 1].date)} · {r.claims} {billWord(r.claims)}
                </Text>
              )}
            </View>
            <Pressable onPress={() => setSheet(false)} style={st.close} accessibilityRole="button" accessibilityLabel="Close breakdown" hitSlop={8}>
              <Ionicons name="close" size={15} color={MUTED2} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 6 }}>
            {active.length === 0 ? (
              <Text style={[st.rowSub, { textAlign: 'center', paddingVertical: 28 }]}>No bills in this period.</Text>
            ) : (
              active.map((d, i) => (
                <View key={d.date} style={[st.bdItem, i > 0 && { borderTopWidth: 1, borderTopColor: LINE }]}>
                  <View>
                    <Text style={st.bdDate}>{formatShortDate(d.date)}</Text>
                    <Text style={st.rowSub}>
                      {d.claims} {billWord(d.claims)}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={st.bdAmt}>{formatRupees(d.billTotal)}</Text>
                    <Text style={st.bdPts}>+{formatPoints(d.points)} pts</Text>
                  </View>
                </View>
              ))
            )}
          </ScrollView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function Bento({ label, value, sub, pill, divider }: { label: string; value: string; sub: string; pill?: string; divider?: boolean }) {
  return (
    <View style={[st.bentoCol, divider && { borderLeftWidth: 1, borderLeftColor: LINE }]}>
      <Text style={st.bentoLabel}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Text style={st.bentoVal}>{value}</Text>
        {!!pill && <Text style={st.pill}>{pill}</Text>}
      </View>
      <Text style={st.bentoSub}>{sub}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  content: { paddingHorizontal: 18, gap: 14 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 22, borderWidth: 1, borderColor: LINE, overflow: 'hidden' },
  kpiRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 14 },
  kpiLabel: { fontSize: 12.5, fontWeight: '500', color: MUTED, marginBottom: 4 },
  kpiValue: { fontSize: 22, fontWeight: '700', letterSpacing: -0.6, color: INK },
  selStrip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, backgroundColor: '#F9F9FA', borderWidth: 1, borderColor: '#F0F0F2', borderRadius: 10, paddingVertical: 7, paddingHorizontal: 11, marginBottom: 16 },
  selLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  selDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.primary },
  selDotOff: { backgroundColor: '#C7C7CC' },
  selDate: { fontSize: 11.5, fontWeight: '600', color: INK },
  selRight: { flexShrink: 1, fontSize: 11.5, fontWeight: '500', color: MUTED2 },
  selStrong: { color: INK, fontWeight: '600' },
  plot: { flexDirection: 'row', height: PLOT_H + 12 },
  yAxis: { width: 34, justifyContent: 'space-between', paddingBottom: 2 },
  axisText: { fontSize: 10, fontWeight: '500', color: '#A1A1AA' },
  bars: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', paddingLeft: 6, paddingTop: 4 },
  guides: { position: 'absolute', top: 4, bottom: 0, left: 6, right: 0, justifyContent: 'space-between' },
  guide: { height: 1, backgroundColor: '#F2F2F4' },
  slot: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'flex-end' },
  capsule: { borderRadius: 999, backgroundColor: '#EAEAEF' },
  capsuleData: { backgroundColor: '#232323' },
  capsuleOn: { backgroundColor: C.primary },
  xAxis: { flexDirection: 'row', justifyContent: 'space-between', paddingLeft: 40, marginTop: 10, marginBottom: 14 },
  footerBtn: { marginHorizontal: -18, borderTopWidth: 1, borderTopColor: LINE, paddingVertical: 13, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  footerText: { fontSize: 12.5, fontWeight: '600', color: MUTED2 },
  bento: { flexDirection: 'row', paddingVertical: 16 },
  bentoCol: { flex: 1, paddingHorizontal: 14, gap: 4 },
  bentoLabel: { fontSize: 11.5, fontWeight: '500', color: MUTED },
  bentoVal: { fontSize: 20, fontWeight: '700', letterSpacing: -0.4, color: INK },
  bentoSub: { fontSize: 11, fontWeight: '500', color: '#A1A1AA' },
  pill: { fontSize: 10, fontWeight: '700', color: C.primaryDark, backgroundColor: '#FFF1E8', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999, overflow: 'hidden' },
  listRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingVertical: 14, paddingHorizontal: 16 },
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: 11, flexShrink: 1 },
  rowIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontSize: 13.5, fontWeight: '600', color: INK },
  rowSub: { fontSize: 11.5, fontWeight: '500', color: MUTED, marginTop: 1 },
  rowAmount: { fontSize: 16, fontWeight: '700', letterSpacing: -0.3, color: INK },
  adj: { fontSize: 11, fontWeight: '600', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, overflow: 'hidden' },
  adjAmber: { backgroundColor: '#FEF3C7', color: '#B45309' },
  adjNeutral: { backgroundColor: '#F2F2F5', color: MUTED2 },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15,15,20,0.36)' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '76%', backgroundColor: '#FFFFFF', borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  handle: { width: 38, height: 4, borderRadius: 2, backgroundColor: '#E2E2E6', alignSelf: 'center', marginTop: 10, marginBottom: 6 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 8, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: LINE },
  sheetTitle: { fontSize: 16, fontWeight: '700', color: INK },
  sheetSub: { fontSize: 11.5, color: MUTED, marginTop: 2 },
  close: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: LINE, backgroundColor: '#F7F7F8', alignItems: 'center', justifyContent: 'center' },
  bdItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 13 },
  bdDate: { fontSize: 13.5, fontWeight: '600', color: INK },
  bdAmt: { fontSize: 14.5, fontWeight: '700', color: INK },
  bdPts: { fontSize: 11, fontWeight: '600', color: C.primaryDark, marginTop: 2 },
});
