import Ionicons from '@/components/Icon';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Alert } from '@/components/AppAlert';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandHeader } from '@/components/BrandHeader';
import { useBottomSafeHeight } from '@/hooks/useBottomSafeHeight';
import { getApiErrorMessage } from '@/lib/api-error';
import { formatRupees } from '@/lib/format';

import {
  acceptDemandResponse,
  getDemandResponsesForUser,
  type DemandResponseItem,
} from '@/services/business';
import {
  cancelDemand,
  closeDemand,
  getMyDemands,
  updateDemand,
  type Demand,
} from '@/services/user';

const ORANGE = '#FF5B00';
const ORANGE_TEXT = '#B83E00'; // orange text on light backgrounds (WCAG AA)
const TEXT = '#000000';
const SECONDARY = '#5E6466';
const BG = '#F5F6F6';
const CARD = '#FFFFFF';
const BORDER = '#F5F6F6';

type TabOption = 'Active' | 'Inquiries' | 'Closed';

export default function MyDemandsScreen() {
  const router = useRouter();
  const bottomSafe = useBottomSafeHeight();
  const [activeTab, setActiveTab] = useState<TabOption>('Active');
  const [demands, setDemands] = useState<Demand[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState<number | null>(null);

  // Edit Modal State
  const [editingDemand, setEditingDemand] = useState<Demand | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editModalVisible, setEditModalVisible] = useState(false);

  // Demand Responses Modal State (Step 2 & 3)
  const [responsesDemand, setResponsesDemand] = useState<Demand | null>(null);
  const [responsesList, setResponsesList] = useState<DemandResponseItem[]>([]);
  const [responsesLoading, setResponsesLoading] = useState(false);
  const [responsesModalVisible, setResponsesModalVisible] = useState(false);
  const [acceptingId, setAcceptingId] = useState<number | null>(null);

  const [loadError, setLoadError] = useState('');

  const loadData = async () => {
    try {
      const res = await getMyDemands();
      setDemands(res.data ?? []);
      setLoadError('');
    } catch (e) {
      setLoadError(getApiErrorMessage(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCloseDemand = (id: number) => {
    Alert.alert('Close Demand', 'Are you sure you want to close this demand requirement?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Close Demand',
        style: 'destructive',
        onPress: async () => {
          try {
            setActionLoadingId(id);
            await closeDemand(id);
            setDemands(prev =>
              prev.map(d => ((d.demandId || d.id) === id ? { ...d, status: 'Closed' } : d))
            );
            Alert.alert('Success', 'Demand closed.');
          } catch (err: any) {
            const status = err?.response?.status;
            if (status === 409) {
              Alert.alert('Already Closed', 'This demand is already closed.');
            } else {
              Alert.alert('Error', 'Could not close demand.');
            }
          } finally {
            setActionLoadingId(null);
          }
        },
      },
    ]);
  };

  const handleCancelDemand = (id: number) => {
    Alert.alert('Cancel Demand', 'Are you sure you want to cancel this demand?', [
      { text: 'Back', style: 'cancel' },
      {
        text: 'Cancel Demand',
        style: 'destructive',
        onPress: async () => {
          try {
            setActionLoadingId(id);
            await cancelDemand(id);
            setDemands(prev =>
              prev.map(d => ((d.demandId || d.id) === id ? { ...d, status: 'Cancelled' } : d))
            );
            Alert.alert('Success', 'Demand cancelled.');
          } catch (err: any) {
            const status = err?.response?.status;
            if (status === 409) {
              Alert.alert('Cannot Cancel', 'Only Open demands can be cancelled.');
            } else {
              Alert.alert('Error', 'Could not cancel demand.');
            }
          } finally {
            setActionLoadingId(null);
          }
        },
      },
    ]);
  };

  const handleOpenEdit = (item: Demand) => {
    setEditingDemand(item);
    setEditTitle(item.title);
    setEditDescription(item.description || '');
    setEditModalVisible(true);
  };

  const handleSaveEdit = async () => {
    if (!editingDemand) return;
    const did = editingDemand.demandId || editingDemand.id;
    if (!did) return;

    try {
      setActionLoadingId(did);
      await updateDemand(did, {
        title: editTitle.trim(),
        description: editDescription.trim() || undefined,
      });

      setDemands(prev =>
        prev.map(d =>
          (d.demandId || d.id) === did
            ? { ...d, title: editTitle.trim(), description: editDescription.trim() }
            : d
        )
      );
      setEditModalVisible(false);
      Alert.alert('Success', 'Demand updated successfully.');
    } catch {
      Alert.alert('Error', 'Could not update demand.');
    } finally {
      setActionLoadingId(null);
    }
  };

  // Step 2 — View business responses received for this demand
  const handleOpenResponses = async (item: Demand) => {
    const did = item.demandId || item.id;
    if (!did) return;

    setResponsesDemand(item);
    setResponsesModalVisible(true);
    setResponsesLoading(true);

    try {
      const res = await getDemandResponsesForUser(did);
      setResponsesList(res.data ?? []);
    } catch (e) {
      console.warn('[MyDemands] Fetch responses error', e);
      setResponsesList([]);
    } finally {
      setResponsesLoading(false);
    }
  };

  // Step 3 — Accept a business response
  const handleAcceptResponse = (responseId: number) => {
    Alert.alert('Accept Response', 'Are you sure you want to accept this business response?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Accept',
        onPress: async () => {
          try {
            setAcceptingId(responseId);
            const res = await acceptDemandResponse(responseId);

            if (res.success) {
              setResponsesList(prev =>
                prev.map(r => (r.responseId === responseId ? { ...r, status: 'Accepted' } : r))
              );
              Alert.alert('Success', res.message || 'Response accepted successfully.');
            } else {
              Alert.alert('Error', res.message || 'Could not accept response.');
            }
          } catch (err: any) {
            const status = err?.response?.status;
            if (status === 409) {
              Alert.alert('Conflict', 'Response is not pending anymore.');
            } else if (status === 403) {
              Alert.alert('Forbidden', 'You must be the owner of this demand.');
            } else {
              Alert.alert('Error', 'Could not accept response.');
            }
          } finally {
            setAcceptingId(null);
          }
        },
      },
    ]);
  };

  const filteredDemands = demands.filter(d => {
    if (activeTab === 'Active') return d.status === 'Open' || d.status === 'Active';
    if (activeTab === 'Closed') return d.status === 'Closed' || d.status === 'Cancelled';
    // Inquiries: open demands that have received at least one business response
    return (d.status === 'Open' || d.status === 'Active') && (d.inquiriesCount ?? 0) > 0;
  });

  const renderItem = ({ item }: { item: Demand }) => {
    const did = item.demandId || item.id || 0;
    const locationStr = [item.city, item.state].filter(Boolean).join(', ');
    const isOpen = item.status === 'Open' || item.status === 'Active';
    const inquiriesCount = item.inquiriesCount ?? 0;

    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={{ flex: 1, marginRight: 8 }}>
            <Text style={styles.cardTitle}>{item.title}</Text>
            {locationStr ? <Text style={styles.cardLocation}>{locationStr}</Text> : null}

            <Pressable style={styles.inquiriesRow} onPress={() => handleOpenResponses(item)}>
              <Text style={styles.cardInquiries}>
                {inquiriesCount} {inquiriesCount === 1 ? 'Inquiry' : 'Inquiries'}
              </Text>
              <Text style={styles.viewResponsesLink}>View Responses ›</Text>
            </Pressable>
          </View>

          <View style={{ alignItems: 'flex-end', gap: 6 }}>
            {/* Business View Count Badge (Above Open) */}
            <View style={styles.viewsBadge}>
              <Text style={styles.viewsBadgeText}>{item.viewCount ?? 0} views</Text>
            </View>

            <View
              style={[
                styles.statusBadge,
                isOpen ? styles.statusBadgeActive : styles.statusBadgeClosed,
              ]}>
              <Text
                style={[
                  styles.statusBadgeText,
                  isOpen ? styles.statusBadgeTextActive : styles.statusBadgeTextClosed,
                ]}>
                {isOpen ? 'Active' : item.status}
              </Text>
            </View>
          </View>
        </View>

        {item.description ? (
          <Text style={styles.cardDesc} numberOfLines={2}>
            {item.description}
          </Text>
        ) : null}
        {item.budget ? (
          <Text style={[styles.cardDesc, { color: '#B83E00', fontWeight: '700' }]}>
            Budget: {formatRupees(item.budget)}
          </Text>
        ) : null}

        {/* Action Row */}
        {isOpen && (
          <View style={styles.cardActions}>
            <Pressable
              style={styles.actionBtnResponses}
              onPress={() => handleOpenResponses(item)}>
              <Text style={styles.actionBtnResponsesText}>Responses</Text>
            </Pressable>

            <Pressable
              style={styles.actionBtnEdit}
              onPress={() => handleOpenEdit(item)}
              disabled={actionLoadingId === did}>
              <Text style={styles.actionBtnEditText}>Edit</Text>
            </Pressable>

            <Pressable
              style={styles.actionBtnClose}
              onPress={() => handleCloseDemand(did)}
              disabled={actionLoadingId === did}>
              {actionLoadingId === did ? (
                <ActivityIndicator size="small" color="#C81E1E" />
              ) : (
                <Text style={styles.actionBtnCloseText}>Close</Text>
              )}
            </Pressable>

            <Pressable
              style={styles.actionBtnCancel}
              onPress={() => handleCancelDemand(did)}
              disabled={actionLoadingId === did}>
              <Text style={styles.actionBtnCancelText}>Cancel</Text>
            </Pressable>
          </View>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safe}>
      {/* ── Brand Header Logo ── */}
      <BrandHeader showBackBtn />

      {/* Status Tabs */}
      <View style={styles.tabsRow}>
        {(['Active', 'Inquiries', 'Closed'] as TabOption[]).map(tab => {
          const isActive = activeTab === tab;
          return (
            <Pressable
              key={tab}
              style={[styles.tabItem, isActive && styles.tabItemActive]}
              onPress={() => setActiveTab(tab)}>
              <Text style={[styles.tabText, isActive && styles.tabTextActive]}>
                {tab}
              </Text>
              {isActive && <View style={styles.tabIndicator} />}
            </Pressable>
          );
        })}
      </View>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} size="large" color={ORANGE} />
      ) : (
        <FlatList
          data={filteredDemands}
          keyExtractor={i => String(i.demandId || i.id || Math.random())}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadData();
              }}
              tintColor={ORANGE}
            />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyIcon}>{loadError ?'' :''}</Text>
              <Text style={styles.emptyText}>
                {loadError ? "Couldn't load your demands." : `No ${activeTab.toLowerCase()} demands found.`}
              </Text>
              {!!loadError && (
                <>
                  <Text style={[styles.emptyText, { fontSize: 12, marginTop: 4 }]}>{loadError}</Text>
                  <Pressable
                    onPress={() => {
                      setLoading(true);
                      loadData();
                    }}
                    style={{ marginTop: 12, paddingHorizontal: 18, paddingVertical: 8, borderRadius: 18, backgroundColor: ORANGE }}>
                    <Text style={{ color: '#000000', fontWeight: '700' }}>Try again</Text>
                  </Pressable>
                </>
              )}
            </View>
          }
        />
      )}

      {/* Bottom Sticky Orange Button */}
      <View style={[styles.bottomBar, { paddingBottom: bottomSafe + 12 }]}>
        <Pressable
          style={({ pressed }) => [styles.btnPost, pressed && { opacity: 0.9 }]}
          onPress={() => router.push('/create-demand')}>
          <Text style={styles.btnPostText}>Post New Demand</Text>
        </Pressable>
      </View>

      {/* Edit Demand Modal */}
      <Modal visible={editModalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Update Demand</Text>
              <Pressable onPress={() => setEditModalVisible(false)}>
                <Ionicons name="close" size={19} color={SECONDARY} />
              </Pressable>
            </View>

            <Text style={styles.editLabel}>Title</Text>
            <TextInput style={styles.editInput} value={editTitle} onChangeText={setEditTitle} />

            <Text style={styles.editLabel}>Description</Text>
            <TextInput
              style={[styles.editInput, { height: 90, textAlignVertical: 'top' }]}
              value={editDescription}
              onChangeText={setEditDescription}
              multiline
            />

            <Pressable
              style={styles.btnSaveEdit}
              onPress={handleSaveEdit}
              disabled={actionLoadingId !== null}>
              <Text style={styles.btnSaveEditText}>Save Changes</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Demand Responses List Modal (Step 2 & 3) */}
      <Modal visible={responsesModalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { maxHeight: '80%' }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Business Responses Received</Text>
              <Pressable onPress={() => setResponsesModalVisible(false)}>
                <Ionicons name="close" size={19} color={SECONDARY} />
              </Pressable>
            </View>

            {responsesDemand && (
              <View style={styles.summaryDemandCard}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={[styles.summaryDemandTitle, { flex: 1, marginRight: 8 }]}>{responsesDemand.title}</Text>
                  <View style={styles.viewsBadge}>
                    <Text style={styles.viewsBadgeText}>{responsesDemand.viewCount ?? 0} views</Text>
                  </View>
                </View>
                <Text style={styles.summaryDemandCategory}>
                  Category: {responsesDemand.category?.categoryName || 'General Service'}
                </Text>
              </View>
            )}

            {responsesLoading ? (
              <ActivityIndicator style={{ marginVertical: 30 }} size="large" color={ORANGE} />
            ) : responsesList.length === 0 ? (
              <View style={styles.emptyResponsesBox}>
                <Ionicons name="chatbubble-outline" size={32} color={'#000000'} />
                <Text style={styles.emptyResponsesText}>
                  No responses received yet from businesses. Approved businesses will respond shortly.
                </Text>
              </View>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false}>
                {responsesList.map(r => {
                  const isAccepted = r.status === 'Accepted';
                  return (
                    <View key={r.responseId} style={styles.responseCard}>
                      <View style={styles.responseCardHeader}>
                        <Text style={styles.responseBizName}>
                          {r.business?.businessName || 'Business'}
                        </Text>
                        <View
                          style={[
                            styles.responseStatusBadge,
                            isAccepted
                              ? styles.responseStatusBadgeAccepted
                              : styles.responseStatusBadgePending,
                          ]}>
                          <Text
                            style={[
                              styles.responseStatusText,
                              isAccepted
                                ? styles.responseStatusTextAccepted
                                : styles.responseStatusTextPending,
                            ]}>
                            {r.status}
                          </Text>
                        </View>
                      </View>

                      {r.business?.description ? (
                        <Text style={styles.responseBizDesc} numberOfLines={2}>
                          {r.business.description}
                        </Text>
                      ) : null}

                      {r.message ? (
                        <Text style={styles.responseMsg}>"{r.message}"</Text>
                      ) : null}

                      {r.business?.phoneNumber ? (
                        <Text style={styles.responseContact}>{r.business.phoneNumber}</Text>
                      ) : null}

                      {!isAccepted ? (
                        <Pressable
                          style={({ pressed }) => [
                            styles.btnAcceptResponse,
                            pressed && { opacity: 0.85 },
                          ]}
                          onPress={() => handleAcceptResponse(r.responseId)}
                          disabled={acceptingId === r.responseId}>
                          {acceptingId === r.responseId ? (
                            <ActivityIndicator size="small" color="#FFF" />
                          ) : (
                            <Text style={styles.btnAcceptResponseText}>Accept Quote</Text>
                          )}
                        </Pressable>
                      ) : (
                        <View style={styles.acceptedTag}>
                          <Text style={styles.acceptedTagText}>Quote Accepted</Text>
                        </View>
                      )}
                    </View>
                  );
                })}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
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
    borderBottomColor: BORDER,
  },
  backBtn: { padding: 4 },
  backArrow: { fontSize: 22, color: TEXT, fontWeight: '600' },
  headerTitle: { fontSize: 17, fontWeight: '700', color: TEXT, letterSpacing: -0.3 },

  tabsRow: {
    flexDirection: 'row',
    backgroundColor: CARD,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    gap: 28,
  },
  tabItem: { paddingVertical: 14, position: 'relative' },
  tabItemActive: {},
  tabText: { fontSize: 14, fontWeight: '600', color: SECONDARY },
  tabTextActive: { color: ORANGE_TEXT, fontWeight: '700' },
  tabIndicator: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: ORANGE,
    borderRadius: 2,
  },

  list: { padding: 16, paddingBottom: 110 },

  card: {
    backgroundColor: CARD,
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: BORDER,
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1.5,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  cardTitle: { fontSize: 15, fontWeight: '700', color: TEXT, letterSpacing: -0.2 },
  cardLocation: { fontSize: 12, color: SECONDARY, marginTop: 4 },
  inquiriesRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  cardInquiries: { fontSize: 12, fontWeight: '700', color: ORANGE_TEXT },
  viewResponsesLink: { fontSize: 12, fontWeight: '600', color: ORANGE_TEXT },
  cardDesc: { fontSize: 13, color: SECONDARY, marginTop: 8, lineHeight: 18 },

  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  statusBadgeActive: { backgroundColor: '#ECFDF5' },
  statusBadgeClosed: { backgroundColor: '#F5F6F6' },
  statusBadgeText: { fontSize: 11, fontWeight: '700' },
  statusBadgeTextActive: { color: '#166534' },
  statusBadgeTextClosed: { color: '#5E6466' },

  viewsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F6F6',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E4E6E7',
  },
  viewsBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#000000',
  },

  cardActions: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: BORDER,
  },
  actionBtnResponses: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FFEDE3',
    backgroundColor: '#FFEDE3',
    alignItems: 'center',
  },
  actionBtnResponsesText: { fontSize: 11, fontWeight: '700', color: ORANGE_TEXT },
  actionBtnEdit: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: BORDER,
    alignItems: 'center',
    backgroundColor: '#F5F6F6',
  },
  actionBtnEditText: { fontSize: 11, fontWeight: '600', color: TEXT },
  actionBtnClose: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FECACA',
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
  },
  actionBtnCloseText: { fontSize: 11, fontWeight: '700', color: '#C81E1E' },
  actionBtnCancel: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E4E6E7',
    backgroundColor: '#F5F6F6',
    alignItems: 'center',
  },
  actionBtnCancelText: { fontSize: 11, fontWeight: '700', color: '#5E6466' },

  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingTop: 12,
    paddingHorizontal: 16,
    backgroundColor: CARD,
    borderTopWidth: 1,
    borderTopColor: BORDER,
  },
  btnPost: {
    backgroundColor: ORANGE,
    borderRadius: 50,
    paddingVertical: 14,
    alignItems: 'center',
  },
  btnPostText: { color: '#000000', fontSize: 16, fontWeight: '700' },

  empty: { alignItems: 'center', paddingVertical: 60 },
  emptyIcon: { fontSize: 36, marginBottom: 8 },
  emptyText: { color: SECONDARY, fontSize: 14, fontWeight: '500' },

  /* Modal */
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 20 },
  modalContent: { backgroundColor: CARD, borderRadius: 24, padding: 20 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  modalTitle: { fontSize: 16, fontWeight: '700', color: TEXT },
  modalClose: { fontSize: 18, color: SECONDARY, padding: 4 },
  editLabel: { fontSize: 13, fontWeight: '600', color: TEXT, marginBottom: 6, marginTop: 10 },
  editInput: { borderWidth: 1, borderColor: BORDER, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, fontSize: 14, color: TEXT, backgroundColor: '#F5F6F6' },
  btnSaveEdit: { backgroundColor: ORANGE, borderRadius: 50, paddingVertical: 14, alignItems: 'center', marginTop: 20 },
  btnSaveEditText: { color: '#000000', fontSize: 15, fontWeight: '700' },

  /* Responses Modal Cards */
  summaryDemandCard: { backgroundColor: '#FFEDE3', borderRadius: 14, padding: 12, marginBottom: 14, borderWidth: 1, borderColor: '#FFEDE3' },
  summaryDemandTitle: { fontSize: 14, fontWeight: '700', color: TEXT },
  summaryDemandCategory: { fontSize: 12, color: SECONDARY, marginTop: 2 },

  responseCard: { backgroundColor: CARD, borderRadius: 16, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: BORDER },
  responseCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  responseBizName: { fontSize: 15, fontWeight: '700', color: TEXT },
  responseStatusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  responseStatusBadgePending: { backgroundColor: '#FFEDE3' },
  responseStatusBadgeAccepted: { backgroundColor: '#ECFDF5' },
  responseStatusText: { fontSize: 11, fontWeight: '700' },
  responseStatusTextPending: { color: '#B83E00' },
  responseStatusTextAccepted: { color: '#166534' },

  responseBizDesc: { fontSize: 12, color: '#5E6466', marginTop: 4 },
  responseMsg: { fontSize: 13, color: TEXT, fontStyle: 'italic', marginBottom: 8, lineHeight: 18 },
  responseContact: { fontSize: 12, color: SECONDARY, fontWeight: '600', marginBottom: 10 },

  btnAcceptResponse: { backgroundColor: '#166534', paddingVertical: 10, borderRadius: 12, alignItems: 'center' },
  btnAcceptResponseText: { color: '#FFF', fontSize: 13, fontWeight: '700' },
  acceptedTag: { backgroundColor: '#ECFDF5', borderRadius: 10, paddingVertical: 8, alignItems: 'center', borderWidth: 1, borderColor: '#A7F3D0' },
  acceptedTagText: { color: '#166534', fontWeight: '700', fontSize: 12 },

  emptyResponsesBox: { alignItems: 'center', paddingVertical: 30 },
  emptyResponsesIcon: { fontSize: 32, marginBottom: 6 },
  emptyResponsesText: { color: SECONDARY, fontSize: 13, textAlign: 'center', lineHeight: 18 },
});
