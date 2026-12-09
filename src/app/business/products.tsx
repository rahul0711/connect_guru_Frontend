import Ionicons from '@/components/Icon';
import { HOME } from '@/lib/app-variant';
import { SkeletonList } from '@/components/Skeleton';
import { Image } from 'expo-image';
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

import { useBottomSafeHeight } from '@/hooks/useBottomSafeHeight';
import { getApiErrorMessage, isNotFound } from '@/lib/api-error';
import { formatRupees } from '@/lib/format';
import { resolveImageUrl } from '@/lib/image-url';
import {
  type BusinessProduct,
  createProduct,
  deleteProduct,
  getMyProducts,
  updateProduct,
} from '@/services/products';

const ORANGE = '#FF5B00';
const ORANGE_TEXT = '#B83E00'; // orange text on light backgrounds (WCAG AA)
const TEXT = '#000000';
const SECONDARY = '#5E6466';
const BG = '#F5F6F6';
const CARD = '#FFFFFF';
const BORDER = '#E4E6E7';
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];

type PickedFile = { uri: string; mimeType?: string | null; fileName?: string | null };

function fileFor(p: PickedFile) {
  const name = p.fileName || p.uri.split('/').pop() || 'product.jpg';
  const ext = /\.(\w+)$/.exec(name)?.[1]?.toLowerCase();
  return {
    uri: Platform.OS === 'android' ? p.uri : p.uri.replace('file://', ''),
    name,
    type: p.mimeType || (ext ? `image/${ext === 'jpg' ? 'jpeg' : ext}` : 'image/jpeg'),
  } as any;
}

export default function BusinessProductsScreen() {
  const router = useRouter();
  const bottomSafe = useBottomSafeHeight();
  const [items, setItems] = useState<BusinessProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  // Add / edit modal
  const [editing, setEditing] = useState<BusinessProduct | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [picked, setPicked] = useState<PickedFile | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      setItems(await getMyProducts());
      setUnavailable(false);
    } catch (err) {
      if (isNotFound(err)) setUnavailable(true);
      else Alert.alert('Products', getApiErrorMessage(err));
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
    setName('');
    setDescription('');
    setPrice('');
    setPicked(null);
    setRemoveImage(false);
    setModalOpen(true);
  };

  const openEdit = (p: BusinessProduct) => {
    setEditing(p);
    setName(p.productName);
    setDescription(p.description ?? '');
    setPrice(p.price !== null && p.price !== undefined ? String(p.price) : '');
    setPicked(null);
    setRemoveImage(false);
    setModalOpen(true);
  };

  const pickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission Required', 'Please allow photo access to add a product image.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, quality: 0.8 });
    if (res.canceled || !res.assets?.length) return;
    const a = res.assets[0];
    if ((a.mimeType && !ALLOWED_TYPES.includes(a.mimeType.toLowerCase())) || (a.fileSize && a.fileSize > MAX_IMAGE_BYTES)) {
      Alert.alert('Image Not Allowed', 'Only JPG, PNG, WEBP or GIF images up to 5 MB are allowed.');
      return;
    }
    setPicked({ uri: a.uri, mimeType: a.mimeType, fileName: a.fileName });
    setRemoveImage(false);
  };

  const save = async () => {
    if (!name.trim()) {
      Alert.alert('Name Required', 'Please enter the product name.');
      return;
    }
    const priceText = price.trim().replace(/[,₹\s]/g, '');
    if (priceText && (!Number.isFinite(Number(priceText)) || Number(priceText) < 0)) {
      Alert.alert('Invalid Price', 'Please enter the price as a number, e.g. 499.');
      return;
    }
    const fd = new FormData();
    if (!editing) {
      fd.append('ProductName', name.trim());
      if (description.trim()) fd.append('Description', description.trim());
      if (priceText) fd.append('Price', priceText);
      if (picked) fd.append('Image', fileFor(picked));
    } else {
      if (name.trim() !== editing.productName) fd.append('ProductName', name.trim());
      if (description.trim() !== (editing.description ?? '')) fd.append('Description', description.trim());
      const before = editing.price !== null && editing.price !== undefined ? String(editing.price) : '';
      if (priceText !== before) fd.append('Price', priceText);
      if (picked) fd.append('Image', fileFor(picked));
      else if (removeImage) fd.append('RemoveImage', 'true');
    }
    setSaving(true);
    try {
      const res = editing ? await updateProduct(editing.productId, fd) : await createProduct(fd);
      setModalOpen(false);
      if (res.data) {
        const saved = res.data;
        setItems(prev =>
          editing ? prev.map(p => (p.productId === saved.productId ? saved : p)) : [saved, ...prev],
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

  const toggleActive = async (p: BusinessProduct, next: boolean) => {
    setTogglingId(p.productId);
    setItems(prev => prev.map(x => (x.productId === p.productId ? { ...x, isActive: next } : x)));
    try {
      const fd = new FormData();
      fd.append('IsActive', next ? 'true' : 'false');
      await updateProduct(p.productId, fd);
    } catch (err) {
      setItems(prev => prev.map(x => (x.productId === p.productId ? { ...x, isActive: !next } : x)));
      Alert.alert('Update Failed', getApiErrorMessage(err));
    } finally {
      setTogglingId(null);
    }
  };

  const remove = (p: BusinessProduct) => {
    Alert.alert('Delete Product', `Delete "${p.productName}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteProduct(p.productId);
            setItems(prev => prev.filter(x => x.productId !== p.productId));
          } catch (err) {
            Alert.alert('Delete Failed', getApiErrorMessage(err));
          }
        },
      },
    ]);
  };

  const currentImage = picked?.uri ?? (!removeImage ? resolveImageUrl(editing?.imageUrl) : undefined);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => (router.canGoBack() ? router.back() : router.replace(HOME))} style={styles.backBtn} hitSlop={8}>
          <Ionicons name="arrow-back" size={22} color="#000000" />
        </Pressable>
        <Text style={styles.headerTitle}>Products / Services</Text>
        <Pressable onPress={openAdd} disabled={unavailable} hitSlop={8}>
          <Text style={[styles.addText, unavailable && { opacity: 0.35 }]}>+ Add</Text>
        </Pressable>
      </View>

      <Pressable style={styles.servicesLink} onPress={() => router.push('/business/my')}>
        <Text style={styles.servicesLinkText}>Services are edited in your Business Profile ›</Text>
      </Pressable>

      {loading ? (
        <View style={styles.center}>
          <SkeletonList />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={p => String(p.productId)}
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
          ListEmptyComponent={
            <View style={styles.center}>
              <Ionicons name="cube-outline" size={32} color={'#000000'} />
              <Text style={styles.emptyText}>
                {unavailable ? 'Products will be available soon' : 'No products yet'}
              </Text>
              {!unavailable && (
                <Pressable style={styles.emptyBtn} onPress={openAdd}>
                  <Text style={styles.emptyBtnText}>+ Add your first product</Text>
                </Pressable>
              )}
            </View>
          }
          renderItem={({ item }) => {
            const img = resolveImageUrl(item.imageUrl);
            return (
              <Pressable style={[styles.card, !item.isActive && { opacity: 0.6 }]} onPress={() => openEdit(item)}>
                {img ? (
                  <Image source={{ uri: img }} style={styles.thumb} contentFit="cover" />
                ) : (
                  <View style={[styles.thumb, styles.thumbEmpty]}>
                    <Ionicons name="cube-outline" size={23} color={'#000000'} />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.name} numberOfLines={1}>{item.productName}</Text>
                  {item.price !== null && item.price !== undefined ? (
                    <Text style={styles.price}>{formatRupees(item.price)}</Text>
                  ) : null}
                  {item.description ? <Text style={styles.desc} numberOfLines={2}>{item.description}</Text> : null}
                  <Pressable onPress={() => remove(item)} hitSlop={6}>
                    <Text style={styles.deleteLink}>Delete</Text>
                  </Pressable>
                </View>
                <View style={{ alignItems: 'center' }}>
                  <Switch
                    value={item.isActive}
                    onValueChange={v => toggleActive(item, v)}
                    disabled={togglingId === item.productId}
                    trackColor={{ true: ORANGE, false: '#E4E6E7' }}
                    thumbColor="#FFF"
                  />
                  <Text style={styles.switchLabel}>{item.isActive ? 'Active' : 'Hidden'}</Text>
                </View>
              </Pressable>
            );
          }}
        />
      )}

      <Modal visible={modalOpen} animationType="slide" transparent onRequestClose={() => setModalOpen(false)}>
        <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={[styles.sheet, { paddingBottom: bottomSafe + 16 }]}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>{editing ? 'Edit Product' : 'Add Product'}</Text>
              <Pressable onPress={() => setModalOpen(false)} hitSlop={10}>
                <Ionicons name="close" size={21} color={SECONDARY} />
              </Pressable>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled">
              <Pressable style={styles.imagePicker} onPress={pickImage}>
                {currentImage ? (
                  <Image source={{ uri: currentImage }} style={styles.imagePreview} contentFit="cover" />
                ) : (
                  <Text style={styles.imagePickerText}>Add product image</Text>
                )}
              </Pressable>
              {currentImage ? (
                <Pressable
                  onPress={() => {
                    setPicked(null);
                    setRemoveImage(true);
                  }}
                  hitSlop={6}>
                  <Text style={styles.removeImage}>Remove image</Text>
                </Pressable>
              ) : null}

              <Text style={styles.label}>Product Name *</Text>
              <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="e.g. LED Bulb 9W" placeholderTextColor="#5E6466" />

              <Text style={styles.label}>Price (₹)</Text>
              <TextInput style={styles.input} value={price} onChangeText={setPrice} placeholder="e.g. 499" placeholderTextColor="#5E6466" keyboardType="numeric" />

              <Text style={styles.label}>Description</Text>
              <TextInput
                style={[styles.input, { height: 90, textAlignVertical: 'top' }]}
                value={description}
                onChangeText={setDescription}
                placeholder="Short description"
                placeholderTextColor="#5E6466"
                multiline
              />

              <Pressable style={[styles.saveBtn, saving && { opacity: 0.6 }]} onPress={save} disabled={saving}>
                {saving ? <ActivityIndicator color="#000000" /> : <Text style={styles.saveBtnText}>{editing ? 'Save Changes' : 'Add Product'}</Text>}
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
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
  backBtn: { padding: 4, width: 50 },
  headerTitle: { fontSize: 17, fontWeight: '700', color: TEXT, letterSpacing: -0.3 },
  addText: { width: 50, textAlign: 'right', color: ORANGE_TEXT, fontWeight: '800', fontSize: 14 },
  servicesLink: { paddingHorizontal: 16, paddingVertical: 10, backgroundColor: '#FFEDE3' },
  servicesLinkText: { color: ORANGE_TEXT, fontSize: 12, fontWeight: '700' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  emptyIcon: { fontSize: 40, marginBottom: 10 },
  emptyText: { color: SECONDARY, fontSize: 14, fontWeight: '600' },
  emptyBtn: { marginTop: 14, backgroundColor: ORANGE, borderRadius: 20, paddingHorizontal: 18, paddingVertical: 10 },
  emptyBtnText: { color: '#000000', fontWeight: '800' },
  list: { padding: 16, gap: 10 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: CARD,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: BORDER,
  },
  thumb: { width: 64, height: 64, borderRadius: 10, backgroundColor: '#F5F6F6' },
  thumbEmpty: { justifyContent: 'center', alignItems: 'center' },
  name: { fontSize: 15, fontWeight: '800', color: TEXT },
  price: { fontSize: 13, fontWeight: '800', color: ORANGE_TEXT, marginTop: 2 },
  desc: { fontSize: 12, color: SECONDARY, marginTop: 2 },
  deleteLink: { fontSize: 11, color: '#C81E1E', fontWeight: '700', marginTop: 6 },
  switchLabel: { fontSize: 10, color: SECONDARY, fontWeight: '700' },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: CARD, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '90%' },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sheetTitle: { fontSize: 18, fontWeight: '800', color: TEXT },
  close: { fontSize: 20, color: SECONDARY, padding: 4 },
  imagePicker: {
    height: 150,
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
  removeImage: { color: '#C81E1E', fontSize: 12, fontWeight: '700', marginTop: 6 },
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
  saveBtn: { backgroundColor: ORANGE, borderRadius: 50, paddingVertical: 14, alignItems: 'center', marginTop: 20 },
  saveBtnText: { color: '#000000', fontSize: 15, fontWeight: '800' },
});
