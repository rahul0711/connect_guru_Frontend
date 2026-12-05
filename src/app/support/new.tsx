/**
 * New support ticket. Can be opened pre-filled from a bill, a reward or the shop dashboard.
 */
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Alert } from '@/components/AppAlert';
import { Chip, GradientButton, Pill, ScreenHeader, SectionLabel, s as ui } from '@/components/loyalty/ui';
import { getApiErrorMessage } from '@/lib/api-error';
import { C } from '@/lib/brand';
import { createTicket, type TicketCategory } from '@/services/loyalty';

const CATEGORIES: { key: TicketCategory; label: string }[] = [
  { key: 'Points', label: 'Points' },
  { key: 'Rollback', label: 'Rolled back bill' },
  { key: 'Redemption', label: 'Reward' },
  { key: 'Settlement', label: 'Shop dues' },
  { key: 'Account', label: 'Account' },
  { key: 'General', label: 'Other' },
];

export default function NewTicketScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    category?: string;
    txnRef?: string;
    redemptionRef?: string;
    asMerchant?: string;
    subject?: string;
  }>();
  const [category, setCategory] = useState<TicketCategory>(
    (CATEGORIES.find(c => c.key === params.category)?.key ?? 'General') as TicketCategory,
  );
  const [subject, setSubject] = useState(params.subject ?? '');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (subject.trim().length < 3 || message.trim().length < 5) {
      Alert.alert('Add a few details', 'Write a short subject and describe the problem.');
      return;
    }
    setBusy(true);
    try {
      const t = await createTicket({
        subject: subject.trim(),
        message: message.trim(),
        category,
        txnRef: params.txnRef || undefined,
        redemptionRef: params.redemptionRef || undefined,
        asMerchant: params.asMerchant === '1' || category === 'Settlement' || undefined,
      });
      router.replace({ pathname: '/support/[ref]', params: { ref: t.ticketRef } });
    } catch (err) {
      Alert.alert("Couldn't send", getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={ui.safe} edges={['top', 'bottom']}>
      <ScreenHeader title="New ticket" fallback="/support" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={st.content} keyboardShouldPersistTaps="handled">
          {(params.txnRef || params.redemptionRef) && (
            <View style={{ marginBottom: 14 }}>
              <Pill tone="primary" icon="link-outline" label={`About ${params.txnRef ?? params.redemptionRef}`} />
            </View>
          )}
          <SectionLabel style={{ marginBottom: 8 }}>Topic</SectionLabel>
          <View style={st.chips}>
            {CATEGORIES.map(c => (
              <Chip key={c.key} label={c.label} active={category === c.key} onPress={() => setCategory(c.key)} />
            ))}
          </View>
          <SectionLabel style={{ marginTop: 18, marginBottom: 8 }}>Subject</SectionLabel>
          <TextInput
            value={subject}
            onChangeText={t => setSubject(t.slice(0, 200))}
            placeholder="e.g. Points not showing for my bill"
            placeholderTextColor={C.mutedFg}
            style={st.input}
          />
          <SectionLabel style={{ marginTop: 18, marginBottom: 8 }}>Message</SectionLabel>
          <TextInput
            value={message}
            onChangeText={t => setMessage(t.slice(0, 4000))}
            placeholder="Tell us what happened"
            placeholderTextColor={C.mutedFg}
            style={[st.input, { minHeight: 140 }]}
            multiline
            textAlignVertical="top"
          />
          <Text style={st.hint}>Our team usually replies within a working day. You'll get a notification.</Text>
        </ScrollView>
        <View style={st.footer}>
          <GradientButton label="Send" icon="send" onPress={submit} loading={busy} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 24 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: {
    backgroundColor: C.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: C.fg,
  },
  hint: { fontSize: 13, color: C.mutedFg, marginTop: 12 },
  footer: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12 },
});
