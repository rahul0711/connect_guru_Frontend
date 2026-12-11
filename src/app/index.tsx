/**
 * Welcome screen — first screen of both apps.
 * 1. Splash: dark espresso background, the round logo centred (same size/spot as the native splash) with a pulsing halo.
 * 2. Hero morph: the splash dissolves into the cream onboarding and the logo flies into the header of the phone preview.
 * 3. Onboarding: phone preview, four callouts with connector lines, then headline + "Get Started" / "Sign In".
 * The phone preview customer shows 360 pts; vendor shows the sample dues from the partner design (both the user's choice).
 */
import Ionicons from '@/components/Icon';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, type TextProps, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  type EasingFunction,
  type EasingFunctionFactory,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, Line, RadialGradient, Rect, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { useBottomSafeHeight } from '@/hooks/useBottomSafeHeight';
import { clearSession, getAuthToken, prefetchHome } from '@/lib/axios';
import { homeFor, IS_VENDOR_APP, roleAllowedHere } from '@/lib/app-variant';
import { C } from '@/lib/brand';
import { getStoredUser } from '@/lib/session';

type IconName = keyof typeof Ionicons.glyphMap;

/** "Get Started" (both apps) → mobile-number sign-in; its footer links to sign-up. */
const GET_STARTED = '/login' as const;
const LOGO = require('@/assets/logo/logo.webp');

/** Native splash logo size in dp — must equal "imageWidth" of expo-splash-screen in app.json. */
const SPLASH_LOGO_DP = 176;
/** Native splash background — must equal "backgroundColor" of expo-splash-screen in app.json. */
const SPLASH_BG = '#1C0B04';

/* ── Timeline (ms from first frame) ── */
const T = { morph: 1100, morphMs: 800, land: 1880, callouts: 1820, stagger: 140, copy: 2180 };
const HERO_EASE = Easing.bezier(0.22, 1, 0.36, 1);
const SPRING_EASE = Easing.bezier(0.34, 1.45, 0.64, 1);

/* ── Stage: the phone preview + callouts, designed at 390 × 500 and scaled to the screen ── */
const STAGE = { w: 390, h: 500 };
const PHONE = { x: 71, y: 16, w: 248, h: IS_VENDOR_APP ? 462 : 454 };
const SLOT = { cx: 104, cy: 71, size: 26 }; // logo landing spot in the phone header

type Callout = {
  icon: IconName;
  title: string;
  sub: string;
  x: number;
  y: number;
  w: number;
  from: [number, number];
  to: [number, number];
};
const COPY = IS_VENDOR_APP
  ? {
      headline: 'Grow your local business,\nall in one place',
      sub: 'Reward loyal customers with your shop QR, review bills, and track growth effortlessly.',
      callouts: [
        'Track dues & limits|Clear 7-day settlement',
        'Settle in one tap|Keep rewards active',
        'Manage shop profile|Photos, services & details',
        'Shop QR & reports|Review bills & insights',
      ],
    }
  : {
      headline: 'Your local neighborhood,\nall in one place',
      sub: 'Discover trusted shops, scan to earn points, and watch your rewards grow.',
      callouts: [
        'Earn points|On every bill',
        'Scan any shop QR|Points instantly added',
        'Discover local shops|Bakeries, cafés & more',
        'Redeem rewards|Vouchers, treats & perks',
      ],
    };
// Card position/width and the connector line (card edge → target inside the phone), in stage px.
const GEOM: Omit<Callout, 'title' | 'sub'>[] = IS_VENDOR_APP
  ? [
      { icon: 'wallet-outline', x: 10, y: 106, w: 176, from: [107, 150], to: [97, 176] },
      { icon: 'checkmark-circle-outline', x: 216, y: 174, w: 164, from: [285, 218], to: [273, 244] },
      { icon: 'storefront-outline', x: 10, y: 448, w: 190, from: [101, 450], to: [102, 366] },
      { icon: 'bar-chart-outline', x: 204, y: 448, w: 176, from: [278, 450], to: [267, 331] },
    ]
  : [
      { icon: 'trophy-outline', x: 14, y: 110, w: 140, from: [91, 154], to: [99, 176] },
      { icon: 'scan-outline', x: 194, y: 166, w: 184, from: [271, 210], to: [269, 239] },
      { icon: 'storefront-outline', x: 14, y: 442, w: 184, from: [97, 444], to: [99, 399] },
      { icon: 'gift-outline', x: 192, y: 442, w: 184, from: [256, 444], to: [222, 325] },
    ];
const CALLOUTS: Callout[] = GEOM.map((g, i) => {
  const [title, sub] = COPY.callouts[i].split('|');
  return { ...g, title, sub };
});

/** Plays once per app launch (not again after logging out back to this screen). */
let introPlayed = false;

/** Fixed-size text for the scaled phone preview (system font scaling would break its layout). */
const MT = (p: TextProps) => <Text allowFontScaling={false} {...p} />;

export default function WelcomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const bottomSafe = useBottomSafeHeight();
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const [skip] = useState(() => reduceMotion || introPlayed);
  const [ready, setReady] = useState(skip);

  // Signed in? → home after the splash; otherwise → onboarding. Checked while the splash plays.
  const [session, setSession] = useState<{ home: ReturnType<typeof homeFor> } | null | undefined>(undefined);
  useEffect(() => {
    let mounted = true;
    (async () => {
      const [token, user] = await Promise.all([getAuthToken(), getStoredUser()]);
      let next: { home: ReturnType<typeof homeFor> } | null = null;
      if (token && user) {
        if (roleAllowedHere(user.role)) {
          if (!IS_VENDOR_APP) prefetchHome();
          next = { home: homeFor(user.role) };
        } else await clearSession();
      }
      if (mounted) setSession(next);
    })().catch(() => mounted && setSession(null));
    return () => {
      mounted = false;
    };
  }, []);

  // Light status-bar icons over the dark splash, dark ones over the cream onboarding.
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle(skip ? 'dark' : 'light');
      return () => setStatusBarStyle('dark');
    }, [skip]),
  );

  // Stage scale: fit the width, and leave ~250 dp for the headline and buttons.
  const k = Math.min(width / STAGE.w, Math.max(0.6, (height - insets.top - bottomSafe - 250) / STAGE.h));
  const stageLeft = (width - STAGE.w * k) / 2;
  const stageTop = insets.top + 4;
  // Logo flight: from the screen centre (native splash spot) to the phone-header slot.
  const dx = stageLeft + SLOT.cx * k - width / 2;
  const dy = stageTop + SLOT.cy * k - height / 2;
  const endScale = (SLOT.size * k) / SPLASH_LOGO_DP;

  const splashO = useSharedValue(skip ? 0 : 1); // dark splash layer
  const glowIn = useSharedValue(skip ? 1 : 0); // splash radial gradient (starts flat, like the native splash)
  const halo = useSharedValue(0); // 0..1 pulse
  const haloOut = useSharedValue(skip ? 1 : 0); // 0 visible → 1 expanded + gone
  const fly = useSharedValue(skip ? 1 : 0); // logo flight
  const landed = useSharedValue(skip ? 1 : 0); // logo handed over to the header slot
  const phone = useSharedValue(skip ? 1 : 0);
  const copy = useSharedValue(skip ? 1 : 0);
  const [calloutsOn, setCalloutsOn] = useState(skip);

  // Phase 1 starts on the first laid-out frame (native splash hides at the same moment, so no flash).
  const [startedAt, setStartedAt] = useState(0);
  const onFirstLayout = () => {
    if (startedAt) return;
    setStartedAt(Date.now());
    SplashScreen.hideAsync().catch(() => {});
    if (skip) return;
    glowIn.set(withTiming(1, { duration: 400, easing: Easing.out(Easing.quad) }));
    halo.set(withRepeat(withSequence(withTiming(1, { duration: 1100 }), withTiming(0, { duration: 1100 })), -1));
  };

  // Once the splash is up and the session is known: signed in → home (after a full splash beat),
  // signed out → play the rest of the intro (phases 2 and 3) on the same timeline.
  useEffect(() => {
    if (!startedAt || session === undefined) return;
    const elapsed = Date.now() - startedAt;
    if (session) {
      introPlayed = true; // after a later sign-out, land on the onboarding without replaying the splash
      const t = setTimeout(() => router.replace(session.home), skip ? 0 : Math.max(0, T.morph - elapsed));
      return () => clearTimeout(t);
    }
    prefetchHome();
    if (skip) return;
    introPlayed = true;
    const d = (ms: number) => Math.max(0, ms - elapsed);
    const at = (ms: number, v: SharedValue<number>, dur: number, ease: EasingFunction | EasingFunctionFactory = HERO_EASE) =>
      v.set(withDelay(d(ms), withTiming(1, { duration: dur, easing: ease })));
    // 2. Hero morph
    at(T.morph, haloOut, 500, Easing.out(Easing.quad));
    splashO.set(withDelay(d(T.morph), withTiming(0, { duration: 700 })));
    at(T.morph, phone, T.morphMs);
    at(T.morph, fly, T.morphMs);
    at(T.land, landed, 120, Easing.linear);
    const t1 = setTimeout(() => setStatusBarStyle('dark'), d(T.morph + 300));
    // 3. Onboarding
    const t2 = setTimeout(() => setCalloutsOn(true), d(T.callouts));
    copy.set(
      withDelay(
        d(T.copy),
        withTiming(1, { duration: 650, easing: HERO_EASE }, done => {
          if (done) scheduleOnRN(setReady, true);
        }),
      ),
    );
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startedAt, session]);

  const splashStyle = useAnimatedStyle(() => ({ opacity: splashO.get() }));
  const glowStyle = useAnimatedStyle(() => ({ opacity: glowIn.get() }));
  const haloStyle = useAnimatedStyle(() => ({
    opacity: (0.78 + 0.22 * halo.get()) * glowIn.get() * (1 - haloOut.get()),
    transform: [{ scale: (0.95 + 0.17 * halo.get()) * (1 + 0.35 * haloOut.get()) }],
  }));
  const heroStyle = useAnimatedStyle(() => ({
    opacity: 1 - landed.get(),
    transform: [
      { translateX: dx * fly.get() },
      { translateY: dy * fly.get() },
      { scale: 1 + (endScale - 1) * fly.get() },
    ],
  }));
  const slotStyle = useAnimatedStyle(() => ({ opacity: landed.get() }));
  const phoneStyle = useAnimatedStyle(() => ({
    opacity: phone.get(),
    transform: [{ translateY: 24 * (1 - phone.get()) }, { scale: 0.97 + 0.03 * phone.get() }],
  }));
  const copyStyle = useAnimatedStyle(() => ({
    opacity: copy.get(),
    transform: [{ translateY: 20 * (1 - copy.get()) }],
  }));

  return (
    <View style={st.root} onLayout={onFirstLayout} pointerEvents={ready ? 'auto' : 'none'}>
      <LinearGradient colors={['#FFF7F0', '#FFFFFF', '#FFFFFF']} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />

      {/* ── Stage: phone preview + callouts ── */}
      <View style={{ position: 'absolute', left: stageLeft, top: stageTop, width: STAGE.w * k, height: STAGE.h * k }}>
        <View style={[st.stage, { transform: [{ scale: k }] }]}>
          <Svg style={st.ambient} width={340} height={340}>
            <Defs>
              <RadialGradient id="amb" cx="50%" cy="50%" r="50%">
                <Stop offset="0" stopColor="#FF914D" stopOpacity={0.14} />
                <Stop offset="1" stopColor="#FFF7F0" stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Circle cx={170} cy={170} r={170} fill="url(#amb)" />
          </Svg>
          <Animated.View style={[st.phone, phoneStyle]}>
            {IS_VENDOR_APP ? <VendorPreview slotStyle={slotStyle} /> : <PhonePreview slotStyle={slotStyle} />}
          </Animated.View>
          {CALLOUTS.map((c, i) => (
            <CalloutCard key={c.title} c={c} on={calloutsOn} delay={i * T.stagger} skip={skip} />
          ))}
        </View>
      </View>

      {/* ── Bottom copy + actions ── */}
      <Animated.View style={[st.bottom, { paddingBottom: bottomSafe + 20 }, copyStyle]}>
        <Text style={st.headline} accessibilityRole="header">
          {COPY.headline}
        </Text>
        <Text style={st.subtitle}>{COPY.sub}</Text>
        <Pressable
          onPress={() => router.push(GET_STARTED)}
          accessibilityRole="button"
          style={({ pressed }) => [st.cta, pressed && { transform: [{ scale: 0.97 }] }]}>
          <Text style={st.ctaText}>Get Started</Text>
        </Pressable>
        <Pressable onPress={() => router.push('/login')} accessibilityRole="button" hitSlop={10} style={st.signInRow}>
          <Text style={st.signInText}>
            Already have an account? <Text style={st.signInLink}>Sign In</Text>
          </Text>
        </Pressable>
      </Animated.View>

      {/* ── Splash layer (on top until it dissolves) ── */}
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: SPLASH_BG }, splashStyle]} pointerEvents="none">
        <Animated.View style={[StyleSheet.absoluteFill, glowStyle]}>
          <Svg width={width} height={height}>
            <Defs>
              <RadialGradient
                id="spl"
                cx={width / 2}
                cy={height / 2}
                r={Math.max(width, height) * 0.6}
                gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor="#3D1A08" />
                <Stop offset="0.48" stopColor="#240E04" />
                <Stop offset="1" stopColor="#120804" />
              </RadialGradient>
            </Defs>
            <Rect width={width} height={height} fill="url(#spl)" />
          </Svg>
        </Animated.View>
      </Animated.View>
      <Animated.View
        pointerEvents="none"
        style={[st.halo, { left: width / 2 - 148, top: height / 2 - 148 }, haloStyle]}>
        <Svg width={296} height={296}>
          <Defs>
            <RadialGradient id="halo" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#FF6600" stopOpacity={0.45} />
              <Stop offset="0.65" stopColor="#FF5A00" stopOpacity={0.16} />
              <Stop offset="1" stopColor="#FF5A00" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={148} cy={148} r={148} fill="url(#halo)" />
        </Svg>
      </Animated.View>

      {/* ── Flying logo (shared element) ── */}
      <Animated.View
        pointerEvents="none"
        style={[st.hero, { left: width / 2 - SPLASH_LOGO_DP / 2, top: height / 2 - SPLASH_LOGO_DP / 2 }, heroStyle]}>
        <View style={st.heroClip}>
          <Image source={LOGO} style={{ width: '88%', height: '88%', marginTop: '4%' }} contentFit="contain" />
        </View>
        <View style={st.heroRing} />
      </Animated.View>
    </View>
  );
}

/* ───────────── Callout card + connector line ───────────── */

function CalloutCard({ c, on, delay, skip }: { c: Callout; on: boolean; delay: number; skip: boolean }) {
  const v = useSharedValue(skip ? 1 : 0);
  useEffect(() => {
    if (on && !skip) v.set(withDelay(delay, withTiming(1, { duration: 550, easing: SPRING_EASE })));
  }, [on, skip, delay, v]);
  const lineStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, v.get()) * 0.9 }));
  const cardStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, v.get() * 1.4),
    transform: [{ translateY: 8 * (1 - v.get()) }, { scale: 0.82 + 0.18 * v.get() }],
  }));
  return (
    <>
      <Animated.View style={[StyleSheet.absoluteFill, lineStyle]} pointerEvents="none">
        <Svg width={STAGE.w} height={STAGE.h}>
          <Line
            x1={c.from[0]}
            y1={c.from[1]}
            x2={c.to[0]}
            y2={c.to[1]}
            stroke="#B8B2AC"
            strokeWidth={1.35}
            strokeLinecap="round"
          />
          <Circle cx={c.to[0]} cy={c.to[1]} r={3.5} fill="#FFFFFF" stroke="#9A938C" strokeWidth={2} />
        </Svg>
      </Animated.View>
      <Animated.View style={[st.callout, { left: c.x, top: c.y, width: c.w }, cardStyle]}>
        <View style={st.calloutIcon}>
          <Ionicons name={c.icon} size={15} color={C.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <MT style={st.calloutTitle} numberOfLines={1}>
            {c.title}
          </MT>
          <MT style={st.calloutSub} numberOfLines={1}>
            {c.sub}
          </MT>
        </View>
      </Animated.View>
    </>
  );
}

/* ───────────── Phone preview (cropped below the shop card) ───────────── */

function Tile({ icon, label, bg, fg }: { icon: IconName; label: string; bg: string; fg: string }) {
  return (
    <View style={pv.tile}>
      <View style={[pv.tileIcon, { backgroundColor: bg }]}>
        <Ionicons name={icon} size={14} color={fg} />
      </View>
      <MT style={pv.tileLabel}>{label}</MT>
    </View>
  );
}

function RoundBtn({ children }: { children: ReactNode }) {
  return <View style={pv.roundBtn}>{children}</View>;
}

function PhonePreview({ slotStyle }: { slotStyle: object }) {
  return (
    <View style={{ flex: 1 }} accessible accessibilityLabel="Preview of the ConnectGuru home screen">
      <View style={pv.frame}>
        <View style={pv.screen}>
          <View style={pv.status}>
            <MT style={pv.statusText}>9:41</MT>
            <View style={pv.island} />
            <View style={pv.statusBattery} />
          </View>

          <View style={pv.header}>
            <View style={pv.brand}>
              <Animated.View style={[pv.slot, slotStyle]}>
                <Image source={LOGO} style={{ width: '90%', height: '90%' }} contentFit="contain" />
              </Animated.View>
              <MT style={pv.brandName}>
                Connect<MT style={{ color: C.primaryDark }}>Guru</MT>
              </MT>
            </View>
            <View style={{ flexDirection: 'row', gap: 5 }}>
              <RoundBtn>
                <Ionicons name="search-outline" size={11} color={C.fg} />
              </RoundBtn>
              <RoundBtn>
                <Ionicons name="notifications-outline" size={11} color={C.fg} />
              </RoundBtn>
            </View>
          </View>

          <View style={pv.body}>
            <View style={pv.greeting}>
              <View>
                <MT style={pv.greetSub}>Welcome to</MT>
                <MT style={pv.greetTitle}>ConnectGuru</MT>
              </View>
              <View style={pv.pill}>
                <Ionicons name="location-outline" size={9} color={C.primary} />
                <MT style={pv.pillText}>Near you</MT>
              </View>
            </View>

            <View style={pv.points}>
              <Svg style={StyleSheet.absoluteFill}>
                <Defs>
                  <RadialGradient id="pc" cx="88%" cy="0%" r="45%">
                    <Stop offset="0" stopColor="#A84810" stopOpacity={0.45} />
                    <Stop offset="1" stopColor="#A84810" stopOpacity={0} />
                  </RadialGradient>
                </Defs>
                <Rect width="100%" height="100%" fill="url(#pc)" />
              </Svg>
              <View style={pv.pointsTop}>
                <View>
                  <MT style={pv.pointsLabel}>Your points</MT>
                  <View style={pv.valueRow}>
                    <MT style={pv.pointsNum}>360</MT>
                    <MT style={pv.pointsUnit}>pts</MT>
                  </View>
                </View>
                <View style={pv.trophy}>
                  <Ionicons name="trophy-outline" size={14} color={C.primary} />
                </View>
              </View>
              <View style={pv.track}>
                <View style={pv.fill} />
              </View>
              <MT style={pv.caption}>Scan after paying to earn more</MT>
              <View style={pv.scanBtn}>
                <Ionicons name="scan-outline" size={11} color={C.onPrimary} />
                <MT style={pv.scanText}>Scan & earn points</MT>
              </View>
            </View>

            <View style={pv.tiles}>
              <Tile icon="scan-outline" label="Scan" bg={C.primarySoft} fg={C.primary} />
              <Tile icon="wallet-outline" label="Wallet" bg="#F1F2F4" fg={C.fg} />
              <Tile icon="gift-outline" label="Rewards" bg="#F1F2F4" fg={C.fg} />
              <Tile icon="grid-outline" label="Browse" bg={C.successSoft} fg={C.success} />
            </View>

            <View style={pv.section}>
              <MT style={pv.sectionTitle}>Shops near you</MT>
              <MT style={pv.sectionLink}>See all</MT>
            </View>

            <View style={pv.shop}>
              <View style={pv.shopLeft}>
                <View style={pv.shopAvatar}>
                  <Ionicons name="storefront-outline" size={15} color="#8C5A1E" />
                </View>
                <View>
                  <MT style={pv.shopName}>Local shops</MT>
                  <MT style={pv.shopCat}>Bakeries, cafés & more</MT>
                </View>
              </View>
              <View style={pv.call}>
                <Ionicons name="call-outline" size={12} color={C.primary} />
              </View>
            </View>
          </View>
        </View>
      </View>
      <LinearGradient
        colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.85)', '#FFFFFF']}
        locations={[0, 0.55, 0.95]}
        style={pv.fade}
        pointerEvents="none"
      />
    </View>
  );
}

/* ───────────── Vendor (partner) phone preview — cropped below the business profile card ───────────── */

function VendorAction({ icon, label, bg, fg }: { icon: IconName; label: string; bg: string; fg: string }) {
  return (
    <View style={vp.action}>
      <View style={[vp.actionIcon, { backgroundColor: bg }]}>
        <Ionicons name={icon} size={13} color={fg} />
      </View>
      <MT style={vp.actionLabel} numberOfLines={1}>
        {label}
      </MT>
    </View>
  );
}

function VendorPreview({ slotStyle }: { slotStyle: object }) {
  return (
    <View style={{ flex: 1 }} accessible accessibilityLabel="Preview of the Connect Guru Vendor dashboard">
      <View style={pv.frame}>
        <View style={[pv.screen, { backgroundColor: '#F6F7F9' }]}>
          <View style={pv.status}>
            <MT style={pv.statusText}>9:41</MT>
            <View style={pv.island} />
            <View style={pv.statusBattery} />
          </View>

          <View style={pv.header}>
            <View style={pv.brand}>
              <Animated.View style={[pv.slot, slotStyle]}>
                <Image source={LOGO} style={{ width: '90%', height: '90%' }} contentFit="contain" />
              </Animated.View>
              <MT style={pv.brandName}>
                Connect<MT style={{ color: C.primaryDark }}>Guru</MT>
              </MT>
            </View>
            <RoundBtn>
              <Ionicons name="notifications-outline" size={11} color={C.fg} />
            </RoundBtn>
          </View>

          <View style={vp.body}>
            <View style={vp.card}>
              <Svg style={StyleSheet.absoluteFill}>
                <Defs>
                  <RadialGradient id="vc" cx="90%" cy="0%" r="45%">
                    <Stop offset="0" stopColor="#A84810" stopOpacity={0.48} />
                    <Stop offset="1" stopColor="#A84810" stopOpacity={0} />
                  </RadialGradient>
                </Defs>
                <Rect width="100%" height="100%" fill="url(#vc)" />
              </Svg>
              <View style={vp.top}>
                <View style={vp.id}>
                  <View style={vp.avatar}>
                    <MT style={vp.avatarText}>YS</MT>
                  </View>
                  <View>
                    <MT style={vp.name}>Your Shop</MT>
                    <MT style={vp.sub}>Rewards partner · 20 pts per ₹100</MT>
                  </View>
                </View>
                <View style={vp.active}>
                  <View style={vp.activeDot} />
                  <MT style={vp.activeText}>Active</MT>
                </View>
              </View>
              <View style={vp.duesRow}>
                <MT style={vp.muted}>Dues to Connect Guru</MT>
                <MT style={vp.muted}>Limit ₹2,000</MT>
              </View>
              <MT style={vp.amount}>₹238</MT>
              <View style={vp.track}>
                <View style={vp.fill} />
              </View>
              <MT style={vp.metaMuted}>₹1,762.5 left before rewards pause</MT>
              <MT style={vp.metaBold}>Settle in 7 days to stay active · 2 days left</MT>
              <View style={vp.settle}>
                <MT style={vp.settleText}>Settle dues now</MT>
              </View>
            </View>

            <View style={vp.actions}>
              <VendorAction icon="receipt-outline" label="Review bills" bg="#FFF0E6" fg="#C2410C" />
              <VendorAction icon="qr-code-outline" label="My shop QR" bg="#F3F4F6" fg="#18181B" />
              <VendorAction icon="bar-chart-outline" label="Reports" bg="#F3F4F6" fg="#18181B" />
            </View>

            <View style={vp.profile}>
              <View style={vp.profileTop}>
                <View style={vp.profileTitleWrap}>
                  <View style={vp.profileIcon}>
                    <Ionicons name="storefront-outline" size={11} color="#18181B" />
                  </View>
                  <MT style={vp.profileTitle}>Business profile</MT>
                </View>
                <MT style={vp.profileView}>View ›</MT>
              </View>
              <MT style={vp.profileDesc} numberOfLines={2}>
                Post & update your business details, categories, services, address, photos & contact details.
              </MT>
              <View style={vp.profileBtns}>
                <View style={vp.btnPrimary}>
                  <MT style={vp.btnText}>Edit details</MT>
                </View>
                <View style={vp.btnSecondary}>
                  <MT style={vp.btnText}>Register business</MT>
                </View>
              </View>
            </View>
          </View>
        </View>
      </View>
      <LinearGradient
        colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.86)', '#FFFFFF']}
        locations={[0, 0.55, 0.95]}
        style={[pv.fade, { height: 78 }]}
        pointerEvents="none"
      />
    </View>
  );
}

/* Fixed heights keep the vendor callout lines on target (design px at 248 × 462). */
const vp = StyleSheet.create({
  body: { paddingHorizontal: 11, paddingTop: 10, gap: 9 },
  card: { height: 164, borderRadius: 16, backgroundColor: '#0D0D0D', padding: 11, overflow: 'hidden' },
  top: { height: 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  id: { flexDirection: 'row', alignItems: 'center', gap: 7, flexShrink: 1 },
  avatar: { width: 28, height: 28, borderRadius: 8, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 10, fontWeight: '800', color: '#B45309' },
  name: { fontSize: 11, fontWeight: '800', color: '#FFFFFF' },
  sub: { fontSize: 7, color: '#A1A1AA' },
  active: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3.5,
    backgroundColor: 'rgba(34,197,94,0.18)',
    borderRadius: 999,
    paddingVertical: 2.5,
    paddingHorizontal: 6.5,
  },
  activeDot: { width: 4.5, height: 4.5, borderRadius: 3, backgroundColor: '#4ADE80' },
  activeText: { fontSize: 7.5, fontWeight: '800', color: '#4ADE80' },
  duesRow: { height: 10, flexDirection: 'row', justifyContent: 'space-between', marginBottom: 2 },
  muted: { fontSize: 7.5, lineHeight: 10, color: '#A1A1AA' },
  amount: { height: 21, fontSize: 20, lineHeight: 21, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.5, marginBottom: 7 },
  track: { height: 4.5, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.16)', marginBottom: 5, overflow: 'hidden' },
  fill: { width: '14%', height: '100%', borderRadius: 999, backgroundColor: C.primary },
  metaMuted: { height: 9, fontSize: 7, lineHeight: 9, color: '#A1A1AA', marginBottom: 2 },
  metaBold: { height: 10, fontSize: 7.5, lineHeight: 10, fontWeight: '800', color: '#FFFFFF', marginBottom: 9 },
  settle: { height: 24, borderRadius: 999, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' },
  settleText: { fontSize: 9, fontWeight: '800', color: C.onPrimary },
  actions: { height: 57, flexDirection: 'row', gap: 6 },
  action: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 8,
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EFEFF2',
  },
  actionIcon: { width: 26, height: 26, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  actionLabel: { fontSize: 7.5, lineHeight: 10, fontWeight: '800', color: '#1A1A1A' },
  profile: { height: 98, borderRadius: 14, padding: 10, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#EFEFF2' },
  profileTop: { height: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  profileTitleWrap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  profileIcon: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#F3F4F6', alignItems: 'center', justifyContent: 'center' },
  profileTitle: { fontSize: 9.5, fontWeight: '800', color: '#111111' },
  profileView: { fontSize: 8, fontWeight: '800', color: '#C2410C' },
  profileDesc: { height: 20, fontSize: 7.2, lineHeight: 10, color: '#666666', marginBottom: 8 },
  profileBtns: { height: 22, flexDirection: 'row', gap: 6 },
  btnPrimary: { flex: 1, borderRadius: 8, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' },
  btnSecondary: {
    flex: 1,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: { fontSize: 7.8, fontWeight: '800', color: '#111111' },
});

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  stage: { width: STAGE.w, height: STAGE.h, transformOrigin: 'top left' },
  ambient: { position: 'absolute', left: 25, top: 30 },
  phone: { position: 'absolute', left: PHONE.x, top: PHONE.y, width: PHONE.w, height: PHONE.h },

  callout: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingVertical: 8,
    paddingHorizontal: 11,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.97)',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.04)',
    shadowColor: '#000',
    shadowOpacity: 0.09,
    shadowRadius: 13,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  calloutIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#FFF1E6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  calloutTitle: { fontSize: 11, fontWeight: '800', color: '#1A1A1A' },
  calloutSub: { fontSize: 9.5, color: '#6B6B6B', marginTop: 1 },

  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 26, alignItems: 'center' },
  headline: { fontSize: 26, lineHeight: 31, fontWeight: '800', color: '#222222', textAlign: 'center', letterSpacing: -0.6 },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: C.mutedFg,
    textAlign: 'center',
    marginTop: 10,
    marginBottom: 22,
    paddingHorizontal: 8,
  },
  cta: {
    alignSelf: 'stretch',
    height: 54,
    borderRadius: 999,
    backgroundColor: C.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: C.primary,
    shadowOpacity: 0.32,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  ctaText: { fontSize: 16, fontWeight: '800', color: C.onPrimary },
  signInRow: { marginTop: 16, paddingVertical: 4 },
  signInText: { fontSize: 13.5, color: C.mutedFg },
  signInLink: { fontWeight: '800', color: C.primaryDark },

  halo: { position: 'absolute', width: 296, height: 296 },
  hero: {
    position: 'absolute',
    width: SPLASH_LOGO_DP,
    height: SPLASH_LOGO_DP,
    borderRadius: SPLASH_LOGO_DP / 2,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 16 },
    elevation: 12,
  },
  heroClip: {
    flex: 1,
    borderRadius: SPLASH_LOGO_DP / 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroRing: {
    position: 'absolute',
    left: 6,
    top: 6,
    right: 6,
    bottom: 6,
    borderRadius: SPLASH_LOGO_DP / 2,
    borderWidth: 1.5,
    borderColor: 'rgba(255,102,0,0.2)',
  },
});

/* Phone preview styles (design px at 248 × 454; fixed heights keep the callout lines on target). */
const pv = StyleSheet.create({
  frame: {
    flex: 1,
    backgroundColor: '#141416',
    borderTopLeftRadius: 38,
    borderTopRightRadius: 38,
    paddingTop: 8,
    paddingHorizontal: 8,
    overflow: 'hidden',
  },
  screen: { flex: 1, backgroundColor: '#F8F9FA', borderTopLeftRadius: 31, borderTopRightRadius: 31, overflow: 'hidden' },
  status: {
    height: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    backgroundColor: '#FFFFFF',
  },
  statusText: { fontSize: 9.5, fontWeight: '800', color: '#111111' },
  island: { position: 'absolute', left: 85, top: 6, width: 62, height: 18, borderRadius: 12, backgroundColor: '#0B0B0D' },
  statusBattery: { width: 16, height: 8, borderRadius: 2.5, borderWidth: 1.3, borderColor: '#111111' },
  header: {
    height: 41,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F2',
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  slot: {
    width: SLOT.size,
    height: SLOT.size,
    borderRadius: SLOT.size / 2,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  brandName: { fontSize: 12.5, fontWeight: '800', color: '#111111', letterSpacing: -0.2 },
  roundBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#EAEAEA',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { paddingHorizontal: 12, paddingTop: 10, gap: 10 },
  greeting: { height: 27, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  greetSub: { fontSize: 8.5, color: '#777777' },
  greetTitle: { fontSize: 13.5, fontWeight: '800', color: '#111111', letterSpacing: -0.2 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    borderWidth: 1,
    borderColor: '#ECECEC',
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingVertical: 3.5,
    paddingHorizontal: 7,
  },
  pillText: { fontSize: 8, fontWeight: '600', color: '#222222' },
  points: { height: 125, borderRadius: 16, backgroundColor: '#0D0D0D', padding: 12, overflow: 'hidden' },
  pointsTop: { height: 36, flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  pointsLabel: { fontSize: 8.5, color: '#9A9A9A', height: 12 },
  valueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4, height: 22 },
  pointsNum: { fontSize: 22, lineHeight: 22, fontWeight: '800', color: '#FFFFFF' },
  pointsUnit: { fontSize: 10, fontWeight: '800', color: C.primary },
  trophy: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: 'rgba(255,255,255,0.09)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  track: { height: 4.5, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.16)', marginBottom: 5, overflow: 'hidden' },
  fill: { width: '36%', height: '100%', borderRadius: 999, backgroundColor: C.primary },
  caption: { height: 10, fontSize: 8, lineHeight: 10, color: '#D1D1D6', marginBottom: 10 },
  scanBtn: {
    height: 27,
    borderRadius: 999,
    backgroundColor: C.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  scanText: { fontSize: 9.5, fontWeight: '800', color: C.onPrimary },
  tiles: { height: 48, flexDirection: 'row', gap: 6 },
  tile: { flex: 1, alignItems: 'center', gap: 4 },
  tileIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  tileLabel: { fontSize: 8, fontWeight: '600', color: '#2C2C2E' },
  section: { height: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { fontSize: 11, fontWeight: '800', color: '#111111' },
  sectionLink: { fontSize: 8.5, fontWeight: '800', color: C.primaryDark },
  shop: {
    height: 52,
    borderRadius: 14,
    padding: 9,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#F0F0F2',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  shopLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  shopAvatar: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#F6EFE2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shopName: { fontSize: 10, fontWeight: '800', color: '#111111' },
  shopCat: { fontSize: 8, color: '#777777', marginTop: 1 },
  call: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#FFF2E8', alignItems: 'center', justifyContent: 'center' },
  fade: { position: 'absolute', left: -14, right: -14, bottom: -2, height: 76 },
});
