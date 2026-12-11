/** Shop bill status → dot colour, strip text, receipt badge (Customer bills + Bill receipt). */
import type Ionicons from '@/components/Icon';
import { hoursLeft } from '@/lib/brand';
import { formatRupees } from '@/lib/format';
import type { Claim } from '@/services/loyalty';

export const INK = { ink: '#141413', ink2: '#6E6B66', ink3: '#9C9891', border: '#E8E5DF', inset: '#F8F7F5', stone: '#F3F1ED' };
export const PTS = '#B83E00'; // orange text that passes AA on white

type Kind = 'corrected' | 'pending' | 'approved' | 'rolled' | 'other';
const DOT: Record<Kind, string> = { corrected: '#EA580C', pending: '#D97706', approved: '#15803D', rolled: '#BE123C', other: '#9C9891' };
const BADGE: Record<Kind, { bg: string; fg: string; icon: keyof typeof Ionicons.glyphMap }> = {
  corrected: { bg: '#FFF3EB', fg: '#C2410C', icon: 'create-outline' },
  pending: { bg: '#FEF7E6', fg: '#B45309', icon: 'time-outline' },
  approved: { bg: '#ECFDF3', fg: '#15803D', icon: 'checkmark' },
  rolled: { bg: '#FEF2F2', fg: '#BE123C', icon: 'close' },
  other: { bg: '#F3F1ED', fg: '#6E6B66', icon: 'receipt-outline' },
};

export function billMeta(c: Claim) {
  const left = hoursLeft(c.actionDeadline);
  const canAct = c.canMerchantAct && left > 0;
  const kind: Kind =
    c.status === 'Corrected' ? 'corrected'
    : c.status === 'Pending' ? 'pending'
    : c.status === 'Approved' || c.status === 'AutoApproved' ? 'approved'
    : c.status === 'RolledBack' || c.status === 'Rejected' ? 'rolled'
    : 'other';
  const from = c.originalBillAmount !== c.billAmount ? `Corrected from ${formatRupees(c.originalBillAmount)}` : 'Bill corrected';
  const strip =
    kind === 'corrected' ? (canAct ? `${from} · ${left}h left` : from)
    : kind === 'pending' ? (canAct ? `${left}h left · auto-approves` : 'Waiting for approval')
    : kind === 'approved' ? 'Approved · Settled'
    : kind === 'rolled' ? 'Rolled back · Points reversed'
    : String(c.status);
  const title =
    kind === 'corrected' ? from : kind === 'pending' ? 'Pending review' : kind === 'approved' ? 'Bill approved' : kind === 'rolled' ? 'Bill rolled back' : String(c.status);
  const pill = canAct ? `${left}h left` : kind === 'approved' ? 'Settled' : kind === 'rolled' ? 'Reversed' : String(c.status);
  return { kind, left, canAct, dot: DOT[kind], badge: BADGE[kind], strip, title, pill, rolled: kind === 'rolled' };
}
