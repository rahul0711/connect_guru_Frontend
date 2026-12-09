import Ionicons, { emojiIcon } from '@/components/Icon';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { clearApiCache, clearSession } from '@/lib/axios';
import { SkeletonList } from '@/components/Skeleton';
import { listPerfProps, tabScrollProps } from '@/lib/tab-bar';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Alert } from '@/components/AppAlert';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandHeader } from '@/components/BrandHeader';
import { BottomTabBar } from '@/components/BottomTabBar';

import {
  getPublicBusinesses,
  getPublicCategories,
} from '@/services/user';
import { type Category, resolveCategoryId } from '@/services/admin';

const ORANGE = '#FF5B00';
const TEXT = '#000000';
const SECONDARY = '#5E6466';
const BG = '#FFFFFF';
const BORDER = '#F5F6F6';

const CATEGORY_COLORS = [
  { icon: '🏠', bg: '#F5F6F6', color: '#000000' },
  { icon: '🏗️', bg: '#FFEDE3', color: '#B83E00' },
  { icon: '🎓', bg: '#ECFDF5', color: '#166534' },
  { icon: '🚗', bg: '#F5F6F6', color: '#000000' },
  { icon: '🩺', bg: '#ECFDF5', color: '#166534' },
  { icon: '🍽️', bg: '#FEF2F2', color: '#C81E1E' },
  { icon: '⚡', bg: '#F5F6F6', color: '#000000' },
  { icon: '🛋️', bg: '#FFEDE3', color: '#B45309' },
  { icon: '✈️', bg: '#FEF3C7', color: '#B45309' },
];

export default function AllCategoriesScreen() {
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [bizCounts, setBizCounts] = useState<Record<number, number>>({});
  const [search, setSearch] = useState('');
  const [userRole, setUserRole] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = async () => {
    try {
      const storedUserData = await AsyncStorage.getItem('user_data');
      if (storedUserData) {
        try {
          const parsed = JSON.parse(storedUserData);
          if (parsed.role) setUserRole(parsed.role);
        } catch {}
      }

      const [catRes, bizRes] = await Promise.allSettled([
        getPublicCategories(),
        getPublicBusinesses(),
      ]);

      const catList = catRes.status === 'fulfilled' ? (catRes.value.data ?? []) : [];
      const bizList = bizRes.status === 'fulfilled' ? (bizRes.value.data ?? []) : [];

      setCategories(catList.filter(c => c.isActive !== false));

      // Calculate exact real business count per category
      const counts: Record<number, number> = {};
      catList.forEach(c => {
        const cid = resolveCategoryId(c);
        counts[cid] = 0;
      });

      bizList.forEach(biz => {
        if (biz.categories && biz.categories.length > 0) {
          biz.categories.forEach(c => {
            const cid = c.categoryId ?? c.id;
            if (cid && counts[cid] !== undefined) {
              counts[cid] += 1;
            } else if (c.categoryName) {
              const match = catList.find(cat => cat.categoryName.toLowerCase() === c.categoryName.toLowerCase());
              if (match) {
                const matchId = resolveCategoryId(match);
                counts[matchId] = (counts[matchId] || 0) + 1;
              }
            }
          });
        } else if ((biz as any).category) {
          const match = catList.find(cat => cat.categoryName.toLowerCase() === (biz as any).category.toLowerCase());
          if (match) {
            const matchId = resolveCategoryId(match);
            counts[matchId] = (counts[matchId] || 0) + 1;
          }
        }
      });
      setBizCounts(counts);
    } catch (e) {
      console.warn('[Categories] load error', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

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

  const filtered = categories.filter(c =>
    c.categoryName.toLowerCase().includes(search.toLowerCase())
  );

  const renderItem = ({ item, index }: { item: Category; index: number }) => {
    const cid = resolveCategoryId(item);
    const theme = CATEGORY_COLORS[index % CATEGORY_COLORS.length];
    // Prefer the server's count (newer backend); fall back to counting on the phone
    const count = item.businessCount ?? bizCounts[cid] ?? 0;
    const countLabel = count === 1 ? '1 Business' : `${count} Businesses`;

    // Checkerboard of navy and white cards, as in the rewards design.
    const dark = index % 4 === 0 || index % 4 === 3;

    return (
      <Pressable
        style={({ pressed }) => [styles.gridCard, dark && styles.gridCardDark, pressed && { opacity: 0.85 }]}
        accessibilityRole="button"
        accessibilityLabel={`${item.categoryName}, ${countLabel}`}
        onPress={() =>
          router.push({
            pathname: '/category-detail',
            params: { categoryId: cid, categoryName: item.categoryName },
          })
        }>
        <View style={[styles.gridIcon, { backgroundColor: dark ? 'rgba(255,255,255,0.12)' : theme.bg }]}>
          <Ionicons name={emojiIcon(theme.icon)} size={23} color={theme.color} />
        </View>
        <Text style={[styles.gridName, dark && { color: '#FFFFFF' }]} numberOfLines={2}>
          {item.categoryName}
        </Text>
        <Text style={[styles.gridCount, dark && { color: '#9FA4A6' }]}>{countLabel}</Text>
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={styles.safe}>
      {/* ── Brand Header Logo ── */}
      <BrandHeader />

      {/* Search Bar */}
      <View style={styles.searchBarContainer}>
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={16} color={'#000000'} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search categories..."
            placeholderTextColor="#5E6466"
            value={search}
            onChangeText={setSearch}
          />
        </View>
      </View>

      {loading ? (
        <SkeletonList />
      ) : (
        <FlatList {...tabScrollProps} {...listPerfProps}
          data={filtered}
          keyExtractor={i => String(resolveCategoryId(i))}
          renderItem={renderItem}
          numColumns={2}
          columnWrapperStyle={styles.gridRow}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
              clearApiCache();
                setRefreshing(true);
                loadData();
              }}
              tintColor={ORANGE}
            />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="folder-open-outline" size={32} color={'#000000'} />
              <Text style={styles.emptyText}>No categories found</Text>
            </View>
          }
        />
      )}

      <BottomTabBar active="categories" isBusiness={userRole === 'Business'} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  gridRow: { gap: 12 },
  gridCard: {
    flex: 1,
    maxWidth: '50%',
    minHeight: 138,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E4E6E7',
  },
  gridCardDark: { backgroundColor: '#000000', borderColor: '#000000' },
  gridIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  gridName: { fontSize: 15, fontWeight: '800', color: '#000000' },
  gridCount: { fontSize: 12, color: '#5E6466', marginTop: 4 },
  safe: { flex: 1, backgroundColor: BG },

  /* Header */
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: BG,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  headerBtn: { padding: 4 },
  backIcon: { fontSize: 28, fontWeight: '600', color: TEXT },
  headerTitle: { fontSize: 18, fontWeight: '700', color: TEXT, letterSpacing: -0.3 },
  searchIcon: { fontSize: 18, color: TEXT },

  /* Search */
  searchBarContainer: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: BG,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F6F6',
    borderRadius: 14,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: BORDER,
    height: 44,
  },
  searchBarIcon: { fontSize: 15, marginRight: 8 },
  searchInput: { flex: 1, fontSize: 14, color: TEXT },

  /* List */
  list: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 128 },
  iconText: {
    fontSize: 22,
  },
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

  /* Empty */
  empty: { alignItems: 'center', paddingVertical: 60 },
  emptyIcon: { fontSize: 36, marginBottom: 8 },
  emptyText: { color: SECONDARY, fontSize: 14, fontWeight: '500' },
});
