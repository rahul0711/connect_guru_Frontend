/**
 * Connect Guru Loyalty & Rewards API — see LOYALTY-API.md.
 * Customer (scan, claim, wallet), rewards marketplace, merchant (QR, bills, dues, settlement) and support.
 */
import api from '@/lib/axios';

type Envelope<T> = { success: boolean; message?: string; data?: T };
export type Paged<T> = { items: T[]; page: number; pageSize: number; total: number };

const unwrap = <T>(res: { data: Envelope<T> }): T => res.data.data as T;

/** A UUID v4 for `clientRequestId` — generated once per "Get rewards" tap so retries never double-claim. */
export function newRequestId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

// ─────────────────────────── Customer ───────────────────────────

export type QrPreview = {
  businessId: number;
  businessName: string;
  city?: string | null;
  categories?: string | null;
  imageUrl?: string | null;
  canEarn: boolean;
  message: string;
  pointsPer100Rupees: number;
  minBillAmount: number;
  lockHours: number;
};

export type ClaimStatus = 'Pending' | 'Approved' | 'AutoApproved' | 'Corrected' | 'RolledBack' | 'Rejected' | string;

export type ScratchCard = {
  scratchCardId: number;
  status: 'Unscratched' | 'Scratched' | 'Expired' | 'Cancelled' | string;
  bonusPoints: number | null;
  createdAt: string;
  expiresAt: string;
  /** present on the scratch response */
  message?: string;
};

export type ClaimHistoryRow = {
  action: 'Created' | 'Approved' | 'Corrected' | 'RolledBack' | 'AutoApproved' | string;
  oldBillAmount?: number | null;
  newBillAmount?: number | null;
  oldPoints?: number | null;
  newPoints?: number | null;
  reason?: string | null;
  actorType?: string | null;
  createdAt: string;
};

export type Claim = {
  txnRef: string;
  businessId: number;
  businessName: string;
  billAmount: number;
  originalBillAmount: number;
  billNumber?: string | null;
  billImageUrl?: string | null;
  points: number;
  originalPoints: number;
  status: ClaimStatus;
  claimedAt: string;
  lockUntil: string;
  actionDeadline: string;
  isLocked: boolean;
  canMerchantAct: boolean;
  actionReason?: string | null;
  actionedAt?: string | null;
  scratchCard?: ScratchCard | null;
  history?: ClaimHistoryRow[];
  /** merchant view only */
  customerName?: string | null;
  customerPhoneMasked?: string | null;
  merchantLiability?: number | null;
};

export type Wallet = {
  availablePoints: number;
  lockedPoints: number;
  expiringSoonPoints: number;
  nextExpiryAt?: string | null;
  nextUnlockAt?: string | null;
  pointValueInRupees: number;
  availableValueInRupees: number;
  lifetimeEarned: number;
  lifetimeRedeemed: number;
  lifetimeExpired: number;
  lifetimeReversed: number;
  unscratchedCards: number;
  lockHours: number;
  expiryMonths: number;
  expiryReminderDays: number;
};

export type WalletEntry = {
  entryType: 'Credit' | 'Correction' | 'Reversal' | 'Unlock' | 'Bonus' | 'Adjustment' | 'Redeem' | 'Refund' | 'Expiry' | string;
  title: string;
  points: number;
  availableAfter: number;
  lockedAfter: number;
  referenceType?: string | null;
  reference?: string | null;
  createdAt: string;
};

/** GET /loyalty/qr/preview — public; call right after the camera reads a QR. */
export async function previewQr(code: string): Promise<QrPreview> {
  return unwrap(await api.get<Envelope<QrPreview>>('/loyalty/qr/preview', { params: { code } }));
}

export type ClaimRequest = {
  qrCode: string;
  billAmount: number;
  billNumber?: string;
  clientRequestId: string;
  deviceId?: string;
  latitude?: number;
  longitude?: number;
};

/** POST /loyalty/claims — "Get rewards". Returns the claim and the server's congratulation message. */
export async function createClaim(body: ClaimRequest): Promise<{ claim: Claim; message?: string }> {
  const res = await api.post<Envelope<Claim>>('/loyalty/claims', body);
  return { claim: res.data.data as Claim, message: res.data.message };
}

export async function getMyClaims(page = 1, pageSize = 20): Promise<Paged<Claim>> {
  return unwrap(await api.get<Envelope<Paged<Claim>>>('/loyalty/claims', { params: { page, pageSize } }));
}

/** txnRef = "CG-…" or the numeric id from a notification */
export async function getClaim(txnRef: string | number): Promise<Claim> {
  return unwrap(await api.get<Envelope<Claim>>(`/loyalty/claims/${encodeURIComponent(String(txnRef))}`));
}

/** POST /loyalty/claims/{ref}/bill-image — multipart field `image`, max 5 MB */
export async function uploadBillImage(txnRef: string, uri: string, mimeType = 'image/jpeg'): Promise<Claim> {
  const form = new FormData();
  const ext = mimeType.split('/')[1] ?? 'jpg';
  form.append('image', { uri, name: `bill.${ext}`, type: mimeType } as unknown as Blob);
  const res = await api.post<Envelope<Claim>>(`/loyalty/claims/${encodeURIComponent(txnRef)}/bill-image`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data.data as Claim;
}

export async function getWallet(): Promise<Wallet> {
  return unwrap(await api.get<Envelope<Wallet>>('/loyalty/wallet'));
}

export async function getWalletHistory(page = 1, pageSize = 30): Promise<Paged<WalletEntry>> {
  return unwrap(await api.get<Envelope<Paged<WalletEntry>>>('/loyalty/wallet/history', { params: { page, pageSize } }));
}

export async function getScratchCards(): Promise<ScratchCard[]> {
  return unwrap(await api.get<Envelope<ScratchCard[]>>('/loyalty/scratch-cards')) ?? [];
}

export async function scratchCard(id: number): Promise<ScratchCard> {
  const res = await api.post<Envelope<ScratchCard>>(`/loyalty/scratch-cards/${id}/scratch`, {});
  return { ...(res.data.data as ScratchCard), message: res.data.message };
}

// ─────────────────────────── Marketplace ───────────────────────────

export type RewardCategory = { rewardCategoryId: number; name: string; iconUrl?: string | null; itemCount: number };

export type FulfilmentType = 'VoucherCode' | 'Physical' | 'PartnerRedeem' | 'Digital' | string;

export type RewardItem = {
  rewardItemId: number;
  rewardCategoryId: number;
  categoryName: string;
  title: string;
  description?: string | null;
  imageUrl?: string | null;
  pointsCost: number;
  mrpAmount?: number | null;
  fulfilmentType: FulfilmentType;
  needsDeliveryAddress: boolean;
  remaining: number | null;
  inStock: boolean;
  perUserLimit?: number | null;
  validTo?: string | null;
  terms?: string | null;
  partnerName?: string | null;
};

export type Voucher = { code: string; pin?: string | null; expiresAt?: string | null };

export type Redemption = {
  redemptionRef: string;
  rewardItemId: number;
  rewardTitle: string;
  rewardImageUrl?: string | null;
  fulfilmentType: FulfilmentType;
  quantity: number;
  pointsSpent: number;
  status: 'Confirmed' | 'Fulfilled' | 'Cancelled' | string;
  canCancel: boolean;
  deliveryName?: string | null;
  deliveryPhone?: string | null;
  deliveryAddress?: string | null;
  createdAt: string;
  fulfilledAt?: string | null;
  cancelledAt?: string | null;
  cancelReason?: string | null;
  vouchers?: Voucher[];
};

export async function getRewardCategories(): Promise<RewardCategory[]> {
  return unwrap(await api.get<Envelope<RewardCategory[]>>('/loyalty/rewards/categories')) ?? [];
}

export async function getRewards(params: { categoryId?: number; maxPoints?: number; q?: string } = {}): Promise<RewardItem[]> {
  return unwrap(await api.get<Envelope<RewardItem[]>>('/loyalty/rewards', { params })) ?? [];
}

export async function getReward(id: number): Promise<RewardItem> {
  return unwrap(await api.get<Envelope<RewardItem>>(`/loyalty/rewards/${id}`));
}

export type RedeemRequest = {
  rewardItemId: number;
  quantity?: number;
  deliveryName?: string;
  deliveryPhone?: string;
  deliveryAddress?: string;
};

export async function redeemReward(body: RedeemRequest): Promise<Redemption> {
  return unwrap(await api.post<Envelope<Redemption>>('/loyalty/redemptions', body));
}

export async function getMyRedemptions(): Promise<Redemption[]> {
  return unwrap(await api.get<Envelope<Redemption[]>>('/loyalty/redemptions')) ?? [];
}

export async function getRedemption(ref: string): Promise<Redemption> {
  return unwrap(await api.get<Envelope<Redemption>>(`/loyalty/redemptions/${encodeURIComponent(ref)}`));
}

export async function cancelRedemption(ref: string, reason?: string): Promise<Redemption> {
  return unwrap(
    await api.post<Envelope<Redemption>>(`/loyalty/redemptions/${encodeURIComponent(ref)}/cancel`, reason ? { reason } : {}),
  );
}

// ─────────────────────────── Merchant ───────────────────────────

export type MerchantAccount = {
  businessId: number;
  businessName: string;
  loyaltyStatus: 'Active' | 'Inactive' | 'Suspended' | 'NotEnrolled' | string;
  inactiveReason?: 'AmountLimit' | 'DateLimit' | 'Admin' | string | null;
  statusMessage: string;
  outstandingAmount: number;
  amountLimit: number;
  roomLeft: number;
  settlementCycleDays: number;
  outstandingSince?: string | null;
  dueBy?: string | null;
  lastSettledAt?: string | null;
  pendingReviewCount: number;
  pointsPer100Rupees: number;
  commissionPercent: number;
  actionWindowHours: number;
};

export type MerchantQr = {
  qrCodeId: number;
  label: string;
  qrToken: string;
  qrPayload: string;
  isActive: boolean;
  createdAt: string;
};

export type MerchantClaimFilter = 'ToReview' | 'Pending' | 'Approved' | 'AutoApproved' | 'Corrected' | 'RolledBack' | 'Rejected' | '';

export type MerchantReport = {
  days: number;
  claims: number;
  uniqueCustomers: number;
  billTotal: number;
  pointsIssued: number;
  duesAdded: number;
  corrected: number;
  rolledBack: number;
  pendingReview: number;
  repeatCustomers: number;
  daily: { date: string; claims: number; billTotal: number; points: number }[];
};

export type LedgerEntry = {
  entryType: 'Liability' | 'Correction' | 'Rollback' | 'Settlement' | string;
  amount: number;
  balanceAfter: number;
  reference?: string | null;
  note?: string | null;
  createdAt: string;
};

export type SettlementOrder = {
  settlementRef: string;
  razorpayOrderId: string;
  razorpayKeyId: string;
  amount: number;
  amountInPaise: number;
  currency: string;
  transactionCount: number;
};

export type Settlement = {
  settlementRef: string;
  amount: number;
  transactionCount: number;
  status: 'Created' | 'Paid' | 'Failed' | 'Cancelled' | string;
  razorpayOrderId?: string | null;
  razorpayPaymentId?: string | null;
  periodFrom?: string | null;
  periodTo?: string | null;
  paidAt?: string | null;
  createdAt: string;
};

const M = '/loyalty/merchant';

export async function getMerchantAccount(): Promise<MerchantAccount> {
  return unwrap(await api.get<Envelope<MerchantAccount>>(`${M}/account`));
}

export async function getMerchantQrCodes(): Promise<MerchantQr[]> {
  return unwrap(await api.get<Envelope<MerchantQr[]>>(`${M}/qr-codes`)) ?? [];
}

export async function createMerchantQr(label?: string): Promise<MerchantQr> {
  return unwrap(await api.post<Envelope<MerchantQr>>(`${M}/qr-codes`, label ? { label } : {}));
}

export async function deactivateMerchantQr(qrCodeId: number) {
  return (await api.delete<Envelope<unknown>>(`${M}/qr-codes/${qrCodeId}`)).data;
}

export async function getMerchantClaims(status: MerchantClaimFilter = 'ToReview', page = 1, pageSize = 20): Promise<Paged<Claim>> {
  return unwrap(
    await api.get<Envelope<Paged<Claim>>>(`${M}/claims`, { params: { status: status || undefined, page, pageSize } }),
  );
}

export async function getMerchantClaim(txnRef: string | number): Promise<Claim> {
  return unwrap(await api.get<Envelope<Claim>>(`${M}/claims/${encodeURIComponent(String(txnRef))}`));
}

export async function approveClaim(txnRef: string, note?: string): Promise<Claim> {
  return unwrap(await api.post<Envelope<Claim>>(`${M}/claims/${encodeURIComponent(txnRef)}/approve`, note ? { note } : {}));
}

export async function correctClaim(txnRef: string, correctBillAmount: number, reason: string): Promise<Claim> {
  return unwrap(
    await api.post<Envelope<Claim>>(`${M}/claims/${encodeURIComponent(txnRef)}/correct`, { correctBillAmount, reason }),
  );
}

export async function rollbackClaim(txnRef: string, reason: string): Promise<Claim> {
  return unwrap(await api.post<Envelope<Claim>>(`${M}/claims/${encodeURIComponent(txnRef)}/rollback`, { reason }));
}

export async function getMerchantReport(days = 30): Promise<MerchantReport> {
  return unwrap(await api.get<Envelope<MerchantReport>>(`${M}/reports`, { params: { days } }));
}

export async function getMerchantLedger(page = 1, pageSize = 20): Promise<Paged<LedgerEntry>> {
  return unwrap(await api.get<Envelope<Paged<LedgerEntry>>>(`${M}/ledger`, { params: { page, pageSize } }));
}

/** Step 1: server computes the full outstanding amount and creates a Razorpay order. */
export async function createSettlement(): Promise<SettlementOrder> {
  return unwrap(await api.post<Envelope<SettlementOrder>>(`${M}/settlements`));
}

export async function verifySettlement(body: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}): Promise<Settlement> {
  return unwrap(await api.post<Envelope<Settlement>>(`${M}/settlements/verify`, body));
}

export async function failSettlement(razorpayOrderId: string, reason?: string) {
  return (await api.post<Envelope<unknown>>(`${M}/settlements/fail`, { razorpayOrderId, reason })).data;
}

export async function getSettlements(): Promise<Settlement[]> {
  return unwrap(await api.get<Envelope<Settlement[]>>(`${M}/settlements`)) ?? [];
}

// ─────────────────────────── Support ───────────────────────────

export type TicketCategory = 'Points' | 'Rollback' | 'Redemption' | 'Settlement' | 'Account' | 'General';

export type TicketMessage = {
  senderType: 'Customer' | 'Merchant' | 'Admin' | string;
  senderName: string;
  message: string;
  isMine: boolean;
  createdAt: string;
};

export type Ticket = {
  ticketRef: string;
  category: TicketCategory | string;
  subject: string;
  status: 'Open' | 'InProgress' | 'Resolved' | 'Closed' | string;
  priority: string;
  txnRef?: string | null;
  redemptionRef?: string | null;
  businessName?: string | null;
  messageCount: number;
  createdAt: string;
  updatedAt: string;
  closedAt?: string | null;
  messages?: TicketMessage[];
};

export type NewTicket = {
  subject: string;
  message: string;
  category?: TicketCategory;
  txnRef?: string;
  redemptionRef?: string;
  asMerchant?: boolean;
};

export async function createTicket(body: NewTicket): Promise<Ticket> {
  return unwrap(await api.post<Envelope<Ticket>>('/support/tickets', body));
}

export async function getMyTickets(): Promise<Ticket[]> {
  return unwrap(await api.get<Envelope<Ticket[]>>('/support/tickets')) ?? [];
}

export async function getTicket(ref: string): Promise<Ticket> {
  return unwrap(await api.get<Envelope<Ticket>>(`/support/tickets/${encodeURIComponent(ref)}`));
}

export async function replyToTicket(ref: string, message: string): Promise<Ticket> {
  return unwrap(await api.post<Envelope<Ticket>>(`/support/tickets/${encodeURIComponent(ref)}/messages`, { message }));
}
