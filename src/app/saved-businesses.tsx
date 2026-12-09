import Ionicons from '@/components/Icon';
import { HOME } from '@/lib/app-variant';
import { SkeletonList } from '@/components/Skeleton';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Alert } from '@/components/AppAlert';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getApiErrorMessage, isNotFound } from '@/lib/api-error';
import {
  type Business,
  resolveBusinessCategoryName,
  resolveBusinessId,
  resolveBusinessImageUrl,
} from '@/services/admin';
import { getSavedBusinesses, unsaveBusiness } from '@/services/social';

const ORANGE = '#FF5B00';
const ORANGE_TEXT = '#B83E00'; // orange text on light backgrounds (WCAG AA)
const TEXT = '#000000';
const SECONDARY = '#5E6466';
const BG = '#F5F6F6';
const CARD = '#FFFFFF';
const BORDER = '#E4E6E7';

export default function SavedBusinessesScreen() {
  const router = useRouter();
  const [items, setItems] = useState<Business[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  const load = useCallback(async () => {
    try {
      setItems(await getSavedBusinesses());
      setUnavailable(false);
    } catch (err) {
      if (isNotFound(err)) setUnavailable(true);
      else Alert.alert('Saved Businesses', getApiErrorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Reload when returning from a business page (it may have been unsaved there)
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const onUnsave = async (biz: Business) => {
    const id = resolveBusinessId(biz);
    const before = items;
    setItems(prev => prev.filter(b => resolveBusinessId(b) !== id));
    try {
      await unsaveBusiness(id);
    } catch (err) {
      setItems(before);
      Alert.alert('Saved Businesses', getApiErrorMessage(err));
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => (router.canGoBack() ? router.back() : router.replace(HOME))} style={styles.backBtn} hitSlop={8}>
          <Ionicons name="arrow-back" size={22} color="#000000" />
        </Pressable>
        <Text style={styles.headerTitle}>Saved Businesses</Text>
        <View style={{ width: 30 }} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <SkeletonList />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={b => String(resolveBusinessId(b))}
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
              <Ionicons name="bookmark-outline" size={32} color={'#000000'} />
              <Text style={styles.emptyText}>
                {unavailable ? 'Saved businesses will be available soon' : 'No saved businesses yet'}
              </Text>
              {!unavailable && (
                <Text style={styles.emptySub}>Tap the bookmark on a business page to save it here.</Text>
              )}
            </View>
          }
          renderItem={({ item }) => {
            const img = resolveBusinessImageUrl(item);
            const location = [item.city, item.state].filter(Boolean).join(', ');
            const rating = item.reviewCount && item.averageRating ? item.averageRating : null;
            return (
              <Pressable
                style={({ pressed }) => [styles.card, pressed && { opacity: 0.88 }]}
                onPress={() =>
                  router.push({ pathname: '/business-detail', params: { id: resolveBusinessId(item) } })
                }>
                {img ? (
                  <Image source={{ uri: img }} style={styles.image} contentFit="cover" />
                ) : (
                  <View style={[styles.image, styles.avatar]}>
                    <Text style={styles.avatarText}>{item.businessName?.charAt(0) ?? 'B'}</Text>
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.name} numberOfLines={1}>{item.businessName}</Text>
                  <Text style={styles.sub} numberOfLines={1}>
                    {resolveBusinessCategoryName(item)}
                    {rating ?` • ${rating.toFixed(1)}` :''}
                  </Text>
                  {location ?<Text style={styles.loc} numberOfLines={1}>{location}</Text> : null}
                </View>
                <Pressable onPress={() => onUnsave(item)} hitSlop={10} style={styles.unsave}>
                  <Text style={styles.unsaveText}>Remove</Text>
                </Pressable>
              </Pressable>
            );
          }}
        />
      )}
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
  emptyText: { color: TEXT, fontSize: 14, fontWeight: '700' },
  emptySub: { color: SECONDARY, fontSize: 12, marginTop: 6, textAlign: 'center' },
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
  image: { width: 56, height: 56, borderRadius: 12, backgroundColor: '#F5F6F6' },
  avatar: { justifyContent: 'center', alignItems: 'center', backgroundColor: ORANGE + '15' },
  avatarText: { fontSize: 22, fontWeight: '800', color: ORANGE_TEXT },
  name: { fontSize: 15, fontWeight: '800', color: TEXT },
  sub: { fontSize: 12, color: SECONDARY, marginTop: 2 },
  loc: { fontSize: 12, color: SECONDARY, marginTop: 2 },
  unsave: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, backgroundColor: '#FEF2F2' },
  unsaveText: { color: '#C81E1E', fontSize: 11, fontWeight: '800' },
});
