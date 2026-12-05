/** "19:00" → "7:00 PM" */
export function formatTime12h(hhmm?: string | null): string {
  if (!hhmm) return '';
  const [h, m] = hhmm.split(':').map(Number);
  if (!Number.isFinite(h)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m || 0).padStart(2, '0')} ${suffix}`;
}

const DAY_ORDER = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** "Mon,Tue,Wed,Thu,Fri,Sat" → "Mon - Sat"; non-contiguous → "Mon, Wed, Fri" */
export function formatWorkingDays(days?: string | null): string {
  if (!days) return '';
  const list = days
    .split(',')
    .map(d => d.trim())
    .filter(d => DAY_ORDER.includes(d))
    .sort((a, b) => DAY_ORDER.indexOf(a) - DAY_ORDER.indexOf(b));
  if (list.length === 0) return '';
  if (list.length === 7) return 'All days';
  const idx = list.map(d => DAY_ORDER.indexOf(d));
  const contiguous = idx.every((v, i) => i === 0 || v === idx[i - 1] + 1);
  if (contiguous && list.length > 2) return `${list[0]} - ${list[list.length - 1]}`;
  return list.join(', ');
}

/** "Mon - Sat (9:00 AM - 7:00 PM)", or '' when nothing is set. */
export function formatBusinessHours(
  workingDays?: string | null,
  openingTime?: string | null,
  closingTime?: string | null,
): string {
  const days = formatWorkingDays(workingDays);
  const hours =
    openingTime && closingTime ? `${formatTime12h(openingTime)} - ${formatTime12h(closingTime)}` : '';
  if (days && hours) return `${days} (${hours})`;
  return days || hours;
}

/** "2 days ago" style relative time for server-local timestamps. */
export function timeAgo(iso?: string | null): string {
  if (!iso) return '';
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return '';
  const s = Math.max(0, Math.floor((Date.now() - t) / 1000));
  if (s < 60) return 'just now';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} hr${h > 1 ? 's' : ''} ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d} day${d > 1 ? 's' : ''} ago`;
  const w = Math.floor(d / 7);
  if (d < 30) return `${w} week${w > 1 ? 's' : ''} ago`;
  const mo = Math.floor(d / 30);
  if (d < 365) return `${mo} month${mo > 1 ? 's' : ''} ago`;
  const y = Math.floor(d / 365);
  return `${y} year${y > 1 ? 's' : ''} ago`;
}

/** "⭐⭐⭐⭐☆" for a 0–5 rating (rounded to nearest whole star). */
export function starString(rating: number): string {
  const full = Math.max(0, Math.min(5, Math.round(rating)));
  return '★'.repeat(full) + '☆'.repeat(5 - full);
}

/** WhatsApp link; 10-digit Indian numbers get the 91 country code. */
export function whatsAppUrl(number: string): string {
  let digits = number.replace(/[^0-9]/g, '');
  if (digits.length === 10) digits = `91${digits}`;
  return `https://wa.me/${digits}`;
}

/** ₹1,25,000 */
export function formatRupees(n?: number | null): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '';
  return `₹${n.toLocaleString('en-IN')}`;
}

/** "2001-12-10T00:00:00" or "2001-12-10" → "10 Dec 2001". Returns the input when it isn't a date. */
export function formatDateOnly(value?: string | null): string {
  if (!value) return '';
  const [y, m, d] = value.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return value;
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
