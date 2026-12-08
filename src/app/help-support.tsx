import Ionicons, { emojiIcon } from '@/components/Icon';
import { HOME } from '@/lib/app-variant';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FEATURES } from '@/lib/features';
import { whatsAppUrl } from '@/lib/format';

const ORANGE = '#FF5B00';
const ORANGE_TEXT = '#B83E00'; // orange text on light backgrounds (WCAG AA)
const TEXT = '#000000';
const SECONDARY = '#5E6466';
const BG = '#F5F6F6';
const CARD = '#FFFFFF';
const BORDER = '#E4E6E7';

// ── Support contact details ────────────────────────────────────
// Fill these in to show the Call / Email / WhatsApp buttons.
// A button stays hidden while its value is empty.
const SUPPORT_PHONE = '';
const SUPPORT_EMAIL = '';
const SUPPORT_WHATSAPP = '';
const SUPPORT_WEBSITE = 'https://www.scriptindia.in';

/** `requirements` FAQs are shown only while FEATURES.requirements is on. */
const ALL_FAQS: { q: string; a: string; requirements?: boolean }[] = [
  {
    q: 'How do I earn reward points?',
    a: 'Pay the shop first (cash, UPI or card), then tap Scan on the bottom bar, scan the ConnectGuru QR on the counter and enter your actual bill amount. ConnectGuru never takes your payment.',
  },
  {
    q: 'Why are my points locked?',
    a: 'The shop gets 48 hours to check your bill. Your points unlock after that and you can use them in Rewards → Redeem. If the shop corrects or rolls back the bill, you will see their reason in the bill details.',
  },
  {
    q: 'Do my points expire?',
    a: 'Yes. Points expire a few months after you earn them. Rewards → My wallet shows how many points expire soon and when.',
  },
  {
    q: 'How do I post a requirement?',
    requirements: true,
    a: 'Tap "Post a requirement" on Home (or "Post Demand" on a business page), choose a category, describe what you need with your city and an optional budget and photos, then tap "Post Requirement". Businesses in that category can reply to you.',
  },
  {
    q: 'Where do I see replies from businesses?',
    requirements: true,
    a: 'Open Profile → My Demands. Each requirement shows how many inquiries it received; open it to see the replies and accept the one you like.',
  },
  {
    q: 'How do I list my business?',
    a: 'Register with the Business role, then fill in your business details, categories, services and photos. Your listing becomes public after an admin approves it.',
  },
  {
    q: 'Why can\'t I see customer details?',
    requirements: true,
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
const FAQS = ALL_FAQS.filter(f => FEATURES.requirements || !f.requirements);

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
        <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => (router.canGoBack() ? router.back() : router.replace(HOME))} style={styles.backBtn} hitSlop={8}>
          <Ionicons name="arrow-back" size={22} color="#000000" />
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
              <Ionicons name={emojiIcon(c.icon)} size={23} color={'#000000'} />
              <Text style={styles.contactLabel}>{c.label}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={[styles.sectionTitle, { marginTop: 24 }]}>Support tickets</Text>
        <View style={styles.contactRow}>
          <Pressable
            style={({ pressed }) => [styles.contactBtn, pressed && { opacity: 0.85 }]}
            onPress={() => router.push('/support/new')}
            accessibilityRole="button">
            <Ionicons name="create-outline" size={22} color={ORANGE} style={{ marginBottom: 4 }} />
            <Text style={styles.contactLabel}>Raise a ticket</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.contactBtn, pressed && { opacity: 0.85 }]}
            onPress={() => router.push('/support')}
            accessibilityRole="button">
            <Ionicons name="chatbubbles-outline" size={22} color={ORANGE} style={{ marginBottom: 4 }} />
            <Text style={styles.contactLabel}>My tickets</Text>
          </Pressable>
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
    borderBottomColor: '#F5F6F6',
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
  contactLabel: { fontSize: 12, fontWeight: '700', color: ORANGE_TEXT },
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
  faqChevron: { fontSize: 20, color: ORANGE_TEXT, fontWeight: '700' },
  faqA: { fontSize: 13, color: SECONDARY, lineHeight: 19, marginTop: 8 },
});
