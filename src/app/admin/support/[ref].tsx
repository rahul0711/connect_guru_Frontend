/**
 * Ticket conversation — read the thread, reply (optionally changing status), set status / priority.
 */
import Ionicons from '@/components/Icon';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AdminGate, AdminScreen, KV, runAction, StatusPill, statusLabel, Tabs, useAdminLoad, when } from '@/components/admin/kit';
import { Card } from '@/components/loyalty/ui';
import { getApiErrorMessage } from '@/lib/api-error';
import { C } from '@/lib/brand';
import { getTicketAdmin, replyTicketAdmin, updateTicketAdmin } from '@/services/adminPortal';

const STATUSES = ['Open', 'InProgress', 'Resolved', 'Closed'];
const PRIORITIES = ['Low', 'Normal', 'High'];

export default function TicketDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { ref } = useLocalSearchParams<{ ref: string }>();
  const state = useAdminLoad(() => getTicketAdmin(ref), [ref]);
  const t = state.data;
  const [text, setText] = useState('');
  const [after, setAfter] = useState('');
  const [sending, setSending] = useState(false);

  const send = async () => {
    const msg = text.trim();
    if (!msg || !t) return;
    setSending(true);
    try {
      await replyTicketAdmin(t.ticketRef, msg, after || undefined);
      setText('');
      setAfter('');
      state.silent();
    } catch (e) {
      Alert.alert('Not sent', getApiErrorMessage(e));
    } finally {
      setSending(false);
    }
  };

  return (
    <AdminScreen title={t?.ticketRef ?? 'Ticket'} subtitle={t?.subject} fallback="/admin/support">
      {!t ? (
        <View style={{ flex: 1, paddingHorizontal: 16 }}>
          <AdminGate {...state} onRetry={state.reload} />
        </View>
      ) : (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={st.scroll} keyboardShouldPersistTaps="handled">
            <Card style={{ gap: 12 }}>
              <Text style={st.subject}>{t.subject}</Text>
              <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                <StatusPill status={t.status} />
                <StatusPill status={`${t.priority} priority`} tone={t.priority === 'High' ? 'danger' : 'muted'} />
                <StatusPill status={statusLabel(t.category)} tone="navy" />
              </View>
              <KV
                rows={[
                  [
                    'From',
                    t.userId ? (
                      <Pressable onPress={() => router.push({ pathname: '/admin/customers/[id]', params: { id: String(t.userId) } })}>
                        <Text style={st.link}>{t.userName ?? `User #${t.userId}`}</Text>
                      </Pressable>
                    ) : (
                      t.userName
                    ),
                  ],
                  ['Phone', t.userPhone],
                  ['Shop', t.businessName],
                  [
                    'Claim',
                    t.txnRef ? (
                      <Pressable onPress={() => router.push({ pathname: '/admin/loyalty/claims/[ref]', params: { ref: t.txnRef! } })}>
                        <Text style={st.link}>{t.txnRef}</Text>
                      </Pressable>
                    ) : null,
                  ],
                  ['Redemption', t.redemptionRef],
                  ['Opened', when(t.createdAt)],
                ]}
              />
            </Card>

            <Text style={st.label}>Status</Text>
            <Tabs
              tabs={STATUSES.map(s => ({ key: s, label: statusLabel(s) }))}
              value={t.status}
              onChange={s => s !== t.status && runAction(() => updateTicketAdmin(t.ticketRef, { status: s }), state.silent)}
            />
            <Text style={st.label}>Priority</Text>
            <Tabs
              tabs={PRIORITIES.map(p => ({ key: p, label: p }))}
              value={t.priority}
              onChange={p => p !== t.priority && runAction(() => updateTicketAdmin(t.ticketRef, { status: t.status, priority: p }), state.silent)}
            />

            <Text style={st.label}>Conversation</Text>
            <View style={{ gap: 10 }}>
              {(t.messages ?? []).map((m, i) => {
                const mine = m.senderType === 'Admin';
                return (
                  <View key={i} style={[st.bubble, mine ? st.mine : st.theirs]}>
                    <Text style={[st.sender, mine && { color: 'rgba(255,255,255,0.8)' }]}>
                      {m.senderName} · {when(m.createdAt)}
                    </Text>
                    <Text style={[st.msg, mine && { color: '#000000' }]}>{m.message}</Text>
                    {!!m.attachmentUrl && <Text style={[st.sender, mine && { color: '#000000' }]}>Attachment: {m.attachmentUrl.split('/').pop()}</Text>}
                  </View>
                );
              })}
              {!t.messages?.length && <Text style={st.muted}>No messages yet.</Text>}
            </View>
          </ScrollView>

          <View style={[st.composer, { paddingBottom: insets.bottom + 10 }]}>
            <View style={{ flexDirection: 'row', gap: 6, marginBottom: 8, flexWrap: 'wrap' }}>
              <Text style={st.muted}>After sending:</Text>
              {[
                { key: '', label: 'Keep status' },
                { key: 'InProgress', label: 'In progress' },
                { key: 'Resolved', label: 'Resolved' },
              ].map(o => (
                <Pressable key={o.key} onPress={() => setAfter(o.key)} style={[st.opt, after === o.key && st.optOn]}>
                  <Text style={[st.optText, after === o.key && { color: '#fff' }]}>{o.label}</Text>
                </Pressable>
              ))}
            </View>
            <View style={st.inputRow}>
              <TextInput value={text} onChangeText={setText} placeholder="Write a reply" placeholderTextColor={C.mutedFg} multiline style={st.input} />
              <Pressable onPress={send} disabled={!text.trim() || sending} style={[st.send, (!text.trim() || sending) && { opacity: 0.5 }]} accessibilityLabel="Send reply">
                {sending ? <ActivityIndicator color="#000000" /> : <Ionicons name="send" size={18} color="#000000" />}
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      )}
    </AdminScreen>
  );
}

const st = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 24 },
  subject: { fontSize: 17, fontWeight: '800', color: C.fg },
  link: { fontSize: 13.5, fontWeight: '700', color: C.primaryDark },
  label: { fontSize: 12.5, fontWeight: '800', color: C.mutedFg, textTransform: 'uppercase', letterSpacing: 0.6, marginTop: 18, marginBottom: 8 },
  bubble: { maxWidth: '86%', borderRadius: 18, padding: 12 },
  mine: { alignSelf: 'flex-end', backgroundColor: C.primary, borderBottomRightRadius: 6 },
  theirs: { alignSelf: 'flex-start', backgroundColor: C.card, borderWidth: 1, borderColor: C.border, borderBottomLeftRadius: 6 },
  sender: { fontSize: 11.5, fontWeight: '700', color: C.mutedFg, marginBottom: 4 },
  msg: { fontSize: 14.5, color: C.fg, lineHeight: 21 },
  muted: { fontSize: 12.5, color: C.mutedFg, alignSelf: 'center' },
  composer: { borderTopWidth: 1, borderTopColor: C.border, backgroundColor: C.card, paddingHorizontal: 12, paddingTop: 10 },
  opt: { paddingHorizontal: 10, height: 28, borderRadius: 14, borderWidth: 1, borderColor: C.border, justifyContent: 'center' },
  optOn: { backgroundColor: C.navy, borderColor: C.navy },
  optText: { fontSize: 12, fontWeight: '700', color: C.fg },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  input: { flex: 1, minHeight: 44, maxHeight: 120, borderRadius: 14, borderWidth: 1, borderColor: C.border, backgroundColor: C.bg, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 12, fontSize: 15, color: C.fg },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' },
});
