/**
 * Extra points for the "Why follow up" card, from the party's bills: this year vs the same
 * months last year, the weakest quarter, specs (BF + GSM) that stopped or moved to another
 * mill, a rate rise with falling KG, a late order against their usual rhythm, and what they
 * took in the coming month last year. Judgements use KG; ₹ is shown beside.
 */
import { fmtINRShort, fmtKg, mkLabel, MONTHS_SHORT } from './format';

export interface InsightBill {
  date: string; // yyyy-mm-dd
  bill: string;
  item: string;
  grade: string;
  qty: number;
  amt: number;
}

export interface InsightInput {
  bills: InsightBill[];
  refMonth: number; // the month being worked (its previous months are complete)
  cyFyStart: number; // month key of April this FY
  lyFyStart: number;
  dataEnd: number; // last month that has any sale data in the sheet
}

export interface FollowUpExtra {
  reasons: string[];
  asks: string[];
  /** last year's qualities now bought from another mill (same spec): not lost, no trial needed */
  moved: string[];
  /** a question about this month's requirement / our rate is already in asks */
  askedNext: boolean;
  askedRate: boolean;
}

const mk = (iso: string) => +iso.slice(0, 4) * 12 + (+iso.slice(5, 7) - 1);
const MON = (k: number) => MONTHS_SHORT[((k % 12) + 12) % 12];
const span = (a: number, b: number) => (a === b ? MON(a) : `${MON(a)}–${MON(b)}`);
const pct = (cy: number, ly: number) => Math.round(((cy - ly) / ly) * 100);
/** change vs last year; "new" when last year had nothing */
const chg = (cy: number, ly: number) => (ly > 0 ? `${pct(cy, ly) > 0 ? '+' : ''}${pct(cy, ly)}%` : cy > 0 ? 'new' : '0%');
const kg = fmtKg;
const inr = fmtINRShort;
const rs = (r: number) => `₹ ${r.toFixed(2)}/KG`;
const dmy = (iso: string) => iso.split('-').reverse().join('/');

/** The spec without the mill: "CP 16 BF 120 GSM VARUDI NATURAL" -> "CP 16 BF 120 GSM" */
export function specOf(name: string): string {
  const t = String(name || '').toUpperCase();
  const kind = (t.match(/^(CP|DB|FBB|WB|GB|GD|SBS)\b/) || [])[1] || '';
  const bf = (t.match(/(\d+)\s*BF/) || [])[1];
  const gsm = (t.match(/(\d+)\s*GSM/) || [])[1];
  if (!gsm) return '';
  return [kind, bf ? `${bf} BF` : '', `${gsm} GSM`].filter(Boolean).join(' ');
}
/** "DB AADITYA GOLD 200 GSM" and "DB 200 GSM AADITYA GOLD" are the same quality */
const qualityKey = (g: string) => String(g || '').toUpperCase().split(/[^A-Z0-9.]+/).filter(Boolean).sort().join(' ');

type Agg = { qty: number; amt: number; label: string };
function group(bills: InsightBill[], keyOf: (b: InsightBill) => string) {
  const m = new Map<string, Agg>();
  for (const b of bills) {
    const k = keyOf(b);
    const x = m.get(k) ?? { qty: 0, amt: 0, label: b.grade || b.item };
    x.qty += b.qty; x.amt += b.amt;
    m.set(k, x);
  }
  return m;
}
const days = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

export function followUpExtra(x: InsightInput): FollowUpExtra {
  const reasons: string[] = [];
  const asks: string[] = [];
  const out = (): FollowUpExtra => ({ reasons, asks, moved: moved.map((v) => v.label), askedNext, askedRate });
  let moved: Agg[] = [];
  let askedNext = false, askedRate = false;
  const bills = x.bills.filter((b) => b.date && (b.qty || b.amt));
  // compare only complete months that have data: Apr .. min(month before refMonth, last data month)
  const end = Math.min(x.refMonth - 1, x.dataEnd);
  const n = end - x.cyFyStart + 1;
  if (n <= 0) return out();
  const shift = x.cyFyStart - x.lyFyStart;
  const window = span(x.cyFyStart, end);
  const cyB = bills.filter((b) => { const k = mk(b.date); return k >= x.cyFyStart && k <= end; });
  const lyB = bills.filter((b) => { const k = mk(b.date); return k >= x.lyFyStart && k <= end - shift; });
  const tot = (bs: InsightBill[]) => bs.reduce((a, b) => ({ qty: a.qty + b.qty, amt: a.amt + b.amt }), { qty: 0, amt: 0 });
  const CY = tot(cyB), LY = tot(lyB);

  // 1. this year vs the same months last year
  if (LY.qty > 0 || CY.qty > 0) {
    reasons.push(`${window} this year: ${kg(CY.qty)} (${inr(CY.amt)}) vs ${kg(LY.qty)} (${inr(LY.amt)}) in the same months last year — ${chg(CY.qty, LY.qty)} in KG.`);
  }

  // 2. the weakest quarter
  const qtyIn = (from: number, to: number) => bills.reduce((a, b) => { const k = mk(b.date); return k >= from && k <= to ? a + b.qty : a; }, 0);
  let worst: { label: string; cy: number; ly: number } | null = null;
  for (let q = 0; q < 4; q++) {
    const from = x.cyFyStart + q * 3;
    if (from > end) break;
    const to = Math.min(from + 2, end);
    const cy = qtyIn(from, to), ly = qtyIn(from - shift, to - shift);
    if (ly > 0 && cy < ly && (!worst || cy - ly < worst.cy - worst.ly)) worst = { label: `Q${q + 1} (${span(from, to)})`, cy, ly };
  }
  if (worst && worst.ly - worst.cy >= LY.qty * 0.1) {
    reasons.push(`Weakest quarter: ${worst.label} ${kg(worst.cy)} vs ${kg(worst.ly)} last year (${chg(worst.cy, worst.ly)}).`);
  }

  // 3. specs (BF + GSM): stopped for real, or only moved to another mill
  const specKey = (b: InsightBill) => specOf(b.grade || b.item) || qualityKey(b.grade || b.item);
  const lySpec = group(lyB, specKey), cySpec = group(cyB, specKey);
  const gone = [...lySpec].filter(([k]) => !cySpec.has(k)).sort((a, b) => b[1].qty - a[1].qty);
  if (gone.length) {
    reasons.push(`Spec stopped this year: ${gone.slice(0, 3).map(([k, v]) => `${specOf(v.label) || k} (${kg(v.qty)} last year)`).join(', ')}${gone.length > 3 ? ` and ${gone.length - 3} more` : ''}.`);
    asks.push(`You used to take ${specOf(gone[0][1].label) || gone[0][1].label} from us. Has that job stopped, or are you buying it elsewhere? At what rate?`);
  }
  const lyQ = group(lyB, (b) => qualityKey(b.grade || b.item)), cyQ = group(cyB, (b) => qualityKey(b.grade || b.item));
  moved = [...lyQ]
    .filter(([k, v]) => !cyQ.has(k) && specOf(v.label) && cySpec.has(specOf(v.label)))
    .map(([, v]) => v)
    .sort((a, b) => b.qty - a.qty);
  if (moved.length) {
    const now = (sp: string) => [...cyQ.values()].filter((c) => specOf(c.label) === sp).sort((a, b) => b.qty - a.qty)[0]?.label;
    reasons.push(`Same spec, different mill: ${moved.slice(0, 2).map((v) => `${v.label} → ${now(specOf(v.label))}`).join('; ')}. Not lost — confirm the new mill is fine.`);
  }

  // 4. our rate went up and the KG came down
  const dearer = [...lyQ].flatMap(([k, l]) => {
    const c = cyQ.get(k);
    if (!c || !l.qty || !c.qty || c.qty >= l.qty) return [];
    const rl = l.amt / l.qty, rc = c.amt / c.qty;
    return rc >= rl * 1.05 ? [{ label: l.label, rl, rc, l, c }] : [];
  }).sort((a, b) => b.rc / b.rl - a.rc / a.rl);
  if (dearer.length) {
    const d = dearer[0];
    reasons.push(`Rate up, KG down on ${d.label}: ${rs(d.rc)} vs ${rs(d.rl)} last year, ${kg(d.c.qty)} vs ${kg(d.l.qty)}. Check the rate before calling.`);
    asks.push(`Is our rate on ${d.label} the reason you are taking less? What rate are you being offered?`);
    askedRate = true;
  }

  // 5. order rhythm: late against their own usual gap
  const asOf = new Date(Date.UTC(Math.floor(end / 12), (end % 12) + 1, 0)).toISOString().slice(0, 10);
  const dates = [...new Set(bills.map((b) => b.date))].filter((d) => d <= asOf && days(d, asOf) <= 365).sort();
  if (dates.length >= 3) {
    const gaps = dates.slice(1).map((d, i) => days(dates[i], d)).sort((a, b) => a - b);
    const usual = gaps[Math.floor(gaps.length / 2)];
    const since = days(dates[dates.length - 1], asOf);
    if (usual > 0 && since > usual * 1.5) {
      reasons.push(`Last bill ${dmy(dates[dates.length - 1])}; they usually order every ${usual} days, so the order is about ${since - usual} days late.`);
      asks.push('Your order is later than usual — is it stock, payment or a quality issue?');
    }
  }

  // 6. the coming month last year
  const nextLy = bills.filter((b) => mk(b.date) === x.refMonth - shift);
  const nx = tot(nextLy);
  if (nx.qty > 0) {
    const top = [...group(nextLy, specKey).values()].sort((a, b) => b.qty - a.qty)[0];
    reasons.push(`${mkLabel(x.refMonth - shift)} last year they took ${kg(nx.qty)} (${inr(nx.amt)}), mostly ${specOf(top.label) || top.label}. Book this month's order now.`);
    asks.push(`Last ${MON(x.refMonth)} you took ${kg(nx.qty)} — what is your requirement this ${MON(x.refMonth)}?`);
    askedNext = true;
  }
  return out();
}
