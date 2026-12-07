/**
 * Admin API (see .claude/ADMIN-API.md) — the JSON versions of the admin web dashboard.
 * Every call returns the envelope's `data`; actions also return the server's `message`
 * so the screen can show it to the admin.
 */
import api from '@/lib/axios';

type Envelope<T> = { success: boolean; message?: string; data?: T };

export type Query = Record<string, string | number | boolean | undefined | null>;

const clean = (q: Query = {}) =>
  Object.fromEntries(Object.entries(q).filter(([, v]) => v !== undefined && v !== null && v !== ''));

export async function aGet<T>(path: string, query?: Query): Promise<T> {
  const res = await api.get<Envelope<T>>(path, { params: clean(query) });
  return res.data.data as T;
}

export type ActionResult<T = unknown> = { message: string; data?: T };

async function act<T>(
  method: 'post' | 'put' | 'patch' | 'delete',
  path: string,
  body?: unknown,
  multipart = false,
): Promise<ActionResult<T>> {
  const config = multipart ? { headers: { 'Content-Type': 'multipart/form-data' } } : undefined;
  const res =
    method === 'delete'
      ? await api.delete<Envelope<T>>(path, config)
      : await api[method]<Envelope<T>>(path, body ?? {}, config);
  return { message: res.data?.message || 'Done.', data: res.data?.data };
}

// ─────────────────────────── Paging shapes (§0.5) ───────────────────────────

export type PageInfo = { total: number; page: number; pageSize: number; totalPages: number };
/** Shape A — page inside `result`, plus `statusCounts` / `roleCounts`. */
export type ShapeA<T, Extra = object> = { result: { items: T[] } & PageInfo } & Extra;
/** Shape B — page at the top of `data`, plus `counts`. */
export type ShapeB<T> = { items: T[]; counts?: Record<string, number> } & PageInfo;

/** One normalised page for the list screens. */
export type Page<T> = { items: T[]; total: number; page: number; totalPages: number; counts?: Record<string, number> };

export const fromA = <T>(d: ShapeA<T, { statusCounts?: Record<string, number>; roleCounts?: Record<string, number> }>): Page<T> => ({
  items: d?.result?.items ?? [],
  total: d?.result?.total ?? 0,
  page: d?.result?.page ?? 1,
  totalPages: d?.result?.totalPages ?? 1,
  counts: d?.statusCounts ?? d?.roleCounts,
});
export const fromB = <T>(d: ShapeB<T>): Page<T> => ({
  items: d?.items ?? [],
  total: d?.total ?? 0,
  page: d?.page ?? 1,
  totalPages: d?.totalPages ?? 1,
  counts: d?.counts,
});

// ─────────────────────────── 1. Dashboard ───────────────────────────

export type LoyaltyBadges = { toReview: number; openFraud: number; toFulfil: number; openTickets: number };

export type DashboardOverview = {
  customers: number;
  businessOwners: number;
  totalUsers: number;
  newUsers7: number;
  newUsersPrev7: number;
  businesses: number;
  pendingBusinesses: number;
  newBusinesses7: number;
  newBusinessesPrev7: number;
  demands: number;
  openDemands: number;
  newDemands7: number;
  newDemandsPrev7: number;
  responses: number;
  acceptedResponses: number;
  inquiries: number;
  reviews: number;
  averageRating: number;
  revenueTotal: number;
  revenueThisMonth: number;
  revenueLastMonth: number;
  activePaidSubscriptions: number;
  businessStatus?: Record<string, number>;
  daily?: { date: string; users?: number; businesses?: number; demands?: number }[];
  revenueByMonth?: { label: string; amount: number; count: number }[];
  topCategories?: { name?: string; categoryName?: string; count?: number; businessCount?: number }[];
  missingTables?: string[];
};

export type Dashboard = { overview: DashboardOverview; pendingCompanies: number; loyaltyBadges: LoyaltyBadges | null };

export const getDashboard = () => aGet<Dashboard>('/admin/dashboard');

export type ActivityItem = {
  kind: string;
  userId?: number;
  userName?: string;
  businessId?: number;
  businessName?: string;
  refId?: number;
  refText?: string;
  at: string;
};
export const getActivity = (kind?: string, page = 1, pageSize = 40) =>
  aGet<{ kinds: string[]; kind?: string; page: number; hasMore: boolean; items: ActivityItem[] }>('/admin/activity', {
    kind,
    page,
    pageSize,
  });

export const globalSearch = (q: string) =>
  aGet<{ query: string; users: UserRow[]; businesses: BusinessRow[]; demands: DemandCard[] }>('/admin/search', { q });

// ─────────────────────────── 2. Customers ───────────────────────────

export type UserRow = {
  userId: number;
  fullName: string;
  email?: string;
  phoneNumber?: string;
  city?: string;
  state?: string;
  role: string;
  status: string;
  createdAt: string;
  demandCount?: number;
  businessId?: number | null;
  businessName?: string | null;
};

export const getCustomers = async (q: Query) => fromA<UserRow>(await aGet('/admin/customers', q));

export type CustomerDetail = {
  detail: {
    user: UserRow;
    address?: string;
    pincode?: string;
    country?: string;
    gender?: string;
    dateOfBirth?: string;
    updatedAt?: string;
    passwordIsLegacy?: boolean;
    isOtpAccount?: boolean;
    ownedBusiness?: BusinessRow | null;
    demands?: DemandCard[];
    reviews?: ReviewRow[];
    inquiries?: InquiryRow[];
    likesGiven?: number;
  };
  loyalty: {
    wallet: {
      availablePoints: number;
      lockedPoints: number;
      lifetimeEarned: number;
      lifetimeRedeemed: number;
      lifetimeExpired: number;
      lifetimeReversed: number;
    };
    claims?: AdminClaim[];
    redemptions?: AdminRedemption[];
    openFlags?: number;
  } | null;
};
export const getCustomer = (id: number | string) => aGet<CustomerDetail>(`/admin/customers/${id}`);
export const setCustomerStatus = (id: number, status: 'Active' | 'Inactive') =>
  act('patch', `/admin/customers/${id}/status`, { status });
export const setCustomerPassword = (id: number, newPassword: string) =>
  act('patch', `/admin/customers/${id}/password`, { newPassword });

// ─────────────────────────── 3. Companies ───────────────────────────

export type BusinessRow = {
  businessId: number;
  businessName: string;
  ownerUserId?: number;
  ownerName?: string;
  email?: string;
  phoneNumber?: string;
  city?: string;
  state?: string;
  status: string;
  description?: string;
  categories?: string;
  coverImage?: string | null;
  rating?: number;
  reviewCount?: number;
  responseCount?: number;
  followerCount?: number;
  inquiryCount?: number;
  viewCount?: number;
  planName?: string | null;
  planPrice?: number | null;
  isPro?: boolean;
  createdAt: string;
};

export const getCompanies = async (q: Query) =>
  fromA<BusinessRow>(await aGet('/admin/companies', q)) as Page<BusinessRow>;

export type CompanyDetail = {
  detail: {
    business: Record<string, any> & {
      address?: string;
      website?: string;
      whatsAppNumber?: string;
      openingTime?: string;
      closingTime?: string;
      workingDays?: string;
      rejectionReason?: string;
      approvedAt?: string;
    };
    row: BusinessRow;
    images?: { imageUrl: string }[];
  };
  loyalty: MerchantDetail | null;
};
export const getCompany = (id: number | string) => aGet<CompanyDetail>(`/admin/companies/${id}`);
export const approveCompany = (id: number) => act('patch', `/Businesses/admin/${id}/approve`);
export const rejectCompany = (id: number, rejectionReason: string) =>
  act('patch', `/Businesses/admin/${id}/reject`, { rejectionReason });
export const suspendCompany = (id: number) => act('patch', `/Businesses/admin/${id}/suspend`);

// ─────────────────────────── 4–5. Requirements, responses, inquiries, reviews ───────────────────────────

export type DemandCard = {
  demandId: number;
  title: string;
  description?: string;
  userId: number;
  userName?: string;
  categoryId?: number;
  categoryName?: string;
  city?: string;
  state?: string;
  budget?: number | null;
  status: string;
  createdAt: string;
  coverImage?: string | null;
  imageCount?: number;
  responseCount?: number;
  likeCount?: number;
  commentCount?: number;
  viewCount?: number;
};
export type ResponseRow = {
  responseId: number;
  demandId: number;
  demandTitle?: string;
  customerId?: number;
  customerName?: string;
  businessId?: number;
  businessName?: string;
  message?: string;
  status: string;
  createdAt: string;
};
export type InquiryRow = {
  inquiryId: number;
  businessId: number;
  businessName?: string;
  userId?: number;
  userName?: string;
  userPhone?: string;
  message?: string;
  status: string;
  createdAt: string;
};
export type ReviewRow = {
  reviewId: number;
  businessId: number;
  businessName?: string;
  userId?: number;
  userName?: string;
  rating: number;
  comment?: string;
  createdAt: string;
};

export const getRequirements = async (q: Query) => fromA<DemandCard>(await aGet('/admin/requirements', q));
export type RequirementDetail = {
  demand: DemandCard;
  address?: string;
  pincode?: string;
  customerPhone?: string;
  customerEmail?: string;
  images?: string[];
  responses?: ResponseRow[];
  comments?: { commentId: number; userId?: number; userName?: string; comment: string; createdAt: string }[];
};
export const getRequirement = (id: number | string) => aGet<RequirementDetail>(`/admin/requirements/${id}`);
export const setRequirementStatus = (id: number, status: 'Open' | 'Closed' | 'Cancelled') =>
  act('patch', `/admin/requirements/${id}/status`, { status });
export const deleteComment = (commentId: number) => act('delete', `/admin/comments/${commentId}`);

export const getResponses = async (q: Query) => fromA<ResponseRow>(await aGet('/admin/responses', q));
export const getInquiries = async (q: Query) => fromA<InquiryRow>(await aGet('/admin/inquiries', q));
export const getReviews = async (q: Query) => {
  const d = await aGet<ShapeA<ReviewRow, { ratingBreakdown?: Record<string, number> }>>('/admin/reviews', q);
  return { ...fromA<ReviewRow>(d), ratingBreakdown: d?.ratingBreakdown };
};
export const deleteReview = (reviewId: number) => act('delete', `/admin/reviews/${reviewId}`);

// ─────────────────────────── 6. Payments ───────────────────────────

export type PaymentRow = {
  paymentId: number;
  businessId?: number;
  businessName?: string;
  planName?: string;
  amount: number;
  currency?: string;
  status: string;
  orderId?: string;
  paymentIdFromGateway?: string;
  paidAt?: string | null;
  createdAt: string;
};
export type PaymentsOverview = {
  payments: ShapeA<PaymentRow>['result'];
  activeSubscriptions?: {
    subscriptionId: number;
    businessName?: string;
    planName?: string;
    price?: number;
    startDate?: string;
    endDate?: string;
    status?: string;
  }[];
  revenueTotal: number;
  revenueThisMonth: number;
  successCount: number;
  failedCount: number;
  pendingCount: number;
  revenueByMonth?: { label: string; amount: number; count: number }[];
  planMix?: Record<string, number>;
};
export const getPaymentsOverview = (q: Query) => aGet<PaymentsOverview>('/admin/payments/overview', q);

// ─────────────────────────── 9. Loyalty ───────────────────────────

export type AdminClaim = {
  rewardTransactionId: number;
  txnRef: string;
  userId: number;
  customerName?: string;
  customerPhone?: string;
  businessId: number;
  businessName?: string;
  billAmount: number;
  originalBillAmount: number;
  billNumber?: string | null;
  billImageUrl?: string | null;
  points: number;
  originalPoints: number;
  pointsPerRupeeApplied?: number;
  commissionPercentApplied?: number;
  merchantLiability?: number;
  status: string;
  claimedAt: string;
  lockUntil: string;
  actionDeadline: string;
  actionedAt?: string | null;
  actionReason?: string | null;
  autoApprovedAt?: string | null;
  deviceId?: string | null;
  ipAddress?: string | null;
};

export type LoyaltyOverview = {
  pointsIssued: number;
  pointsLocked: number;
  pointsAvailable: number;
  pointsRedeemed: number;
  pointsExpired: number;
  pointsReversed: number;
  customersWithPoints: number;
  claimsToday: number;
  claims7: number;
  claims30: number;
  billTotal30: number;
  pendingReview: number;
  rolledBack30: number;
  corrected30: number;
  merchantsEnrolled: number;
  merchantsActive: number;
  merchantsInactive: number;
  merchantsSuspended: number;
  totalOutstanding: number;
  settled30: number;
  openFraudFlags: number;
  redemptionsToFulfil: number;
  openTickets: number;
  liveRewards: number;
  pointValue: number;
  daily?: { date: string; credited: number; redeemed: number; claims: number }[];
  recentClaims?: AdminClaim[];
  atRiskMerchants?: { account?: MerchantAccount; businessId?: number; businessName?: string; outstandingAmount?: number; amountLimit?: number }[];
};
export const getLoyaltyOverview = () => aGet<LoyaltyOverview>('/admin/loyalty/overview');
export const getLoyaltyBadges = () => aGet<LoyaltyBadges>('/admin/loyalty/badges');

export const getClaims = async (q: Query) => fromB<AdminClaim>(await aGet('/admin/loyalty/claims', q));
export type ClaimDetail = {
  txn: AdminClaim;
  history?: {
    action: string;
    oldBillAmount?: number | null;
    newBillAmount?: number | null;
    oldPoints?: number | null;
    newPoints?: number | null;
    actorName?: string;
    actorType?: string;
    reason?: string | null;
    createdAt: string;
  }[];
  batch?: { pointsRemaining?: number; unlocksAt?: string; expiresAt?: string; status?: string } | null;
  card?: { status?: string; bonusPoints?: number | null } | null;
  flags?: FraudFlag[];
  ruleName?: string;
  settlementRef?: string | null;
};
export const getClaim = (ref: string) => aGet<ClaimDetail>(`/admin/loyalty/claims/${encodeURIComponent(ref)}`);
export const approveClaim = (ref: string, reason?: string) =>
  act<AdminClaim>('post', `/admin/loyalty/claims/${encodeURIComponent(ref)}/approve`, reason ? { reason } : {});
export const correctClaim = (ref: string, correctBillAmount: number, reason: string) =>
  act<AdminClaim>('post', `/admin/loyalty/claims/${encodeURIComponent(ref)}/correct`, { correctBillAmount, reason });
export const rollbackClaim = (ref: string, reason: string) =>
  act<AdminClaim>('post', `/admin/loyalty/claims/${encodeURIComponent(ref)}/rollback`, { reason });

export type MerchantAccount = {
  businessId: number;
  businessName: string;
  ownerUserId?: number;
  businessStatus?: string;
  isEnrolled: boolean;
  amountLimit: number;
  settlementCycleDays: number;
  outstandingAmount: number;
  outstandingSince?: string | null;
  dueBy?: string | null;
  roomLeft: number;
  loyaltyStatus: string;
  inactiveReason?: string | null;
  inactiveSince?: string | null;
  lastSettledAt?: string | null;
  createdAt?: string;
};
export type MerchantQr = {
  qrCodeId: number;
  label: string;
  qrToken: string;
  qrPayload: string;
  isActive: boolean;
  createdAt: string;
  revokedAt?: string | null;
};
export type LedgerRow = { entryType: string; amount: number; balanceAfter: number; reference?: string; note?: string; createdAt: string };
export type MerchantDetail = {
  account: MerchantAccount;
  effectiveRule?: Rule | null;
  pointsPer100Rupees?: number;
  pendingReview?: number;
  qrCodes?: MerchantQr[];
  recentClaims?: AdminClaim[];
  settlements?: SettlementRow[];
  ledger?: LedgerRow[];
  statusHistory?: { status?: string; fromStatus?: string; toStatus?: string; reason?: string; createdAt: string }[];
};
export type MerchantListItem = { account: MerchantAccount; pendingReview: number; claims30: number; lastClaimAt?: string | null; city?: string };
export const getMerchants = (q: Query) =>
  aGet<{
    merchants: MerchantListItem[];
    enrollable: { businessId: number; businessName: string; city?: string }[];
    defaults: { amountLimit: number; settlementCycleDays: number };
  }>('/admin/loyalty/merchants', q);
export const getMerchant = (id: number | string) => aGet<MerchantDetail>(`/admin/loyalty/merchants/${id}`);
export const enrollMerchant = (businessId: number, amountLimit?: number, settlementCycleDays?: number) =>
  act('post', '/admin/loyalty/merchants/enroll', { businessId, amountLimit, settlementCycleDays });
export const setMerchantLimits = (id: number, amountLimit: number, settlementCycleDays: number) =>
  act('put', `/admin/loyalty/merchants/${id}/limits`, { amountLimit, settlementCycleDays });
export const suspendMerchant = (id: number, reason?: string) =>
  act('post', `/admin/loyalty/merchants/${id}/suspend`, reason ? { reason } : {});
export const unsuspendMerchant = (id: number) => act('post', `/admin/loyalty/merchants/${id}/unsuspend`);
export const unenrollMerchant = (id: number) => act('post', `/admin/loyalty/merchants/${id}/unenroll`);
export const createMerchantQr = (id: number, label?: string) =>
  act<MerchantQr>('post', `/admin/loyalty/merchants/${id}/qr-codes`, label ? { label } : {});
export const revokeMerchantQr = (id: number, qrCodeId: number) =>
  act('post', `/admin/loyalty/merchants/${id}/qr-codes/${qrCodeId}/revoke`);

export type SettlementRow = {
  merchantSettlementId: number;
  settlementRef: string;
  businessId: number;
  businessName?: string;
  amount: number;
  transactionCount: number;
  periodFrom?: string | null;
  periodTo?: string | null;
  status: string;
  paymentGateway?: string;
  gatewayOrderId?: string;
  gatewayPaymentId?: string | null;
  paidAt?: string | null;
  createdAt: string;
};
export const getSettlements = async (q: Query) => fromB<SettlementRow>(await aGet('/admin/loyalty/settlements', q));

export type Rule = {
  rewardRuleId: number;
  ruleName: string;
  scope: 'Global' | 'Category' | 'Business' | string;
  categoryId?: number | null;
  categoryName?: string | null;
  businessId?: number | null;
  businessName?: string | null;
  pointsPerRupee?: number;
  pointsPer100Rupees: number;
  maxPointsPerClaim?: number | null;
  minBillAmount?: number | null;
  commissionPercent?: number | null;
  validFrom?: string | null;
  validTo?: string | null;
  isActive: boolean;
  createdAt?: string;
};
export type RuleBody = {
  ruleName: string;
  scope: string;
  categoryId?: number | null;
  businessId?: number | null;
  pointsPer100Rupees: number;
  maxPointsPerClaim?: number | null;
  minBillAmount?: number | null;
  commissionPercent?: number | null;
  validFrom?: string | null;
  validTo?: string | null;
  isActive: boolean;
};
export const getRules = () =>
  aGet<{ rules: Rule[]; categories: { categoryId: number; name: string }[]; businesses: { businessId: number; name: string }[] }>(
    '/admin/loyalty/rules',
  );
export const createRule = (b: RuleBody) => act('post', '/admin/loyalty/rules', b);
export const updateRule = (id: number, b: RuleBody) => act('put', `/admin/loyalty/rules/${id}`, b);
export const setRuleActive = (id: number, active: boolean) => act('patch', `/admin/loyalty/rules/${id}/active`, { active });
export const deleteRule = (id: number) => act('delete', `/admin/loyalty/rules/${id}`);

export type RewardItem = {
  rewardItemId: number;
  rewardCategoryId: number;
  categoryName?: string;
  partnerBusinessId?: number | null;
  partnerName?: string | null;
  title: string;
  description?: string | null;
  imageUrl?: string | null;
  pointsCost: number;
  mrpAmount?: number | null;
  fulfilmentType: string;
  stockQuantity?: number | null;
  perUserLimit?: number | null;
  validFrom?: string | null;
  validTo?: string | null;
  terms?: string | null;
  displayOrder?: number | null;
  isActive: boolean;
  codesAvailable?: number;
  redeemedCount?: number;
  remaining?: number | null;
};
export type RewardCategory = { rewardCategoryId: number; name: string; displayOrder?: number; isActive: boolean };
export const getRewardsAdmin = (q: Query) =>
  aGet<{
    items: RewardItem[];
    categories: RewardCategory[];
    businesses: { businessId: number; name: string }[];
    fulfilmentTypes: string[];
  }>('/admin/loyalty/rewards', q);
export const getRewardAdmin = (id: number | string) =>
  aGet<{ item: RewardItem; codes: { available: number; assigned: number; void: number; expired: number } }>(
    `/admin/loyalty/rewards/${id}`,
  );
export const saveReward = (form: FormData, id?: number) =>
  id ? act<RewardItem>('put', `/admin/loyalty/rewards/${id}`, form, true) : act<RewardItem>('post', '/admin/loyalty/rewards', form, true);
export const setRewardActive = (id: number, active: boolean) => act('patch', `/admin/loyalty/rewards/${id}/active`, { active });
export const deleteReward = (id: number) => act('delete', `/admin/loyalty/rewards/${id}`);
export const addRewardCodes = (id: number, codes: string, expiresAt?: string) =>
  act<{ added: number; skipped: number }>('post', `/admin/loyalty/rewards/${id}/codes`, { codes, expiresAt: expiresAt || undefined });
export const saveRewardCategory = (b: { name: string; displayOrder?: number; isActive: boolean }, id?: number) =>
  id ? act('put', `/admin/loyalty/reward-categories/${id}`, b) : act('post', '/admin/loyalty/reward-categories', b);
export const deleteRewardCategory = (id: number) => act('delete', `/admin/loyalty/reward-categories/${id}`);

export type AdminRedemption = {
  redemptionId: number;
  redemptionRef: string;
  userId: number;
  customerName?: string;
  customerPhone?: string;
  rewardItemId: number;
  rewardTitle: string;
  rewardImageUrl?: string | null;
  fulfilmentType: string;
  quantity: number;
  pointsSpent: number;
  status: string;
  deliveryName?: string | null;
  deliveryPhone?: string | null;
  deliveryAddress?: string | null;
  fulfilledAt?: string | null;
  cancelledAt?: string | null;
  cancelReason?: string | null;
  createdAt: string;
  codes?: { code?: string; pin?: string | null }[] | string[];
};
export const getRedemptionsAdmin = async (q: Query) => fromB<AdminRedemption>(await aGet('/admin/loyalty/redemptions', q));
export const fulfilRedemption = (ref: string) => act('post', `/admin/loyalty/redemptions/${encodeURIComponent(ref)}/fulfil`);
export const cancelRedemptionAdmin = (ref: string, reason?: string) =>
  act('post', `/admin/loyalty/redemptions/${encodeURIComponent(ref)}/cancel`, reason ? { reason } : {});

export type WalletRow = {
  userId: number;
  customerName?: string;
  phoneNumber?: string;
  availablePoints: number;
  lockedPoints: number;
  availableValueInRupees?: number;
  lifetimeEarned: number;
  lifetimeRedeemed: number;
  lifetimeExpired: number;
  lifetimeReversed: number;
  nextUnlockAt?: string | null;
};
export const getWallets = async (q: Query) => fromB<WalletRow>(await aGet('/admin/loyalty/wallets', q));
export const creditWallet = (userId: number, points: number, reason: string) =>
  act('post', `/admin/loyalty/wallets/${userId}/credit`, { points, reason });

export type FraudFlag = {
  fraudFlagId: number;
  rewardTransactionId?: number;
  txnRef?: string;
  userId?: number;
  customerName?: string;
  businessId?: number;
  businessName?: string;
  ruleCode: string;
  severity: string;
  details?: string;
  status: string;
  reviewedBy?: string | number | null;
  reviewedAt?: string | null;
  createdAt: string;
};
export const getFraud = async (q: Query) => fromB<FraudFlag>(await aGet('/admin/loyalty/fraud', q));
export const reviewFraud = (id: number, status: 'Dismissed' | 'Confirmed' | 'Open') =>
  act('patch', `/admin/loyalty/fraud/${id}`, { status });

export type Setting = {
  key: string;
  value: string;
  description?: string;
  updatedAt?: string;
  editable: boolean;
  min?: number | null;
  max?: number | null;
  wholeNumber?: boolean;
};
export const getLoyaltySettings = () => aGet<Setting[]>('/admin/loyalty/settings');
export const saveLoyaltySettings = (values: Record<string, string>) => act('put', '/admin/loyalty/settings', { values });

export type AuditRow = {
  auditLogId: number;
  actorUserId?: number;
  actorName?: string;
  actorRole?: string;
  action: string;
  entityType: string;
  entityId?: string | number;
  oldValues?: string | null;
  newValues?: string | null;
  ipAddress?: string | null;
  createdAt: string;
};
export const getAudit = async (q: Query) => fromB<AuditRow>(await aGet('/admin/loyalty/audit', q));

// ─────────────────────────── 10. Support ───────────────────────────

export type AdminTicket = {
  supportTicketId: number;
  ticketRef: string;
  userId?: number;
  userName?: string;
  userPhone?: string;
  businessId?: number | null;
  businessName?: string | null;
  txnRef?: string | null;
  redemptionRef?: string | null;
  category: string;
  subject: string;
  status: string;
  priority: string;
  createdAt: string;
  updatedAt: string;
  closedAt?: string | null;
  messageCount: number;
  messages?: { senderName: string; senderType: string; message: string; attachmentUrl?: string | null; createdAt: string }[];
};
export const getTicketsAdmin = async (q: Query) => fromB<AdminTicket>(await aGet('/admin/support/tickets', q));
export const getTicketAdmin = (ref: string) => aGet<AdminTicket>(`/admin/support/tickets/${encodeURIComponent(ref)}`);
export const replyTicketAdmin = (ref: string, message: string, status?: string) =>
  act('post', `/admin/support/tickets/${encodeURIComponent(ref)}/reply`, { message, status: status || undefined });
export const updateTicketAdmin = (ref: string, b: { status?: string; priority?: string }) =>
  act('patch', `/admin/support/tickets/${encodeURIComponent(ref)}`, b);
