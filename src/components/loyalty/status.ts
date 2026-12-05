/** Labels, tones and icons for rewards status values (see LOYALTY-API.md §10). */
import type Ionicons from '@expo/vector-icons/Ionicons';

import type { Tone } from '@/components/loyalty/ui';

type IconName = keyof typeof Ionicons.glyphMap;
type Style = { label: string; tone: Tone };

const lookup = (map: Record<string, Style>, key: string): Style => map[key] ?? { label: key, tone: 'muted' };

const CLAIM: Record<string, Style> = {
  Pending: { label: 'Shop review', tone: 'warning' },
  Approved: { label: 'Approved', tone: 'success' },
  AutoApproved: { label: 'Approved', tone: 'success' },
  Corrected: { label: 'Corrected', tone: 'warning' },
  RolledBack: { label: 'Rolled back', tone: 'danger' },
  Rejected: { label: 'Rejected', tone: 'danger' },
};
export const claimStatus = (s: string) => lookup(CLAIM, s);

const ENTRY: Record<string, Style & { icon: IconName }> = {
  Credit: { label: 'Earned', tone: 'warning', icon: 'storefront-outline' },
  Unlock: { label: 'Unlocked', tone: 'success', icon: 'lock-open-outline' },
  Bonus: { label: 'Bonus', tone: 'success', icon: 'gift-outline' },
  Redeem: { label: 'Redeemed', tone: 'muted', icon: 'ticket-outline' },
  Refund: { label: 'Refunded', tone: 'success', icon: 'return-up-back-outline' },
  Expiry: { label: 'Expired', tone: 'danger', icon: 'time-outline' },
  Reversal: { label: 'Reversed', tone: 'danger', icon: 'arrow-undo-outline' },
  Correction: { label: 'Corrected', tone: 'warning', icon: 'create-outline' },
  Adjustment: { label: 'Adjusted', tone: 'muted', icon: 'swap-vertical-outline' },
};
export const entryStyle = (t: string) => ENTRY[t] ?? { label: t, tone: 'muted' as Tone, icon: 'ellipse-outline' as IconName };

const REDEMPTION: Record<string, Style> = {
  Confirmed: { label: 'Confirmed', tone: 'primary' },
  Fulfilled: { label: 'Delivered', tone: 'success' },
  Cancelled: { label: 'Cancelled', tone: 'danger' },
};
export const redemptionStatus = (s: string) => lookup(REDEMPTION, s);

const TICKET: Record<string, Style> = {
  Open: { label: 'Open', tone: 'primary' },
  InProgress: { label: 'In progress', tone: 'warning' },
  Resolved: { label: 'Resolved', tone: 'success' },
  Closed: { label: 'Closed', tone: 'muted' },
};
export const ticketStatus = (s: string) => lookup(TICKET, s);

const SETTLEMENT: Record<string, Style> = {
  Created: { label: 'Not paid', tone: 'warning' },
  Paid: { label: 'Paid', tone: 'success' },
  Failed: { label: 'Failed', tone: 'danger' },
  Cancelled: { label: 'Cancelled', tone: 'muted' },
};
export const settlementStatus = (s: string) => lookup(SETTLEMENT, s);
