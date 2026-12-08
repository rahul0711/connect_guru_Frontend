import Ionicons from '@/components/Icon';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { getUnreadNotificationCount } from '@/services/notifications';

/**
 * Bell icon with a red unread badge. Opens /notifications.
 * Change `refreshKey` (e.g. on screen focus) to re-fetch the count.
 * Fails silently: no badge if the endpoint is unavailable.
 */
export function NotificationBell({ refreshKey = 0, color = '#000000' }: { refreshKey?: number; color?: string }) {
  const router = useRouter();
  const [count, setCount] = useState(0);

  useEffect(() => {
    let alive = true;
    getUnreadNotificationCount()
      .then(n => { if (alive) setCount(n); })
      .catch(() => { if (alive) setCount(0); });
    return () => { alive = false; };
  }, [refreshKey]);

  return (
    <Pressable
      style={styles.bell}
      onPress={() => router.push('/notifications')}
      hitSlop={8}
      accessibilityLabel={count > 0 ? `Notifications, ${count} unread` : 'Notifications'}>
      <Ionicons name="notifications-outline" size={20} color={color} />
      {count > 0 && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{count > 99 ? '99+' : count}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bell: {
    position: 'relative',
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E4E6E7',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 17,
    height: 17,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: '#FF5B00',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  badgeText: { color: '#000000', fontSize: 9, fontWeight: '800' },
});
