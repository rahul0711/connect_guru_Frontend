import Ionicons from '@/components/Icon';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Linking,
  Modal,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Alert } from '@/components/AppAlert';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomTabBar } from '@/components/BottomTabBar';

import { useBottomSafeHeight } from '@/hooks/useBottomSafeHeight';
import { getApiErrorMessage, isNotFound } from '@/lib/api-error';
import { timeAgo, whatsAppUrl } from '@/lib/format';
import {
  getReceivedInquiries,
  type Inquiry,
  type InquiryStatus,
  updateInquiryStatus,
} from '@/services/inquiries';

const ORANGE = '#FF5B00';
const ORANGE_TEXT = '#B83E00'; // orange text on light backgrounds (WCAG AA)
const TEXT = '#000000';
const SECONDARY = '#5E6466';
const BG = '#F5F6F6';
const CARD = '#FFFFFF';
const BORDER = '#E4E6E7';
const GREEN = '#166534';

const TABS: InquiryStatus[] = ['New', 'Read', 'Replied', 'Closed'];

const STATUS_COLORS: Record<string, { bg: string; fg: string }> = {
  New: { bg: '#FFEDE3', fg: ORANGE },
  Read: { bg: '#F5F6F6', fg: '#000000' },
  Replied: { bg: '#ECFDF5', fg: GREEN },
  Closed: { bg: '#F5F6F6', fg: SECONDARY },
};

export default function BusinessInquiriesScreen() {
  const router = useRouter();
  const bottomSafe = useBottomSafeHeight();
  const [tab, setTab] = useState<InquiryStatus>('New');
  const [items, setItems] = useState<Inquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [selected, setSelected] = useState<Inquiry | null>(null);
  const [updating, setUpdating] = useState(false);

  const load = useCallback(async (status: InquiryStatus) => {
    try {
      setItems(await getReceivedInquiries(status));
      setUnavailable(false);
    } catch (err) {
      if (isNotFound(err)) setUnavailable(true);
      else Alert.alert('Inquiries', getApiErrorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    load(tab);
  }, [tab, load]);

  const changeStatus = async (inq: Inquiry, status: Exclude<InquiryStatus, 'New'>, silent = false) => {
    setUpdating(true);
    try {
      await updateInquiryStatus(inq.inquiryId, status);
      const updated = { ...inq, status };
      setSelected(s => (s && s.inquiryId === inq.inquiryId ? updated : s));
      // It no longer belongs to the current tab
      setItems(prev => (status === tab ? prev.map(x => (x.inquiryId === inq.inquiryId ? updated : x)) : prev.filter(x => x.inquiryId !== inq.inquiryId)));
    } catch (err) {
      if (!silent) Alert.alert('Update Failed', getApiErrorMessage(err));
    } finally {
      setUpdating(false);
    }
  };

  const openInquiry = (inq: Inquiry) => {
    setSelected(inq);
    // Opening a new inquiry marks it Read
    if (inq.status === 'New') changeStatus(inq, 'Read', true);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/business'))} style={styles.backBtn} hitSlop={8}>
          <Ionicons name="arrow-back" size={22} color="#000000" />
        </Pressable>
        <Text style={styles.headerTitle}>Inquiries</Text>
        <View style={{ width: 30 }} />
      </View>

      <View style={styles.tabsRow}>
        {TABS.map(t => (
          <Pressable key={t} style={[styles.tab, tab === t && styles.tabActive]} onPress={() => setTab(t)}>
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>{t}</Text>
          </Pressable>
        ))}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={ORANGE} />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={i => String(i.inquiryId)}
          contentContainerStyle={items.length === 0 ? { flexGrow: 1, paddingBottom: 128 } : styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                load(tab);
              }}
              tintColor={ORANGE}
            />
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <Ionicons name="chatbubble-outline" size={32} color={'#000000'} />
              <Text style={styles.emptyText}>
                {unavailable ? 'Inquiries will be available soon' : `No ${tab.toLowerCase()} inquiries`}
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const c = STATUS_COLORS[item.status] ?? STATUS_COLORS.Closed;
            return (
              <Pressable
                style={({ pressed }) => [styles.card, item.status === 'New' && styles.cardNew, pressed && { opacity: 0.88 }]}
                onPress={() => openInquiry(item)}>
                <View style={styles.cardHeader}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{item.userName?.charAt(0)?.toUpperCase() ?? '?'}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.name}>{item.userName}</Text>
                    <Text style={styles.meta}>
                      {[item.userCity, timeAgo(item.createdAt)].filter(Boolean).join('  •  ')}
                    </Text>
                  </View>
                  <View style={[styles.statusPill, { backgroundColor: c.bg }]}>
                    <Text style={[styles.statusText, { color: c.fg }]}>{item.status}</Text>
                  </View>
                </View>
                <Text style={styles.message} numberOfLines={3}>{item.message}</Text>
              </Pressable>
            );
          }}
        />
      )}

      {/* ── Inquiry detail ── */}
      <Modal visible={!!selected} animationType="slide" transparent onRequestClose={() => setSelected(null)}>
        <View style={styles.overlay}>
          {selected && (
            <View style={[styles.sheet, { paddingBottom: bottomSafe + 16 }]}>
              <View style={styles.sheetHeader}>
                <Text style={styles.sheetTitle}>{selected.userName}</Text>
                <Pressable onPress={() => setSelected(null)} hitSlop={10}>
                  <Ionicons name="close" size={21} color={SECONDARY} />
                </Pressable>
              </View>
              <Text style={styles.meta}>
                {[selected.userCity, timeAgo(selected.createdAt), selected.status].filter(Boolean).join('  •  ')}
              </Text>
              <Text style={styles.fullMessage}>{selected.message}</Text>

              {selected.contactLocked ? (
                <Pressable style={styles.lockCard} onPress={() => { setSelected(null); router.push('/plans'); }}>
                  <Text style={styles.lockTitle}>Contact details locked</Text>
                  <Text style={styles.lockSub}>Upgrade to Pro to see contact details ›</Text>
                </Pressable>
              ) : (
                <View style={styles.contactRow}>
                  {selected.userPhone ? (
                    <>
                      <Pressable style={styles.contactBtn} onPress={() => Linking.openURL(`tel:${selected.userPhone}`)}>
                        <Text style={styles.contactBtnText}>Call</Text>
                      </Pressable>
                      <Pressable style={styles.contactBtn} onPress={() => Linking.openURL(whatsAppUrl(selected.userPhone!))}>
                        <Text style={styles.contactBtnText}>WhatsApp</Text>
                      </Pressable>
                    </>
                  ) : null}
                  {selected.userEmail ? (
                    <Pressable style={styles.contactBtn} onPress={() => Linking.openURL(`mailto:${selected.userEmail}`)}>
                      <Text style={styles.contactBtnText}>Email</Text>
                    </Pressable>
                  ) : null}
                </View>
              )}

              {selected.status !== 'Closed' && (
                <View style={styles.actionRow}>
                  {selected.status !== 'Replied' && (
                    <Pressable
                      style={[styles.actionBtn, styles.actionPrimary, updating && { opacity: 0.6 }]}
                      disabled={updating}
                      onPress={() => changeStatus(selected, 'Replied')}>
                      <Text style={styles.actionPrimaryText}>Mark Replied</Text>
                    </Pressable>
                  )}
                  <Pressable
                    style={[styles.actionBtn, styles.actionSecondary, updating && { opacity: 0.6 }]}
                    disabled={updating}
                    onPress={() => changeStatus(selected, 'Closed')}>
                    <Text style={styles.actionSecondaryText}>Close</Text>
                  </Pressable>
                </View>
              )}
            </View>
          )}
        </View>
      </Modal>
      <BottomTabBar active="leads" variant="business" />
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
  tabsRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: CARD },
  tab: { flex: 1, paddingVertical: 8, borderRadius: 20, alignItems: 'center', backgroundColor: '#F5F6F6' },
  tabActive: { backgroundColor: ORANGE },
  tabText: { fontSize: 12, fontWeight: '700', color: SECONDARY },
  tabTextActive: { color: '#000000' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  emptyIcon: { fontSize: 40, marginBottom: 10 },
  emptyText: { color: SECONDARY, fontSize: 14, fontWeight: '600' },
  list: { padding: 16, gap: 10, paddingBottom: 128 },
  card: { backgroundColor: CARD, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: BORDER },
  cardNew: { borderColor: '#FFEDE3', backgroundColor: '#FFEDE3' },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: ORANGE + '20',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: { fontSize: 15, fontWeight: '800', color: ORANGE_TEXT },
  name: { fontSize: 14, fontWeight: '800', color: TEXT },
  meta: { fontSize: 11, color: SECONDARY, marginTop: 1 },
  statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  statusText: { fontSize: 10, fontWeight: '800' },
  message: { fontSize: 13, color: TEXT, lineHeight: 19 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: CARD, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20 },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sheetTitle: { fontSize: 18, fontWeight: '800', color: TEXT },
  close: { fontSize: 20, color: SECONDARY, padding: 4 },
  fullMessage: { fontSize: 14, color: TEXT, lineHeight: 21, marginTop: 14, marginBottom: 16 },
  lockCard: { backgroundColor: '#FFEDE3', borderRadius: 14, borderWidth: 1, borderColor: '#FFEDE3', padding: 14 },
  lockTitle: { fontSize: 14, fontWeight: '800', color: TEXT },
  lockSub: { fontSize: 12, fontWeight: '700', color: ORANGE_TEXT, marginTop: 3 },
  contactRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  contactBtn: {
    flexGrow: 1,
    paddingVertical: 11,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: '#F5F6F6',
    borderWidth: 1,
    borderColor: BORDER,
  },
  contactBtnText: { fontSize: 13, fontWeight: '700', color: TEXT },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
  actionBtn: { flex: 1, paddingVertical: 13, borderRadius: 50, alignItems: 'center' },
  actionPrimary: { backgroundColor: ORANGE },
  actionPrimaryText: { color: '#000000', fontWeight: '800' },
  actionSecondary: { backgroundColor: '#F5F6F6' },
  actionSecondaryText: { color: TEXT, fontWeight: '800' },
});
