import Ionicons, { emojiIcon } from '@/components/Icon';
import { HOME } from '@/lib/app-variant';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Alert } from '@/components/AppAlert';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useBottomSafeHeight } from '@/hooks/useBottomSafeHeight';

import {
  getPublicBusinessDetail,
  getPublicBusinesses,
  resolveBusinessCategoryName,
  resolveBusinessId,
  resolveBusinessImageUrl,
} from '@/services/user';
import { BusinessPointsCard } from '@/components/loyalty/BusinessPointsCard';
import { type Business } from '@/services/admin';
import { getApiErrorMessage, isNotFound } from '@/lib/api-error';
import { FEATURES } from '@/lib/features';
import { formatBusinessHours, formatRupees, starString, timeAgo, whatsAppUrl } from '@/lib/format';
import { resolveImageUrl } from '@/lib/image-url';
import { getStoredUser, type StoredUser } from '@/lib/session';
import { sendInquiry } from '@/services/inquiries';
import { type BusinessReviews, getBusinessReviews, submitBusinessReview } from '@/services/reviews';
import { followBusiness, saveBusiness, unfollowBusiness, unsaveBusiness } from '@/services/social';

const NOT_AVAILABLE_YET = 'This feature is not available yet. Please try again later.';
const DEFAULT_INQUIRY = "Hi, I'm interested in your services. Please share more details.";

const ORANGE = '#FF5B00';
const ORANGE_TEXT = '#B83E00'; // orange text on light backgrounds (WCAG AA)
const TEXT = '#000000';
const SECONDARY = '#5E6466';
const BG = '#F5F6F6';
const CARD = '#FFFFFF';
const BORDER = '#E4E6E7';
const GREEN = '#166534';

// ── Collapsible Section Component ────────────────────────────────
function CollapsibleSection({
  title,
  icon,
  badge,
  defaultOpen = false,
  children,
}: {
  title: string;
  icon: string;
  badge?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const rotateAnim = useRef(new Animated.Value(defaultOpen ? 1 : 0)).current;

  const toggle = () => {
    const toValue = open ? 0 : 1;
    Animated.timing(rotateAnim, {
      toValue,
      duration: 200,
      useNativeDriver: true,
    }).start();
    setOpen(v => !v);
  };

  const rotate = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '90deg'],
  });

  return (
    <View style={sectionStyles.wrapper}>
      <Pressable style={sectionStyles.header} onPress={toggle}>
        <View style={sectionStyles.headerLeft}>
          <Ionicons name={emojiIcon(icon)} size={19} color={'#000000'} />
          <Text style={sectionStyles.headerTitle}>{title}</Text>
          {badge ? (
            <View style={sectionStyles.badge}>
              <Text style={sectionStyles.badgeText}>{badge}</Text>
            </View>
          ) : null}
        </View>
        <Animated.Text style={[sectionStyles.chevron, { transform: [{ rotate }] }]}>›</Animated.Text>
      </Pressable>

      {open && <View style={sectionStyles.body}>{children}</View>}
    </View>
  );
}

const sectionStyles = StyleSheet.create({
  wrapper: {
    backgroundColor: CARD,
    borderRadius: 16,
    marginHorizontal: 16,
    marginBottom: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: BORDER,
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerIcon: { fontSize: 18 },
  headerTitle: { fontSize: 15, fontWeight: '800', color: TEXT, letterSpacing: -0.2 },
  badge: {
    backgroundColor: ORANGE + '15',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: ORANGE + '30',
  },
  badgeText: { fontSize: 10, fontWeight: '700', color: ORANGE_TEXT },
  chevron: { fontSize: 22, color: SECONDARY, fontWeight: '700' },
  body: {
    borderTopWidth: 1,
    borderTopColor: BORDER,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
});

// ── Main Screen ────────────────────────────────────────────────
export default function UserBusinessDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const numId = Number(id);
  const bottomSafe = useBottomSafeHeight();

  const [biz, setBiz] = useState<Business | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSaved, setIsSaved] = useState(false);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followerCount, setFollowerCount] = useState<number | undefined>(undefined);
  const [busyAction, setBusyAction] = useState<'save' | 'follow' | null>(null);
  const [me, setMe] = useState<StoredUser | null>(null);

  // Reviews
  const [reviews, setReviews] = useState<BusinessReviews | null>(null);
  const [reviewModal, setReviewModal] = useState(false);
  const [draftRating, setDraftRating] = useState(0);
  const [draftComment, setDraftComment] = useState('');
  const [savingReview, setSavingReview] = useState(false);

  // Inquiry
  const [inquiryModal, setInquiryModal] = useState(false);
  const [inquiryText, setInquiryText] = useState(DEFAULT_INQUIRY);
  const [sendingInquiry, setSendingInquiry] = useState(false);

  useEffect(() => {
    getStoredUser().then(setMe);
  }, []);

  const loadReviews = useCallback(() => {
    if (!numId) return;
    getBusinessReviews(numId)
      .then(setReviews)
      .catch(() => setReviews(null)); // 404 on older backend → fall back to business fields
  }, [numId]);

  useEffect(() => { loadReviews(); }, [loadReviews]);

  useEffect(() => {
    if (!biz) return;
    setIsSaved(!!biz.isSaved);
    setIsFollowing(!!biz.isFollowing);
    setFollowerCount(biz.followerCount);
  }, [biz]);

  useEffect(() => {
    if (!numId) { setLoading(false); return; }

    getPublicBusinessDetail(numId)
      .then(res => { if (res.data) setBiz(res.data); })
      .catch(async () => {
        try {
          const allRes = await getPublicBusinesses();
          const found = (allRes.data ?? []).find(b => resolveBusinessId(b) === numId);
          if (found) setBiz(found);
        } catch {}
      })
      .finally(() => setLoading(false));
  }, [numId]);

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={ORANGE} />
        <Text style={styles.loadingText}>Loading Business...</Text>
      </SafeAreaView>
    );
  }

  if (!biz) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <Text style={styles.notFoundText}>Business information not available.</Text>
        <Pressable style={styles.backLink} onPress={() => router.back()}>
          <Text style={styles.backLinkText}>← Go Back</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const imageUrl = resolveBusinessImageUrl(biz);
  const categoryName = resolveBusinessCategoryName(biz);
  const fullAddress = [biz.address, biz.city, biz.state].filter(Boolean).join(', ');
  const website = biz.website?.trim() || '';
  const hoursText = formatBusinessHours(biz.workingDays, biz.openingTime, biz.closingTime);
  const whatsAppNumber = biz.whatsAppNumber?.trim() || biz.phoneNumber || '';
  const products = (biz.products ?? []).filter(p => p.isActive !== false);

  const avgRating = reviews?.averageRating ?? biz.averageRating ?? 0;
  const reviewCount = reviews?.reviewCount ?? biz.reviewCount ?? 0;
  const reviewList = reviews?.reviews ?? [];
  const myReview = reviews?.myReview ?? null;
  const isOwner = !!me?.userId && biz.ownerUserId === me.userId;
  const canReview = !!me?.userId && !isOwner && me.role !== 'Admin';

  // ── Resolve categoryId for Create Demand
  const categoryId: number | undefined =
    biz.categories && biz.categories.length > 0
      ? (biz.categories[0].categoryId ?? biz.categories[0].id)
      : undefined;

  const handleCall = () => {
    if (biz.phoneNumber) Linking.openURL(`tel:${biz.phoneNumber}`);
    else Alert.alert('Call', 'Phone number not available.');
  };

  const handleEmail = () => {
    if (biz.email) Linking.openURL(`mailto:${biz.email}`);
    else Alert.alert('Email', 'Email address not available.');
  };

  const handleWhatsApp = () => {
    if (whatsAppNumber) Linking.openURL(whatsAppUrl(whatsAppNumber));
    else Alert.alert('WhatsApp', 'WhatsApp number not available.');
  };

  const handleWebsite = () => {
    if (!website) {
      Alert.alert('Website', 'This business has not added a website.');
      return;
    }
    Linking.openURL(/^https?:\/\//i.test(website) ? website : `https://${website}`);
  };

  const requireLogin = (what: string) => {
    if (me?.userId) return true;
    Alert.alert('Login Required', `Please log in to ${what}.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Login', onPress: () => router.push('/login') },
    ]);
    return false;
  };

  const bizId = resolveBusinessId(biz);

  const handleToggleSave = async () => {
    if (!requireLogin('save businesses') || busyAction) return;
    const next = !isSaved;
    setBusyAction('save');
    setIsSaved(next);
    try {
      if (next) await saveBusiness(bizId);
      else await unsaveBusiness(bizId);
    } catch (err) {
      setIsSaved(!next);
      Alert.alert('Saved Businesses', isNotFound(err) ? NOT_AVAILABLE_YET : getApiErrorMessage(err));
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleFollow = async () => {
    if (!requireLogin('follow businesses') || busyAction) return;
    const next = !isFollowing;
    setBusyAction('follow');
    setIsFollowing(next);
    setFollowerCount(c => (c === undefined ? c : Math.max(0, c + (next ? 1 : -1))));
    try {
      if (next) await followBusiness(bizId);
      else await unfollowBusiness(bizId);
    } catch (err) {
      setIsFollowing(!next);
      setFollowerCount(c => (c === undefined ? c : Math.max(0, c + (next ? -1 : 1))));
      Alert.alert('Follow', isNotFound(err) ? NOT_AVAILABLE_YET : getApiErrorMessage(err));
    } finally {
      setBusyAction(null);
    }
  };

  const handleSendInquiry = () => {
    if (!requireLogin('send an inquiry')) return;
    if (isOwner) {
      Alert.alert('Send Inquiry', 'You cannot send an inquiry to your own business.');
      return;
    }
    setInquiryText(DEFAULT_INQUIRY);
    setInquiryModal(true);
  };

  const submitInquiry = async () => {
    const message = inquiryText.trim();
    if (!message) {
      Alert.alert('Message Required', 'Please write a message for the business.');
      return;
    }
    setSendingInquiry(true);
    try {
      const res = await sendInquiry(bizId, message);
      setInquiryModal(false);
      Alert.alert(
        'Inquiry Sent',
        res.message || `Your inquiry has been sent to ${biz.businessName}.`,
      );
    } catch (err) {
      Alert.alert('Inquiry Failed', isNotFound(err) ? NOT_AVAILABLE_YET : getApiErrorMessage(err));
    } finally {
      setSendingInquiry(false);
    }
  };

  const openReviewModal = () => {
    if (!requireLogin('write a review')) return;
    setDraftRating(myReview?.rating ?? 0);
    setDraftComment(myReview?.comment ?? '');
    setReviewModal(true);
  };

  const submitReview = async () => {
    if (draftRating < 1) {
      Alert.alert('Rating Required', 'Please tap 1 to 5 stars.');
      return;
    }
    setSavingReview(true);
    try {
      await submitBusinessReview(bizId, draftRating, draftComment);
      setReviewModal(false);
      loadReviews();
    } catch (err) {
      Alert.alert('Review Failed', isNotFound(err) ? NOT_AVAILABLE_YET : getApiErrorMessage(err));
    } finally {
      setSavingReview(false);
    }
  };

  const handlePostDemand = () => {
    router.push({
      pathname: '/create-demand',
      params: {
        prefillCategoryId: categoryId ? String(categoryId) : '',
        prefillCategoryName: categoryName,
      },
    });
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

        {/* ── Hero Banner ── */}
        <View style={styles.bannerContainer}>
          {imageUrl ? (
            <Image source={{ uri: imageUrl }} style={styles.bannerImage} contentFit="cover" />
          ) : (
            <View style={styles.bannerPlaceholder}>
              <Ionicons name="business-outline" size={32} color={'#000000'} />
            </View>
          )}
          <View style={styles.bannerHeaderRow}>
            <Pressable accessibilityRole="button" accessibilityLabel="Go back" style={styles.circleBtn} onPress={() => (router.canGoBack() ? router.back() : router.replace(HOME))}>
              <Ionicons name="arrow-back" size={22} color="#000000" />
            </Pressable>
            <Pressable
              style={[styles.circleBtn, isSaved && styles.circleBtnActive]}
              onPress={handleToggleSave}
              accessibilityLabel={isSaved ? 'Remove from saved' : 'Save business'}>
              <Ionicons name="bookmark-outline" size={19} color={'#000000'} />
            </Pressable>
          </View>
        </View>

        {/* ── White Info Card ── */}
        <View style={styles.infoCard}>
          <View style={styles.bizHeaderRow}>
            {imageUrl ? (
              <Image source={{ uri: imageUrl }} style={styles.bizAvatarImage} contentFit="cover" />
            ) : (
              <View style={styles.bizAvatar}>
                <Text style={styles.bizAvatarText}>
                  {biz.businessName?.charAt(0)?.toUpperCase() ?? 'B'}
                </Text>
              </View>
            )}

            <View style={styles.bizHeaderInfo}>
              <View style={styles.nameRow}>
                <Text style={[styles.bizName, { flex: 1 }]}>{biz.businessName}</Text>
                {!isOwner && (
                  <Pressable
                    style={[styles.followBtn, isFollowing && styles.followBtnActive]}
                    onPress={handleToggleFollow}>
                    <Text style={[styles.followBtnText, isFollowing && styles.followBtnTextActive]}>
                      {isFollowing ?'Following' :'+ Follow'}
                    </Text>
                  </Pressable>
                )}
              </View>
              <Text style={styles.bizCategory}>
                {categoryName}
                {followerCount ? `  •  ${followerCount} follower${followerCount === 1 ? '' : 's'}` : ''}
              </Text>
              <View style={styles.ratingRow}>
                {reviewCount > 0 ? (
                  <>
                    <Text style={styles.starText}>{avgRating.toFixed(1)}</Text>
                    <Text style={styles.reviewsText}>({reviewCount} Review{reviewCount === 1 ? '' : 's'})</Text>
                  </>
                ) : (
                  <Text style={styles.reviewsText}>No reviews yet</Text>
                )}
                <View style={{ flex: 1 }} />
                {biz.isOpenNow === true && (
                  <View style={styles.openBadge}>
                    <Text style={styles.openBadgeText}>● Open Now</Text>
                  </View>
                )}
                {biz.isOpenNow === false && (
                  <View style={styles.closedBadge}>
                    <Text style={styles.closedBadgeText}>● Closed</Text>
                  </View>
                )}
              </View>
            </View>
          </View>

          {/* ── Reward points with this company ── */}
          <BusinessPointsCard businessId={Number(bizId)} businessName={biz.businessName} isOwner={isOwner} />

          {/* ── Post a Demand for this category (hidden: FEATURES.requirements) ── */}
          {FEATURES.requirements && (
            <Pressable
              style={({ pressed }) => [styles.demandBanner, pressed && { opacity: 0.88 }]}
              onPress={handlePostDemand}>
              <View style={{ flex: 1 }}>
                <Text style={styles.demandBannerTitle}>
                  Need a <Text style={{ color: ORANGE_TEXT }}>{categoryName}</Text>?
                </Text>
                <Text style={styles.demandBannerSub}>
                  Post a demand — businesses in this category will quote you.
                </Text>
              </View>
              <View style={styles.demandBannerBtn}>
                <Text style={styles.demandBannerBtnText}>+ Post</Text>
              </View>
            </Pressable>
          )}

          {/* ── Quick Action Buttons ── */}
          <View style={styles.actionButtonsRow}>
            <Pressable style={styles.actionBtnItem} onPress={handleCall}>
              <View style={[styles.actionIconCircle, { backgroundColor: '#FFEDE3' }]}>
                <Ionicons name="call-outline" size={21} color={'#000000'} />
              </View>
              <Text style={styles.actionLabel}>Call</Text>
            </Pressable>

            <Pressable style={styles.actionBtnItem} onPress={handleEmail}>
              <View style={[styles.actionIconCircle, { backgroundColor: '#F5F6F6' }]}>
                <Ionicons name="mail-outline" size={21} color={'#000000'} />
              </View>
              <Text style={styles.actionLabel}>Email</Text>
            </Pressable>

            <Pressable style={styles.actionBtnItem} onPress={handleWhatsApp}>
              <View style={[styles.actionIconCircle, { backgroundColor: '#ECFDF5' }]}>
                <Ionicons name="chatbubble-outline" size={21} color={'#000000'} />
              </View>
              <Text style={styles.actionLabel}>WhatsApp</Text>
            </Pressable>

            <Pressable
              style={[styles.actionBtnItem, !website && { opacity: 0.4 }]}
              onPress={handleWebsite}>
              <View style={[styles.actionIconCircle, { backgroundColor: '#FFEDE3' }]}>
                <Ionicons name="globe-outline" size={21} color={'#000000'} />
              </View>
              <Text style={styles.actionLabel}>Website</Text>
            </Pressable>
          </View>
        </View>

        {/* ═════════════════════════════════════════
            ACCORDION SECTIONS — all visible, tap to expand
        ═════════════════════════════════════════ */}

        {/* ── Overview ── */}
        <CollapsibleSection title="Overview" icon="📋" defaultOpen>
          {fullAddress ? (
            <View style={styles.detailRow}>
              <Ionicons name="location-outline" size={17} color={'#000000'} />
              <Text style={styles.detailText}>{fullAddress}</Text>
            </View>
          ) : null}
          {hoursText ? (
            <View style={styles.detailRow}>
              <Ionicons name="time-outline" size={17} color={'#000000'} />
              <Text style={styles.detailText}>{hoursText}</Text>
            </View>
          ) : null}
          {biz.phoneNumber && (
            <View style={styles.detailRow}>
              <Ionicons name="call-outline" size={17} color={'#000000'} />
              <Text style={styles.detailText}>{biz.phoneNumber}</Text>
            </View>
          )}
          {website ? (
            <Pressable style={styles.detailRow} onPress={handleWebsite}>
              <Ionicons name="globe-outline" size={17} color={'#000000'} />
              <Text style={[styles.detailText, { color: ORANGE_TEXT }]}>{website}</Text>
            </Pressable>
          ) : null}
          {biz.description ? (
            <>
              <View style={styles.divider} />
              <Text style={styles.descriptionText}>{biz.description}</Text>
            </>
          ) : null}
        </CollapsibleSection>

        {/* ── Products ── */}
        <CollapsibleSection
          title="Products"
          icon="📦"
          badge={products.length ? `${products.length}` : undefined}>
          {products.length > 0 ? (
            <View style={styles.productGrid}>
              {products.map(p => {
                const img = resolveImageUrl(p.imageUrl);
                return (
                  <View key={p.productId} style={styles.productCard}>
                    {img ? (
                      <Image source={{ uri: img }} style={styles.productImage} contentFit="cover" />
                    ) : (
                      <View style={[styles.productImage, styles.productImagePlaceholder]}>
                        <Ionicons name="cube-outline" size={27} color={'#000000'} />
                      </View>
                    )}
                    <Text style={styles.productName} numberOfLines={2}>{p.productName}</Text>
                    {p.price !== null && p.price !== undefined ? (
                      <Text style={styles.productPrice}>{formatRupees(p.price)}</Text>
                    ) : null}
                  </View>
                );
              })}
            </View>
          ) : (
            <View style={styles.emptyTabBox}>
              <Ionicons name="cube-outline" size={29} color={'#000000'} />
              <Text style={styles.emptyTabText}>No product catalog added yet.</Text>
              <Text style={styles.emptyTabSub}>Check back soon or contact the business directly.</Text>
            </View>
          )}
        </CollapsibleSection>

        {/* ── Services ── */}
        <CollapsibleSection
          title="Services"
          icon="🛠️"
          badge={biz.services?.length ? `${biz.services.length}` : undefined}>
          {biz.services && biz.services.length > 0 ? (
            biz.services.map(s => (
              <View key={s.serviceId} style={styles.serviceItem}>
                <View style={styles.serviceItemHeader}>
                  <Text style={[styles.serviceTitle, { flex: 1 }]}>{s.serviceName}</Text>
                  {s.price !== null && s.price !== undefined ? (
                    <Text style={styles.servicePrice}>{formatRupees(s.price)}</Text>
                  ) : null}
                </View>
                {s.description ? (
                  <Text style={styles.serviceDesc}>{s.description}</Text>
                ) : null}
              </View>
            ))
          ) : (
            <View style={styles.emptyTabBox}>
              <Ionicons name="construct-outline" size={29} color={'#000000'} />
              <Text style={styles.emptyTabText}>General {categoryName} Services</Text>
              <Text style={styles.emptyTabSub}>Contact the business for a detailed list.</Text>
            </View>
          )}
        </CollapsibleSection>

        {/* ── Reviews ── */}
        <CollapsibleSection
          title="Reviews"
          icon="⭐"
          badge={reviewCount > 0 ? `${reviewCount}` : undefined}>
          {/* Rating Summary */}
          <View style={styles.ratingOverview}>
            <Text style={styles.ratingBigNum}>{reviewCount > 0 ? avgRating.toFixed(1) : '–'}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.ratingStarRow}>{starString(avgRating)}</Text>
              <Text style={styles.ratingTotal}>
                {reviewCount > 0
                  ? `Based on ${reviewCount} review${reviewCount === 1 ? '' : 's'}`
                  : 'No reviews yet'}
              </Text>
            </View>
          </View>

          {/* Breakdown bars */}
          {reviews && reviewCount > 0 && (
            <View style={{ marginBottom: 6 }}>
              {[5, 4, 3, 2, 1].map(star => {
                const n = reviews.ratingBreakdown?.[String(star)] ?? 0;
                const pct = reviewCount > 0 ? n / reviewCount : 0;
                return (
                  <View key={star} style={styles.breakdownRow}>
                    <Text style={styles.breakdownLabel}>{star}</Text>
                    <View style={styles.breakdownTrack}>
                      <View style={[styles.breakdownFill, { width: `${Math.round(pct * 100)}%` }]} />
                    </View>
                    <Text style={styles.breakdownCount}>{n}</Text>
                  </View>
                );
              })}
            </View>
          )}

          {canReview && (
            <Pressable
              style={({ pressed }) => [styles.writeReviewBtn, pressed && { opacity: 0.85 }]}
              onPress={openReviewModal}>
              <Text style={styles.writeReviewBtnText}>
                {myReview ?'Edit your review' :'Write a review'}
              </Text>
            </Pressable>
          )}

          {reviewList.length > 0 && <View style={styles.divider} />}

          {reviewList.map((r, i) => (
            <View key={r.reviewId} style={[styles.reviewItem, i > 0 && { marginTop: 10 }]}>
              <View style={styles.reviewHeader}>
                <View style={styles.reviewAvatarCircle}>
                  <Text style={styles.reviewAvatarText}>{r.userName?.charAt(0)?.toUpperCase() ?? '?'}</Text>
                </View>
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={styles.reviewerName}>{r.userName}</Text>
                  <Text style={styles.reviewTime}>{timeAgo(r.updatedAt || r.createdAt)}</Text>
                </View>
                <Text style={styles.reviewStars}>{starString(r.rating)}</Text>
              </View>
              {r.comment ? <Text style={styles.reviewBody}>{r.comment}</Text> : null}
            </View>
          ))}
        </CollapsibleSection>

        {/* ── Create a Demand CTA Card (hidden: FEATURES.requirements) ── */}
        {FEATURES.requirements && (
          <View style={styles.postDemandFullCard}>
            <View style={styles.postDemandFullCardLeft}>
              <Text style={styles.postDemandFullCardTitle}>Need {categoryName}?</Text>
              <Text style={styles.postDemandFullCardSub}>
                Post your requirement. Multiple businesses will send you quotes.
              </Text>
            </View>
            <Pressable
              style={({ pressed }) => [styles.postDemandFullCardBtn, pressed && { opacity: 0.85 }]}
              onPress={handlePostDemand}>
              <Text style={styles.postDemandFullCardBtnText}>Post Demand</Text>
            </Pressable>
          </View>
        )}

        <View style={{ height: bottomSafe + 90 }} />
      </ScrollView>

      {/* ── Bottom Sticky Bar ── */}
      <View style={[styles.bottomBar, { paddingBottom: bottomSafe + 10 }]}>
        {FEATURES.requirements && (
          <Pressable
            style={({ pressed }) => [styles.btnDemand, pressed && { opacity: 0.85 }]}
            onPress={handlePostDemand}>
            <Text style={styles.btnDemandText}>Post Demand</Text>
          </Pressable>
        )}

        <Pressable
          style={({ pressed }) => [styles.btnInquiry, pressed && { opacity: 0.88 }]}
          onPress={handleSendInquiry}>
          <Text style={styles.btnInquiryText}>Send Inquiry</Text>
        </Pressable>
      </View>

      {/* ── Write / Edit Review Modal ── */}
      <Modal visible={reviewModal} animationType="slide" transparent onRequestClose={() => setReviewModal(false)}>
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={[styles.modalSheet, { paddingBottom: bottomSafe + 16 }]}>
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>{myReview ? 'Edit your review' : 'Write a review'}</Text>
              <Pressable onPress={() => setReviewModal(false)} hitSlop={10}>
                <Ionicons name="close" size={21} color={SECONDARY} />
              </Pressable>
            </View>
            <Text style={styles.modalSub}>{biz.businessName}</Text>
            <View style={styles.starPickRow}>
              {[1, 2, 3, 4, 5].map(n => (
                <Pressable key={n} onPress={() => setDraftRating(n)} hitSlop={6}>
                  <Ionicons name="star" size={32} color={'#B45309'} />
                </Pressable>
              ))}
            </View>
            <TextInput
              style={styles.modalInput}
              placeholder="Share your experience (optional)"
              placeholderTextColor="#5E6466"
              value={draftComment}
              onChangeText={setDraftComment}
              multiline
              maxLength={1000}
            />
            <Pressable
              style={({ pressed }) => [styles.modalPrimaryBtn, pressed && { opacity: 0.88 }]}
              onPress={submitReview}
              disabled={savingReview}>
              {savingReview ? (
                <ActivityIndicator color="#000000" />
              ) : (
                <Text style={styles.modalPrimaryBtnText}>{myReview ? 'Update Review' : 'Submit Review'}</Text>
              )}
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ── Send Inquiry Modal ── */}
      <Modal visible={inquiryModal} animationType="slide" transparent onRequestClose={() => setInquiryModal(false)}>
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={[styles.modalSheet, { paddingBottom: bottomSafe + 16 }]}>
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>Send Inquiry</Text>
              <Pressable onPress={() => setInquiryModal(false)} hitSlop={10}>
                <Ionicons name="close" size={21} color={SECONDARY} />
              </Pressable>
            </View>
            <Text style={styles.modalSub}>To {biz.businessName}</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Write your message"
              placeholderTextColor="#5E6466"
              value={inquiryText}
              onChangeText={setInquiryText}
              multiline
              maxLength={1000}
            />
            <Pressable
              style={({ pressed }) => [styles.modalPrimaryBtn, pressed && { opacity: 0.88 }]}
              onPress={submitInquiry}
              disabled={sendingInquiry}>
              {sendingInquiry ? (
                <ActivityIndicator color="#000000" />
              ) : (
                <Text style={styles.modalPrimaryBtnText}>Send Inquiry</Text>
              )}
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BG },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: BG, gap: 12 },
  loadingText: { color: SECONDARY, fontSize: 14, fontWeight: '600' },
  notFoundText: { color: SECONDARY, fontSize: 14, fontWeight: '500' },
  backLink: { marginTop: 12, padding: 8 },
  backLinkText: { color: ORANGE_TEXT, fontWeight: '700', fontSize: 14 },

  scroll: { paddingBottom: 12 },

  /* Banner */
  bannerContainer: { height: 220, width: '100%', position: 'relative', backgroundColor: '#000000' },
  bannerImage: { width: '100%', height: '100%' },
  bannerPlaceholder: { width: '100%', height: '100%', backgroundColor: '#000000', justifyContent: 'center', alignItems: 'center' },
  bannerPlaceholderIcon: { fontSize: 60 },
  bannerHeaderRow: {
    position: 'absolute', top: 14, left: 16, right: 16,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  circleBtn: {
    width: 44,
    height: 44,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  circleBtnIcon: {
    fontSize: 18,
    textAlign: 'center',
  },
  circleBtnActive: { backgroundColor: '#FFEDE3', borderWidth: 1.5, borderColor: ORANGE },

  /* Info Card */
  infoCard: {
    backgroundColor: CARD,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    marginTop: -26,
    padding: 18,
    paddingBottom: 0,
    marginBottom: 14,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: BORDER,
  },
  bizHeaderRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  bizAvatarImage: { width: 68, height: 68, borderRadius: 16, marginRight: 14, borderWidth: 1, borderColor: BORDER, backgroundColor: '#F5F6F6' },
  bizAvatar: {
    width: 68, height: 68, borderRadius: 16, backgroundColor: ORANGE + '15',
    justifyContent: 'center', alignItems: 'center', marginRight: 14, borderWidth: 1, borderColor: BORDER,
  },
  bizAvatarText: { fontSize: 26, fontWeight: '800', color: ORANGE_TEXT },
  bizHeaderInfo: { flex: 1 },
  bizName: { fontSize: 18, fontWeight: '800', color: TEXT, letterSpacing: -0.3 },
  bizCategory: { fontSize: 13, color: SECONDARY, marginTop: 2 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6, gap: 4 },
  starText: { fontSize: 13, fontWeight: '700', color: TEXT },
  reviewsText: { fontSize: 12, color: SECONDARY },
  openBadge: { backgroundColor: '#ECFDF5', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, borderWidth: 1, borderColor: '#A7F3D0' },
  openBadgeText: { fontSize: 11, fontWeight: '700', color: GREEN },
  closedBadge: { backgroundColor: '#FEF2F2', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, borderWidth: 1, borderColor: '#FECACA' },
  closedBadgeText: { fontSize: 11, fontWeight: '700', color: '#C81E1E' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  followBtn: { borderWidth: 1.5, borderColor: ORANGE, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 4 },
  followBtnActive: { backgroundColor: ORANGE },
  followBtnText: { color: ORANGE_TEXT, fontSize: 11, fontWeight: '800' },
  followBtnTextActive: { color: '#FFF' },

  /* Demand Banner inside info card */
  demandBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFEDE3',
    borderRadius: 14,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#FFEDE3',
    gap: 10,
  },
  demandBannerTitle: { fontSize: 13, fontWeight: '700', color: TEXT },
  demandBannerSub: { fontSize: 11, color: SECONDARY, marginTop: 2 },
  demandBannerBtn: { backgroundColor: ORANGE, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, flexShrink: 0 },
  demandBannerBtnText: { color: '#000000', fontSize: 12, fontWeight: '800' },

  /* Quick actions */
  actionButtonsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 14,
    borderTopWidth: 1,
    borderColor: BORDER,
    marginBottom: 4,
  },
  actionBtnItem: { alignItems: 'center', width: 66 },
  actionIconCircle: { width: 48, height: 48, borderRadius: 24, justifyContent: 'center', alignItems: 'center', marginBottom: 6 },
  actionIconText: { fontSize: 20 },
  actionLabel: { fontSize: 11, fontWeight: '600', color: TEXT },

  /* Accordion section content */
  detailRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 12, gap: 10 },
  detailIcon: { fontSize: 16, marginTop: 1 },
  detailText: { fontSize: 13, color: TEXT, fontWeight: '500', flex: 1 },
  divider: { height: 1, backgroundColor: BORDER, marginVertical: 10 },
  descriptionText: { fontSize: 13, color: SECONDARY, lineHeight: 20 },

  serviceItem: { backgroundColor: '#F5F6F6', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: BORDER, marginBottom: 8 },
  serviceItemHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  serviceTitle: { fontSize: 14, fontWeight: '700', color: TEXT },
  serviceDesc: { fontSize: 12, color: SECONDARY, marginTop: 4 },
  servicePrice: { fontSize: 13, fontWeight: '800', color: ORANGE_TEXT },

  productGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  productCard: { width: '48%', backgroundColor: '#F5F6F6', borderRadius: 12, borderWidth: 1, borderColor: BORDER, padding: 8 },
  productImage: { width: '100%', aspectRatio: 1, borderRadius: 8, backgroundColor: '#F5F6F6' },
  productImagePlaceholder: { justifyContent: 'center', alignItems: 'center' },
  productName: { fontSize: 13, fontWeight: '700', color: TEXT, marginTop: 6 },
  productPrice: { fontSize: 13, fontWeight: '800', color: ORANGE_TEXT, marginTop: 2 },

  emptyTabBox: { alignItems: 'center', paddingVertical: 18 },
  emptyTabIcon: { fontSize: 28, marginBottom: 6 },
  emptyTabText: { color: TEXT, fontSize: 13, fontWeight: '600' },
  emptyTabSub: { color: SECONDARY, fontSize: 11, marginTop: 4, textAlign: 'center' },

  /* Reviews */
  ratingOverview: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 12 },
  ratingBigNum: { fontSize: 40, fontWeight: '900', color: TEXT },
  ratingStarRow: { fontSize: 16 },
  ratingTotal: { fontSize: 11, color: SECONDARY, marginTop: 2 },
  reviewItem: { backgroundColor: '#F5F6F6', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: BORDER },
  reviewHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  reviewAvatarCircle: { width: 34, height: 34, borderRadius: 17, backgroundColor: ORANGE + '20', justifyContent: 'center', alignItems: 'center' },
  reviewAvatarText: { fontSize: 14, fontWeight: '800', color: ORANGE_TEXT },
  reviewerName: { fontSize: 13, fontWeight: '700', color: TEXT },
  reviewTime: { fontSize: 11, color: SECONDARY, marginTop: 1 },
  reviewStars: { fontSize: 13 },
  reviewBody: { fontSize: 12, color: SECONDARY, lineHeight: 17 },
  breakdownRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 5 },
  breakdownLabel: { width: 26, fontSize: 12, fontWeight: '700', color: TEXT },
  breakdownTrack: { flex: 1, height: 7, borderRadius: 4, backgroundColor: '#F5F6F6', overflow: 'hidden' },
  breakdownFill: { height: '100%', backgroundColor: '#B45309', borderRadius: 4 },
  breakdownCount: { width: 26, fontSize: 11, color: SECONDARY, textAlign: 'right' },
  writeReviewBtn: {
    marginTop: 8, borderWidth: 1.5, borderColor: ORANGE, borderRadius: 12,
    paddingVertical: 10, alignItems: 'center', backgroundColor: '#FFEDE3',
  },
  writeReviewBtnText: { color: ORANGE_TEXT, fontWeight: '800', fontSize: 13 },

  /* Modals */
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: CARD, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20 },
  modalHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { fontSize: 17, fontWeight: '800', color: TEXT },
  modalClose: { fontSize: 20, color: SECONDARY, padding: 4 },
  modalSub: { fontSize: 13, color: SECONDARY, marginTop: 2, marginBottom: 14 },
  starPickRow: { flexDirection: 'row', justifyContent: 'center', gap: 10, marginBottom: 14 },
  starPick: { fontSize: 38, color: '#E4E6E7' },
  starPickOn: { color: '#B45309' },
  modalInput: {
    borderWidth: 1, borderColor: BORDER, borderRadius: 14, padding: 12, minHeight: 100,
    textAlignVertical: 'top', fontSize: 14, color: TEXT, backgroundColor: '#F5F6F6',
  },
  modalPrimaryBtn: { backgroundColor: ORANGE, borderRadius: 50, paddingVertical: 14, alignItems: 'center', marginTop: 16 },
  modalPrimaryBtnText: { color: '#000000', fontSize: 15, fontWeight: '800' },

  /* Bottom CTA card */
  postDemandFullCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: CARD,
    borderRadius: 16,
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: BORDER,
    gap: 12,
  },
  postDemandFullCardLeft: { flex: 1 },
  postDemandFullCardTitle: { fontSize: 14, fontWeight: '800', color: TEXT },
  postDemandFullCardSub: { fontSize: 11, color: SECONDARY, marginTop: 3, lineHeight: 16 },
  postDemandFullCardBtn: {
    backgroundColor: ORANGE, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10,
  },
  postDemandFullCardBtnText: { color: '#000000', fontSize: 12, fontWeight: '800' },

  /* Bottom Bar */
  bottomBar: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    paddingTop: 12,
    paddingHorizontal: 16,
    backgroundColor: CARD,
    borderTopWidth: 1,
    borderTopColor: BORDER,
    flexDirection: 'row',
    gap: 10,
  },
  btnDemand: {
    flex: 1,
    backgroundColor: '#FFEDE3',
    borderRadius: 50,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#FFEDE3',
  },
  btnDemandText: { color: ORANGE_TEXT, fontSize: 14, fontWeight: '800' },
  btnInquiry: {
    flex: 2,
    backgroundColor: ORANGE,
    borderRadius: 50,
    paddingVertical: 14,
    alignItems: 'center',
    shadowColor: ORANGE,
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  btnInquiryText: { color: '#FFF', fontSize: 15, fontWeight: '800' },
});
