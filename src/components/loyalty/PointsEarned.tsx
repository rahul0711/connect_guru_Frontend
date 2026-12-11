/**
 * "Points earned" celebration shown right after a bill is submitted (claim screen, fresh=1).
 * Orange hero (check badge, rays, count-up) + cream sheet with the claimable bonus (the claim's
 * scratch card). "Claim Now" scratches the real card: confetti, a "+N pts" pill flies into the
 * hero counter, and the card turns green. All numbers come from the API — nothing is invented.
 */
import Ionicons from '@/components/Icon';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, Path, RadialGradient, Stop } from 'react-native-svg';

import { Alert } from '@/components/AppAlert';
import { CountUp } from '@/components/motion';
import { useBottomSafeHeight } from '@/hooks/useBottomSafeHeight';
import { getApiErrorMessage } from '@/lib/api-error';
import { C, formatDateTime, formatPoints, parseIst } from '@/lib/brand';
import { formatRupees } from '@/lib/format';
import { type Claim, type ScratchCard, scratchCard } from '@/services/loyalty';

const LOGO = require('@/assets/logo/logo.webp');
const GOLD = { soft: '#FFF9EC', border: '#DFB262', pillA: '#F8E2B0', pillB: '#EBC67A', ink: '#6B4700' };
const GREEN = { bg: '#DCFCE7', fg: '#15803D', border: '#BBF7D0' };
const SPRING = Easing.bezier(0.34, 1.56, 0.64, 1);
const SMOOTH = Easing.bezier(0.22, 1, 0.36, 1);
const AnimatedPath = Animated.createAnimatedComponent(Path);

type Props = {
  claim: Claim;
  firstName: string;
  message?: string;
  onScratched: (c: ScratchCard) => void;
  onAddBillPhoto: () => void;
  uploading: boolean;
  onHome: () => void;
  onWallet: () => void;
};

type Pt = { x: number; y: number };

export function PointsEarned({ claim, firstName, message, onScratched, onAddBillPhoto, uploading, onHome, onWallet }: Props) {
  const bottomSafe = useBottomSafeHeight();
  const reduce = useReducedMotion();
  const card = claim.scratchCard && claim.scratchCard.status !== 'Cancelled' ? claim.scratchCard : null;
  const won = card?.status === 'Scratched' ? (card.bonusPoints ?? 0) : 0;
  const [busy, setBusy] = useState(false);
  const [justClaimed, setJustClaimed] = useState(false);

  // Measured positions (window coords) for confetti and the flying pill.
  const rootRef = useRef<View>(null);
  const heroPtsRef = useRef<View>(null);
  const btnRef = useRef<View>(null);
  const [burst, setBurst] = useState<{ key: number; at: Pt }[]>([]);
  const [flight, setFlight] = useState<{ from: Pt; to: Pt; text: string } | null>(null);

  const measure = (r: React.RefObject<View | null>) =>
    new Promise<Pt>(res => {
      rootRef.current?.measureInWindow((rx, ry) =>
        r.current?.measureInWindow((x, y, w, h) => res({ x: x - rx + w / 2, y: y - ry + h / 2 })),
      );
    });
  const confetti = (at: Pt) => !reduce && setBurst(b => [...b.slice(-3), { key: Date.now() + Math.random(), at }]);

  // ── Entrance ──
  const badge = useSharedValue(reduce ? 1 : 0);
  const check = useSharedValue(reduce ? 1 : 0);
  const rays = useSharedValue(0);
  const text = useSharedValue(reduce ? 1 : 0);
  const sheet = useSharedValue(reduce ? 1 : 0);
  const twinkle = useSharedValue(0);
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (reduce) return;
    badge.set(withDelay(80, withTiming(1, { duration: 600, easing: SPRING })));
    check.set(withDelay(250, withTiming(1, { duration: 550, easing: SMOOTH })));
    rays.set(withRepeat(withTiming(1, { duration: 24000, easing: Easing.linear }), -1));
    twinkle.set(withRepeat(withTiming(1, { duration: 1200 }), -1, true));
    text.set(withDelay(280, withTiming(1, { duration: 500, easing: SMOOTH })));
    sheet.set(withDelay(520, withTiming(1, { duration: 650, easing: SMOOTH })));
    const t = setTimeout(() => measure(heroPtsRef).then(p => confetti({ x: p.x, y: p.y - 90 })), 120);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const badgeStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, badge.get() * 2), transform: [{ scale: 0.35 + 0.65 * badge.get() }] }));
  const raysStyle = useAnimatedStyle(() => ({
    opacity: badge.get(),
    transform: [{ rotate: `${rays.get() * 360}deg` }, { scale: 0.5 + 0.5 * badge.get() }],
  }));
  const checkProps = useAnimatedProps(() => ({ strokeDashoffset: 64 * (1 - check.get()) }));
  const sparkStyle = (phase: number) =>
    // eslint-disable-next-line react-hooks/rules-of-hooks
    useAnimatedStyle(() => {
      const t = (twinkle.get() + phase) % 1;
      return { opacity: badge.get() * (0.75 + 0.25 * t), transform: [{ scale: badge.get() * (0.92 + 0.26 * t) }, { rotate: `${12 * t}deg` }] };
    });
  const sparks = [sparkStyle(0), sparkStyle(0.5), sparkStyle(0.25), sparkStyle(0.75)];
  const textStyle = useAnimatedStyle(() => ({ opacity: text.get(), transform: [{ translateY: 10 * (1 - text.get()) }] }));
  const ptsStyle = useAnimatedStyle(() => ({
    opacity: text.get(),
    transform: [{ translateY: 12 * (1 - text.get()) }, { scale: (0.94 + 0.06 * text.get()) * pulse.get() }],
  }));
  const sheetStyle = useAnimatedStyle(() => ({ opacity: sheet.get(), transform: [{ translateY: 42 * (1 - sheet.get()) }] }));

  // ── Claim ──
  const claimNow = async () => {
    if (!card || busy) return;
    setBusy(true);
    try {
      const res = await scratchCard(card.scratchCardId);
      const bonus = res.bonusPoints ?? 0;
      const [btn, hero] = await Promise.all([measure(btnRef), measure(heroPtsRef)]);
      if (bonus > 0) {
        confetti(btn);
        if (!reduce) setFlight({ from: btn, to: hero, text: `+${formatPoints(bonus)} pts` });
        setTimeout(() => {
          onScratched(res);
          setJustClaimed(true);
          pulse.set(withSequence(withTiming(1.14, { duration: 220 }), withSpring(1)));
          confetti(hero);
        }, reduce ? 0 : 520);
      } else {
        onScratched(res);
        Alert.alert('No bonus this time', res.message ?? 'Better luck on your next bill!');
      }
    } catch (err) {
      Alert.alert("Couldn't claim the bonus", getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const lockHours = Math.max(0, Math.round((parseIst(claim.lockUntil).getTime() - parseIst(claim.claimedAt).getTime()) / 3_600_000));
  const claimed = card?.status === 'Scratched';
  const showPhoto = !claim.billImageUrl && claim.status === 'Pending';

  return (
    <View ref={rootRef} style={{ flex: 1 }} collapsable={false}>
      <LinearGradient colors={['#FF5500', '#FF6800', '#FF7A00']} start={{ x: 0, y: 0 }} end={{ x: 0.6, y: 1 }} style={StyleSheet.absoluteFill} />
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        {/* ── Hero ── */}
        <View style={st.hero}>
          <View style={st.curve1} />
          <View style={st.curve2} />
          <View style={st.badgeStage}>
            <Animated.View style={[st.rays, raysStyle]}>
              <Rays />
            </Animated.View>
            {[
              { top: 8, left: 16, s: 16 },
              { top: 16, right: 14, s: 13 },
              { bottom: 14, left: 8, s: 11 },
              { bottom: 10, right: 20, s: 14 },
            ].map(({ s, ...pos }, i) => (
              <Animated.View key={i} style={[st.spark, pos, sparks[i]]}>
                <Sparkle size={s} color="#FFFFFF" />
              </Animated.View>
            ))}
            <Animated.View style={[st.check, badgeStyle]}>
              <Svg width={44} height={44} viewBox="0 0 48 48">
                <AnimatedPath
                  d="M12 24.5L20.5 33L36.5 16"
                  stroke={GREEN.fg}
                  strokeWidth={5.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                  strokeDasharray={64}
                  animatedProps={checkProps}
                />
              </Svg>
            </Animated.View>
          </View>

          <Animated.Text style={[st.congrats, textStyle]}>Congratulations{firstName ? `, ${firstName}` : ''}!</Animated.Text>
          <Animated.View ref={heroPtsRef} collapsable={false} style={[st.ptsRow, ptsStyle]}>
            <Sparkle size={16} color="#000000" />
            <CountUp value={claim.points + won} format={n => `+${formatPoints(n)} Points`} style={st.pts} duration={justClaimed ? 420 : 700} />
            <Sparkle size={16} color="#000000" />
          </Animated.View>
          {claimed && won > 0 && (
            <Animated.View style={[st.breakdown, textStyle]}>
              <Text style={st.breakdownText}>
                {formatPoints(claim.points)} bill + {formatPoints(won)} ConnectGuru bonus
              </Text>
            </Animated.View>
          )}
          <Animated.Text style={[st.billSub, textStyle]}>
            from {claim.businessName} · bill {formatRupees(claim.billAmount)}
          </Animated.Text>
          {claim.isLocked && (
            <Animated.View style={[st.lock, textStyle]}>
              <Ionicons name="lock-closed-outline" size={12} color="#000000" />
              <Text style={st.lockText}>
                Locked for {lockHours}h · Available {formatDateTime(claim.lockUntil)}
              </Text>
            </Animated.View>
          )}
          {!!message && <Animated.Text style={[st.msg, textStyle]}>{message}</Animated.Text>}
        </View>

        {/* ── Sheet ── */}
        <Animated.View style={[st.sheet, sheetStyle]}>
          <View style={{ flex: 1, paddingHorizontal: 18, paddingTop: 28, gap: 14 }}>
            {card && (
              <BonusCard
                card={card}
                shop={claim.businessName}
                won={won}
                busy={busy}
                btnRef={btnRef}
                onClaim={claimNow}
                celebrate={justClaimed}
              />
            )}
            {showPhoto && (
              <Pressable onPress={onAddBillPhoto} disabled={uploading} style={({ pressed }) => [st.photo, pressed && { transform: [{ scale: 0.985 }] }]} accessibilityRole="button">
                <Ionicons name="camera-outline" size={21} color={C.fg} />
                <View style={{ flex: 1 }}>
                  <Text style={st.photoTitle}>{uploading ? 'Uploading bill photo…' : 'Add bill photo to speed up verification'}</Text>
                  <Text style={st.photoSub}>(optional)</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color="#9A9088" />
              </Pressable>
            )}
          </View>
          <View style={[st.footer, { paddingBottom: 14 + bottomSafe }]}>
            <Pressable onPress={onHome} style={({ pressed }) => [st.fBtn, st.fHome, pressed && st.pressed]} accessibilityRole="button">
              <Text style={st.fHomeText}>Home</Text>
            </Pressable>
            <Pressable onPress={onWallet} style={({ pressed }) => [st.fBtn, st.fWallet, pressed && st.pressed]} accessibilityRole="button">
              <Text style={st.fWalletText}>View wallet</Text>
              {justClaimed && won > 0 && (
                <View style={st.walletDot}>
                  <Text style={st.walletDotText}>+{formatPoints(won)}</Text>
                </View>
              )}
            </Pressable>
          </View>
        </Animated.View>
      </SafeAreaView>

      {/* ── Overlays ── */}
      {burst.map(b => (
        <Confetti key={b.key} at={b.at} />
      ))}
      {flight && <FlyingPill {...flight} onDone={() => setFlight(null)} />}
    </View>
  );
}

/* ───────────── Bonus card ───────────── */

function BonusCard({
  card,
  shop,
  won,
  busy,
  btnRef,
  onClaim,
  celebrate,
}: {
  card: ScratchCard;
  shop: string;
  won: number;
  busy: boolean;
  btnRef: React.RefObject<View | null>;
  onClaim: () => void;
  celebrate: boolean;
}) {
  const reduce = useReducedMotion();
  const open = card.status === 'Unscratched';
  const claimed = card.status === 'Scratched';
  const float = useSharedValue(0);
  const bounce = useSharedValue(0);
  const shimmer = useSharedValue(0);
  const enter = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (reduce) return;
    enter.set(withDelay(680, withTiming(1, { duration: 600, easing: SPRING })));
    float.set(withRepeat(withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.sin) }), -1, true));
    shimmer.set(withRepeat(withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.quad) }), -1));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (celebrate && !reduce)
      bounce.set(withSequence(withTiming(1, { duration: 230 }), withTiming(-0.3, { duration: 200 }), withTiming(0, { duration: 220 })));
  }, [celebrate, reduce, bounce]);

  const enterStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, enter.get() * 1.6), transform: [{ translateY: 10 * (1 - enter.get()) }, { scale: 0.94 + 0.06 * enter.get() }] }));
  const guruStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -4 * float.get() - 10 * bounce.get() }, { scale: 1 + 0.08 * bounce.get() }],
  }));
  const shineStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(Math.min(1, shimmer.get() / 0.55), [0, 1], [-140, 420]) }, { skewX: '-20deg' }],
  }));

  const pts = claimed ? (won > 0 ? `+${formatPoints(won)} BONUS POINTS` : 'NO BONUS THIS TIME') : 'MYSTERY BONUS POINTS';
  const sub = claimed
    ? won > 0
      ? 'Added with your bill points — unlocks together.'
      : 'Better luck on your next bill!'
    : card.status === 'Expired'
      ? 'This bonus has expired.'
      : `A special gift for shopping at ${shop}!`;

  return (
    <Animated.View style={[st.shell, claimed && won > 0 && st.shellClaimed, enterStyle]}>
      <View style={[st.inner, claimed && won > 0 && st.innerClaimed]}>
        <View style={st.topPillWrap} pointerEvents="none">
          {claimed && won > 0 ? (
            <View style={[st.topPill, { backgroundColor: GREEN.bg }]}>
              <Ionicons name="checkmark" size={12} color={GREEN.fg} />
              <Text style={[st.topPillText, { color: GREEN.fg }]}>BONUS CLAIMED</Text>
            </View>
          ) : (
            <LinearGradient colors={[GOLD.pillA, GOLD.pillB]} style={st.topPill}>
              <Ionicons name="gift-outline" size={12} color={GOLD.ink} />
              <Text style={st.topPillText}>{claimed ? 'BONUS OPENED' : 'CLAIMABLE BONUS'}</Text>
            </LinearGradient>
          )}
        </View>

        <View style={st.grid}>
          <Animated.View style={[st.guru, guruStyle]}>
            <View style={st.guruCircle}>
              <Image source={LOGO} style={{ width: '90%', height: '90%' }} contentFit="contain" />
            </View>
            <View style={st.giftBadge}>
              <Ionicons name="gift" size={18} color="#78350F" />
            </View>
          </Animated.View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 4 }}>
              <Text style={st.heading}>Bonus from{'\n'}ConnectGuru</Text>
              <Text style={{ fontSize: 22 }}>🎉</Text>
            </View>
            <Text style={[st.bonusPts, claimed && won > 0 && { color: GREEN.fg }]}>{pts}</Text>
            <Text style={st.bonusSub}>{sub}</Text>
          </View>
        </View>

        {open ? (
          <View ref={btnRef} collapsable={false}>
            <Pressable
              onPress={onClaim}
              disabled={busy}
              style={({ pressed }) => [st.claimBtn, pressed && { transform: [{ scale: 0.95 }] }]}
              accessibilityRole="button"
              accessibilityLabel="Claim your bonus points">
              {!reduce && (
                <Animated.View style={[st.shine, shineStyle]} pointerEvents="none">
                  <LinearGradient
                    colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.35)', 'rgba(255,255,255,0)']}
                    start={{ x: 0, y: 0.5 }}
                    end={{ x: 1, y: 0.5 }}
                    style={StyleSheet.absoluteFill}
                  />
                </Animated.View>
              )}
              <Ionicons name="gift-outline" size={16} color={C.onPrimary} />
              <Text style={st.claimText}>{busy ? 'Claiming…' : 'Claim Now'}</Text>
            </Pressable>
          </View>
        ) : (
          claimed &&
          won > 0 && (
            <View style={[st.claimBtn, st.claimDone]}>
              <Ionicons name="checkmark" size={16} color={GREEN.fg} />
              <Text style={[st.claimText, { color: GREEN.fg }]}>Claimed · +{formatPoints(won)} pts added</Text>
            </View>
          )
        )}
      </View>
    </Animated.View>
  );
}

/* ───────────── Decorations ───────────── */

function Sparkle({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z" fill={color} />
    </Svg>
  );
}

function Rays() {
  const n = 15;
  const R = 77;
  const wedges = Array.from({ length: n }, (_, i) => {
    const a0 = (i * 2 * Math.PI) / n;
    const a1 = a0 + (10 / 24) * ((2 * Math.PI) / n);
    return `M77 77 L${77 + R * Math.cos(a0)} ${77 + R * Math.sin(a0)} A${R} ${R} 0 0 1 ${77 + R * Math.cos(a1)} ${77 + R * Math.sin(a1)} Z`;
  }).join(' ');
  return (
    <Svg width={154} height={154}>
      <Defs>
        <RadialGradient id="ray" cx="50%" cy="50%" r="50%">
          <Stop offset="0.25" stopColor="#FFE8A5" stopOpacity={0.45} />
          <Stop offset="0.72" stopColor="#FFE8A5" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Path d={wedges} fill="url(#ray)" />
    </Svg>
  );
}

const CONFETTI_COLORS = ['#FACC15', '#FF6200', '#FDE047', '#22C55E', '#FFFFFF', '#FB923C'];

function Confetti({ at }: { at: Pt }) {
  const t = useSharedValue(0);
  const [parts] = useState(() =>
    Array.from({ length: 30 }, () => {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.45;
      const speed = 160 + Math.random() * 260;
      return {
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 80,
        size: 5 + Math.random() * 5,
        color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
        spin: (Math.random() - 0.5) * 720,
        round: Math.random() < 0.35,
      };
    }),
  );
  useEffect(() => {
    t.set(withTiming(1, { duration: 1300, easing: Easing.out(Easing.quad) }));
  }, [t]);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {parts.map((p, i) => (
        <Particle key={i} p={p} at={at} t={t} />
      ))}
    </View>
  );
}

function Particle({ p, at, t }: { p: { vx: number; vy: number; size: number; color: string; spin: number; round: boolean }; at: Pt; t: ReturnType<typeof useSharedValue<number>> }) {
  const style = useAnimatedStyle(() => {
    const s = t.get() * 1.3; // seconds
    return {
      opacity: 1 - t.get(),
      transform: [
        { translateX: at.x + p.vx * s * 0.8 },
        { translateY: at.y + p.vy * s + 0.5 * 520 * s * s },
        { rotate: `${p.spin * t.get()}deg` },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        { position: 'absolute', left: -p.size / 2, top: -p.size / 2, width: p.size, height: p.round ? p.size : p.size * 0.7, borderRadius: p.round ? p.size : 1.5, backgroundColor: p.color },
        style,
      ]}
    />
  );
}

function FlyingPill({ from, to, text, onDone }: { from: Pt; to: Pt; text: string; onDone: () => void }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withTiming(1, { duration: 440, easing: Easing.inOut(Easing.cubic) }));
    const id = setTimeout(onDone, 480);
    return () => clearTimeout(id);
  }, [t, onDone]);
  const cx = Math.min(350, Math.max(from.x, to.x) + 85);
  const cy = (from.y + to.y) / 2 - 20;
  const style = useAnimatedStyle(() => {
    const k = t.get();
    const inv = 1 - k;
    const x = inv * inv * from.x + 2 * inv * k * cx + k * k * to.x;
    const y = inv * inv * from.y + 2 * inv * k * cy + k * k * to.y;
    return {
      opacity: k > 0.85 ? (1 - k) / 0.15 : 1,
      transform: [{ translateX: x - 44 }, { translateY: y - 16 }, { scale: 0.85 + Math.sin(k * Math.PI) * 0.35 - k * 0.25 }],
    };
  });
  return (
    <Animated.View style={[st.flyPill, style]} pointerEvents="none">
      <LinearGradient colors={['#FFF3C4', '#FACC15', '#F59E0B']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.flyInner}>
        <Text style={st.flyText}>{text} ✨</Text>
      </LinearGradient>
    </Animated.View>
  );
}

const st = StyleSheet.create({
  hero: { alignItems: 'center', paddingHorizontal: 20, paddingBottom: 26, overflow: 'hidden' },
  curve1: { position: 'absolute', top: -90, right: -85, width: 260, height: 260, borderRadius: 130, backgroundColor: 'rgba(255,210,140,0.18)' },
  curve2: {
    position: 'absolute',
    bottom: -50,
    left: -80,
    width: 230,
    height: 230,
    borderRadius: 115,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.14)',
    backgroundColor: 'rgba(255,180,90,0.12)',
  },
  badgeStage: { width: 148, height: 112, alignItems: 'center', justifyContent: 'center', marginTop: 12 },
  rays: { position: 'absolute', width: 154, height: 154 },
  spark: { position: 'absolute' },
  check: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: 'rgba(255,255,255,0.45)',
    shadowColor: '#A83000',
    shadowOpacity: 0.3,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 14 },
    elevation: 10,
  },
  // Animated.Text isn't routed through AppText, so it names its font file.
  congrats: { fontSize: 15, fontFamily: 'Inter_600SemiBold', color: '#000000', marginTop: 8 },
  ptsRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  pts: { fontSize: 38, fontWeight: '800', color: '#000000', letterSpacing: -1 },
  breakdown: { marginTop: 5, backgroundColor: 'rgba(255,243,196,0.92)', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999 },
  breakdownText: { fontSize: 11, fontWeight: '800', color: '#5E3400' },
  billSub: { fontSize: 14, fontFamily: 'Inter_600SemiBold', color: '#000000', marginTop: 6, textAlign: 'center' },
  lock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  lockText: { fontSize: 11.5, fontWeight: '600', color: '#000000' },
  msg: { fontSize: 13, fontFamily: 'Inter_400Regular', color: '#000000', marginTop: 10, textAlign: 'center' },

  sheet: {
    flex: 1,
    backgroundColor: '#FFFDF9',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    shadowColor: '#9B2A00',
    shadowOpacity: 0.18,
    shadowRadius: 17,
    shadowOffset: { width: 0, height: -12 },
    elevation: 12,
  },
  shell: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 6,
    shadowColor: '#B47828',
    shadowOpacity: 0.1,
    shadowRadius: 15,
    shadowOffset: { width: 0, height: 12 },
    elevation: 4,
  },
  shellClaimed: { shadowColor: '#16A34A' },
  inner: { borderRadius: 17, backgroundColor: GOLD.soft, borderWidth: 1.5, borderStyle: 'dashed', borderColor: GOLD.border, padding: 14, paddingTop: 24 },
  innerClaimed: { backgroundColor: '#F4FDF7', borderStyle: 'solid', borderColor: GREEN.border },
  topPillWrap: { position: 'absolute', top: -13, left: 0, right: 0, alignItems: 'center' },
  topPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 4.5,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#FFFDF9',
    overflow: 'hidden',
  },
  topPillText: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.4, color: GOLD.ink },
  grid: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  guru: { width: 96, height: 96, alignItems: 'center', justifyContent: 'center' },
  guruCircle: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#F3E3C3',
  },
  giftBadge: {
    position: 'absolute',
    right: 0,
    bottom: 6,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FACC15',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: { fontSize: 17.5, lineHeight: 21, fontWeight: '800', color: '#1F1B18', letterSpacing: -0.3 },
  bonusPts: { fontSize: 15, fontWeight: '800', color: C.primaryDark, marginTop: 6 },
  bonusSub: { fontSize: 12, lineHeight: 17, color: '#5A524C', marginTop: 4 },
  claimBtn: {
    height: 48,
    borderRadius: 13,
    backgroundColor: C.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    overflow: 'hidden',
    shadowColor: C.primary,
    shadowOpacity: 0.28,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 8 },
    elevation: 5,
  },
  claimDone: { backgroundColor: GREEN.bg, borderWidth: 1, borderColor: GREEN.border, shadowOpacity: 0, elevation: 0 },
  claimText: { fontSize: 14.5, fontWeight: '800', color: C.onPrimary },
  shine: { position: 'absolute', top: -20, bottom: -20, width: 70 },
  photo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EFEAE4',
    borderRadius: 16,
    paddingVertical: 13,
    paddingHorizontal: 14,
  },
  photoTitle: { fontSize: 13, fontWeight: '800', color: '#1F1B18' },
  photoSub: { fontSize: 12, color: '#5A524C', marginTop: 1 },
  footer: { flexDirection: 'row', gap: 12, paddingHorizontal: 18, paddingTop: 14, backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: '#F1ECE6' },
  fBtn: { flex: 1, height: 48, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  fHome: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5DFD8' },
  fHomeText: { fontSize: 14.5, fontWeight: '800', color: '#1F1B18' },
  fWallet: { backgroundColor: '#18181B' },
  fWalletText: { fontSize: 14.5, fontWeight: '800', color: '#FFFFFF' },
  pressed: { transform: [{ scale: 0.96 }] },
  walletDot: {
    position: 'absolute',
    top: -6,
    right: -4,
    backgroundColor: C.success,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  walletDotText: { fontSize: 10, fontWeight: '800', color: '#FFFFFF' },
  flyPill: { position: 'absolute', left: 0, top: 0 },
  flyInner: { paddingHorizontal: 13, paddingVertical: 6, borderRadius: 999, borderWidth: 2, borderColor: 'rgba(255,255,255,0.85)' },
  flyText: { fontSize: 13, fontWeight: '800', color: '#5C3400' },
});
