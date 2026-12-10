/**
 * Welcome screen — first screen of both apps. "Log in" → OTP sign-in; "Create an account and
 * get started" → sign-up (customer: /register-otp, vendor: /register).
 * Everything sits above the system navigation bar (useBottomSafeHeight).
 */
import Ionicons from '@/components/Icon';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { FadeInItem } from '@/components/FadeInItem';

import { useBottomSafeHeight } from '@/hooks/useBottomSafeHeight';
import { clearSession, getAuthToken, prefetchHome } from '@/lib/axios';
import { homeFor, IS_VENDOR_APP, roleAllowedHere } from '@/lib/app-variant';
import { getStoredUser } from '@/lib/session';

import { C } from '@/lib/brand';
import { F } from '@/lib/fonts';

type IconName = keyof typeof Ionicons.glyphMap;

const SIGN_UP = IS_VENDOR_APP ? ('/register' as const) : ('/register-otp' as const);

const STEPS: { icon: IconName; dark?: boolean; title: string; text: string }[] = IS_VENDOR_APP
  ? [
      { icon: 'qr-code-outline', title: 'Put your QR on the counter', text: 'Customers scan it after paying' },
      { icon: 'receipt-outline', dark: true, title: 'Check customer bills', text: 'Approve, correct or roll back' },
      { icon: 'wallet-outline', title: 'Settle dues, stay active', text: 'Pay in the app, keep rewards on' },
    ]
  : [
      { icon: 'storefront-outline', title: 'Find trusted local shops', text: 'Bakeries, cafés, electricians…' },
      { icon: 'scan-outline', dark: true, title: "Pay, then scan the shop's QR", text: 'Points land in your wallet' },
      { icon: 'gift-outline', title: 'Redeem rewards', text: 'Vouchers, treats and more' },
    ];

/** Floating category chips; x/y are fractions of the hero box, `right` anchors from the right edge. */
const CHIPS: {
  label: string;
  icon: IconName;
  x: number;
  y: number;
  right?: boolean;
  /** Intro fade-in delay (ms). */
  delay: number;
}[] = [
  { label: 'Bakery', icon: 'pizza-outline', x: 0.045, y: 0.355, delay: 1900 },
  {
    label: 'Kirana',
    icon: 'bag-handle-outline',
    x: 0.06,
    y: 0.33,
    right: true,
    delay: 2000,
  },
  { label: 'Electricians', icon: 'flash-outline', x: 0.035, y: 0.56, delay: 2100 },
  { label: 'Café', icon: 'cafe-outline', x: 0.07, y: 0.585, right: true, delay: 2200 },
];

/* ── Intro animation timeline (ms from mount) — tweak here ─────────────────────────── */
const T = {
  glowPeakMs: 600, //      2. glow flares 0 → 600 …
  glowSettleMs: 1400, //      … then settles 600 → 2000
  bgDelay: 150, //          background starts pure black like the native splash …
  bgMs: 1100, //            … and the warm gradient fades in 150 → 1250
  settleDelay: 900, //     3. hero (big, centred logo, full-screen header) holds until 900 …
  settleMs: 1100, //       4. … then shrinks into place 900 → 2000
  badge: 1800, //          5. content fade-in delays
  welcome: 1900,
  title: 2000,
  tagline: 2100,
  card: 2300,
  button: 2500,
  unlockTaps: 2500, //     taps are blocked until this point
};
const SETTLE_EASE = Easing.bezier(0.7, 0, 0.2, 1);
const HERO_RADIUS = 30; // final bottom corner radius of the dark header
/** Native splash logo size in dp — must equal "imageWidth" of expo-splash-screen in app.json, so the
 *  intro starts from exactly the circle the splash shows. */
const SPLASH_LOGO_DP = 176; // fits inside Android 12+'s 192 dp splash icon area, so the circle isn't clipped

/** Plays once per app launch (not again after logging out back to this screen). */
let introPlayed = false;

/** Soft orange glow (radial gradient works on both Android and iOS). */
function Glow({ size }: { size: number }) {
  return (
    <Svg width={size} height={size}>
      <Defs>
        <RadialGradient id="guruGlow" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={C.primary} stopOpacity={1} />
          <Stop offset="0.5" stopColor={C.primary} stopOpacity={0.55} />
          <Stop offset="1" stopColor={C.primary} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={size / 2} cy={size / 2} r={size / 2} fill="url(#guruGlow)" />
    </Svg>
  );
}

export default function WelcomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const bottomSafe = useBottomSafeHeight();
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  // Skip straight to the final state for reduced motion, or if the intro already played.
  const [skip] = useState(() => reduceMotion || introPlayed);
  const [ready, setReady] = useState(skip);

  useEffect(() => {
    let mounted = true;

    const restoreSession = async () => {
      const [token, user] = await Promise.all([getAuthToken(), getStoredUser()]);
      if (!mounted || !token || !user) return;

      if (!roleAllowedHere(user.role)) {
        await clearSession();
        return;
      }

      if (!IS_VENDOR_APP) prefetchHome();
      router.replace(homeFor(user.role));
    };

    restoreSession();
    return () => {
      mounted = false;
    };
  }, [router]);

  // Light status-bar icons over the dark hero; back to dark for the next (light) screens.
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle('light');
      return () => setStatusBarStyle('dark');
    }, []),
  );

  const heroH = Math.round(Math.min(Math.max(height * 0.385, 290), width * 0.95)) + insets.top * 0.4;
  const mascot = Math.round(Math.min(width * 0.37, heroH * 0.44));
  const mascotCy = heroH * 0.765;
  const glowSize = Math.round(mascot * 1.4);
  // Hero state: logo centre sits at the vertical centre of the screen.
  const heroOffsetY = height / 2 - mascotCy;
  // Hero state: the logo is exactly as big as the native splash logo.
  const heroScale = SPLASH_LOGO_DP / mascot;

  // The native splash already shows the circle logo, so the intro starts with it fully visible.
  const pop = useSharedValue(1);
  const glowO = useSharedValue(skip ? 0.25 : 0);
  const glowS = useSharedValue(skip ? 1.05 : 0.8);
  const settle = useSharedValue(skip ? 1 : 0); //    0 = hero state, 1 = final layout
  const gate = useSharedValue(0);
  const bg = useSharedValue(skip ? 1 : 0); // 0 = flat black (matches the native splash), 1 = warm gradient

  // Start on the first laid-out frame and hide the native splash at the same moment (no flash).
  const [started, setStarted] = useState(false);
  const onFirstLayout = () => {
    if (started) return;
    setStarted(true);
    SplashScreen.hideAsync().catch(() => {});
    prefetchHome(); // home lists load while the intro plays
    if (skip) return;
    introPlayed = true;
    const glowEase = Easing.out(Easing.quad);
    glowO.set(
      withSequence(
        withTiming(0.9, { duration: T.glowPeakMs, easing: glowEase }),
        withTiming(0.25, { duration: T.glowSettleMs, easing: glowEase }),
      ),
    );
    glowS.set(
      withSequence(
        withTiming(1.35, { duration: T.glowPeakMs, easing: glowEase }),
        withTiming(1.05, { duration: T.glowSettleMs, easing: glowEase }),
      ),
    );
    bg.set(withDelay(T.bgDelay, withTiming(1, { duration: T.bgMs, easing: Easing.inOut(Easing.quad) })));
    settle.set(withDelay(T.settleDelay, withTiming(1, { duration: T.settleMs, easing: SETTLE_EASE })));
    gate.set(
      withDelay(
        T.unlockTaps,
        withTiming(1, { duration: 1 }, finished => {
          if (finished) scheduleOnRN(setReady, true);
        }),
      ),
    );
  };

  // Dark header: full screen, square corners → final height, rounded corners.
  const heroStyle = useAnimatedStyle(() => ({
    height: height + (heroH - height) * settle.get(),
    borderBottomLeftRadius: HERO_RADIUS * settle.get(),
    borderBottomRightRadius: HERO_RADIUS * settle.get(),
  }));
  // Logo + glow group: big and centred → its final spot.
  const logoGroupStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: heroOffsetY * (1 - settle.get()) },
      { scale: heroScale + (1 - heroScale) * settle.get() },
    ],
  }));
  const logoPopStyle = useAnimatedStyle(() => ({
    opacity: Math.min(pop.get(), 1),
    transform: [{ scale: 0.6 + 0.4 * pop.get() }],
  }));
  const bgStyle = useAnimatedStyle(() => ({ opacity: bg.get() }));
  const glowStyle = useAnimatedStyle(() => ({
    opacity: glowO.get(),
    transform: [{ scale: glowS.get() }],
  }));

  return (
    <View style={st.root} onLayout={onFirstLayout} pointerEvents={ready ? 'auto' : 'none'}>
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          // Keeps both buttons above the phone's back/home/recent buttons.
          paddingBottom: bottomSafe + 28,
        }}
        scrollEnabled={ready}
        showsVerticalScrollIndicator={false}
        bounces={false}>
        {/* ── Hero ── */}
        <Animated.View style={[st.hero, heroStyle]}>
          <Animated.View style={[StyleSheet.absoluteFill, bgStyle]} pointerEvents="none">
            <LinearGradient
              colors={['#000000', '#000000', '#5A2200']}
              start={{ x: 0.1, y: 0 }}
              end={{ x: 0.6, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            {/* warm glow, top-right */}
            <LinearGradient
              colors={['rgba(150,56,40,0.62)', 'rgba(150,56,40,0.18)', 'rgba(150,56,40,0)']}
              locations={[0, 0.45, 0.8]}
              start={{ x: 1, y: 0 }}
              end={{ x: 0.15, y: 0.9 }}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
          {/* concentric rings around the mascot */}
          {[1.75, 2.75].map(k => {
            const d = mascot * k;
            return (
              <FadeInItem
                key={k}
                delay={T.badge}
                skip={skip}
                pointerEvents="none"
                style={[
                  st.ring,
                  {
                    width: d,
                    height: d,
                    borderRadius: d / 2,
                    left: width / 2 - d / 2,
                    top: mascotCy - d / 2,
                  },
                ]}
              />
            );
          })}

          <FadeInItem delay={T.badge} skip={skip} style={[st.badge, { marginTop: insets.top + 12 }]}>
            <Ionicons name="sparkles-outline" size={13} color={C.primary} />
            <Text style={st.badgeText}>YOUR LOCAL NETWORK</Text>
          </FadeInItem>

          {CHIPS.map(c => (
            <FadeInItem
              key={c.label}
              delay={c.delay}
              skip={skip}
              style={[st.chip, { top: heroH * c.y - 18 }, c.right ? { right: width * c.x } : { left: width * c.x }]}>
              <View style={st.chipIcon}>
                <Ionicons name={c.icon} size={14} color="#000000" />
              </View>
              <Text style={st.chipText}>{c.label}</Text>
            </FadeInItem>
          ))}

          {/* Logo + glow: on top of everything while it moves */}
          <Animated.View
            pointerEvents="none"
            style={[
              st.logoGroup,
              { width: glowSize, height: glowSize, left: width / 2 - glowSize / 2, top: mascotCy - glowSize / 2 },
              logoGroupStyle,
            ]}>
            <Animated.View style={[StyleSheet.absoluteFill, glowStyle]}>
              <Glow size={glowSize} />
            </Animated.View>
            <Animated.View
              style={[
                st.mascotCircle,
                {
                  width: mascot,
                  height: mascot,
                  borderRadius: mascot / 2,
                },
                logoPopStyle,
              ]}>
              {/* inner clip keeps the logo's white square inside the circle (outer view keeps the shadow) */}
              <View
                style={[
                  StyleSheet.absoluteFill,
                  {
                    borderRadius: mascot / 2,
                    overflow: 'hidden',
                    alignItems: 'center',
                    justifyContent: 'center',
                  },
                ]}>
                <Image
                  source={require('@/assets/logo/logo.webp')}
                  style={{
                    width: mascot * 0.9,
                    height: mascot * 0.9,
                    marginTop: mascot * 0.04,
                  }}
                  contentFit="contain"
                  accessibilityLabel="ConnectGuru mascot"
                />
              </View>
              <View
                pointerEvents="none"
                style={[
                  st.mascotRing,
                  {
                    width: mascot - 14,
                    height: mascot - 14,
                    borderRadius: (mascot - 14) / 2,
                  },
                ]}
              />
            </Animated.View>
          </Animated.View>
        </Animated.View>

        {/* ── Body ── */}
        <View style={st.body}>
          <FadeInItem delay={T.welcome} skip={skip}>
            <Text style={st.welcome}>WELCOME TO</Text>
          </FadeInItem>
          <FadeInItem delay={T.title} skip={skip}>
            <Text style={st.title} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
              Connect <Text style={{ color: C.primaryDark }}>Guru</Text>
              {IS_VENDOR_APP ? <Text style={{ color: C.fg, fontFamily: F.extraBold }}> Vendor</Text> : null}
            </Text>
          </FadeInItem>
          <FadeInItem delay={T.tagline} skip={skip}>
            <Text style={st.tagline} numberOfLines={1} adjustsFontSizeToFit>
              {IS_VENDOR_APP ? 'Reward your customers. Win repeat visits.' : 'Local shops. Trusted services. Rewarding connections.'}
            </Text>
          </FadeInItem>

          <FadeInItem delay={T.card} skip={skip} style={st.card}>
            {STEPS.map((s, i) => (
              <View key={s.title} style={[st.step, i > 0 && st.stepBorder]}>
                <View style={[st.stepIcon, s.dark && { backgroundColor: C.navy }]}>
                  <Ionicons name={s.icon} size={19} color={s.dark ? '#FFFFFF' : C.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={st.stepTitle} numberOfLines={1}>
                    {s.title}
                  </Text>
                  <Text style={st.stepText} numberOfLines={1}>
                    {s.text}
                  </Text>
                </View>
                <Text style={st.stepNo}>{String(i + 1).padStart(2, '0')}</Text>
              </View>
            ))}
          </FadeInItem>

          <View style={{ flex: 1, minHeight: 16 }} />

          <FadeInItem delay={T.button} skip={skip}>
            <Pressable
              onPress={() => router.push('/login')}
              accessibilityRole="button"
              style={({ pressed }) => [st.ctaShadow, pressed && { opacity: 0.88, transform: [{ scale: 0.99 }] }]}>
              <View style={st.cta}>
                <Text style={st.ctaText}>Log in</Text>
                <Ionicons name="arrow-forward" size={20} color="#FFFFFF" />
              </View>
            </Pressable>

            <Pressable onPress={() => router.push(SIGN_UP)} hitSlop={10} accessibilityRole="button" style={st.loginRow}>
              <Text style={st.loginText}>
                New here? <Text style={st.loginLink}>Create an account and get started</Text>
              </Text>
            </Pressable>
          </FadeInItem>
        </View>
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  hero: {
    overflow: 'hidden',
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    alignItems: 'center',
    backgroundColor: '#151A2E',
  },
  ring: {
    position: 'absolute',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  badgeText: {
    fontFamily: F.extraBold,
    fontSize: 11,
    letterSpacing: 2,
    color: '#FFFFFF',
  },
  chip: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 5,
    paddingRight: 13,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  chipIcon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: C.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: { fontFamily: F.bold, fontSize: 13, color: '#FFFFFF' },
  logoGroup: {
    position: 'absolute',
    zIndex: 10,
    elevation: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mascotCircle: {
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 10,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
  },
  mascotRing: {
    position: 'absolute',
    borderWidth: 1.2,
    borderColor: 'rgba(232,78,16,0.25)',
  },
  body: { flex: 1, paddingHorizontal: 24, paddingTop: 18 },
  welcome: {
    fontFamily: F.bold,
    fontSize: 12,
    letterSpacing: 2.6,
    color: '#4B5161',
    textAlign: 'center',
  },
  title: {
    fontFamily: F.display,
    fontSize: 38,
    lineHeight: 46,
    letterSpacing: -1,
    color: C.fg,
    textAlign: 'center',
    marginTop: 4,
  },
  tagline: {
    fontFamily: F.medium,
    fontSize: 13,
    color: C.mutedFg,
    textAlign: 'center',
    marginTop: 6,
  },
  card: {
    marginTop: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#EFEAE4',
    shadowColor: '#3B2A1A',
    shadowOpacity: 0.06,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  step: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  stepBorder: { borderTopWidth: 1, borderTopColor: '#EFEAE4' },
  stepIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: C.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepTitle: {
    fontFamily: F.extraBold,
    fontSize: 15,
    color: C.fg,
    letterSpacing: -0.2,
  },
  stepText: {
    fontFamily: F.medium,
    fontSize: 12.5,
    color: C.mutedFg,
    marginTop: 2,
  },
  stepNo: { fontFamily: F.bold, fontSize: 11.5, color: '#9AA0AA' },
  ctaShadow: {
    borderRadius: 999,
    shadowColor: C.primary,
    shadowOpacity: 0.4,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  cta: {
    height: 58,
    backgroundColor: C.primary,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  ctaText: { fontFamily: F.extraBold, fontSize: 17, color: '#FFFFFF' },
  loginRow: { alignItems: 'center', paddingTop: 14, paddingBottom: 4 },
  loginText: { fontFamily: F.bold, fontSize: 14, color: C.fg },
  loginLink: { fontFamily: F.extraBold, color: C.primaryDark },
});
