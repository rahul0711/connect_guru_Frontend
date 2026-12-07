/**
 * Admin home: KPIs, trends, charts and the rewards to-do list from GET /admin/dashboard.
 * Renders nothing until that endpoint is available, so the existing dashboard below keeps working.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Bars, Grid, num, rupeesShort, Section, ShareBars, Stat, Trend, useAdminLoad } from '@/components/admin/kit';
import { Card } from '@/components/loyalty/ui';
import { C } from '@/lib/brand';
import { getDashboard } from '@/services/adminPortal';

const STATUS_COLORS: Record<string, string> = {
  Approved: C.success,
  Pending: C.warning,
  Rejected: C.danger,
  Suspended: C.mutedFg,
};

export function DashboardInsights({ refreshKey = 0 }: { refreshKey?: number }) {
  const router = useRouter();
  const state = useAdminLoad(getDashboard, [refreshKey]);
  const d = state.data;
  if (!d?.overview) return null;
  const o = d.overview;
  const lb = d.loyaltyBadges;

  const daily = o.daily ?? [];
  const months = o.revenueByMonth ?? [];
  const mix = Object.entries(o.businessStatus ?? {})
    .filter(([key]) => key)
    .map(([label, value]) => ({ label, value, color: STATUS_COLORS[label] }));
  const todo = lb
    ? [
        { label: 'Claims to review', n: lb.toReview, icon: 'receipt-outline' as const, href: '/admin/loyalty/claims' as const },
        { label: 'Redemptions to fulfil', n: lb.toFulfil, icon: 'ticket-outline' as const, href: '/admin/loyalty/redemptions' as const },
        { label: 'Open fraud flags', n: lb.openFraud, icon: 'shield-outline' as const, href: '/admin/loyalty/fraud' as const },
        { label: 'Open support tickets', n: lb.openTickets, icon: 'help-buoy-outline' as const, href: '/admin/support' as const },
      ]
    : [];

  return (
    <View style={st.wrap}>
      <Pressable onPress={() => router.push('/admin/search')} style={st.search} accessibilityRole="search">
        <Ionicons name="search" size={18} color={C.mutedFg} />
        <Text style={st.searchText}>Search customers, companies, requirements</Text>
      </Pressable>

      <Grid>
        <Stat
          icon="people-outline"
          label="Users"
          value={num(o.totalUsers)}
          hint={<Trend now={o.newUsers7} prev={o.newUsersPrev7} label="new this week" />}
          onPress={() => router.push('/admin/customers')}
        />
        <Stat
          icon="business-outline"
          tone="navy"
          label="Companies"
          value={num(o.businesses)}
          hint={<Trend now={o.newBusinesses7} prev={o.newBusinessesPrev7} label="new this week" />}
          onPress={() => router.push('/admin/companies')}
        />
        <Stat
          icon="document-text-outline"
          tone="warning"
          label="Requirements"
          value={num(o.demands)}
          hint={`${num(o.openDemands)} open`}
          onPress={() => router.push('/admin/requirements')}
        />
        <Stat
          icon="cash-outline"
          tone="success"
          label="Revenue this month"
          value={rupeesShort(o.revenueThisMonth)}
          hint={<Trend now={o.revenueThisMonth} prev={o.revenueLastMonth} label="vs last month" />}
          onPress={() => router.push('/admin/payments')}
        />
      </Grid>

      <View style={st.mini}>
        <Mini label="Responses" value={num(o.responses)} />
        <Mini label="Accepted" value={num(o.acceptedResponses)} />
        <Mini label="Inquiries" value={num(o.inquiries)} />
        <Mini label="Rating" value={o.averageRating ? o.averageRating.toFixed(1) : '—'} />
      </View>

      {todo.some(t => t.n > 0) && (
        <Section title="Needs attention" style={{ marginTop: 18 }}>
          <Card style={{ paddingVertical: 4 }}>
            {todo
              .filter(t => t.n > 0)
              .map((t, i) => (
                <Pressable key={t.label} onPress={() => router.push(t.href)} style={[st.todo, i > 0 && st.todoBorder]}>
                  <View style={st.todoIcon}>
                    <Ionicons name={t.icon} size={18} color={C.primary} />
                  </View>
                  <Text style={st.todoLabel}>{t.label}</Text>
                  <View style={st.todoBadge}>
                    <Text style={st.todoBadgeText}>{t.n}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={C.border} />
                </Pressable>
              ))}
          </Card>
        </Section>
      )}

      {daily.length > 1 && (
        <Section title="Sign-ups · last 30 days" style={{ marginTop: 18 }}>
          <Card>
            <Bars values={daily.map(x => x.users ?? 0)} labels={[shortDate(daily[0].date), shortDate(daily[daily.length - 1].date)]} />
          </Card>
        </Section>
      )}

      {months.length > 0 && (
        <Section title="Revenue by month" style={{ marginTop: 18 }}>
          <Card>
            <Bars values={months.map(m => m.amount)} color={C.success} height={90} />
            <View style={st.monthRow}>
              {months.map(m => (
                <Text key={m.label} style={st.monthLabel}>
                  {m.label}
                </Text>
              ))}
            </View>
            <Text style={st.caption}>Total {rupeesShort(o.revenueTotal)} · {num(o.activePaidSubscriptions)} paid subscriptions</Text>
          </Card>
        </Section>
      )}

      {mix.length > 0 && (
        <Section title="Companies by status" style={{ marginTop: 18 }}>
          <Card>
            <ShareBars data={mix} />
          </Card>
        </Section>
      )}

      {!!o.missingTables?.length && (
        <Text style={[st.caption, { color: C.danger, marginTop: 12 }]}>
          Missing database tables: {o.missingTables.join(', ')}
        </Text>
      )}
    </View>
  );
}

const shortDate = (iso: string) => {
  const d = new Date(iso.slice(0, 10));
  return Number.isFinite(d.getTime()) ? d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : '';
};

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <View style={st.miniItem}>
      <Text style={st.miniValue}>{value}</Text>
      <Text style={st.miniLabel}>{label}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { paddingTop: 4, paddingBottom: 8 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 48,
    borderRadius: 14,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 14,
    marginBottom: 14,
  },
  searchText: { fontSize: 14.5, color: C.mutedFg },
  mini: {
    flexDirection: 'row',
    marginTop: 10,
    backgroundColor: C.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#EFEAE4',
    paddingVertical: 12,
  },
  miniItem: { flex: 1, alignItems: 'center' },
  miniValue: { fontSize: 17, fontWeight: '800', color: C.fg },
  miniLabel: { fontSize: 11.5, color: C.mutedFg, marginTop: 2, fontWeight: '600' },
  todo: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  todoBorder: { borderTopWidth: 1, borderTopColor: C.muted },
  todoIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center' },
  todoLabel: { flex: 1, fontSize: 14.5, fontWeight: '700', color: C.fg },
  todoBadge: { minWidth: 26, height: 24, borderRadius: 12, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  todoBadgeText: { color: '#fff', fontWeight: '800', fontSize: 12.5 },
  monthRow: { flexDirection: 'row', marginTop: 6 },
  monthLabel: { flex: 1, textAlign: 'center', fontSize: 11, color: C.mutedFg },
  caption: { fontSize: 12.5, color: C.mutedFg, marginTop: 10 },
});
