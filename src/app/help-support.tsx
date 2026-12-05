import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { whatsAppUrl } from '@/lib/format';

const ORANGE = '#E85D04';
const TEXT = '#111827';
const SECONDARY = '#6B7280';
const BG = '#F8F9FA';
const CARD = '#FFFFFF';
const BORDER = '#E5E7EB';

// ── Support contact details ────────────────────────────────────
// Fill these in to show the Call / Email / WhatsApp buttons.
// A button stays hidden while its value is empty.
const SUPPORT_PHONE = '';
const SUPPORT_EMAIL = '';
const SUPPORT_WHATSAPP = '';
const SUPPORT_WEBSITE = 'https://www.scriptindia.in';

const FAQS: { q: string; a: string }[] = [
  {
    q: 'How do I post a requirement?',
    a: 'Tap "Post" on the bottom bar (or "Post Demand" on a business page), choose a category, describe what you need with your city and an optional budget and photos, then tap "Post Requirement". Businesses in that category can reply to you.',
  },
  {
    q: 'Where do I see replies from businesses?',
    a: 'Open Profile → My Demands. Each requirement shows how many inquiries it received; open it to see the replies and accept the one you like.',
  },
  {
    q: 'How do I list my business?',
    a: 'Register with the Business role, then fill in your business details, categories, services and photos. Your listing becomes public after an admin approves it.',
  },
  {
    q: 'Why can\'t I see customer details?',
    a: 'On the Free plan, customer names, contact details and requirement details are locked. Upgrade to Pro from the Plans screen to unlock them.',
  },
  {
    q: 'How do I save or follow a business?',
    a: 'Open a business page and tap the bookmark to save it, or "Follow" next to its name. Saved businesses are under Profile → Saved Businesses; followed ones appear in the Home "Following" tab.',
  },
  {
    q: 'I forgot my password. What do I do?',
    a: 'On the Login screen tap "Forgot Password?", enter your mobile number, and reset your password using the OTP we send you.',
  },
];

export default function HelpSupportScreen() {
  const router = useRouter();
  const [open, setOpen] = useState<number | null>(0);

  const contacts = [
    SUPPORT_PHONE && { icon: '📞', label: 'Call', onPress: () => Linking.openURL(`tel:${SUPPORT_PHONE}`) },
    SUPPORT_EMAIL && { icon: '✉️', label: 'Email', onPress: () => Linking.openURL(`mailto:${SUPPORT_EMAIL}`) },
    SUPPORT_WHATSAPP && { icon: '💬', label: 'WhatsApp', onPress: () => Linking.openURL(whatsAppUrl(SUPPORT_WHATSAPP)) },
    SUPPORT_WEBSITE && { icon: '🌐', label: 'Website', onPress: () => Linking.openURL(SUPPORT_WEBSITE) },
  ].filter(Boolean) as { icon: string; label: string; onPress: () => void }[];

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))} style={styles.backBtn} hitSlop={8}>
          <Ionicons name="arrow-back" size={22} color="#111827" />
        </Pressable>
        <Text style={styles.headerTitle}>Help & Support</Text>
        <View style={{ width: 30 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.sectionTitle}>Contact us</Text>
        <View style={styles.contactRow}>
          {contacts.map(c => (
            <Pressable
              key={c.label}
              style={({ pressed }) => [styles.contactBtn, pressed && { opacity: 0.85 }]}
              onPress={c.onPress}>
              <Text style={styles.contactIcon}>{c.icon}</Text>
              <Text style={styles.contactLabel}>{c.label}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={[styles.sectionTitle, { marginTop: 24 }]}>Frequently asked questions</Text>
        {FAQS.map((f, i) => {
          const isOpen = open === i;
          return (
            <Pressable key={f.q} style={styles.faq} onPress={() => setOpen(isOpen ? null : i)}>
              <View style={styles.faqHeader}>
                <Text style={styles.faqQ}>{f.q}</Text>
                <Text style={styles.faqChevron}>{isOpen ? '−' : '+'}</Text>
              </View>
              {isOpen && <Text style={styles.faqA}>{f.a}</Text>}
            </Pressable>
          );
        })}
      </ScrollView>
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
    borderBottomColor: '#F3F4F6',
  },
  backBtn: { padding: 4, width: 30 },
  headerTitle: { fontSize: 17, fontWeight: '700', color: TEXT, letterSpacing: -0.3 },
  scroll: { padding: 16, paddingBottom: 40 },
  sectionTitle: { fontSize: 13, fontWeight: '800', color: SECONDARY, textTransform: 'uppercase', marginBottom: 10 },
  contactRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  contactBtn: {
    flexGrow: 1,
    minWidth: '22%',
    alignItems: 'center',
    backgroundColor: CARD,
    borderRadius: 14,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: BORDER,
  },
  contactIcon: { fontSize: 22, marginBottom: 4 },
  contactLabel: { fontSize: 12, fontWeight: '700', color: ORANGE },
  faq: {
    backgroundColor: CARD,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: BORDER,
    marginBottom: 10,
  },
  faqHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  faqQ: { flex: 1, fontSize: 14, fontWeight: '700', color: TEXT },
  faqChevron: { fontSize: 20, color: ORANGE, fontWeight: '700' },
  faqA: { fontSize: 13, color: SECONDARY, lineHeight: 19, marginTop: 8 },
});
