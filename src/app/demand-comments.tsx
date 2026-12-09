import Ionicons from '@/components/Icon';
import { HOME } from '@/lib/app-variant';
import { SkeletonList } from '@/components/Skeleton';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Alert } from '@/components/AppAlert';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useBottomSafeHeight } from '@/hooks/useBottomSafeHeight';
import { getApiErrorMessage, isNotFound } from '@/lib/api-error';
import { timeAgo } from '@/lib/format';
import { getStoredUser } from '@/lib/session';
import {
  addDemandComment,
  type DemandComment,
  deleteDemandComment,
  getDemandComments,
} from '@/services/user';

const ORANGE = '#FF5B00';
const ORANGE_TEXT = '#B83E00'; // orange text on light backgrounds (WCAG AA)
const TEXT = '#000000';
const SECONDARY = '#5E6466';
const BG = '#F5F6F6';
const CARD = '#FFFFFF';
const BORDER = '#E4E6E7';
const MAX_LEN = 1000;

export default function DemandCommentsScreen() {
  const router = useRouter();
  const bottomSafe = useBottomSafeHeight();
  const { demandId, title } = useLocalSearchParams<{ demandId?: string; title?: string }>();
  const id = Number(demandId);

  const [comments, setComments] = useState<DemandComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const listRef = useRef<FlatList<DemandComment>>(null);

  useEffect(() => {
    getStoredUser().then(u => setIsAdmin(u?.role === 'Admin'));
  }, []);

  const load = useCallback(async () => {
    if (!id) {
      setLoading(false);
      return;
    }
    try {
      setComments(await getDemandComments(id));
      setUnavailable(false);
    } catch (err) {
      if (isNotFound(err)) setUnavailable(true);
      else Alert.alert('Comments', getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const onSend = async () => {
    const value = text.trim();
    if (!value || !id) return;
    setSending(true);
    try {
      const created = await addDemandComment(id, value);
      setText('');
      if (created) {
        setComments(prev => [...prev, created]);
        setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
      } else {
        load();
      }
    } catch (err) {
      Alert.alert('Comment Failed', getApiErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  const onDelete = (c: DemandComment) => {
    Alert.alert('Delete Comment', 'Delete this comment?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteDemandComment(c.commentId);
            setComments(prev => prev.filter(x => x.commentId !== c.commentId));
          } catch (err) {
            Alert.alert('Delete Failed', getApiErrorMessage(err));
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => (router.canGoBack() ? router.back() : router.replace(HOME))} style={styles.backBtn} hitSlop={8}>
          <Ionicons name="arrow-back" size={22} color="#000000" />
        </Pressable>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={styles.headerTitle}>Comments</Text>
          {title ? (
            <Text style={styles.headerSub} numberOfLines={1}>
              {title}
            </Text>
          ) : null}
        </View>
        <View style={{ width: 30 }} />
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        {loading ? (
          <View style={styles.center}>
            <SkeletonList />
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={comments}
            keyExtractor={c => String(c.commentId)}
            contentContainerStyle={comments.length === 0 ? { flexGrow: 1 } : styles.list}
            ListEmptyComponent={
              <View style={styles.center}>
                <Ionicons name="chatbubble-outline" size={32} color={'#000000'} />
                <Text style={styles.emptyText}>
                  {unavailable ? 'Comments will be available soon' : 'No comments yet. Be the first!'}
                </Text>
              </View>
            }
            renderItem={({ item }) => (
              <Pressable
                style={styles.comment}
                onLongPress={item.isMine || isAdmin ? () => onDelete(item) : undefined}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{item.userName?.charAt(0)?.toUpperCase() ?? '?'}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.nameRow}>
                    <Text style={styles.name}>{item.isMine ? 'You' : item.userName}</Text>
                    <Text style={styles.time}>{timeAgo(item.createdAt)}</Text>
                  </View>
                  <Text style={styles.body}>{item.comment}</Text>
                  {item.isMine || isAdmin ? (
                    <Pressable onPress={() => onDelete(item)} hitSlop={6}>
                      <Text style={styles.deleteLink}>Delete</Text>
                    </Pressable>
                  ) : null}
                </View>
              </Pressable>
            )}
          />
        )}

        {!unavailable && (
          <View style={[styles.inputBar, { paddingBottom: bottomSafe + 8 }]}>
            <TextInput
              style={styles.input}
              placeholder="Write a comment..."
              placeholderTextColor="#5E6466"
              value={text}
              onChangeText={setText}
              multiline
              maxLength={MAX_LEN}
            />
            <Pressable
              style={[styles.sendBtn, (!text.trim() || sending) && { opacity: 0.5 }]}
              onPress={onSend}
              disabled={!text.trim() || sending}>
              {sending ? <ActivityIndicator color="#000000" size="small" /> : <Text style={styles.sendText}>Send</Text>}
            </Pressable>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BG },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: CARD,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F6F6',
  },
  backBtn: { padding: 4, width: 30 },
  headerTitle: { fontSize: 17, fontWeight: '700', color: TEXT },
  headerSub: { fontSize: 12, color: SECONDARY, marginTop: 1, maxWidth: 240 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  emptyIcon: { fontSize: 40, marginBottom: 10 },
  emptyText: { color: SECONDARY, fontSize: 14, fontWeight: '600' },
  list: { padding: 16, gap: 12 },
  comment: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: CARD,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: BORDER,
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: ORANGE + '20',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: { fontSize: 14, fontWeight: '800', color: ORANGE_TEXT },
  nameRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  name: { fontSize: 13, fontWeight: '700', color: TEXT },
  time: { fontSize: 11, color: '#5E6466' },
  body: { fontSize: 13, color: TEXT, marginTop: 3, lineHeight: 19 },
  deleteLink: { fontSize: 11, color: '#C81E1E', fontWeight: '700', marginTop: 6 },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    paddingHorizontal: 12,
    paddingTop: 8,
    backgroundColor: CARD,
    borderTopWidth: 1,
    borderTopColor: BORDER,
  },
  input: {
    flex: 1,
    maxHeight: 110,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 9,
    fontSize: 14,
    color: TEXT,
    backgroundColor: '#F5F6F6',
  },
  sendBtn: {
    backgroundColor: ORANGE,
    borderRadius: 20,
    paddingHorizontal: 16,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendText: { color: '#000000', fontWeight: '800', fontSize: 14 },
});
