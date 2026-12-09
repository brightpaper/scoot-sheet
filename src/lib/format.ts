const inNum = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const inNum1 = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 });

export const fmtNum = (n: number) => inNum.format(Math.round(n || 0));
export const fmtKg = (n: number) => `${inNum.format(Math.round(n || 0))} KG`;
export const fmtINR = (n: number) => `₹ ${inNum.format(Math.round(n || 0))}`;

/** Compact Indian units: 1.2 Cr, 34.5 L, 12.3 K */
export function fmtINRShort(n: number): string {
  const a = Math.abs(n || 0);
  if (a >= 1e7) return `₹ ${inNum1.format(n / 1e7)} Cr`;
  if (a >= 1e5) return `₹ ${inNum1.format(n / 1e5)} L`;
  if (a >= 1e3) return `₹ ${inNum1.format(n / 1e3)} K`;
  return `₹ ${inNum.format(n)}`;
}

/** KG ko MT me (1 MT = 1000 KG) */
export function fmtMT(kg: number): string {
  const mt = (kg || 0) / 1000;
  return `${Math.abs(mt) >= 1000 ? inNum.format(mt) : inNum1.format(mt)} MT`;
}

export function fmtPct(p: number | null): string {
  if (p === null || !isFinite(p)) return '–';
  const s = p > 0 ? '+' : '';
  return `${s}${inNum1.format(p)}%`;
}

export const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** month key = year*12 + monthIndex (0-based) */
export const mk = (y: number, m: number) => y * 12 + m;
export const mkYear = (k: number) => Math.floor(k / 12);
export const mkMonth = (k: number) => k % 12;
export const mkLabel = (k: number) => `${MONTHS_SHORT[mkMonth(k)]}-${String(mkYear(k)).slice(2)}`;

/** dd/mm/yyyy, plus " 4:00 PM" when a time is given */
export function fmtDateTime(d: Date | null, withTime: boolean): string {
  if (!d) return '';
  if (!withTime) return fmtDate(d);
  return `${fmtDate(d)} ${d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })}`;
}

export function fmtDate(d: Date | null): string {
  if (!d) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${d.getFullYear()}`;
}
