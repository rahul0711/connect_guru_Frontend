import Ionicons, { emojiIcon } from '@/components/Icon';
import { clearSession } from '@/lib/axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { tabScrollProps } from '@/lib/tab-bar';
import { useRouter } from 'expo-router';

import { IS_VENDOR_APP } from '@/lib/app-variant';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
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

import { getApiErrorMessage, apiMessage } from '@/lib/api-error';
import { formatDateOnly, formatRupees } from '@/lib/format';
import { FEATURES } from '@/lib/features';

import { BrandHeader } from '@/components/BrandHeader';
import { PressScale } from '@/components/motion';
import { useLoad } from '@/components/loyalty/ui';
import { formatPoints } from '@/lib/brand';
import { getMerchantAccount, getWallet } from '@/services/loyalty';
import { BottomTabBar } from '@/components/BottomTabBar';
import { useBottomSafeHeight } from '@/hooks/useBottomSafeHeight';

import { getMyBusiness, type MyBusinessDetail } from '@/services/business';
import { getMySubscription, type CurrentSubscription } from '@/services/subscriptions';
import { getUserProfile, updateUserProfile } from '@/services/user';

const ORANGE = '#FF5B00';
const ORANGE_TEXT = '#B83E00'; // orange text on light backgrounds (WCAG AA)
const GREEN = '#166534';
const TEXT = '#000000';
const SECONDARY = '#5E6466';
const BG = '#FFFFFF';
const CARD = '#FFFFFF';
const BORDER = '#F5F6F6';
const INPUT_BG = '#F5F6F6';

type MenuItemProps = {
  icon: string;
  label: string;
  subLabel?: string;
  badge?: string;
  onPress: () => void;
  isDestructive?: boolean;
};

/** Menu emoji → design icon + tile colours (orange for rewards, navy for profile & business). */
const MENU_ICON: Record<string, { name: keyof typeof Ionicons.glyphMap; tone: 'orange' | 'navy' | 'red' }> = {
  '': { name:'wallet-outline', tone:'orange' },
  '': { name:'scan-outline', tone:'orange' },
  '': { name:'gift-outline', tone:'orange' },
  '': { name:'ticket-outline', tone:'orange' },
  '': { name:'receipt-outline', tone:'orange' },
  '': { name:'cash-outline', tone:'orange' },
  '': { name:'qr-code-outline', tone:'orange' },
  '': { name:'person-outline', tone:'navy' },
  '': { name:'document-text-outline', tone:'navy' },
  '': { name:'bookmark-outline', tone:'navy' },
  '': { name:'grid-outline', tone:'navy' },
  '': { name:'rocket-outline', tone:'orange' },
  '': { name:'business-outline', tone:'navy' },
  '': { name:'stats-chart-outline', tone:'navy' },
  '': { name:'trophy-outline', tone:'orange' },
  '': { name:'card-outline', tone:'navy' },
  '': { name:'chatbubbles-outline', tone:'navy' },
  '': { name:'help-circle-outline', tone:'navy' },
  '': { name:'log-out-outline', tone:'red' },
};
const TONE = {
  orange: { bg: '#FFEDE3', fg: '#FF5B00' },
  navy: { bg: '#F5F6F6', fg: '#000000' },
  red: { bg: '#FDECEC', fg: '#C81E1E' },
};

function MenuItem({ icon, label, subLabel, badge, onPress, isDestructive }: MenuItemProps) {
  const ic = MENU_ICON[icon];
  const tone = TONE[isDestructive ? 'red' : (ic?.tone ?? 'navy')];
  return (
    <PressScale style={styles.menuItem} onPress={onPress} accessibilityRole="button">
      <View style={styles.menuLeft}>
        <View style={[styles.menuTile, { backgroundColor: tone.bg }]}>
          {ic ? <Ionicons name={ic.name} size={21} color={tone.fg} /> : <Ionicons name={emojiIcon(icon)} size={21} color={tone.fg} />}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.menuLabel, isDestructive && { color: '#C81E1E' }]}>{label}</Text>
          {subLabel ? <Text style={styles.menuSubLabel}>{subLabel}</Text> : null}
        </View>
      </View>
      <View style={styles.menuRight}>
        {badge ? (
          <View style={styles.menuBadge}>
            <Text style={styles.menuBadgeText}>{badge}</Text>
          </View>
        ) : null}
        <Ionicons name="chevron-forward" size={18} color={SECONDARY} />
      </View>
    </PressScale>
  );
}

export default function ProfileScreen() {
  const router = useRouter();
  const bottomSafe = useBottomSafeHeight();


  const [userName, setUserName] = useState('User');
  const [userEmail, setUserEmail] = useState('');
  const [userPhone, setUserPhone] = useState('');
  const [userDob, setUserDob] = useState('');
  const [userRole, setUserRole] = useState<'Business' | 'User' | 'Admin' | string>('User');

  const [myBusiness, setMyBusiness] = useState<MyBusinessDetail | null>(null);
  const [currentSub, setCurrentSub] = useState<CurrentSubscription | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // ── Edit Profile Modal State ──
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editDob, setEditDob] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const loadProfileData = async () => {
    try {
      // 1. Read local storage first
      const raw = await AsyncStorage.getItem('user_data');
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (parsed.fullName) setUserName(parsed.fullName);
          if (parsed.email) setUserEmail(parsed.email);
          if (parsed.phoneNumber || parsed.mobileNumber)
            setUserPhone(parsed.phoneNumber || parsed.mobileNumber);
          if (parsed.dateOfBirth) setUserDob(parsed.dateOfBirth);
          if (parsed.role) setUserRole(parsed.role);
        } catch {}
      }

      // 2. Fetch remote user profile + business + subscription
      const [profileRes, bizRes, subRes] = await Promise.allSettled([
        getUserProfile(),
        getMyBusiness(),
        // Subscriptions are hidden for now (FEATURES.subscriptions).
        FEATURES.subscriptions ? getMySubscription() : Promise.reject(new Error('hidden')),
      ]);

      if (profileRes.status === 'fulfilled' && profileRes.value?.data) {
        const u = profileRes.value.data;
        if (u.fullName || u.name) setUserName(u.fullName || u.name || 'User');
        if (u.email) setUserEmail(u.email);
        if (u.phoneNumber || u.mobileNumber) setUserPhone(u.phoneNumber || u.mobileNumber || '');
        if (u.dateOfBirth) setUserDob(u.dateOfBirth);
      }

      if (bizRes.status === 'fulfilled') {
        setMyBusiness(bizRes.value);
        if (bizRes.value?.businessName) {
          setUserName(bizRes.value.businessName);
        }
      }

      if (subRes.status === 'fulfilled') {
        setCurrentSub(subRes.value);
      }
    } catch (e) {
      console.warn('[ProfileScreen] error loading profile data', e);
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadProfileData();
  }, []);

  const openEditModal = () => {
    setEditName(userName);
    setEditPhone(userPhone);
    setEditEmail(userEmail);
    setEditDob(userDob ? userDob.slice(0, 10) : '');
    setEditModalVisible(true);
  };

  // ── Submit Profile Update (PATCH /api/User/profile) ──
  const handleSaveProfile = async () => {
    if (!editName.trim()) {
      Alert.alert('Missing Name', 'Full Name is required.');
      return;
    }

    try {
      setSavingProfile(true);

      const payload = {
        fullName: editName.trim(),
        phoneNumber: editPhone.trim() || undefined,
        mobileNumber: editPhone.trim() || undefined,
        email: editEmail.trim() || undefined,
        dateOfBirth: editDob.trim() || undefined,
      };

      const res = await updateUserProfile(payload);

      if (res.success !== false) {
        setUserName(editName.trim());
        setUserPhone(editPhone.trim());
        setUserEmail(editEmail.trim());
        setUserDob(editDob.trim());

        // Update local user_data in AsyncStorage
        const raw = await AsyncStorage.getItem('user_data');
        if (raw) {
          try {
            const parsed = JSON.parse(raw);
            const updated = {
              ...parsed,
              fullName: editName.trim(),
              phoneNumber: editPhone.trim(),
              email: editEmail.trim(),
              dateOfBirth: editDob.trim(),
            };
            await AsyncStorage.setItem('user_data', JSON.stringify(updated));
          } catch {}
        }

        setEditModalVisible(false);
        Alert.alert('Success', apiMessage(res));
      } else {
        Alert.alert('Update Failed', apiMessage(res));
      }
    } catch (err: any) {
      // 409 = email already used by another account, 400 = invalid email — show the server's message
      const status = err?.response?.status;
      const title = status === 409 ? 'Email Already In Use' : status === 400 ? 'Invalid Details' : 'Update Failed';
      Alert.alert(title, getApiErrorMessage(err));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleLogout = async () => {
    Alert.alert('Logout', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          await clearSession();
          router.replace('/');
        },
      },
    ]);
  };

  const wallet = useLoad(getWallet);
  const shop = useLoad(
    () => (userRole === 'Business' || myBusiness ? getMerchantAccount() : Promise.resolve(undefined)),
    [userRole, Boolean(myBusiness)],
  );
  const isBusinessUser = userRole === 'Business' || Boolean(myBusiness);
  const isPro = currentSub?.planName?.toLowerCase().includes('pro');

  return (
    <SafeAreaView style={styles.safe}>
      {/* ── Brand Header Logo ── */}
      <BrandHeader />
      <ScrollView {...tabScrollProps}
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadProfileData();
            }}
            tintColor={ORANGE}
          />
        }>
        {/* ── Orange Hero Profile Header Card ── */}
        <View style={styles.heroHeader}>
          <View style={styles.heroBlob} />
          <View style={styles.heroRow}>
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarText}>
                {userName.charAt(0).toUpperCase()}
              </Text>
            </View>

            <View style={styles.heroDetails}>
              <View style={styles.nameRow}>
                <Text style={styles.userName}>{userName}</Text>
                {myBusiness && (
                  <View style={[styles.roleBadge, myBusiness.status === 'Approved' ? styles.roleBadgeApproved : styles.roleBadgePending]}>
                    <Text style={styles.roleBadgeText}>
                      {myBusiness.status === 'Approved' ?'Verified' :'In Review'}
                    </Text>
                  </View>
                )}
              </View>
              {userPhone ? (
                <View style={styles.heroLine}>
                  <Ionicons name="call-outline" size={13} color="#fff" />
                  <Text style={styles.userPhone}>{userPhone}</Text>
                </View>
              ) : null}
              {userEmail ? (
                <View style={styles.heroLine}>
                  <Ionicons name="mail-outline" size={13} color="rgba(255,255,255,0.9)" />
                  <Text style={styles.userEmail} numberOfLines={1}>
                    {userEmail}
                  </Text>
                </View>
              ) : null}
              {userDob ? (
                <View style={styles.heroLine}>
                  <Ionicons name="calendar-outline" size={13} color="rgba(255,255,255,0.9)" />
                  <Text style={styles.userDob}>{formatDateOnly(userDob)}</Text>
                </View>
              ) : null}
              <View style={styles.rolePill}>
                <Text style={styles.rolePillText}>
                  {[isBusinessUser ? 'Business' : userRole === 'Admin' ? 'Admin' : 'Customer', FEATURES.subscriptions && currentSub ? `${currentSub.planName} plan` : null]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>
            </View>

            <PressScale style={styles.editBtn} onPress={openEditModal} accessibilityRole="button" accessibilityLabel="Edit profile">
              <Ionicons name="pencil" size={18} color="#fff" />
            </PressScale>
          </View>
        </View>

        {/* ── Become a Business Banner (for non-business users) ── */}
        {IS_VENDOR_APP && !isBusinessUser && (
          <Pressable
            style={({ pressed }) => [styles.becomeBizBanner, pressed && { opacity: 0.88 }]}
            onPress={() => router.push('/business/create')}>
            <View style={{ flex: 1 }}>
              <Text style={styles.becomeBizBannerTitle}>Become a Business with Us</Text>
              <Text style={styles.becomeBizBannerSub}>
                Register your business, get listed & reward your customers with points!
              </Text>
            </View>
            <View style={styles.becomeBizBannerBtn}>
              <Text style={styles.becomeBizBannerBtnText}>Register</Text>
            </View>
          </Pressable>
        )}

        {/* ── Menu List ── */}
        <View style={styles.menuList}>

          {/* Rewards Section (Customer app) */}
          {!IS_VENDOR_APP && (
            <>
          <Text style={styles.sectionHeaderTitle}>Rewards</Text>

          <MenuItem
            icon="💰"
            label="CG Wallet"
            subLabel={
              wallet.data
                ? `${formatPoints(wallet.data.lockedPoints)} locked · ${formatPoints(wallet.data.expiringSoonPoints)} expiring soon`
                : 'Your reward points & activity'
            }
            badge={wallet.data ? `${formatPoints(wallet.data.availablePoints)} pts` : undefined}
            onPress={() => router.push('/rewards')}
          />

          <MenuItem
            icon="📷"
            label="Scan & Earn"
            subLabel="Scan a partner shop's QR after you pay"
            onPress={() => router.push('/rewards/scan')}
          />

          <MenuItem
            icon="🎁"
            label="Rewards Marketplace"
            subLabel="Use your points on vouchers & more"
            onPress={() => router.push({ pathname: '/rewards', params: { tab: 'redeem' } })}
          />

          <MenuItem
            icon="🎟️"
            label="My Rewards"
            subLabel="Vouchers & rewards you redeemed"
            onPress={() => router.push('/rewards/redemptions')}
          />

            </>
          )}

          {/* User Personal Profile Section */}
          <Text style={styles.sectionHeaderTitle}>User Profile</Text>

          <MenuItem
            icon="👤"
            label="Edit Personal Profile"
            subLabel="Update your name, phone number, email & DOB"
            onPress={openEditModal}
          />

          {/* Hidden while FEATURES.requirements is off */}
          {FEATURES.requirements && (
            <MenuItem
              icon="📋"
              label="My Customer Demands"
              subLabel="Demands posted as a customer"
              onPress={() => router.push('/my-demands')}
            />
          )}

          {!IS_VENDOR_APP && (
          <MenuItem
            icon="🔖"
            label="Saved Businesses"
            subLabel="Businesses you bookmarked"
            onPress={() => router.push('/saved-businesses')}
          />
          )}

          {!IS_VENDOR_APP && (
          <MenuItem
            icon="🔲"
            label="Browse All Categories"
            subLabel="Explore business categories & services"
            onPress={() => router.push('/categories')}
          />
          )}

          {IS_VENDOR_APP && !isBusinessUser && (
            <MenuItem
              icon="🚀"
              label="Become a Business with Us"
              subLabel="Register your business & start rewarding customers"
              badge="Register"
              onPress={() => router.push('/business/create')}
            />
          )}

          {/* Business Section (Vendor app) */}
          {IS_VENDOR_APP && isBusinessUser && (
            <>
              <Text style={styles.sectionHeaderTitle}>Business Management</Text>

              <MenuItem
                icon="🏢"
                label="My Business Profile"
                subLabel={myBusiness ? `${myBusiness.businessName} • ${myBusiness.city || 'India'}` : 'View & edit business listing'}
                badge={myBusiness ? myBusiness.status : 'Register'}
                onPress={() => router.push(myBusiness ? '/business/my' : '/business/create')}
              />

              <MenuItem
                icon="📊"
                label={FEATURES.requirements ? 'Business Dashboard & Demands' : 'Business Dashboard'}
                subLabel={FEATURES.requirements ? 'Browse customer requirements & send quotes' : 'Reward points, bills, inquiries & your listing'}
                onPress={() => router.push('/business')}
              />

              <Text style={styles.sectionHeaderTitle}>Shop Rewards</Text>

              <MenuItem
                icon="🧾"
                label="Customer Bills"
                subLabel="Approve, correct or roll back reward claims"
                badge={shop.data?.pendingReviewCount ? `${shop.data.pendingReviewCount} new` : undefined}
                onPress={() => router.push('/business/rewards/bills')}
              />

              <MenuItem
                icon="💸"
                label="Settlement & Dues"
                subLabel={
                  shop.data && shop.data.loyaltyStatus !== 'NotEnrolled'
                    ? `Dues ${formatRupees(shop.data.outstandingAmount)} · ${shop.data.loyaltyStatus}`
                    : 'Pay rewards dues to ConnectGuru'
                }
                onPress={() => router.push('/business/rewards/settle')}
              />

              <MenuItem
                icon="🔳"
                label="My Shop QR"
                subLabel="Print or share your counter QR"
                onPress={() => router.push('/business/rewards/qr')}
              />
            </>
          )}

          {/* Subscription Section (Business Only) — hidden: FEATURES.subscriptions */}
          {FEATURES.subscriptions && IS_VENDOR_APP && isBusinessUser && (
            <>
              <Text style={styles.sectionHeaderTitle}>Subscription & Plans</Text>

              <MenuItem
                icon="👑"
                label="Subscription Plans"
                subLabel="Upgrade to Pro for more customers & visibility"
                badge={isPro ? 'Pro' : 'Free'}
                onPress={() => router.push('/plans')}
              />

              <MenuItem
                icon="💳"
                label="My Subscription & Billing"
                subLabel="Active validity, history & payment receipts"
                onPress={() => router.push('/plans/my-subscription')}
              />
            </>
          )}

          {/* Account & Support Section */}
          <Text style={styles.sectionHeaderTitle}>Account & Support</Text>

          <MenuItem
            icon="❓"
            label="Help & Support"
            subLabel="FAQs & contact support"
            onPress={() => router.push('/help-support')}
          />

          <MenuItem
            icon="💬"
            label="My Support Tickets"
            subLabel="Questions about points, rewards or dues"
            onPress={() => router.push('/support')}
          />

          <MenuItem
            icon="🚪"
            label="Logout"
            onPress={handleLogout}
            isDestructive
          />
        </View>
      </ScrollView>

      {/* ── Edit Profile Modal Sheet ── */}
      <Modal
        visible={editModalVisible}
        animationType="slide"
        transparent
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => setEditModalVisible(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setEditModalVisible(false)}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.modalKeyboardAvoiding}>
            <Pressable style={[styles.modalSheet, { paddingBottom: 24 + bottomSafe }]} onPress={e => e.stopPropagation()}>
              <View style={styles.modalHeader}>
                <View>
                  <Text style={styles.modalTitle}>Edit Personal Profile</Text>
                  <Text style={styles.modalSubTitle}>Update your name, phone, email and date of birth</Text>
                </View>
                <Pressable onPress={() => setEditModalVisible(false)} style={styles.modalCloseBtn}>
                  <Ionicons name="close" size={19} color={SECONDARY} />
                </Pressable>
              </View>

              <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
                {/* 1. Full Name */}
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Full Name <Text style={styles.required}>*</Text></Text>
                  <View style={styles.inputRow}>
                    <TextInput
                      style={styles.textInput}
                      placeholder="e.g. Rahul Patel"
                      placeholderTextColor={SECONDARY}
                      value={editName}
                      onChangeText={setEditName}
                      autoCapitalize="words"
                    />
                    <Ionicons name="person-outline" size={17} color={'#000000'} />
                  </View>
                </View>

                {/* 2. Phone Number */}
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Phone Number</Text>
                  <View style={styles.inputRow}>
                    <TextInput
                      style={styles.textInput}
                      placeholder="e.g. 9876543210"
                      placeholderTextColor={SECONDARY}
                      value={editPhone}
                      onChangeText={setEditPhone}
                      keyboardType="phone-pad"
                      maxLength={10}
                    />
                    <Ionicons name="call-outline" size={17} color={'#000000'} />
                  </View>
                </View>

                {/* 3. Email Address */}
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Email Address</Text>
                  <View style={styles.inputRow}>
                    <TextInput
                      style={styles.textInput}
                      placeholder="e.g. rahul@example.com"
                      placeholderTextColor={SECONDARY}
                      value={editEmail}
                      onChangeText={setEditEmail}
                      keyboardType="email-address"
                      autoCapitalize="none"
                    />
                    <Ionicons name="mail-outline" size={17} color={'#000000'} />
                  </View>
                </View>

                {/* 4. Date of Birth */}
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Date of Birth (DOB)</Text>
                  <View style={styles.inputRow}>
                    <TextInput
                      style={styles.textInput}
                      placeholder="YYYY-MM-DD (e.g. 1995-05-15)"
                      placeholderTextColor={SECONDARY}
                      value={editDob}
                      onChangeText={setEditDob}
                      keyboardType="numbers-and-punctuation"
                    />
                    <Ionicons name="cake-outline" size={17} color={'#000000'} />
                  </View>
                </View>
              </ScrollView>

              {/* Modal Action Buttons */}
              <View style={styles.modalFooter}>
                <Pressable
                  style={styles.cancelBtn}
                  onPress={() => setEditModalVisible(false)}
                  disabled={savingProfile}>
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </Pressable>

                <Pressable
                  style={({ pressed }) => [styles.saveBtn, pressed && { opacity: 0.85 }, savingProfile && { backgroundColor: '#E4E6E7' }]}
                  onPress={handleSaveProfile}
                  disabled={savingProfile}>
                  {savingProfile ? (
                    <ActivityIndicator color="#FFF" />
                  ) : (
                    <Text style={styles.saveBtnText}>Save Profile</Text>
                  )}
                </Pressable>
              </View>
            </Pressable>
          </KeyboardAvoidingView>
        </Pressable>
      </Modal>

      <BottomTabBar active="profile" isBusiness={isBusinessUser} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BG },
  scroll: { paddingBottom: 128 },

  /* Hero Header */
  heroHeader: {
    backgroundColor: '#000000',
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 24,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    overflow: 'hidden',
  },
  heroBlob: { position: 'absolute', width: 200, height: 200, borderRadius: 100, backgroundColor: ORANGE, opacity: 0.2, right: -60, top: -80 },
  heroLine: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3 },
  rolePill: { alignSelf: 'flex-start', marginTop: 8, backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  rolePillText: { fontSize: 11.5, fontWeight: '800', color: '#B83E00' },
  menuTile: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  avatarText: { fontSize: 24, fontWeight: '800', color: ORANGE_TEXT },
  heroDetails: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  userName: { fontSize: 20, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.3 },
  roleBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  roleBadgeApproved: { backgroundColor: '#DCFCE7' },
  roleBadgePending: { backgroundColor: '#FEF3C7' },
  roleBadgeText: { fontSize: 10, fontWeight: '800', color: '#166534' },
  userPhone: { fontSize: 13, color: '#fff', fontWeight: '600' },
  userEmail: { fontSize: 12, color: 'rgba(255,255,255,0.9)', flexShrink: 1 },
  userDob: { fontSize: 12, color: 'rgba(255,255,255,0.9)' },
  subPlanText: { fontSize: 11, color: '#B83E00', fontWeight: '700', marginTop: 4 },

  editBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.22)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  editIcon: { fontSize: 16, color: '#FFF' },

  /* Become a Business Banner */
  becomeBizBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFEDE3',
    marginHorizontal: 16,
    marginTop: 14,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FFEDE3',
    gap: 10,
  },
  becomeBizBannerTitle: { fontSize: 14, fontWeight: '800', color: TEXT },
  becomeBizBannerSub: { fontSize: 11.5, color: SECONDARY, marginTop: 3, lineHeight: 16 },
  becomeBizBannerBtn: {
    backgroundColor: ORANGE,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    flexShrink: 0,
  },
  becomeBizBannerBtnText: { color: '#000000', fontSize: 12, fontWeight: '800' },

  /* Menu List */
  menuList: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  sectionHeaderTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: SECONDARY,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 18,
    marginBottom: 6,
    paddingHorizontal: 4,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 14,
    backgroundColor: CARD,
    borderRadius: 20,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: BORDER,
    shadowColor: '#000000',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 1,
  },
  menuLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  menuIcon: { fontSize: 20 },
  menuLabel: { fontSize: 15, fontWeight: '800', color: TEXT },
  menuSubLabel: { fontSize: 12, color: SECONDARY, marginTop: 2, fontWeight: '500' },
  menuRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  menuBadge: {
    backgroundColor: '#FFEDE3',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  menuBadgeText: { fontSize: 11, fontWeight: '800', color: '#B83E00' },
  menuChevron: { fontSize: 18, color: SECONDARY },

  /* Edit Profile Modal */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  modalKeyboardAvoiding: {
    width: '100%',
    maxHeight: '88%',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingBottom: 24,
    flexShrink: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  modalTitle: { fontSize: 18, fontWeight: '800', color: TEXT },
  modalSubTitle: { fontSize: 11, color: SECONDARY, marginTop: 2 },
  modalCloseBtn: { padding: 4 },
  modalCloseIcon: { fontSize: 18, color: SECONDARY },

  modalBody: { padding: 20, flexGrow: 0, flexShrink: 1 },
  fieldGroup: { marginBottom: 16 },
  fieldLabel: { fontSize: 13, fontWeight: '700', color: TEXT, marginBottom: 6 },
  required: { color: ORANGE_TEXT },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: BORDER,
    borderRadius: 14,
    paddingHorizontal: 14,
    backgroundColor: INPUT_BG,
    height: 50,
  },
  textInput: {
    flex: 1,
    fontSize: 14,
    color: TEXT,
    fontWeight: '500',
    paddingVertical: 0,
  },
  fieldIcon: { fontSize: 16, marginLeft: 6 },

  modalFooter: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: BORDER,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 50,
    borderWidth: 1.5,
    borderColor: BORDER,
    alignItems: 'center',
  },
  cancelBtnText: { fontSize: 14, fontWeight: '700', color: SECONDARY },
  saveBtn: {
    flex: 1.5,
    paddingVertical: 14,
    borderRadius: 50,
    backgroundColor: ORANGE,
    alignItems: 'center',
    shadowColor: ORANGE,
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  saveBtnText: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },

  /* Bottom Tab Bar */

  centerPostButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: ORANGE,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: -20,
    shadowColor: ORANGE,
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  centerPostIcon: { fontSize: 20, color: '#FFF' },
});
