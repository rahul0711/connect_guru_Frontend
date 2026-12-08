/**
 * A support ticket conversation with a reply box.
 */
import Ionicons from '@/components/Icon';
import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Alert } from '@/components/AppAlert';
import { ticketStatus } from '@/components/loyalty/status';
import { LoadGate, Pill, ScreenHeader, s as ui, useLoad } from '@/components/loyalty/ui';
import { getApiErrorMessage } from '@/lib/api-error';
import { C, formatDateTime } from '@/lib/brand';
import { getTicket, replyToTicket } from '@/services/loyalty';

export default function TicketScreen() {
  const { ref } = useLocalSearchParams<{ ref: string }>();
  const state = useLoad(() => getTicket(ref), [ref]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const scroll = useRef<ScrollView>(null);
  const t = state.data;
  const closed = t?.status === 'Closed';

  const send = async () => {
    if (!text.trim() || !t) return;
    setSending(true);
    try {
      state.setData(await replyToTicket(t.ticketRef, text.trim()));
      setText('');
      setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
    } catch (err) {
      Alert.alert("Couldn't send", getApiErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  const status = t ? ticketStatus(t.status) : null;

  return (
    <SafeAreaView style={ui.safe} edges={['top', 'bottom']}>
      <ScreenHeader
        title={t?.subject ?? 'Ticket'}
        subtitle={t ? [t.ticketRef, t.category].join(' · ') : undefined}
        fallback="/support"
        right={status ? <Pill tone={status.tone} label={status.label} /> : undefined}
      />
      {!t ? (
        <LoadGate state={state} what="Support tickets" />
      ) : (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView
            ref={scroll}
            contentContainerStyle={st.thread}
            onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}>
            {(t.messages ?? []).map((m, i) => (
              <View key={i} style={[st.bubble, m.isMine ? st.mine : st.theirs]}>
                {!m.isMine && <Text style={st.sender}>{m.senderName}</Text>}
                <Text style={[st.msg, m.isMine && { color: '#000000' }]}>{m.message}</Text>
                <Text style={[st.time, m.isMine && { color: 'rgba(255,255,255,0.75)' }]}>{formatDateTime(m.createdAt)}</Text>
              </View>
            ))}
          </ScrollView>
          {closed ? (
            <Text style={st.closed}>This ticket is closed. Open a new ticket if you still need help.</Text>
          ) : (
            <View style={st.composer}>
              <TextInput
                value={text}
                onChangeText={v => setText(v.slice(0, 4000))}
                placeholder="Write a reply"
                placeholderTextColor={C.mutedFg}
                style={st.input}
                multiline
              />
              <Pressable
                onPress={send}
                disabled={!text.trim() || sending}
                style={[st.send, (!text.trim() || sending) && { opacity: 0.5 }]}
                accessibilityRole="button"
                accessibilityLabel="Send reply">
                {sending ? <ActivityIndicator color="#000000" /> : <Ionicons name="send" size={18} color="#000000" />}
              </Pressable>
            </View>
          )}
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  thread: { padding: 16, gap: 10 },
  bubble: { maxWidth: '85%', borderRadius: 18, padding: 12 },
  mine: { alignSelf: 'flex-end', backgroundColor: C.primary, borderBottomRightRadius: 6 },
  theirs: { alignSelf: 'flex-start', backgroundColor: C.card, borderBottomLeftRadius: 6, borderWidth: 1, borderColor: C.border },
  sender: { fontSize: 12, fontWeight: '800', color: C.primaryDark, marginBottom: 2 },
  msg: { fontSize: 15, color: C.fg, lineHeight: 21 },
  time: { fontSize: 11, color: C.mutedFg, marginTop: 4, alignSelf: 'flex-end' },
  closed: { textAlign: 'center', color: C.mutedFg, padding: 16 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, padding: 12, borderTopWidth: 1, borderTopColor: C.border, backgroundColor: C.card },
  input: {
    flex: 1,
    maxHeight: 120,
    backgroundColor: C.bg,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    color: C.fg,
  },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' },
});
