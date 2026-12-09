import Ionicons from '@/components/Icon';
import { Image } from 'expo-image';
import { SkeletonList } from '@/components/Skeleton';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Alert } from '@/components/AppAlert';
import { SafeAreaView } from 'react-native-safe-area-context';

import DatePickerModal from '@/components/date-picker-modal';
import { useBottomSafeHeight } from '@/hooks/useBottomSafeHeight';
import { getApiErrorMessage, isNotFound } from '@/lib/api-error';
import { resolveImageUrl } from '@/lib/image-url';
import {
  AD_PLACEMENT_LABELS,
  type AdPlacement,
  type Advertisement,
  createAd,
  deleteAd,
  getAllAdsAdmin,
  setAdStatus,
  updateAd,
} from '@/services/ads';

const ORANGE = '#FF5B00';
const TEXT = '#000000';
const SECONDARY = '#5E6466';
const BG = '#F5F6F6';
const CARD = '#FFFFFF';
const BORDER = '#E4E6E7';
const GREEN = '#166534';
const PLACEMENTS: AdPlacement[] = ['Home', 'Business', 'Sidebar'];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];

type PickedFile = { uri: string; mimeType?: string | null; fileName?: string | null };

function fileFor(p: PickedFile) {
  const name = p.fileName || p.uri.split('/').pop() || 'banner.jpg';
  const ext = /\.(\w+)$/.exec(name)?.[1]?.toLowerCase();
  return {
    uri: Platform.OS === 'android' ? p.uri : p.uri.replace('file://', ''),
    name,
    type: p.mimeType || (ext ? `image/${ext === 'jpg' ? 'jpeg' : ext}` : 'image/jpeg'),
  } as any;
}

const dateOnly = (iso?: string | null) => (iso ? iso.slice(0, 10) : '');

export default function AdminAdsScreen() {
  const router = useRouter();
  const bottomSafe = useBottomSafeHeight();
  const [items, setItems] = useState<Advertisement[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  // Add / edit form
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Advertisement | null>(null);
  const [title, setTitle] = useState('');
  const [placement, setPlacement] = useState<AdPlacement>('Home');
  const [targetUrl, setTargetUrl] = useState('');
  const [displayOrder, setDisplayOrder] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [picked, setPicked] = useState<PickedFile | null>(null);
  const [dateField, setDateField] = useState<'start' | 'end' | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setItems(await getAllAdsAdmin());
      setUnavailable(false);
    } catch (err) {
      if (isNotFound(err)) setUnavailable(true);
      else Alert.alert('Advertisements', getApiErrorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openAdd = () => {
    setEditing(null);
    setTitle('');
    setPlacement('Home');
    setTargetUrl('');
    setDisplayOrder('');
    setIsActive(true);
    setStartDate('');
    setEndDate('');
    setPicked(null);
    setModalOpen(true);
  };

  const openEdit = (ad: Advertisement) => {
    setEditing(ad);
    setTitle(ad.title);
    setPlacement((PLACEMENTS as string[]).includes(ad.placement) ? (ad.placement as AdPlacement) : 'Home');
    setTargetUrl(ad.targetUrl ?? '');
    setDisplayOrder(ad.displayOrder !== undefined && ad.displayOrder !== null ? String(ad.displayOrder) : '');
    setIsActive(ad.isActive);
    setStartDate(dateOnly(ad.startDate));
    setEndDate(dateOnly(ad.endDate));
    setPicked(null);
    setModalOpen(true);
  };

  const pickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission Required', 'Please allow photo access to choose a banner image.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85 });
    if (res.canceled || !res.assets?.length) return;
    const a = res.assets[0];
    if ((a.mimeType && !ALLOWED_TYPES.includes(a.mimeType.toLowerCase())) || (a.fileSize && a.fileSize > MAX_IMAGE_BYTES)) {
      Alert.alert('Image Not Allowed', 'Only JPG, PNG, WEBP or GIF images up to 5 MB are allowed.');
      return;
    }
    setPicked({ uri: a.uri, mimeType: a.mimeType, fileName: a.fileName });
  };

  const save = async () => {
    if (!title.trim()) {
      Alert.alert('Title Required', 'Please enter a title for the ad.');
      return;
    }
    if (!editing && !picked) {
      Alert.alert('Image Required', 'Please choose a banner image.');
      return;
    }
    if (displayOrder.trim() && !/^\d+$/.test(displayOrder.trim())) {
      Alert.alert('Invalid Order', 'Display order must be a whole number.');
      return;
    }
    if (startDate && endDate && endDate < startDate) {
      Alert.alert('Invalid Dates', 'End date must be on or after the start date.');
      return;
    }

    const fd = new FormData();
    fd.append('Title', title.trim());
    fd.append('Placement', placement);
    fd.append('IsActive', isActive ? 'true' : 'false');
    if (picked) fd.append('Image', fileFor(picked));
    if (targetUrl.trim() || editing) fd.append('TargetUrl', targetUrl.trim());
    if (displayOrder.trim()) fd.append('DisplayOrder', displayOrder.trim());
    if (startDate) fd.append('StartDate', startDate);
    if (endDate) fd.append('EndDate', endDate);
    if (editing && !startDate && !endDate && (editing.startDate || editing.endDate)) {
      fd.append('ClearSchedule', 'true');
    }

    setSaving(true);
    try {
      const res = editing ? await updateAd(editing.advertisementId, fd) : await createAd(fd);
      setModalOpen(false);
      if (res.data) {
        const saved = res.data;
        setItems(prev =>
          editing ? prev.map(a => (a.advertisementId === saved.advertisementId ? saved : a)) : [saved, ...prev],
        );
      } else {
        load();
      }
    } catch (err) {
      Alert.alert('Save Failed', getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (ad: Advertisement, next: boolean) => {
    setTogglingId(ad.advertisementId);
    setItems(prev => prev.map(a => (a.advertisementId === ad.advertisementId ? { ...a, isActive: next } : a)));
    try {
      await setAdStatus(ad.advertisementId, next);
    } catch (err) {
      setItems(prev => prev.map(a => (a.advertisementId === ad.advertisementId ? { ...a, isActive: !next } : a)));
      Alert.alert('Update Failed', getApiErrorMessage(err));
    } finally {
      setTogglingId(null);
    }
  };

  const remove = (ad: Advertisement) => {
    Alert.alert('Delete Ad', `Delete "${ad.title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteAd(ad.advertisementId);
            setItems(prev => prev.filter(a => a.advertisementId !== ad.advertisementId));
          } catch (err) {
            Alert.alert('Delete Failed', getApiErrorMessage(err));
          }
        },
      },
    ]);
  };

  const preview = picked?.uri ?? resolveImageUrl(editing?.bannerImageUrl);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/admin'))} style={styles.backBtn} hitSlop={8}>
          <Ionicons name="arrow-back" size={22} color="#000000" />
        </Pressable>
        <Text style={styles.headerTitle}>Advertisement Management</Text>
        <View style={{ width: 30 }} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <SkeletonList />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={a => String(a.advertisementId)}
          contentContainerStyle={items.length === 0 ? { flexGrow: 1 } : styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                load();
              }}
              tintColor={ORANGE}
            />
          }
          ListHeaderComponent={
            unavailable ? null : (
              <Pressable style={styles.addBtn} onPress={openAdd}>
                <Text style={styles.addBtnText}>+ Add New Ad</Text>
              </Pressable>
            )
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <Ionicons name="megaphone-outline" size={32} color={'#000000'} />
              <Text style={styles.emptyText}>
                {unavailable ? 'Advertisements will be available after the backend update' : 'No ads yet'}
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const img = resolveImageUrl(item.bannerImageUrl);
            const schedule = [dateOnly(item.startDate), dateOnly(item.endDate)].filter(Boolean).join(' → ');
            return (
              <View style={styles.card}>
                {img ? (
                  <Image source={{ uri: img }} style={styles.banner} contentFit="cover" />
                ) : (
                  <View style={[styles.banner, styles.bannerEmpty]}>
                    <Ionicons name="image-outline" size={27} color={'#000000'} />
                  </View>
                )}
                <View style={styles.cardBody}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.title} numberOfLines={1}>{item.title}</Text>
                    <Text style={styles.meta}>
                      {AD_PLACEMENT_LABELS[item.placement as AdPlacement] ?? item.placement}
                      {schedule ? `  •  ${schedule}` : ''}
                    </Text>
                    <Text style={[styles.status, { color: item.isActive ? GREEN : SECONDARY }]}>
                      {item.isActive ? '● Active' : '○ Inactive'}
                    </Text>
                  </View>
                  <Switch
                    value={item.isActive}
                    onValueChange={v => toggle(item, v)}
                    disabled={togglingId === item.advertisementId}
                    trackColor={{ true: ORANGE, false: '#E4E6E7' }}
                    thumbColor="#FFF"
                  />
                </View>
                <View style={styles.cardActions}>
                  <Pressable style={styles.editBtn} onPress={() => openEdit(item)}>
                    <Text style={styles.editBtnText}>Edit</Text>
                  </Pressable>
                  <Pressable style={styles.deleteBtn} onPress={() => remove(item)}>
                    <Text style={styles.deleteBtnText}>Delete</Text>
                  </Pressable>
                </View>
              </View>
            );
          }}
        />
      )}

      <Modal visible={modalOpen} animationType="slide" transparent onRequestClose={() => setModalOpen(false)}>
        <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={[styles.sheet, { paddingBottom: bottomSafe + 16 }]}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>{editing ? 'Edit Ad' : 'Add New Ad'}</Text>
              <Pressable onPress={() => setModalOpen(false)} hitSlop={10}>
                <Ionicons name="close" size={21} color={SECONDARY} />
              </Pressable>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled">
              <Pressable style={styles.imagePicker} onPress={pickImage}>
                {preview ? (
                  <Image source={{ uri: preview }} style={styles.imagePreview} contentFit="cover" />
                ) : (
                  <Text style={styles.imagePickerText}>Choose banner image *</Text>
                )}
              </Pressable>

              <Text style={styles.label}>Title *</Text>
              <TextInput style={styles.input} value={title} onChangeText={setTitle} placeholder="e.g. Diwali Offer" placeholderTextColor="#5E6466" />

              <Text style={styles.label}>Placement *</Text>
              <View style={styles.chipsRow}>
                {PLACEMENTS.map(p => (
                  <Pressable key={p} style={[styles.chip, placement === p && styles.chipOn]} onPress={() => setPlacement(p)}>
                    <Text style={[styles.chipText, placement === p && styles.chipTextOn]}>{AD_PLACEMENT_LABELS[p]}</Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.label}>Link (optional)</Text>
              <TextInput
                style={styles.input}
                value={targetUrl}
                onChangeText={setTargetUrl}
                placeholder="https://… or an app route like /plans"
                placeholderTextColor="#5E6466"
                autoCapitalize="none"
              />

              <Text style={styles.label}>Display order (optional)</Text>
              <TextInput
                style={styles.input}
                value={displayOrder}
                onChangeText={setDisplayOrder}
                placeholder="0"
                placeholderTextColor="#5E6466"
                keyboardType="number-pad"
              />

              <Text style={styles.label}>Schedule (optional)</Text>
              <View style={styles.dateRow}>
                <Pressable style={styles.dateBtn} onPress={() => setDateField('start')}>
                  <Text style={styles.dateText}>{startDate || 'Start date'}</Text>
                </Pressable>
                <Pressable style={styles.dateBtn} onPress={() => setDateField('end')}>
                  <Text style={styles.dateText}>{endDate || 'End date'}</Text>
                </Pressable>
              </View>
              {(startDate || endDate) && (
                <Pressable onPress={() => { setStartDate(''); setEndDate(''); }} hitSlop={6}>
                  <Text style={styles.clearDates}>Clear schedule</Text>
                </Pressable>
              )}

              <View style={styles.activeRow}>
                <Text style={styles.activeLabel}>Active</Text>
                <Switch value={isActive} onValueChange={setIsActive} trackColor={{ true: ORANGE, false: '#E4E6E7' }} thumbColor="#FFF" />
              </View>

              <Pressable style={[styles.saveBtn, saving && { opacity: 0.6 }]} onPress={save} disabled={saving}>
                {saving ? <ActivityIndicator color="#000000" /> : <Text style={styles.saveBtnText}>{editing ? 'Save Changes' : 'Create Ad'}</Text>}
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>

        <DatePickerModal
          visible={dateField !== null}
          value={dateField === 'start' ? startDate : endDate}
          defaultYear={new Date().getFullYear()}
          maxDate={new Date(new Date().getFullYear() + 5, 11, 31)}
          onSelect={v => {
            if (dateField === 'start') setStartDate(v);
            else setEndDate(v);
            setDateField(null);
          }}
          onClose={() => setDateField(null)}
        />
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
    borderBottomColor: '#F5F6F6',
  },
  backBtn: { padding: 4, width: 30 },
  headerTitle: { fontSize: 17, fontWeight: '700', color: TEXT, letterSpacing: -0.3 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  emptyIcon: { fontSize: 40, marginBottom: 10 },
  emptyText: { color: SECONDARY, fontSize: 14, fontWeight: '600', textAlign: 'center' },
  list: { padding: 16, gap: 12 },
  addBtn: { backgroundColor: ORANGE, borderRadius: 14, paddingVertical: 13, alignItems: 'center', marginBottom: 4 },
  addBtnText: { color: '#000000', fontWeight: '800', fontSize: 15 },
  card: { backgroundColor: CARD, borderRadius: 16, borderWidth: 1, borderColor: BORDER, overflow: 'hidden' },
  banner: { width: '100%', aspectRatio: 2.6, backgroundColor: '#F5F6F6' },
  bannerEmpty: { justifyContent: 'center', alignItems: 'center' },
  cardBody: { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 10 },
  title: { fontSize: 15, fontWeight: '800', color: TEXT },
  meta: { fontSize: 12, color: SECONDARY, marginTop: 2 },
  status: { fontSize: 11, fontWeight: '800', marginTop: 4 },
  cardActions: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#F5F6F6' },
  editBtn: { flex: 1, paddingVertical: 11, alignItems: 'center' },
  editBtnText: { color: TEXT, fontWeight: '700', fontSize: 13 },
  deleteBtn: { flex: 1, paddingVertical: 11, alignItems: 'center', borderLeftWidth: 1, borderLeftColor: '#F5F6F6' },
  deleteBtnText: { color: '#C81E1E', fontWeight: '700', fontSize: 13 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: CARD, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '92%' },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sheetTitle: { fontSize: 18, fontWeight: '800', color: TEXT },
  close: { fontSize: 20, color: SECONDARY, padding: 4 },
  imagePicker: {
    width: '100%',
    aspectRatio: 2.6,
    borderRadius: 14,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: BORDER,
    backgroundColor: '#F5F6F6',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  imagePreview: { width: '100%', height: '100%' },
  imagePickerText: { color: SECONDARY, fontWeight: '700' },
  label: { fontSize: 13, fontWeight: '600', color: TEXT, marginTop: 14, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: TEXT,
    backgroundColor: '#F5F6F6',
  },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: BORDER, backgroundColor: '#F5F6F6' },
  chipOn: { backgroundColor: ORANGE, borderColor: ORANGE },
  chipText: { fontSize: 12, fontWeight: '700', color: SECONDARY },
  chipTextOn: { color: '#000000' },
  dateRow: { flexDirection: 'row', gap: 10 },
  dateBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: '#F5F6F6',
  },
  dateText: { fontSize: 13, color: TEXT, fontWeight: '600' },
  clearDates: { color: '#C81E1E', fontSize: 12, fontWeight: '700', marginTop: 6 },
  activeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 16 },
  activeLabel: { fontSize: 14, fontWeight: '700', color: TEXT },
  saveBtn: { backgroundColor: ORANGE, borderRadius: 50, paddingVertical: 14, alignItems: 'center', marginTop: 20 },
  saveBtnText: { color: '#000000', fontSize: 15, fontWeight: '800' },
});
