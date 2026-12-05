/**
 * Design tokens for the rewards screens (from the ConnectGuru rewards design).
 * Older screens keep their own palette; new and updated screens use these.
 */
export const C = {
  primary: '#E84E10',
  primarySoft: '#FFE7D7',
  accentFg: '#64230D',
  bg: '#FAF6F1',
  card: '#FFFFFF',
  fg: '#0F1624',
  muted: '#F2EEE9',
  mutedFg: '#636975',
  border: '#E5E0DA',
  navy: '#161E35',
  success: '#1C985A',
  successSoft: '#DAF7E3',
  warning: '#DA950B',
  warningSoft: '#FFF0CC',
  warningFg: '#7A4E00',
  danger: '#DB2B33',
  dangerSoft: '#FFE7E4',
} as const;

/** expo-linear-gradient props for the two brand gradients. */
export const GRADIENT_PRIMARY = {
  colors: ['#F06B00', '#DB2E1E'] as const,
  start: { x: 0, y: 0 },
  end: { x: 1, y: 1 },
};
export const GRADIENT_INK = {
  colors: ['#212C4C', '#0B1023'] as const,
  start: { x: 0.2, y: 0 },
  end: { x: 0.8, y: 1 },
};

/** "2,450" */
export function formatPoints(n?: number | null): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '0';
  return Math.round(n).toLocaleString('en-IN');
}

/** Rewards API times are India time without a zone ("2026-12-04T15:01:12") — read them as +05:30. */
export function parseIst(iso?: string | null): Date {
  if (!iso) return new Date(NaN);
  const hasZone = /([zZ]|[+-]\d\d:?\d\d)$/.test(iso);
  return new Date(hasZone || iso.length <= 10 ? iso : `${iso}+05:30`);
}

/** "06 Dec, 3:01 PM" */
export function formatDateTime(iso?: string | null): string {
  if (!iso) return '';
  const d = parseIst(iso);
  if (!Number.isFinite(d.getTime())) return '';
  return `${d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })} · ${d.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
  })}`;
}

/** "06 Dec" */
export function formatShortDate(iso?: string | null): string {
  if (!iso) return '';
  const d = parseIst(iso);
  if (!Number.isFinite(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

/** Hours (rounded up) until `iso`, or 0 when it has passed. */
export function hoursLeft(iso?: string | null): number {
  if (!iso) return 0;
  const t = parseIst(iso).getTime();
  if (!Number.isFinite(t)) return 0;
  return Math.max(0, Math.ceil((t - Date.now()) / 3_600_000));
}

/** "Cake Story" → "CS" */
export function initials(name?: string | null): string {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase() || '?';
}
