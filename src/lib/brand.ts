/**
 * Theme tokens (Connect Guru brand spec). Contrast rules (WCAG AA):
 * - Orange fills (#FF5B00) carry BLACK text and icons (6.8:1); white on orange fails (3.1:1).
 * - Orange text on white or light surfaces uses primaryDark #B83E00 (5.6:1), never #FF5B00.
 * - Middle grey #9FA4A6 is for text on black only (8.3:1); on white use mutedFg #5E6466 (6.0:1).
 * Status colours (success / warning / danger) stay for meaning: approve, pending, roll back.
 */
export const C = {
  primary: '#FF5B00',
  /** Text and icons placed on a primary (orange) fill. */
  onPrimary: '#000000',
  /** Orange text on white / light surfaces. */
  primaryDark: '#B83E00',
  /** Selected states, tinted tiles. */
  primarySoft: '#FFEDE3',
  /** Orange on black cards. */
  primaryLight: '#FF5B00',
  accentFg: '#B83E00',
  bg: '#F5F6F6',
  card: '#FFFFFF',
  fg: '#000000',
  muted: '#F5F6F6',
  mutedFg: '#5E6466',
  grey: '#9FA4A6',
  border: '#E4E6E7',
  /** Dark cards (were navy in the first design). */
  navy: '#000000',
  navySoft: '#F5F6F6',
  /** Secondary text on dark cards. */
  navyMuted: '#9FA4A6',
  success: '#166534',
  successSoft: '#E5F6EC',
  warning: '#B45309',
  warningSoft: '#FEF3DC',
  warningFg: '#8A4B05',
  danger: '#C81E1E',
  dangerSoft: '#FDECEC',
  info: '#000000',
  infoSoft: '#F5F6F6',
} as const;

/** Card shadow (soft, low). */
export const SHADOW = {
  shadowColor: '#000000',
  shadowOpacity: 0.06,
  shadowRadius: 14,
  shadowOffset: { width: 0, height: 6 },
  elevation: 2,
} as const;

/** expo-linear-gradient props (kept for older screens; both are flat brand colours now). */
export const GRADIENT_PRIMARY = {
  colors: ['#FF5B00', '#FF5B00'] as const,
  start: { x: 0, y: 0 },
  end: { x: 1, y: 1 },
};
export const GRADIENT_INK = {
  colors: ['#000000', '#000000'] as const,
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
