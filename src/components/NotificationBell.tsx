import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { getUnreadNotificationCount } from '@/services/notifications';

/**
 * Bell icon with a red unread badge. Opens /notifications.
 * Change `refreshKey` (e.g. on screen focus) to re-fetch the count.
 * Fails silently: no badge if the endpoint is unavailable.
 */
export function NotificationBell({ refreshKey = 0, color = '#111827' }: { refreshKey?: number; color?: string }) {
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
      <Text style={[styles.icon, { color }]}>🔔</Text>
      {count > 0 && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{count > 99 ? '99+' : count}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bell: { position: 'relative', padding: 4 },
  icon: { fontSize: 20 },
  badge: {
    position: 'absolute',
    top: -2,
    right: -4,
    minWidth: 17,
    height: 17,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: '#EF4444',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  badgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: '800' },
});
