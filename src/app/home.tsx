import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Alert } from '@/components/AppAlert';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandHeader } from '@/components/BrandHeader';
import { NotificationBell } from '@/components/NotificationBell';
import { BottomTabBar } from '@/components/BottomTabBar';
import { HomeRewardsCard } from '@/components/loyalty/HomeRewardsCard';
import { getApiErrorMessage, isNotFound } from '@/lib/api-error';
import { formatRupees, timeAgo } from '@/lib/format';
import { resolveImageUrl } from '@/lib/image-url';
import {
  getMyDemands,
  getOpenDemands,
  getPublicBusinesses,
  getPublicCategories,
  getUserProfile,
  likeDemand,
  resolveBusinessCategoryName,
  resolveBusinessId,
  resolveBusinessImageUrl,
  unlikeDemand,
  type Demand,
} from '@/services/user';
import { type Advertisement, getLiveAds } from '@/services/ads';
import { type Business, type Category, resolveCategoryId } from '@/services/admin';
import { getFollowingBusinesses } from '@/services/social';

const ORANGE = '#E85D04';
const TEXT = '#111827';
const SECONDARY = '#6B7280';
const BG = '#F8F9FA';
const CARD = '#FFFFFF';
const BORDER = '#F3F4F6';

const HOME_CITY_KEY = 'home_city';

const CATEGORY_COLORS = [
  { icon: '🏠', bg: '#EEF4FF', color: '#2563EB' },
  { icon: '🏗️', bg: '#FFF2E8', color: '#EA580C' },
  { icon: '🎓', bg: '#ECFDF5', color: '#16A34A' },
  { icon: '🚗', bg: '#EEF4FF', color: '#1D4ED8' },
];

type FeedTab = 'All Feeds' | 'Requirements' | 'Businesses' | 'Following';

const getInitials = (name?: string) => {
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
};

const demandKey = (d: Demand) => d.demandId ?? d.id ?? 0;

// ── Demand (requirement) feed card ─────────────────────────────
function DemandFeedCard({
  item,
  fallbackName,
  onToggleLike,
  onOpenComments,
  onUpgrade,
}: {
  item: Demand;
  fallbackName: string;
  onToggleLike: (d: Demand) => void;
  onOpenComments: (d: Demand) => void;
  onUpgrade: () => void;
}) {
  const categoryName = item.category?.categoryName || 'General';
  const name = item.userName || fallbackName || 'Customer';
  const city = item.userCity || item.city || '';
  const when = timeAgo(item.createdAt);
  const meta = [city, when].filter(Boolean).join('  •  ');
  const photos = (item.images ?? [])
    .map(img => ({ id: img.demandImageId, uri: resolveImageUrl(img.imageUrl) }))
    .filter((x): x is { id: number; uri: string } => !!x.uri);

  const handleShare = () => {
    const message = [item.title, item.description].filter(Boolean).join('\n\n');
    Share.share({ message }).catch(() => {});
  };

  return (
    <View style={styles.feedCard}>
      <View style={styles.feedHeader}>
        <View style={styles.feedUserAvatar}>
          <Text style={styles.feedAvatarText}>{item.detailsLocked ? '🔒' : getInitials(name)}</Text>
        </View>

        <View style={styles.feedUserInfo}>
          <Text style={styles.feedUserName}>{item.detailsLocked ? 'Customer' : name}</Text>
          {meta ? <Text style={styles.feedUserLocation}>{meta}</Text> : null}
        </View>

        <View style={{ alignItems: 'flex-end', gap: 4 }}>
          <View style={styles.viewsBadge}>
            <Text style={styles.viewsBadgeText}>👁️ {item.viewCount ?? 0} views</Text>
          </View>
          <View style={styles.lookingForBadge}>
            <Text style={styles.lookingForText}>Looking For</Text>
          </View>
        </View>
      </View>

      <Text style={styles.postTitle}>{item.title}</Text>

      {item.detailsLocked ? (
        <Pressable style={styles.lockCard} onPress={onUpgrade}>
          <Text style={styles.lockCardTitle}>🔒 Details locked</Text>
          <Text style={styles.lockCardSub}>Upgrade to Pro to view details</Text>
        </Pressable>
      ) : (
        <>
          {item.description ? <Text style={styles.postBody}>{item.description}</Text> : null}
          {photos.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.photoStrip}>
              {photos.map(p => (
                <Image key={p.id} source={{ uri: p.uri }} style={styles.photoThumb} contentFit="cover" />
              ))}
            </ScrollView>
          )}
          {item.budget ? <Text style={styles.budgetText}>Budget: {formatRupees(item.budget)}</Text> : null}
        </>
      )}

      <View style={styles.tagChip}>
        <Text style={styles.tagChipText}>{categoryName}</Text>
      </View>

      <View style={styles.postActionsRow}>
        <Pressable style={styles.postActionItem} onPress={() => onToggleLike(item)}>
          <Text style={[styles.actionIcon, !item.isLiked && { opacity: 0.55 }]}>👍</Text>
          <Text style={[styles.actionText, item.isLiked && { color: ORANGE, fontWeight: '700' }]}>
            {item.likeCount ?? 0}
          </Text>
        </Pressable>
        <Pressable style={styles.postActionItem} onPress={() => onOpenComments(item)}>
          <Text style={styles.actionIcon}>💬</Text>
          <Text style={styles.actionText}>{item.commentCount ?? 0}</Text>
        </Pressable>
        <Pressable style={styles.postActionItem} onPress={handleShare}>
          <Text style={styles.actionIcon}>↗️</Text>
          <Text style={styles.actionText}>Share</Text>
        </Pressable>
      </View>
    </View>
  );
}

// ── Business feed card ─────────────────────────────────────────
function BusinessFeedCard({ biz, onPress }: { biz: Business; onPress: () => void }) {
  const imgUrl = resolveBusinessImageUrl(biz);
  const catName = resolveBusinessCategoryName(biz);
  const location = [biz.city, biz.state].filter(Boolean).join(', ');
  const rating = biz.reviewCount && biz.averageRating ? biz.averageRating : null;

  const handleCall = () => {
    if (biz.phoneNumber) Linking.openURL(`tel:${biz.phoneNumber}`);
    else Alert.alert('Call', 'Phone number not available.');
  };

  return (
    <Pressable style={styles.businessCard} onPress={onPress}>
      {imgUrl ? (
        <Image source={{ uri: imgUrl }} style={styles.businessImage} contentFit="cover" />
      ) : (
        <View style={styles.businessAvatar}>
          <Text style={styles.businessAvatarText}>{biz.businessName?.charAt(0) ?? 'B'}</Text>
        </View>
      )}

      <View style={styles.businessCardContent}>
        <Text style={styles.businessCardTitle}>{biz.businessName}</Text>
        <Text style={styles.businessCardSub}>
          {catName}
          {rating ? `  •  ⭐ ${rating.toFixed(1)}` : ''}
        </Text>
        {location ? <Text style={styles.businessCardLocation}>📍 {location}</Text> : null}

        {biz.services && biz.services.length > 0 && (
          <View style={styles.servicesRow}>
            {biz.services.slice(0, 3).map(s => (
              <View key={s.serviceId} style={styles.serviceTag}>
                <Text style={styles.serviceTagText}>{s.serviceName}</Text>
              </View>
            ))}
          </View>
        )}
      </View>

      <Pressable style={styles.contactBtn} onPress={handleCall}>
        <Text style={styles.contactBtnText}>📞 Call</Text>
      </Pressable>
    </Pressable>
  );
}

export default function UserHomeScreen() {
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [demands, setDemands] = useState<Demand[]>([]);
  /** true when Demands/open failed and the feed shows only the user's own demands */
  const [demandsAreMine, setDemandsAreMine] = useState(false);
  const [following, setFollowing] = useState<Business[]>([]);
  const [followingUnavailable, setFollowingUnavailable] = useState(false);
  const [ads, setAds] = useState<Advertisement[]>([]);
  const [activeTab, setActiveTab] = useState<FeedTab>('All Feeds');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [userName, setUserName] = useState('');
  const [userRole, setUserRole] = useState('');
  const [locationName, setLocationName] = useState('');
  const [cityModal, setCityModal] = useState(false);
  const [cityDraft, setCityDraft] = useState('');
  const [bellRefreshKey, setBellRefreshKey] = useState(0);

  const loadData = async () => {
    try {
      const storedUserData = await AsyncStorage.getItem('user_data');
      if (storedUserData) {
        try {
          const parsed = JSON.parse(storedUserData);
          setUserName(parsed.fullName || parsed.email || '');
          if (parsed.role) setUserRole(parsed.role);
        } catch {}
      }

      // Location label: saved choice, else the profile's city/state
      const savedCity = await AsyncStorage.getItem(HOME_CITY_KEY).catch(() => null);
      if (savedCity) {
        setLocationName(savedCity);
      } else {
        getUserProfile()
          .then(res => {
            const loc = [res.data?.city, res.data?.state].filter(Boolean).join(', ');
            if (loc) setLocationName(loc);
          })
          .catch(() => {});
      }

      const [catRes, bizRes, openRes, followRes, adsRes] = await Promise.allSettled([
        getPublicCategories(),
        getPublicBusinesses(),
        getOpenDemands(),
        getFollowingBusinesses(),
        getLiveAds('Home'),
      ]);

      const catList = catRes.status === 'fulfilled' ? (catRes.value.data ?? []) : [];
      const bizList = bizRes.status === 'fulfilled' ? (bizRes.value.data ?? []) : [];

      // Feed uses everyone's open demands. Older backends may refuse this for
      // customers, so fall back to the user's own demands rather than showing nothing.
      let demList: Demand[] = [];
      let mine = false;
      if (openRes.status === 'fulfilled') {
        demList = openRes.value.data ?? [];
      } else {
        try {
          demList = (await getMyDemands()).data ?? [];
          mine = true;
        } catch {}
      }

      setCategories(catList.filter(c => c.isActive !== false));
      setBusinesses(bizList);
      setDemands(demList);
      setDemandsAreMine(mine);
      setFollowing(followRes.status === 'fulfilled' ? followRes.value : []);
      setFollowingUnavailable(followRes.status === 'rejected' && isNotFound(followRes.reason));
      setAds(adsRes.status === 'fulfilled' ? adsRes.value : []);
    } catch (e) {
      console.warn('[UserHome] Load error', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Refresh the unread badge whenever Home regains focus
  useFocusEffect(
    useCallback(() => {
      setBellRefreshKey(k => k + 1);
    }, []),
  );

  const handleToggleLike = async (d: Demand) => {
    const id = demandKey(d);
    if (!id) return;
    const wasLiked = !!d.isLiked;
    const patch = (liked: boolean, count: number) =>
      setDemands(list =>
        list.map(x => (demandKey(x) === id ? { ...x, isLiked: liked, likeCount: Math.max(0, count) } : x)),
      );
    // Optimistic update
    patch(!wasLiked, (d.likeCount ?? 0) + (wasLiked ? -1 : 1));
    try {
      const res = wasLiked ? await unlikeDemand(id) : await likeDemand(id);
      if (res) patch(res.isLiked, res.likeCount);
    } catch (err) {
      patch(wasLiked, d.likeCount ?? 0);
      Alert.alert(
        'Like',
        isNotFound(err) ? 'This feature is not available yet. Please try again later.' : getApiErrorMessage(err),
      );
    }
  };

  const openComments = (d: Demand) => {
    const id = demandKey(d);
    if (!id) return;
    router.push({ pathname: '/demand-comments', params: { demandId: String(id), title: d.title } });
  };

  const goUpgrade = () => router.push('/plans');
  const openBusiness = (biz: Business) =>
    router.push({ pathname: '/business-detail', params: { id: resolveBusinessId(biz) } });

  const openAd = (ad: Advertisement) => {
    const target = ad.targetUrl?.trim();
    if (!target) return;
    if (target.startsWith('/')) router.push(target as any);
    else Linking.openURL(/^https?:\/\//i.test(target) ? target : `https://${target}`).catch(() => {});
  };

  const saveCity = async () => {
    const value = cityDraft.trim();
    setCityModal(false);
    if (!value) return;
    setLocationName(value);
    await AsyncStorage.setItem(HOME_CITY_KEY, value).catch(() => {});
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={ORANGE} />
      </SafeAreaView>
    );
  }

  const fallbackName = demandsAreMine ? userName : '';
  const ad = ads[0];
  const adImage = ad ? resolveImageUrl(ad.bannerImageUrl) : undefined;

  // All Feeds: demands and businesses merged, newest first
  const allFeed = [
    ...demands.map(d => ({ kind: 'demand' as const, at: d.createdAt ?? '', d })),
    ...businesses.map(b => ({ kind: 'business' as const, at: b.approvedAt || b.createdAt || '', b })),
  ].sort((a, b) => (b.at > a.at ? 1 : b.at < a.at ? -1 : 0));

  const renderDemand = (item: Demand) => (
    <DemandFeedCard
      key={`d-${demandKey(item)}`}
      item={item}
      fallbackName={fallbackName}
      onToggleLike={handleToggleLike}
      onOpenComments={openComments}
      onUpgrade={goUpgrade}
    />
  );
  const renderBusiness = (biz: Business) => (
    <BusinessFeedCard key={`b-${resolveBusinessId(biz)}`} biz={biz} onPress={() => openBusiness(biz)} />
  );
  const emptyBox = (icon: string, text: string) => (
    <View style={styles.emptyBox}>
      <Text style={styles.emptyIcon}>{icon}</Text>
      <Text style={styles.emptyText}>{text}</Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.safe}>
      {/* ── Instagram-Style Top Brand Header Bar ── */}
      <BrandHeader
        rightAction={
          <View style={styles.headerRight}>
            <Pressable
              style={styles.locationSelector}
              onPress={() => {
                setCityDraft(locationName);
                setCityModal(true);
              }}>
              <Text style={styles.locationPinIcon}>📍</Text>
              <Text style={styles.locationText} numberOfLines={1}>
                {locationName || 'Set location'}
              </Text>
              <Text style={styles.locationDropdownArrow}>▾</Text>
            </Pressable>
            <NotificationBell refreshKey={bellRefreshKey} />
          </View>
        }
      />

      {/* ── Search Bar (opens Search) ── */}
      <View style={styles.searchSection}>
        <Pressable style={styles.searchBar} onPress={() => router.push('/search')}>
          <Text style={styles.searchIcon}>🔍</Text>
          <Text style={[styles.searchInput, { color: '#9CA3AF' }]} numberOfLines={1}>
            Search businesses, products, services...
          </Text>
        </Pressable>
        <Pressable style={styles.filterButton} onPress={() => router.push('/search')}>
          <Text style={styles.filterIcon}>🌪️</Text>
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              setBellRefreshKey(k => k + 1);
              loadData();
            }}
            tintColor={ORANGE}
          />
        }>
        {/* ── Rewards balance + Scan & earn / Post a requirement ── */}
        <HomeRewardsCard userName={userName} refreshKey={bellRefreshKey} />

        {/* ── Banner: live ad, else the static Pro banner for business owners ── */}
        {ad && adImage ? (
          <Pressable style={styles.adBanner} onPress={() => openAd(ad)} disabled={!ad.targetUrl}>
            <Image source={{ uri: adImage }} style={styles.adImage} contentFit="cover" />
          </Pressable>
        ) : userRole === 'Business' ? (
          <View style={styles.bannerCard}>
            <View style={styles.bannerLeft}>
              <Text style={styles.bannerTitle}>Grow Your Business</Text>
              <Text style={styles.bannerSubtitle}>with Connect Guru Pro</Text>
              <Pressable style={styles.bannerCta} onPress={goUpgrade}>
                <Text style={styles.bannerCtaText}>Upgrade Now</Text>
              </Pressable>
            </View>

            <View style={styles.bannerRight}>
              <View style={styles.discountBadge}>
                <Text style={styles.discountBadgeText}>50%</Text>
                <Text style={styles.discountBadgeSub}>OFF</Text>
              </View>
              <Text style={styles.bannerIllustration}>📢</Text>
            </View>
          </View>
        ) : null}

        {/* ── Category Circle Icons Bar ── */}
        <View style={styles.categoriesRow}>
          {categories.slice(0, 4).map((cat, idx) => {
            const theme = CATEGORY_COLORS[idx % CATEGORY_COLORS.length];
            return (
              <Pressable
                key={resolveCategoryId(cat)}
                style={styles.categoryItem}
                onPress={() =>
                  router.push({
                    pathname: '/category-detail',
                    params: { categoryId: resolveCategoryId(cat), categoryName: cat.categoryName },
                  })
                }>
                <View style={[styles.categoryIconBg, { backgroundColor: theme.bg }]}>
                  <Text style={[styles.categoryIconText, { color: theme.color }]}>
                    {theme.icon}
                  </Text>
                </View>
                <Text style={styles.categoryLabel} numberOfLines={1}>
                  {cat.categoryName}
                </Text>
              </Pressable>
            );
          })}

          {/* More Categories Item */}
          <Pressable
            style={styles.categoryItem}
            onPress={() => router.push('/categories')}>
            <View style={[styles.categoryIconBg, { backgroundColor: '#F3F4F6' }]}>
              <Text style={[styles.categoryIconText, { color: TEXT }]}>•••</Text>
            </View>
            <Text style={styles.categoryLabel}>More</Text>
          </Pressable>
        </View>

        {/* ── Feed Tabs Row ── */}
        <View style={styles.feedTabsRow}>
          {(['All Feeds', 'Requirements', 'Businesses', 'Following'] as const).map(tab => {
            const isActive = activeTab === tab;
            return (
              <Pressable
                key={tab}
                style={[styles.feedTabItem, isActive && styles.feedTabItemActive]}
                onPress={() => setActiveTab(tab)}>
                <Text style={[styles.feedTabText, isActive && styles.feedTabTextActive]}>
                  {tab}
                </Text>
                {isActive && <View style={styles.feedTabIndicator} />}
              </Pressable>
            );
          })}
        </View>

        {/* ── Feed Content Cards ── */}
        <View style={styles.cardsContainer}>
          {activeTab === 'Businesses'
            ? businesses.length === 0
              ? emptyBox('🏢', 'No public businesses found')
              : businesses.map(renderBusiness)
            : activeTab === 'Requirements'
              ? demands.length === 0
                ? emptyBox('📋', 'No requirements posted yet')
                : demands.map(renderDemand)
              : activeTab === 'Following'
                ? following.length === 0
                  ? emptyBox(
                      '⭐',
                      followingUnavailable
                        ? 'Following will be available soon'
                        : 'Follow businesses to see them here',
                    )
                  : following.map(renderBusiness)
                : allFeed.length === 0
                  ? emptyBox('📰', 'Nothing in your feed yet')
                  : allFeed.map(entry =>
                      entry.kind === 'demand' ? renderDemand(entry.d) : renderBusiness(entry.b),
                    )}
        </View>
      </ScrollView>

      {/* ── City picker ── */}
      <Modal visible={cityModal} animationType="fade" transparent onRequestClose={() => setCityModal(false)}>
        <View style={styles.cityOverlay}>
          <View style={styles.cityBox}>
            <Text style={styles.cityTitle}>Your location</Text>
            <TextInput
              style={styles.cityInput}
              placeholder="City, State (e.g. Surat, Gujarat)"
              placeholderTextColor="#9CA3AF"
              value={cityDraft}
              onChangeText={setCityDraft}
              autoFocus
              onSubmitEditing={saveCity}
              returnKeyType="done"
            />
            <View style={styles.cityBtnRow}>
              <Pressable style={styles.cityCancel} onPress={() => setCityModal(false)}>
                <Text style={styles.cityCancelText}>Cancel</Text>
              </Pressable>
              <Pressable style={styles.citySave} onPress={saveCity}>
                <Text style={styles.citySaveText}>Save</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <BottomTabBar active="home" isBusiness={userRole === 'Business'} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BG },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: BG },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: 100 },

  /* Top Bar */
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: CARD,
  },
  locationSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  locationPinIcon: { fontSize: 16, color: ORANGE },
  locationText: { fontSize: 13, fontWeight: '700', color: TEXT, maxWidth: 96 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },

  /* Ad banner */
  adBanner: { marginHorizontal: 16, marginTop: 14, borderRadius: 20, overflow: 'hidden', backgroundColor: '#F3F4F6' },
  adImage: { width: '100%', aspectRatio: 2.6 },

  /* Feed extras */
  lockCard: {
    backgroundColor: '#FFF7ED', borderRadius: 12, borderWidth: 1, borderColor: '#FED7AA',
    padding: 12, marginTop: 6, marginBottom: 8,
  },
  lockCardTitle: { fontSize: 13, fontWeight: '800', color: TEXT },
  lockCardSub: { fontSize: 12, color: ORANGE, fontWeight: '700', marginTop: 2 },
  photoStrip: { marginTop: 8, marginBottom: 4 },
  photoThumb: { width: 84, height: 84, borderRadius: 10, marginRight: 8, backgroundColor: '#F3F4F6' },
  budgetText: { fontSize: 13, fontWeight: '800', color: ORANGE, marginTop: 6 },

  /* City picker */
  cityOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 24 },
  cityBox: { backgroundColor: CARD, borderRadius: 20, padding: 20 },
  cityTitle: { fontSize: 16, fontWeight: '800', color: TEXT, marginBottom: 12 },
  cityInput: {
    borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11,
    fontSize: 14, color: TEXT, backgroundColor: '#FAFAFA',
  },
  cityBtnRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 16 },
  cityCancel: { paddingHorizontal: 16, paddingVertical: 10 },
  cityCancelText: { color: SECONDARY, fontWeight: '700' },
  citySave: { backgroundColor: ORANGE, borderRadius: 12, paddingHorizontal: 18, paddingVertical: 10 },
  citySaveText: { color: '#FFF', fontWeight: '800' },
  locationDropdownArrow: { fontSize: 14, color: SECONDARY },
  topRightActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  topPostDemandBtn: {
    backgroundColor: '#FFF7ED',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#FED7AA',
  },
  topPostDemandBtnText: { color: ORANGE, fontSize: 12, fontWeight: '700' },
  bellButton: { position: 'relative', padding: 4 },
  bellIcon: { fontSize: 20 },
  badgeDot: {
    position: 'absolute',
    top: 0,
    right: 0,
    backgroundColor: '#EF4444',
    borderRadius: 8,
    width: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  badgeDotText: { color: '#FFF', fontSize: 9, fontWeight: '700' },

  /* Search */
  searchSection: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: CARD,
    gap: 10,
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderRadius: 14,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: BORDER,
    height: 44,
  },
  searchIcon: { fontSize: 15, marginRight: 8 },
  searchInput: { flex: 1, fontSize: 13, color: TEXT },
  filterButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: BORDER,
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterIcon: { fontSize: 16 },

  /* Promo Banner */
  bannerCard: {
    marginHorizontal: 16,
    marginTop: 14,
    backgroundColor: '#FFF7ED',
    borderRadius: 20,
    padding: 18,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FFEDD5',
  },
  bannerLeft: { flex: 1 },
  bannerTitle: { fontSize: 18, fontWeight: '800', color: '#1E3A8A', letterSpacing: -0.3 },
  bannerSubtitle: { fontSize: 13, fontWeight: '600', color: SECONDARY, marginTop: 2 },
  bannerCta: {
    backgroundColor: ORANGE,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    alignSelf: 'flex-start',
    marginTop: 12,
  },
  bannerCtaText: { color: '#FFF', fontWeight: '700', fontSize: 12 },
  bannerRight: { alignItems: 'center', justifyContent: 'center', position: 'relative' },
  discountBadge: {
    backgroundColor: ORANGE,
    width: 46,
    height: 46,
    borderRadius: 23,
    justifyContent: 'center',
    alignItems: 'center',
  },
  discountBadgeText: { color: '#FFF', fontWeight: '800', fontSize: 13 },
  discountBadgeSub: { color: '#FFF', fontWeight: '700', fontSize: 9 },
  bannerIllustration: { fontSize: 32, marginTop: 4 },

  /* Categories Row */
  categoriesRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 16,
    marginTop: 20,
  },
  categoryItem: { alignItems: 'center', width: 68 },
  categoryIconBg: {
    width: 52,
    height: 52,
    borderRadius: 26,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  categoryIconText: { fontSize: 22 },
  categoryLabel: { fontSize: 11, fontWeight: '600', color: TEXT, textAlign: 'center' },

  /* Feed Tabs Row */
  feedTabsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginTop: 20,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    gap: 20,
  },
  feedTabItem: { paddingVertical: 10, position: 'relative' },
  feedTabItemActive: {},
  feedTabText: { fontSize: 14, fontWeight: '600', color: SECONDARY },
  feedTabTextActive: { color: ORANGE, fontWeight: '700' },
  feedTabIndicator: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: ORANGE,
    borderRadius: 2,
  },

  /* Content Cards Container */
  cardsContainer: {
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 14,
  },

  /* Requirement Feed Card */
  feedCard: {
    backgroundColor: CARD,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: BORDER,
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1.5,
  },
  feedHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  feedUserAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: ORANGE + '20',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  feedAvatarText: { fontSize: 15, fontWeight: '700', color: ORANGE },
  feedUserInfo: { flex: 1 },
  feedUserName: { fontSize: 14, fontWeight: '700', color: TEXT },
  feedUserLocation: { fontSize: 11, color: SECONDARY, marginTop: 1 },
  lookingForBadge: {
    backgroundColor: '#ECFDF5',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  lookingForText: { fontSize: 11, fontWeight: '700', color: '#10B981' },
  viewsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  viewsBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#374151',
  },
  postTitle: { fontSize: 15, fontWeight: '700', color: TEXT, marginBottom: 6 },
  postBody: { fontSize: 13, color: SECONDARY, lineHeight: 18, marginBottom: 12 },
  tagChip: {
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: 'flex-start',
    marginBottom: 14,
  },
  tagChipText: { fontSize: 11, fontWeight: '600', color: SECONDARY },
  postActionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    paddingTop: 12,
  },
  postActionItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  actionIcon: { fontSize: 14 },
  actionText: { fontSize: 12, color: SECONDARY, fontWeight: '600' },

  /* Approved Business Card */
  businessCard: {
    backgroundColor: CARD,
    borderRadius: 18,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: BORDER,
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1.5,
  },
  businessImage: {
    width: 60,
    height: 60,
    borderRadius: 14,
    marginRight: 12,
    backgroundColor: '#F3F4F6',
  },
  businessAvatar: {
    width: 60,
    height: 60,
    borderRadius: 14,
    backgroundColor: ORANGE + '15',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  businessAvatarText: { fontSize: 22, fontWeight: '700', color: ORANGE },
  businessCardContent: { flex: 1, marginRight: 6 },
  businessCardTitle: { fontSize: 15, fontWeight: '700', color: TEXT },
  businessCardSub: { fontSize: 13, color: SECONDARY, marginTop: 2 },
  businessCardLocation: { fontSize: 11, color: SECONDARY, marginTop: 4 },
  servicesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 6 },
  serviceTag: { backgroundColor: '#F3F4F6', borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2 },
  serviceTagText: { fontSize: 10, color: SECONDARY, fontWeight: '600' },
  contactBtn: {
    backgroundColor: ORANGE + '15',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
  },
  contactBtnText: { color: ORANGE, fontWeight: '700', fontSize: 12 },

  /* Bottom Tab Bar */

  /* Center Floating Post Action Button */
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
  centerPostIcon: { color: '#FFF', fontSize: 28, fontWeight: '400', marginTop: -2 },

  emptyBox: { alignItems: 'center', paddingVertical: 40 },
  emptyIcon: { fontSize: 32, marginBottom: 6 },
  emptyText: { color: SECONDARY, fontSize: 14, fontWeight: '500' },
});
