/**
 * Categories sheet (design "Customer · Categories"): opens over the current screen at 76% height
 * and can be dragged (or tapped) up to full screen. Pick one or more categories; the button shows
 * how many real businesses match, and opens them.
 */
import BottomSheet, {
  BottomSheetBackdrop,
  type BottomSheetBackdropProps,
  BottomSheetFooter,
  type BottomSheetFooterProps,
  type BottomSheetHandleProps,
  BottomSheetScrollView,
} from '@gorhom/bottom-sheet';
import { useRouter } from 'expo-router';
import { X } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Chip } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { businessInCategories, categoryIcon } from '@/lib/category-match';
import { C } from '@/lib/brand';
import { F } from '@/lib/fonts';
import { type Category, resolveCategoryId } from '@/services/admin';
import { getPublicBusinesses, getPublicCategories } from '@/services/user';
import { TOUCH } from '@/theme';

type Biz = Awaited<ReturnType<typeof getPublicBusinesses>>['data'][number];

const SNAPS = ['76%', '100%'];

export default function CategoriesSheet() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const sheet = useRef<BottomSheet>(null);
  const [index, setIndex] = useState(0);
  const [cats, setCats] = useState<Category[]>();
  const [biz, setBiz] = useState<Biz[]>();
  const [failed, setFailed] = useState(false);
  const [picked, setPicked] = useState<number[]>([]);

  useEffect(() => {
    let live = true;
    Promise.allSettled([getPublicCategories(), getPublicBusinesses()]).then(([c, b]) => {
      if (!live) return;
      if (c.status === 'fulfilled') setCats((c.value.data ?? []).filter(x => x.isActive !== false));
      else setFailed(true);
      setBiz(b.status === 'fulfilled' ? (b.value.data ?? []) : []);
    });
    return () => {
      live = false;
    };
  }, []);

  const selected = useMemo(() => (cats ?? []).filter(c => picked.includes(resolveCategoryId(c))), [cats, picked]);
  const count = useMemo(() => {
    if (!biz) return null;
    return selected.length ? biz.filter(b => businessInCategories(b, selected)).length : biz.length;
  }, [biz, selected]);

  const toggle = (id: number) => setPicked(p => (p.includes(id) ? p.filter(x => x !== id) : [...p, id]));
  const close = useCallback(() => router.back(), [router]);

  const showResults = () => {
    if (!selected.length) {
      router.replace('/categories');
      return;
    }
    const first = selected[0];
    router.replace({
      pathname: '/category-detail',
      params: {
        categoryId: resolveCategoryId(first),
        categoryIds: selected.map(c => resolveCategoryId(c)).join(','),
        categoryName: selected.length === 1 ? first.categoryName : `${selected.length} categories`,
      },
    });
  };

  const label =
    count === null ? 'Counting…' : selected.length ? `Show ${count} ${count === 1 ? 'result' : 'results'}` : `Show all ${count}`;

  const renderBackdrop = useCallback(
    (p: BottomSheetBackdropProps) => <BottomSheetBackdrop {...p} appearsOnIndex={0} disappearsOnIndex={-1} opacity={0.45} pressBehavior="close" />,
    [],
  );

  const renderHandle = useCallback(
    (_: BottomSheetHandleProps) => (
      <Pressable
        onPress={() => sheet.current?.snapToIndex(index === 0 ? 1 : 0)}
        style={st.handle}
        accessibilityRole="button"
        accessibilityLabel={index === 0 ? 'Expand categories to full screen' : 'Shrink categories'}
        hitSlop={4}>
        <View style={st.grabber} />
        <Text style={st.handleText}>{index === 0 ? 'Tap or drag to expand' : 'Tap or drag to shrink'}</Text>
      </Pressable>
    ),
    [index],
  );

  const renderFooter = useCallback(
    (p: BottomSheetFooterProps) => (
      <BottomSheetFooter {...p} bottomInset={0}>
        <View style={[st.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <Button
            mode="outlined"
            onPress={() => setPicked([])}
            disabled={!picked.length}
            style={st.clearBtn}
            contentStyle={st.btnContent}
            labelStyle={st.clearLabel}
            textColor={C.fg}>
            Clear all
          </Button>
          <Button
            mode="contained"
            onPress={showResults}
            disabled={count === null}
            style={st.showBtn}
            contentStyle={st.btnContent}
            labelStyle={st.showLabel}
            buttonColor={C.primary}
            textColor={C.onPrimary}
            accessibilityLiveRegion="polite">
            {label}
          </Button>
        </View>
      </BottomSheetFooter>
    ),
    // showResults reads the same state as these.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [insets.bottom, picked, count, label],
  );

  return (
    <BottomSheet
      ref={sheet}
      index={0}
      snapPoints={SNAPS}
      enableDynamicSizing={false}
      enablePanDownToClose
      onClose={close}
      onChange={setIndex}
      topInset={insets.top}
      backdropComponent={renderBackdrop}
      handleComponent={renderHandle}
      footerComponent={renderFooter}
      backgroundStyle={[st.bg, index === 1 && st.bgFull]}>
      <View style={st.titleRow}>
        <Text style={st.title}>Categories</Text>
        <Pressable onPress={close} style={st.close} accessibilityRole="button" accessibilityLabel="Close categories">
          <X size={22} color={C.fg} strokeWidth={1.75} />
        </Pressable>
      </View>
      <Text style={st.sub}>Choose one or more. Results update as you pick.</Text>

      {!cats ? (
        failed ? (
          <Text style={st.empty}>Couldn't load categories. Close and try again.</Text>
        ) : (
          <ActivityIndicator color={C.primary} style={{ marginTop: 32 }} />
        )
      ) : (
        <BottomSheetScrollView contentContainerStyle={st.chips}>
          {cats.map(c => {
            const id = resolveCategoryId(c);
            const on = picked.includes(id);
            const Glyph = categoryIcon(c.categoryName);
            return (
              <Chip
                key={id}
                mode="outlined"
                selected={on}
                showSelectedCheck={false}
                onPress={() => toggle(id)}
                icon={({ size }) => <Glyph size={size + 2} color={C.fg} strokeWidth={1.75} />}
                style={[st.chip, on && st.chipOn]}
                textStyle={st.chipText}
                accessibilityState={{ selected: on }}
                accessibilityLabel={c.categoryName}>
                {c.categoryName}
              </Chip>
            );
          })}
          {!cats.length && <Text style={st.empty}>No categories yet.</Text>}
        </BottomSheetScrollView>
      )}
    </BottomSheet>
  );
}

const st = StyleSheet.create({
  bg: { backgroundColor: C.card, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  bgFull: { borderTopLeftRadius: 0, borderTopRightRadius: 0 },
  handle: { alignItems: 'center', paddingTop: 10, paddingBottom: 6, minHeight: TOUCH },
  grabber: { width: 44, height: 5, borderRadius: 3, backgroundColor: C.border },
  handleText: { marginTop: 6, fontSize: 12, fontFamily: F.semiBold, color: C.mutedFg },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, marginTop: 4 },
  title: { fontSize: 22, fontFamily: F.extraBold, color: C.fg, letterSpacing: -0.4 },
  close: { width: TOUCH, height: TOUCH, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: C.muted },
  sub: { paddingHorizontal: 20, marginTop: 4, fontSize: 14, color: C.mutedFg, fontFamily: F.regular },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: 20, paddingTop: 18, paddingBottom: 120 },
  chip: { minHeight: TOUCH, justifyContent: 'center', borderRadius: 14, backgroundColor: C.card, borderColor: C.border, borderWidth: 1 },
  chipOn: { backgroundColor: C.primarySoft, borderColor: C.fg, borderWidth: 2 },
  chipText: { fontSize: 14, fontFamily: F.semiBold, color: C.fg },
  empty: { textAlign: 'center', color: C.mutedFg, marginTop: 32, paddingHorizontal: 24, fontFamily: F.regular },
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: C.card,
    borderTopWidth: 1,
    borderTopColor: C.border,
  },
  btnContent: { height: 52 },
  clearBtn: { borderRadius: 16, borderColor: C.border },
  clearLabel: { fontSize: 15, fontFamily: F.semiBold },
  showBtn: { flex: 1, borderRadius: 16 },
  showLabel: { fontSize: 15, fontFamily: F.extraBold },
});
