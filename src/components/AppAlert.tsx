import Ionicons, { emojiIcon } from '@/components/Icon';
/**
 * App-styled replacement for React Native's `Alert.alert` (the plain system alert dialog).
 *
 * Usage is identical — just import from here instead of 'react-native':
 *   import { Alert } from '@/components/AppAlert';
 *   Alert.alert('Delete product?', 'This cannot be undone.', [
 *     { text: 'Cancel', style: 'cancel' },
 *     { text: 'Delete', style: 'destructive', onPress: remove },
 *   ]);
 *
 * <AppAlertHost /> must be mounted once (in app/_layout.tsx). If it isn't mounted yet,
 * calls fall back to the native alert so nothing is ever lost.
 */
import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  type AlertButton,
  type AlertOptions,
  Alert as NativeAlert,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

const ORANGE = '#FF5B00';
const ORANGE_TEXT = '#B83E00'; // orange text on light backgrounds (WCAG AA)
const TEXT = '#000000';
const SECONDARY = '#5E6466';

export type AlertTone = 'success' | 'error' | 'warning' | 'confirm' | 'info';

type AppAlertOptions = AlertOptions & { tone?: AlertTone };

type AlertRequest = {
  id: number;
  title: string;
  message?: string;
  buttons: AlertButton[];
  options?: AppAlertOptions;
};

const TONES: Record<AlertTone, { icon: string; color: string; bg: string }> = {
  success: { icon: '✓', color: '#166534', bg: '#DCFCE7' },
  error: { icon: '✕', color: '#C81E1E', bg: '#FEE2E2' },
  warning: { icon: '!', color: '#B45309', bg: '#FEF3C7' },
  confirm: { icon: '?', color: ORANGE_TEXT, bg: '#FFEDE3' },
  info: { icon: 'i', color: ORANGE_TEXT, bg: '#FFEDE3' },
};

/** Picks an icon/colour from the wording so existing Alert.alert calls look right without changes. */
function inferTone(req: AlertRequest): AlertTone {
  if (req.options?.tone) return req.options.tone;
  const text = `${req.title} ${req.message ?? ''}`.toLowerCase();
  if (/(error|failed|fail\b|invalid|unable|could not|couldn't|cannot|can't|denied|not allowed|wrong|expired)/.test(text))
    return 'error';
  if (req.buttons.some(b => b.style === 'destructive')) return 'warning';
  if (req.buttons.length > 1) return 'confirm';
  if (/(success|saved|updated|done|posted|created|submitted|sent|approved|added|deleted|removed|welcome|thank||)/.test(text))
    return 'success';
  if (/(warning|already|required|please|missing|limit|pending|review)/.test(text)) return 'warning';
  return 'info';
}

// ── Tiny event bus between the imperative API and the mounted host ──
let nextId = 1;
const listeners = new Set<(req: AlertRequest) => void>();

function show(title: string, message?: string, buttons?: AlertButton[], options?: AppAlertOptions) {
  const list = buttons && buttons.length > 0 ? buttons : [{ text: 'OK' }];
  if (listeners.size === 0) {
    NativeAlert.alert(title, message, list, options);
    return;
  }
  const req: AlertRequest = { id: nextId++, title, message, buttons: list, options };
  listeners.forEach(l => l(req));
}

export const Alert = {
  alert: show,
  /** iOS-only text prompt — passes through to the native implementation. */
  prompt: NativeAlert.prompt,
};

export function AppAlertHost() {
  const [queue, setQueue] = useState<AlertRequest[]>([]);
  const current = queue[0];
  const scale = useRef(new Animated.Value(0.9)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const onAlert = (req: AlertRequest) => setQueue(q => [...q, req]);
    listeners.add(onAlert);
    return () => {
      listeners.delete(onAlert);
    };
  }, []);

  useEffect(() => {
    if (!current) return;
    scale.setValue(0.9);
    opacity.setValue(0);
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, useNativeDriver: true, friction: 7, tension: 90 }),
      Animated.timing(opacity, { toValue: 1, duration: 160, useNativeDriver: true }),
    ]).start();
  }, [current, scale, opacity]);

  const close = (button?: AlertButton) => {
    const req = current;
    setQueue(q => q.slice(1));
    // Run the handler after the dialog is gone, so it can safely open another alert or navigate.
    setTimeout(() => {
      if (button?.onPress) button.onPress();
      else if (!button) req?.options?.onDismiss?.();
    }, 0);
  };

  const onBackPress = () => {
    if (!current) return;
    const cancelBtn = current.buttons.find(b => b.style === 'cancel');
    if (cancelBtn) close(cancelBtn);
    else if (current.buttons.length === 1) close(current.buttons[0]);
    else if (current.options?.cancelable) close();
  };

  if (!current) return null;

  const tone = TONES[inferTone(current)];
  const { buttons } = current;
  const stacked = buttons.length > 2 || buttons.some(b => (b.text ?? '').length > 14);
  // Primary action goes last (right / bottom), cancel first — matches the platform convention.
  const ordered = [...buttons].sort((a, b) => (a.style === 'cancel' ? -1 : 0) - (b.style === 'cancel' ? -1 : 0));

  return (
    <Modal transparent visible animationType="none" statusBarTranslucent onRequestClose={onBackPress}>
      <Animated.View style={[styles.backdrop, { opacity }]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => current.options?.cancelable && onBackPress()}
        />
        <Animated.View style={[styles.card, { transform: [{ scale }] }]}>
          <View style={[styles.iconCircle, { backgroundColor: tone.bg }]}>
            <Ionicons name={emojiIcon(tone.icon)} size={27} color={tone.color} />
          </View>
          <Text style={styles.title}>{current.title}</Text>
          {!!current.message && <Text style={styles.message}>{current.message}</Text>}

          <View style={[styles.buttons, stacked && styles.buttonsStacked]}>
            {(stacked ? [...ordered].reverse() : ordered).map((b, i) => {
              const isCancel = b.style === 'cancel';
              const isDestructive = b.style === 'destructive';
              const filled = !isCancel && (buttons.length === 1 || isDestructive || b === ordered[ordered.length - 1]);
              const bg = isDestructive ? '#C81E1E' : ORANGE;
              return (
                <Pressable
                  key={`${b.text}-${i}`}
                  onPress={() => close(b)}
                  style={({ pressed }) => [
                    styles.btn,
                    !stacked && { flex: 1 },
                    filled ? { backgroundColor: bg } : styles.btnOutline,
                    pressed && { opacity: 0.8 },
                  ]}>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.btnText,
                      filled ? { color: '#FFF' } : { color: isCancel ? SECONDARY : isDestructive ? '#C81E1E' : ORANGE },
                    ]}>
                    {b.text ?? 'OK'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 28,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFF',
    borderRadius: 22,
    paddingTop: 26,
    paddingHorizontal: 22,
    paddingBottom: 20,
    alignItems: 'center',
    elevation: 12,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
  },
  iconCircle: { width: 56, height: 56, borderRadius: 28, justifyContent: 'center', alignItems: 'center', marginBottom: 14 },
  iconText: { fontSize: 26, fontWeight: '900' },
  title: { fontSize: 18, fontWeight: '800', color: TEXT, textAlign: 'center', letterSpacing: -0.2 },
  message: { fontSize: 14, color: SECONDARY, textAlign: 'center', marginTop: 8, lineHeight: 20 },
  buttons: { flexDirection: 'row', gap: 10, marginTop: 22, alignSelf: 'stretch' },
  buttonsStacked: { flexDirection: 'column' },
  btn: { paddingVertical: 13, paddingHorizontal: 12, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  btnOutline: { backgroundColor: '#F5F6F6' },
  btnText: { fontSize: 15, fontWeight: '700' },
});
