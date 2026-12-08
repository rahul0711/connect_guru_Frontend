import Ionicons from '@/components/Icon';
import { HOME } from '@/lib/app-variant';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Alert } from '@/components/AppAlert';
import { SafeAreaView } from 'react-native-safe-area-context';

import { KeyboardAwareScrollView } from '@/components/keyboard-aware-scroll-view';
import { getApiErrorMessage } from '@/lib/api-error';
import {
  createDemand,
  getPublicCategories,
  getUserProfile,
  type PickedImage,
  uploadDemandImages,
} from '@/services/user';
import { type Category, resolveCategoryId } from '@/services/admin';

const ORANGE = '#FF5B00';
const ORANGE_TEXT = '#B83E00'; // orange text on light backgrounds (WCAG AA)
const TEXT = '#000000';
const SECONDARY = '#5E6466';
const BG = '#FFFFFF';
const BORDER = '#E4E6E7';

const MAX_PHOTOS = 5;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const ALLOWED_PHOTO_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];

/** "Surat, Gujarat" → { city: "Surat", state: "Gujarat" }; "Surat" → state falls back to city. */
function splitLocation(text: string): { city: string; state: string } {
  const parts = text.split(',').map(p => p.trim()).filter(Boolean);
  const city = parts[0] ?? '';
  const state = parts.length > 1 ? parts[parts.length - 1] : city;
  return { city, state };
}

export default function CreateDemandScreen() {
  const router = useRouter();
  const { categoryId: paramCatId, prefillCategoryId } = useLocalSearchParams<{
    categoryId?: string;
    prefillCategoryId?: string;
  }>();

  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [locationText, setLocationText] = useState('');
  const [budget, setBudget] = useState('');
  const [photos, setPhotos] = useState<PickedImage[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);

  const resolvedCatId = prefillCategoryId || paramCatId;

  useEffect(() => {
    getPublicCategories()
      .then(res => {
        const active = (res.data ?? []).filter(c => c.isActive !== false);
        setCategories(active);
        if (resolvedCatId) {
          const match = active.find(c => String(resolveCategoryId(c)) === String(resolvedCatId));
          if (match) {
            setSelectedCategory(match);
            return;
          }
        }
        if (active.length > 0) setSelectedCategory(active[0]);
      })
      .catch(() => {});
  }, [resolvedCatId]);

  // Prefill location from the user's profile (city, state) if they have one
  useEffect(() => {
    getUserProfile()
      .then(res => {
        const p = res.data;
        const loc = [p?.city, p?.state].filter(Boolean).join(', ');
        if (loc) setLocationText(prev => prev || loc);
      })
      .catch(() => {});
  }, []);

  const handleAddPhotos = async () => {
    const remaining = MAX_PHOTOS - photos.length;
    if (remaining <= 0) {
      Alert.alert('Limit Reached', `You can add up to ${MAX_PHOTOS} photos.`);
      return;
    }
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission Required', 'Please allow photo access to add photos.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      quality: 0.8,
    });
    if (res.canceled || !res.assets?.length) return;

    const accepted: PickedImage[] = [];
    let rejected = 0;
    for (const a of res.assets.slice(0, remaining)) {
      const typeOk = !a.mimeType || ALLOWED_PHOTO_TYPES.includes(a.mimeType.toLowerCase());
      const sizeOk = !a.fileSize || a.fileSize <= MAX_PHOTO_BYTES;
      if (typeOk && sizeOk) accepted.push({ uri: a.uri, mimeType: a.mimeType, fileName: a.fileName });
      else rejected++;
    }
    if (rejected > 0) {
      Alert.alert('Some Photos Skipped', 'Only JPG, PNG, WEBP or GIF images up to 5 MB each are allowed.');
    }
    setPhotos(prev => [...prev, ...accepted].slice(0, MAX_PHOTOS));
  };

  const handleSubmit = async () => {
    if (!selectedCategory) {
      Alert.alert('Category Required', 'Please select a category.');
      return;
    }
    if (!title.trim()) {
      Alert.alert('Title Required', 'Please enter a title for your requirement.');
      return;
    }
    if (!description.trim()) {
      Alert.alert('Description Required', 'Please describe your requirement.');
      return;
    }
    const { city, state } = splitLocation(locationText);
    if (!city) {
      Alert.alert('Location Required', 'Please enter your city (e.g. "Surat, Gujarat").');
      return;
    }
    const budgetText = budget.trim();
    const budgetNum = budgetText ? Number(budgetText.replace(/[,₹\s]/g, '')) : undefined;
    if (budgetText && (!Number.isFinite(budgetNum) || (budgetNum as number) < 0)) {
      Alert.alert('Invalid Budget', 'Please enter the budget as a number, e.g. 5000.');
      return;
    }

    const categoryId = resolveCategoryId(selectedCategory);

    try {
      setLoading(true);
      const res = await createDemand({
        categoryId,
        title: title.trim(),
        description: description.trim(),
        address: city,
        city,
        state,
        country: 'India',
        budget: budgetNum,
      });

      const newId = res.data?.demandId ?? res.data?.id;
      if (res.success || newId) {
        // Upload photos after the demand exists; the demand itself is already saved.
        let photoNote = '';
        if (photos.length > 0 && newId) {
          try {
            await uploadDemandImages(newId, photos);
          } catch (err) {
            photoNote = `\n\nYour photos could not be uploaded: ${getApiErrorMessage(err)}`;
          }
        }
        Alert.alert('Success', `Your requirement has been posted successfully!${photoNote}`, [
          { text: 'View My Demands', onPress: () => router.replace('/my-demands') },
        ]);
      } else {
        Alert.alert('Error', res.message || 'Could not post requirement.');
      }
    } catch (err: any) {
      Alert.alert('Post Failed', getApiErrorMessage(err, 'Failed to post requirement.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={{ flex: 1 }}>
        
        {/* Header */}
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => (router.canGoBack() ? router.back() : router.replace(HOME))} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={22} color="#000000" />
          </Pressable>
          <Text style={styles.headerTitle}>Post Your Requirement</Text>
          <View style={{ width: 28 }} />
        </View>

        <KeyboardAwareScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled">
          
          <Text style={styles.subtitle}>Tell us what you need, businesses will contact you.</Text>

          {/* Category Dropdown Field */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Category</Text>
            <Pressable
              style={styles.pickerPill}
              onPress={() => setModalVisible(true)}>
              <Text style={styles.pickerPillText}>
                {selectedCategory ? selectedCategory.categoryName : 'Select Category'}
              </Text>
              <Text style={styles.pickerArrow}>›</Text>
            </Pressable>
          </View>

          {/* Title Field */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Title</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter requirement title"
              placeholderTextColor="#5E6466"
              value={title}
              onChangeText={setTitle}
            />
          </View>

          {/* Description Field */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Description *</Text>
            <TextInput
              style={[styles.input, styles.multilineInput]}
              placeholder="Describe your requirement in detail..."
              placeholderTextColor="#5E6466"
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={4}
            />
          </View>

          {/* Location Field */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Location *</Text>
            <View style={styles.inputWithIcon}>
              <TextInput
                style={styles.input}
                placeholder="City, State (e.g. Surat, Gujarat)"
                placeholderTextColor="#5E6466"
                value={locationText}
                onChangeText={setLocationText}
              />
              <Ionicons name="location-outline" size={17} color={'#000000'} />
            </View>
          </View>

          {/* Budget Field */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Budget (Optional)</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter your budget"
              placeholderTextColor="#5E6466"
              value={budget}
              onChangeText={setBudget}
              keyboardType="numeric"
            />
          </View>

          {/* Add Photos */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Add Photos (Optional)</Text>
            <Pressable
              style={({ pressed }) => [styles.photosBox, pressed && { opacity: 0.8 }]}
              onPress={handleAddPhotos}>
              <Ionicons name="image-outline" size={21} color={'#000000'} />
              <Text style={styles.photosText}>Add Photos</Text>
              <Text style={styles.photosCount}>{photos.length}/{MAX_PHOTOS}</Text>
            </Pressable>
            {photos.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.photoStrip}>
                {photos.map((p, i) => (
                  <View key={p.uri} style={styles.photoThumbWrap}>
                    <Image source={{ uri: p.uri }} style={styles.photoThumb} contentFit="cover" />
                    <Pressable
                      style={styles.photoRemove}
                      hitSlop={8}
                      onPress={() => setPhotos(prev => prev.filter((_, idx) => idx !== i))}>
                      <Ionicons name="close" size={14} color={'#FFF'} />
                    </Pressable>
                  </View>
                ))}
              </ScrollView>
            )}
          </View>

          {/* Submit CTA Button */}
          <Pressable
            style={({ pressed }) => [styles.btnSubmit, pressed && { opacity: 0.88 }]}
            onPress={handleSubmit}
            disabled={loading}>
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.btnSubmitText}>Post Requirement</Text>
            )}
          </Pressable>
        </KeyboardAwareScrollView>
      </View>

      {/* Category Selection Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Category</Text>
              <Pressable onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={21} color={SECONDARY} />
              </Pressable>
            </View>

            <ScrollView style={{ maxHeight: 360 }}>
              {categories.map(cat => {
                const cid = resolveCategoryId(cat);
                const isSelected = selectedCategory?.categoryId === cid || selectedCategory?.id === cid;
                return (
                  <Pressable
                    key={cid}
                    style={[styles.catOption, isSelected && styles.catOptionSelected]}
                    onPress={() => {
                      setSelectedCategory(cat);
                      setModalVisible(false);
                    }}>
                    <Text style={[styles.catOptionText, isSelected && styles.catOptionTextSelected]}>
                      {cat.categoryName}
                    </Text>
                    {isSelected && <Ionicons name="checkmark" size={18} color={ORANGE_TEXT} />}
                  </Pressable>
                );
              })}
            </ScrollView>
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
    borderBottomWidth: 1,
    borderBottomColor: '#F5F6F6',
  },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 17, fontWeight: '700', color: TEXT, letterSpacing: -0.3 },

  scroll: { padding: 20, paddingBottom: 40 },
  subtitle: { fontSize: 13, color: SECONDARY, textAlign: 'center', marginBottom: 24 },

  fieldGroup: { marginBottom: 18 },
  label: { fontSize: 13, fontWeight: '600', color: TEXT, marginBottom: 8 },

  pickerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#F5F6F6',
  },
  pickerPillText: { fontSize: 14, color: TEXT, fontWeight: '500' },
  pickerArrow: { fontSize: 18, color: SECONDARY },

  input: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 14,
    color: TEXT,
    backgroundColor: '#F5F6F6',
  },
  multilineInput: {
    height: 100,
    textAlignVertical: 'top',
  },
  inputWithIcon: {
    position: 'relative',
    justifyContent: 'center',
  },
  locationPin: {
    position: 'absolute',
    right: 16,
    fontSize: 16,
  },

  photosBox: {
    borderWidth: 1.5,
    borderColor: BORDER,
    borderStyle: 'dashed',
    borderRadius: 16,
    paddingVertical: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F5F6F6',
    flexDirection: 'row',
    gap: 8,
  },
  photosIcon: { fontSize: 20 },
  photosText: { fontSize: 14, fontWeight: '600', color: TEXT },
  photosCount: { fontSize: 12, color: SECONDARY, marginLeft: 6 },
  photoStrip: { marginTop: 10 },
  photoThumbWrap: { marginRight: 10, position: 'relative' },
  photoThumb: { width: 72, height: 72, borderRadius: 12, backgroundColor: '#F5F6F6' },
  photoRemove: {
    position: 'absolute', top: -6, right: -6,
    width: 22, height: 22, borderRadius: 11,
    backgroundColor: '#000000', justifyContent: 'center', alignItems: 'center',
  },
  photoRemoveText: { color: '#FFF', fontSize: 11, fontWeight: '800' },

  btnSubmit: {
    backgroundColor: ORANGE,
    borderRadius: 50,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 12,
    shadowColor: ORANGE,
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  btnSubmitText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },

  /* Modal */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: BG,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: { fontSize: 16, fontWeight: '700', color: TEXT },
  modalClose: { fontSize: 20, color: SECONDARY, padding: 4 },
  catOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F6F6',
  },
  catOptionSelected: { backgroundColor: '#FFEDE3' },
  catOptionText: { fontSize: 15, color: TEXT, fontWeight: '500' },
  catOptionTextSelected: { color: ORANGE_TEXT, fontWeight: '700' },
});
