/**
 * Reward rules — points per ₹100 and commission, by Global / Category / Business scope.
 */
import { Switch, StyleSheet, Text, View } from 'react-native';

import {
  AdminGate,
  AdminScreen,
  confirmAction,
  type FormValues,
  HeaderButton,
  runAction,
  StatusPill,
  day,
  useAdminLoad,
  useSheet,
} from '@/components/admin/kit';
import { Banner, Button, Card } from '@/components/loyalty/ui';
import { C } from '@/lib/brand';
import { type Rule, type RuleBody, createRule, deleteRule, getRules, setRuleActive, updateRule } from '@/services/adminPortal';

const SCOPE_ORDER: Record<string, number> = { Business: 0, Category: 1, Global: 2 };
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const optNum = (v: unknown) => (v === '' || v == null ? null : Number(v));

export default function RulesScreen() {
  const state = useAdminLoad(getRules);
  const sheet = useSheet();
  const d = state.data;
  const rules = [...(d?.rules ?? [])].sort((a, b) => (SCOPE_ORDER[a.scope] ?? 9) - (SCOPE_ORDER[b.scope] ?? 9) || a.ruleName.localeCompare(b.ruleName));
  const hasGlobal = rules.some(r => r.scope === 'Global' && r.isActive);

  const openForm = (r?: Rule) => {
    if (!d) return;
    sheet.open({
      title: r ? 'Edit rule' : 'New rule',
      fields: [
        { key: 'ruleName', label: 'Name', type: 'text', required: true, placeholder: 'e.g. Bakery boost' },
        {
          key: 'scope',
          label: 'Applies to',
          type: 'select',
          required: true,
          options: [
            { label: 'Every shop', value: 'Global' },
            { label: 'A category', value: 'Category' },
            { label: 'One shop', value: 'Business' },
          ],
        },
        {
          key: 'categoryId',
          label: 'Category',
          type: 'select',
          hint: 'Only for “A category”.',
          options: d.categories.map(c => ({ label: c.name, value: String(c.categoryId) })),
        },
        {
          key: 'businessId',
          label: 'Shop',
          type: 'select',
          hint: 'Only for “One shop”.',
          options: d.businesses.map(b => ({ label: b.name, value: String(b.businessId) })),
        },
        { key: 'pointsPer100Rupees', label: 'Points per ₹100 of bill', type: 'decimal', required: true },
        { key: 'maxPointsPerClaim', label: 'Max points per claim', type: 'number', hint: 'Leave empty for no cap.' },
        { key: 'minBillAmount', label: 'Minimum bill (₹)', type: 'decimal' },
        { key: 'commissionPercent', label: 'Commission (%)', type: 'decimal', hint: 'Shop pays this % of the bill. Empty = points × point value.' },
        { key: 'validFrom', label: 'Valid from', type: 'date' },
        { key: 'validTo', label: 'Valid to', type: 'date' },
        { key: 'isActive', label: 'Active', type: 'switch' },
      ],
      initial: r
        ? {
            ruleName: r.ruleName,
            scope: r.scope,
            categoryId: r.categoryId != null ? String(r.categoryId) : '',
            businessId: r.businessId != null ? String(r.businessId) : '',
            pointsPer100Rupees: String(r.pointsPer100Rupees ?? ''),
            maxPointsPerClaim: r.maxPointsPerClaim != null ? String(r.maxPointsPerClaim) : '',
            minBillAmount: r.minBillAmount != null ? String(r.minBillAmount) : '',
            commissionPercent: r.commissionPercent != null ? String(r.commissionPercent) : '',
            validFrom: r.validFrom?.slice(0, 10) ?? '',
            validTo: r.validTo?.slice(0, 10) ?? '',
            isActive: r.isActive,
          }
        : { scope: 'Global', isActive: true },
      submitLabel: r ? 'Save' : 'Add rule',
      onSubmit: async (v: FormValues) => {
        const scope = String(v.scope);
        if (scope === 'Category' && !v.categoryId) throw new Error('Pick a category.');
        if (scope === 'Business' && !v.businessId) throw new Error('Pick a shop.');
        const pts = Number(v.pointsPer100Rupees);
        if (!(pts >= 0)) throw new Error('Enter valid points per ₹100.');
        for (const k of ['validFrom', 'validTo'] as const) if (v[k] && !DATE.test(v[k])) throw new Error('Dates must be YYYY-MM-DD.');
        const body: RuleBody = {
          ruleName: String(v.ruleName).trim(),
          scope,
          categoryId: scope === 'Category' ? Number(v.categoryId) : null,
          businessId: scope === 'Business' ? Number(v.businessId) : null,
          pointsPer100Rupees: pts,
          maxPointsPerClaim: optNum(v.maxPointsPerClaim),
          minBillAmount: optNum(v.minBillAmount),
          commissionPercent: optNum(v.commissionPercent),
          validFrom: v.validFrom || null,
          validTo: v.validTo || null,
          isActive: !!v.isActive,
        };
        return r ? updateRule(r.rewardRuleId, body) : createRule(body);
      },
      onDone: state.silent,
    });
  };

  return (
    <AdminScreen
      title="Reward rules"
      subtitle="How many points shops give"
      scroll
      onRefresh={state.refresh}
      refreshing={state.refreshing}
      right={d ? <HeaderButton icon="add" label="Add rule" onPress={() => openForm()} /> : undefined}>
      {!d ? (
        <AdminGate {...state} onRetry={state.reload} />
      ) : (
        <View style={{ gap: 12 }}>
          <Banner
            tone={hasGlobal ? 'muted' : 'danger'}
            icon={hasGlobal ? 'information-circle-outline' : 'warning-outline'}
            text={
              hasGlobal
                ? 'A shop uses its own rule first, then its category’s, then the Global rule. Changes apply to new claims.'
                : 'No active Global rule. Shops without their own rule can’t give points. Add or turn on a Global rule.'
            }
          />
          {rules.map(r => (
            <Card key={r.rewardRuleId} style={{ gap: 10, opacity: r.isActive ? 1 : 0.7 }}>
              <View style={st.top}>
                <View style={{ flex: 1 }}>
                  <Text style={st.name}>{r.ruleName}</Text>
                  <Text style={st.scope}>
                    {r.scope === 'Global' ? 'Every shop' : r.scope === 'Category' ? `Category · ${r.categoryName ?? r.categoryId}` : `Shop · ${r.businessName ?? r.businessId}`}
                  </Text>
                </View>
                <Switch
                  value={r.isActive}
                  onValueChange={on => {
                    runAction(() => setRuleActive(r.rewardRuleId, on), state.silent);
                  }}
                  trackColor={{ true: C.primary, false: C.border }}
                  thumbColor="#fff"
                />
              </View>
              <View style={st.chips}>
                <StatusPill status={`${r.pointsPer100Rupees} pts / ₹100`} tone="primary" />
                {r.commissionPercent != null && <StatusPill status={`${r.commissionPercent}% commission`} tone="navy" />}
                {r.maxPointsPerClaim != null && <StatusPill status={`max ${r.maxPointsPerClaim} pts`} tone="muted" />}
                {r.minBillAmount != null && <StatusPill status={`min ₹${r.minBillAmount}`} tone="muted" />}
              </View>
              {(r.validFrom || r.validTo) && (
                <Text style={st.scope}>
                  {r.validFrom ? day(r.validFrom) : 'Any time'} – {r.validTo ? day(r.validTo) : 'no end'}
                </Text>
              )}
              <View style={st.actions}>
                <Button compact icon="create-outline" label="Edit" onPress={() => openForm(r)} style={{ flex: 1 }} />
                <Button
                  compact
                  icon="trash-outline"
                  variant="dangerSoft"
                  label="Delete"
                  style={{ flex: 1 }}
                  onPress={() => confirmAction('Delete this rule?', `“${r.ruleName}” will be removed.`, 'Delete', () => deleteRule(r.rewardRuleId), state.silent, true)}
                />
              </View>
            </Card>
          ))}
          {!rules.length && <Text style={st.scope}>No rules yet. Tap + to add the Global rule.</Text>}
        </View>
      )}
      {sheet.element}
    </AdminScreen>
  );
}

const st = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { fontSize: 16, fontWeight: '800', color: C.fg },
  scope: { fontSize: 13, color: C.mutedFg, marginTop: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  actions: { flexDirection: 'row', gap: 10 },
});
