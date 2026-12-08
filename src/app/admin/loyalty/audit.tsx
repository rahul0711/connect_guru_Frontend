/**
 * Audit log — every admin and shop action in the rewards programme.
 */
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AdminScreen, ListCard, PagedList, statusLabel, when } from '@/components/admin/kit';
import { C } from '@/lib/brand';
import { type AuditRow, getAudit } from '@/services/adminPortal';

const ENTITIES = [
  { key: '', label: 'All' },
  { key: 'RewardTransaction', label: 'Claims' },
  { key: 'Business', label: 'Shops' },
  { key: 'RewardRule', label: 'Rules' },
  { key: 'RewardItem', label: 'Rewards' },
  { key: 'Redemption', label: 'Redemptions' },
  { key: 'Wallet', label: 'Wallets' },
  { key: 'LoyaltySettings', label: 'Settings' },
  { key: 'SupportTicket', label: 'Tickets' },
];

const pretty = (json?: string | null) => {
  if (!json) return null;
  try {
    const o = JSON.parse(json);
    if (o && typeof o === 'object')
      return Object.entries(o)
        .map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`)
        .join('\n');
  } catch {}
  return json;
};

export default function AuditScreen() {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <AdminScreen title="Audit log" subtitle="Who changed what, and when">
      <PagedList<AuditRow>
        fetcher={getAudit}
        keyOf={a => a.auditLogId}
        tabParam="entity"
        tabs={ENTITIES}
        searchPlaceholder="Action, person or ID"
        emptyTitle="No activity recorded"
        emptyIcon="list-outline"
        renderItem={a => {
          const before = pretty(a.oldValues);
          const after = pretty(a.newValues);
          const expanded = open === a.auditLogId;
          return (
            <ListCard
              title={a.action.replace('.', ' · ')}
              subtitle={`${statusLabel(a.entityType)}${a.entityId != null ? ` #${a.entityId}` : ''}`}
              meta={[a.actorName ?? (a.actorUserId ? `User #${a.actorUserId}` : 'System'), a.actorRole, when(a.createdAt)].filter(Boolean).join(' · ')}>
              {(before || after) && (
                <Pressable onPress={() => setOpen(expanded ? null : a.auditLogId)} hitSlop={6}>
                  <Text style={st.toggle}>{expanded ? 'Hide changes' : 'Show changes'}</Text>
                </Pressable>
              )}
              {expanded && (
                <View style={{ gap: 8, marginTop: 8 }}>
                  {before && (
                    <View style={[st.box, { borderColor: '#F3D3CF' }]}>
                      <Text style={st.boxLabel}>Before</Text>
                      <Text style={st.code}>{before}</Text>
                    </View>
                  )}
                  {after && (
                    <View style={[st.box, { borderColor: '#CDEBD8' }]}>
                      <Text style={st.boxLabel}>After</Text>
                      <Text style={st.code}>{after}</Text>
                    </View>
                  )}
                  {!!a.ipAddress && <Text style={st.ip}>IP {a.ipAddress}</Text>}
                </View>
              )}
            </ListCard>
          );
        }}
      />
    </AdminScreen>
  );
}

const st = StyleSheet.create({
  toggle: { fontSize: 13, fontWeight: '700', color: C.primaryDark, marginTop: 10 },
  box: { borderWidth: 1, borderRadius: 12, padding: 10, backgroundColor: C.bg },
  boxLabel: { fontSize: 11, fontWeight: '800', color: C.mutedFg, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 4 },
  code: { fontSize: 12.5, color: C.fg, lineHeight: 18 },
  ip: { fontSize: 12, color: C.mutedFg },
});
