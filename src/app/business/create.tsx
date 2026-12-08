import Ionicons from '@/components/Icon';
import { HOME } from '@/lib/app-variant';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Alert } from '@/components/AppAlert';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  appendBusinessExtras,
  BusinessExtraFields,
  type BusinessExtraValues,
  EMPTY_BUSINESS_EXTRAS,
  validateBusinessExtras,
} from '@/components/BusinessExtraFields';
import { KeyboardAwareScrollView } from '@/components/keyboard-aware-scroll-view';
import { getApiErrorMessage } from '@/lib/api-error';
import { createBusinessListing, getMyBusiness } from '@/services/business';
import { getPublicCategories, getUserProfile } from '@/services/user';
import { type Category, resolveCategoryId } from '@/services/admin';

const ORANGE = '#FF5B00';
const ORANGE_TEXT = '#B83E00'; // orange text on light backgrounds (WCAG AA)
const TEXT = '#000000';
const SECONDARY = '#5E6466';
const BG = '#FFFFFF';
const BORDER = '#E4E6E7';

export default function CreateBusinessScreen() {
  const router = useRouter();

  const [businessName, setBusinessName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [country, setCountry] = useState('India');
  const [pincode, setPincode] = useState('');
  const [description, setDescription] = useState('');
  const [extras, setExtras] = useState<BusinessExtraValues>(EMPTY_BUSINESS_EXTRAS);

  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);

  const [serviceName, setServiceName] = useState('');
  const [serviceDesc, setServiceDesc] = useState('');
  const [servicePrice, setServicePrice] = useState('');

  const [imageUri, setImageUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem('user_data').then(raw => {
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (parsed.email) setEmail(parsed.email);
          if (parsed.phoneNumber) setPhone(parsed.phoneNumber);
          if (parsed.fullName) setBusinessName(parsed.fullName + ' Services');
        } catch {}
      }
    });

    // Pre-fill contact & address from the user's profile (login data has no phone number)
    getUserProfile()
      .then(res => {
        const p = res.data;
        if (!p) return;
        if (p.phoneNumber) setPhone(prev => prev || p.phoneNumber!);
        if (p.email) setEmail(prev => prev || p.email!);
        if (p.address) setAddress(p.address);
        if (p.city) setCity(p.city);
        if (p.state) setState(p.state);
        if (p.country) setCountry(p.country);
        if (p.pincode) setPincode(p.pincode);
      })
      .catch(() => {});

    // Each account can only register one business
    getMyBusiness()
      .then(existing => {
        if (!existing) return;
        Alert.alert(
          'Business Already Registered',
          'Your account already has a registered business. You can view or edit it instead.',
          [
            { text: 'Stay Here', style: 'cancel' },
            { text: 'Edit My Business', onPress: () => router.replace('/business/my') },
          ],
        );
      })
      .catch(() => {});

    getPublicCategories().then(res => {
      const active = (res.data ?? []).filter(c => c.isActive !== false);
      setCategories(active);
      if (active.length > 0) setSelectedCategory(active[0]);
    });
  }, []);

  const handlePickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission Denied', 'Permission to access gallery is required.');
      return;
    }

    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.8,
    });

    if (!res.canceled && res.assets && res.assets.length > 0) {
      setImageUri(res.assets[0].uri);
    }
  };

  const handleSubmit = async () => {
    const missing = [
      !businessName.trim() && 'Business Name',
      !selectedCategory && 'Business Category',
      !phone.trim() && 'Phone Number',
      !email.trim() && 'Email',
      !city.trim() && 'City',
      !serviceName.trim() && 'Primary Service',
    ].filter(Boolean);
    if (missing.length > 0 || !selectedCategory) {
      Alert.alert('Missing Fields', `Please fill in: ${missing.join(', ')}.`);
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      Alert.alert('Invalid Email', 'Please enter a valid email address.');
      return;
    }
    const priceText = servicePrice.trim().replace(/[,₹\s]/g, '');
    if (priceText && (!Number.isFinite(Number(priceText)) || Number(priceText) < 0)) {
      Alert.alert('Invalid Price', 'Please enter the service price as a number, e.g. 500.');
      return;
    }
    const extrasError = validateBusinessExtras(extras);
    if (extrasError) {
      Alert.alert('Check Business Hours', extrasError);
      return;
    }

    const categoryId = resolveCategoryId(selectedCategory);

    try {
      setLoading(true);
      const formData = new FormData();

      formData.append('BusinessName', businessName.trim());
      formData.append('Email', email.trim());
      formData.append('PhoneNumber', phone.trim());
      formData.append('Address', address.trim());
      formData.append('City', city.trim());
      formData.append('State', state.trim());
      formData.append('Country', country.trim());
      formData.append('Pincode', pincode.trim());
      formData.append('Description', description.trim());
      formData.append('CategoryIds', String(categoryId));

      formData.append('Services[0].ServiceName', serviceName.trim());
      formData.append('Services[0].Description', serviceDesc.trim());
      if (priceText) formData.append('Services[0].Price', priceText);

      appendBusinessExtras(formData, extras, 'create');

      if (imageUri) {
        const filename = imageUri.split('/').pop() || 'photo.jpg';
        const match = /\.(\w+)$/.exec(filename);
        const type = match ? `image/${match[1]}` : 'image/jpeg';

        formData.append('Images', {
          uri: Platform.OS === 'android' ? imageUri : imageUri.replace('file://', ''),
          name: filename,
          type,
        } as any);
      }

      const res = await createBusinessListing(formData);

      if (res.success || res.data?.businessId) {
        Alert.alert(
          'Business Registered',
          res.message || 'Business created successfully and is pending approval.',
          [{ text: 'Go to Business Dashboard', onPress: () => router.replace('/business') }]
        );
      } else {
        Alert.alert('Registration Error', res.message || 'Could not register business.');
      }
    } catch (err: any) {
      Alert.alert('Submission Failed', getApiErrorMessage(err, 'Failed to submit business listing.'));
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
          <Text style={styles.headerTitle}>Register Business</Text>
          <View style={{ width: 28 }} />
        </View>

        <KeyboardAwareScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <Text style={styles.subtitle}>Register your business listing to respond to customer demands.</Text>

          {/* Business Name */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Business Name *</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Sharma Electricals"
              placeholderTextColor="#5E6466"
              value={businessName}
              onChangeText={setBusinessName}
            />
          </View>

          {/* Category Picker */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Business Category *</Text>
            <Pressable style={styles.pickerPill} onPress={() => setModalVisible(true)}>
              <Text style={styles.pickerPillText}>
                {selectedCategory ? selectedCategory.categoryName : 'Select Category'}
              </Text>
              <Text style={styles.pickerArrow}>›</Text>
            </Pressable>
          </View>

          {/* Phone & Email */}
          <View style={styles.rowFields}>
            <View style={[styles.fieldGroup, { flex: 1 }]}>
              <Text style={styles.label}>Phone Number *</Text>
              <TextInput
                style={styles.input}
                placeholder="9876543210"
                placeholderTextColor="#5E6466"
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
              />
            </View>
            <View style={[styles.fieldGroup, { flex: 1 }]}>
              <Text style={styles.label}>Email *</Text>
              <TextInput
                style={styles.input}
                autoCapitalize="none"
                placeholder="sharma@example.com"
                placeholderTextColor="#5E6466"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
              />
            </View>
          </View>

          {/* Address & City */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Street Address</Text>
            <TextInput
              style={styles.input}
              placeholder="12 MG Road"
              placeholderTextColor="#5E6466"
              value={address}
              onChangeText={setAddress}
            />
          </View>

          <View style={styles.rowFields}>
            <View style={[styles.fieldGroup, { flex: 1 }]}>
              <Text style={styles.label}>City *</Text>
              <TextInput
                style={styles.input}
                placeholder="Pune"
                placeholderTextColor="#5E6466"
                value={city}
                onChangeText={setCity}
              />
            </View>
            <View style={[styles.fieldGroup, { flex: 1 }]}>
              <Text style={styles.label}>State</Text>
              <TextInput
                style={styles.input}
                placeholder="Maharashtra"
                placeholderTextColor="#5E6466"
                value={state}
                onChangeText={setState}
              />
            </View>
          </View>

          {/* Pincode & Country */}
          <View style={styles.rowFields}>
            <View style={[styles.fieldGroup, { flex: 1 }]}>
              <Text style={styles.label}>Pincode</Text>
              <TextInput
                style={styles.input}
                placeholder="411001"
                placeholderTextColor="#5E6466"
                value={pincode}
                onChangeText={setPincode}
                keyboardType="numeric"
              />
            </View>
            <View style={[styles.fieldGroup, { flex: 1 }]}>
              <Text style={styles.label}>Country</Text>
              <TextInput
                style={styles.input}
                placeholder="India"
                placeholderTextColor="#5E6466"
                value={country}
                onChangeText={setCountry}
              />
            </View>
          </View>

          {/* Description */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Business Description</Text>
            <TextInput
              style={[styles.input, { height: 80, textAlignVertical: 'top' }]}
              placeholder="Describe your electrical / construction services..."
              placeholderTextColor="#5E6466"
              value={description}
              onChangeText={setDescription}
              multiline
            />
          </View>

          {/* Primary Service */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Primary Service Offered *</Text>
            <TextInput
              style={styles.input}
              placeholder="Service Name (e.g. Wiring)"
              placeholderTextColor="#5E6466"
              value={serviceName}
              onChangeText={setServiceName}
            />
            <TextInput
              style={[styles.input, { marginTop: 8 }]}
              placeholder="Service Description (e.g. Home wiring)"
              placeholderTextColor="#5E6466"
              value={serviceDesc}
              onChangeText={setServiceDesc}
            />
            <TextInput
              style={[styles.input, { marginTop: 8 }]}
              placeholder="Price in ₹ (optional, e.g. 500)"
              placeholderTextColor="#5E6466"
              value={servicePrice}
              onChangeText={setServicePrice}
              keyboardType="numeric"
            />
          </View>

          {/* Website, WhatsApp, Working days & hours */}
          <BusinessExtraFields value={extras} onChange={setExtras} />

          {/* Image Picker Box */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Business Photo (Optional)</Text>
            <Pressable style={styles.photoPickerBox} onPress={handlePickImage}>
              <Ionicons name="camera-outline" size={21} color={'#000000'} />
              <Text style={styles.photoPickerText}>
                {imageUri ?'Photo Selected' :'Upload Business Photo'}
              </Text>
            </Pressable>
          </View>

          {/* Submit Button */}
          <Pressable style={styles.btnSubmit} onPress={handleSubmit} disabled={loading}>
            {loading ? (
              <ActivityIndicator color="#000000" />
            ) : (
              <Text style={styles.btnSubmitText}>Submit Business Registration</Text>
            )}
          </Pressable>
        </KeyboardAwareScrollView>
      </View>

      {/* Category Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Business Category</Text>
              <Pressable onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={21} color={SECONDARY} />
              </Pressable>
            </View>

            <ScrollView style={{ maxHeight: 340 }}>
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

  scroll: { padding: 20, paddingBottom: 100 },
  subtitle: { fontSize: 13, color: SECONDARY, textAlign: 'center', marginBottom: 20 },

  fieldGroup: { marginBottom: 16 },
  rowFields: { flexDirection: 'row', gap: 12 },
  label: { fontSize: 13, fontWeight: '600', color: TEXT, marginBottom: 6 },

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

  photoPickerBox: {
    borderWidth: 1.5,
    borderColor: BORDER,
    borderStyle: 'dashed',
    borderRadius: 16,
    paddingVertical: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F5F6F6',
    flexDirection: 'row',
    gap: 8,
  },
  photoPickerIcon: { fontSize: 20 },
  photoPickerText: { fontSize: 14, fontWeight: '600', color: TEXT },

  btnSubmit: {
    backgroundColor: ORANGE,
    borderRadius: 50,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 12,
  },
  btnSubmitText: { color: '#000000', fontSize: 16, fontWeight: '700' },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: BG, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 16, fontWeight: '700', color: TEXT },
  modalClose: { fontSize: 20, color: SECONDARY, padding: 4 },
  catOption: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#F5F6F6' },
  catOptionSelected: { backgroundColor: '#FFEDE3' },
  catOptionText: { fontSize: 15, color: TEXT, fontWeight: '500' },
  catOptionTextSelected: { color: ORANGE_TEXT, fontWeight: '700' },
});
