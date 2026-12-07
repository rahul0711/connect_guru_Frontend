/**
 * Rewards settings — built from the server list (min / max / whole number). Saves only changed keys.
 */
import { useEffect, useState } from 'react';
import { Alert, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { AdminGate, AdminScreen, useAdminLoad, when } from '@/components/admin/kit';
import { Banner, Card, GradientButton } from '@/components/loyalty/ui';
import { getApiErrorMessage } from '@/lib/api-error';
import { C } from '@/lib/brand';
import { getLoyaltySettings, saveLoyaltySettings, type Setting } from '@/services/adminPortal';


const LABEL: Record<string, string> = {
  PointLockHours: 'Point lock (hours)',
  MerchantActionWindowHours: 'Review window (hours)',
  AutoApproveAfterHours: 'Auto-approve after (hours)',
  PointExpiryMonths: 'Points expire after (months)',
  ExpiryReminderDays: 'Expiry reminder (days before)',
  PointValueInRupees: 'Value of 1 point (₹)',
  MinBillAmount: 'Minimum bill (₹)',
  MaxClaimsPerUserPerMerchantPerDay: 'Max claims per customer per shop per day',
  DefaultMerchantAmountLimit: 'Default dues limit for new shops (₹)',
  DefaultSettlementCycleDays: 'Default settlement cycle (days)',
  ScratchCardEnabled: 'Scratch cards',
};
const isToggle = (s: Setting) => s.key === 'ScratchCardEnabled' || s.key.endsWith('Enabled');

export default function LoyaltySettingsScreen() {
  const state = useAdminLoad(getLoyaltySettings);
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const list = state.data ?? [];

  useEffect(() => {
    if (state.data) setValues(Object.fromEntries(state.data.map(s => [s.key, s.value])));
  }, [state.data]);

  const changed = list.filter(s => s.editable && values[s.key] !== undefined && values[s.key] !== s.value);

  const error = (s: Setting): string | null => {
    if (isToggle(s)) return null;
    const raw = (values[s.key] ?? '').trim();
    if (raw === '') return 'Required';
    const n = Number(raw);
    if (!Number.isFinite(n)) return 'Enter a number';
    if (s.wholeNumber && !Number.isInteger(n)) return 'Whole number only';
    if (s.min != null && n < s.min) return `At least ${s.min}`;
    if (s.max != null && n > s.max) return `At most ${s.max}`;
    return null;
  };

  const save = async () => {
    const bad = changed.find(s => error(s));
    if (bad) return Alert.alert('Check the values', `${LABEL[bad.key] ?? bad.key}: ${error(bad)}`);
    setBusy(true);
    try {
      const r = await saveLoyaltySettings(Object.fromEntries(changed.map(s => [s.key, values[s.key].trim()])));
      Alert.alert('Saved', r.message || 'Settings saved.');
      state.silent();
    } catch (e) {
      Alert.alert('Could not save', getApiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminScreen title="Rewards settings" subtitle="Apply to new claims within a minute" scroll onRefresh={state.refresh} refreshing={state.refreshing}>
      {!state.data ? (
        <AdminGate {...state} onRetry={state.reload} />
      ) : (
        <View style={{ gap: 12 }}>
          <Banner text="Points unlock after the larger of the point lock and the review window, so they never unlock while a claim can still change." />
          <Card style={{ paddingVertical: 4 }}>
            {list.map((s, i) => {
              const err = changed.includes(s) ? error(s) : null;
              return (
                <View key={s.key} style={[st.row, i > 0 && st.border]}>
                  <View style={{ flex: 1 }}>
                    <Text style={st.label}>{LABEL[s.key] ?? s.key}</Text>
                    {!!s.description && <Text style={st.desc}>{s.description}</Text>}
                    {(s.min != null || s.max != null) && !isToggle(s) && (
                      <Text style={st.desc}>
                        {s.min ?? '…'} – {s.max ?? '…'}
                      </Text>
                    )}
                    {!!err && <Text style={st.err}>{err}</Text>}
                  </View>
                  {isToggle(s) ? (
                    <Switch
                      value={values[s.key] === '1' || values[s.key]?.toLowerCase() === 'true'}
                      disabled={!s.editable}
                      onValueChange={on => setValues(v => ({ ...v, [s.key]: on ? '1' : '0' }))}
                      trackColor={{ true: C.primary, false: C.border }}
                      thumbColor="#fff"
                    />
                  ) : (
                    <TextInput
                      value={values[s.key] ?? ''}
                      editable={s.editable}
                      onChangeText={t => setValues(v => ({ ...v, [s.key]: t }))}
                      keyboardType={s.wholeNumber ? 'number-pad' : 'decimal-pad'}
                      style={[st.input, !!err && { borderColor: C.danger }, !s.editable && { opacity: 0.5 }]}
                      selectTextOnFocus
                    />
                  )}
                </View>
              );
            })}
          </Card>
          {list.some(s => s.updatedAt) && (
            <Text style={st.desc}>Last changed {when(list.map(s => s.updatedAt ?? '').sort().pop())}</Text>
          )}
          <GradientButton
            label={changed.length ? `Save ${changed.length} change${changed.length > 1 ? 's' : ''}` : 'No changes'}
            onPress={save}
            disabled={!changed.length}
            loading={busy}
          />
        </View>
      )}
    </AdminScreen>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14 },
  border: { borderTopWidth: 1, borderTopColor: C.muted },
  label: { fontSize: 14.5, fontWeight: '700', color: C.fg },
  desc: { fontSize: 12.5, color: C.mutedFg, marginTop: 2, lineHeight: 17 },
  err: { fontSize: 12.5, color: C.danger, marginTop: 4, fontWeight: '700' },
  input: {
    width: 96,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.bg,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
    color: C.fg,
  },
});
