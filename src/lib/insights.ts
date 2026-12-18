/**
 * "Why follow up" in plain words, from the party's bills: what is happening (Situation),
 * the likely reason (Possible reason), what to do on the call (On the call) and what to
 * pitch (Offer). Short lines, a number only where it helps. Judgements use KG.
 */
import { fmtKg, fmtMT, MONTHS_SHORT } from './format';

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

export interface WhyFollowUp {
  situation: string[];
  reason: string[];
  onCall: string[];
  offer: string[];
}

const mk = (iso: string) => +iso.slice(0, 4) * 12 + (+iso.slice(5, 7) - 1);
const MON = (k: number) => MONTHS_SHORT[((k % 12) + 12) % 12];
const span = (a: number, b: number) => (a === b ? MON(a) : `${MON(a)}–${MON(b)}`);
const pct = (cy: number, ly: number) => Math.round(((cy - ly) / ly) * 100);
/** big quantities in MT, small ones in KG — easier to say on a call */
const amount = (kg: number) => (kg >= 1000 ? fmtMT(kg) : fmtKg(kg));
const dmy = (iso: string) => iso.split('-').reverse().join('/');
const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

/** The quality in plain words, without the mill: "CP 16 BF 120 GSM VARUDI NATURAL" -> "CP 16 BF 120 GSM" */
export function specOf(name: string): string {
  const t = String(name || '').toUpperCase();
  const kind = (t.match(/^(CP|DB|FBB|WB|GB|GD|SBS)\b/) || [])[1] || '';
  const bf = (t.match(/(\d+)\s*BF/) || [])[1];
  const gsm = (t.match(/(\d+)\s*GSM/) || [])[1];
  if (!gsm) return '';
  return [kind, bf ? `${bf} BF` : '', `${gsm} GSM`].filter(Boolean).join(' ');
}
const specKey = (b: InsightBill) => specOf(b.grade || b.item) || String(b.grade || b.item).toUpperCase().trim();
const qualityKey = (b: InsightBill) => String(b.grade || b.item).toUpperCase().split(/[^A-Z0-9.]+/).filter(Boolean).sort().join(' ');

function group(bills: InsightBill[], keyOf: (b: InsightBill) => string) {
  const m = new Map<string, { qty: number; amt: number; label: string }>();
  for (const b of bills) {
    const k = keyOf(b);
    const x = m.get(k) ?? { qty: 0, amt: 0, label: b.grade || b.item };
    x.qty += b.qty; x.amt += b.amt;
    m.set(k, x);
  }
  return m;
}
const days = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

export function whyFollowUp(x: InsightInput): WhyFollowUp {
  const situation: string[] = [], reason: string[] = [], onCall: string[] = [], offer: string[] = [];
  const bills = x.bills.filter((b) => b.date && (b.qty || b.amt));
  const end = Math.min(x.refMonth - 1, x.dataEnd); // last complete month with data
  const shift = x.cyFyStart - x.lyFyStart;
  const n = end - x.cyFyStart + 1;
  const qtyIn = (from: number, to: number) => bills.reduce((a, b) => { const k = mk(b.date); return k >= from && k <= to ? a + b.qty : a; }, 0);
  const inRange = (from: number, to: number) => bills.filter((b) => { const k = mk(b.date); return k >= from && k <= to; });

  if (!bills.length) {
    situation.push('No bill from this party in the sale data.');
    reason.push('Either a new contact or the party buys from someone else.');
    onCall.push('Introduce the company, ask what paper they use and who supplies it today.');
    offer.push('Samples of the grade they use, with a trial rate.');
    return { situation, reason, onCall, offer };
  }

  // ---------- numbers ----------
  const cy = n > 0 ? qtyIn(x.cyFyStart, end) : 0;
  const ly = n > 0 ? qtyIn(x.lyFyStart, end - shift) : 0;
  const trend = ly > 0 ? pct(cy, ly) : cy > 0 ? 100 : 0;
  const recent = [end - 2, end - 1, end].filter((k) => k >= x.lyFyStart).map((k) => ({ k, q: qtyIn(k, k), lq: qtyIn(k - 12, k - 12) }));
  const nil = recent.filter((m) => m.q === 0);
  const lastDate = bills.map((b) => b.date).sort().pop()!;
  // the trend up to the month before the recent gap: a steady year with one empty month is a gap
  const gapFrom = nil.length ? Math.min(...nil.map((m) => m.k)) : end + 1;
  const before = gapFrom - 1 >= x.cyFyStart ? { cy: qtyIn(x.cyFyStart, gapFrom - 1), ly: qtyIn(x.lyFyStart, gapFrom - 1 - shift) } : null;
  const steadyBefore = !!before && ((before.ly > 0 && Math.abs(pct(before.cy, before.ly)) <= 10) || before.cy > before.ly);
  const nextLy = qtyIn(x.refMonth - 12, x.refMonth - 12);

  const cyB = n > 0 ? inRange(x.cyFyStart, end) : [];
  const lyB = n > 0 ? inRange(x.lyFyStart, end - shift) : [];
  const cySpec = group(cyB, specKey), lySpec = group(lyB, specKey);
  const all12 = group(inRange(end - 11, end), specKey);
  const main = [...(cySpec.size ? cySpec : all12).entries()].sort((a, b) => b[1].qty - a[1].qty)[0];
  const mainName = main ? (specOf(main[1].label) || main[1].label) : '';
  const mainShare = main && cy > 0 ? Math.round((main[1].qty / cy) * 100) : 0;
  const stopped = [...lySpec].filter(([k, v]) => !cySpec.has(k) && v.qty >= Math.max(200, ly * 0.03)).sort((a, b) => b[1].qty - a[1].qty);
  const stoppedNames = stopped.slice(0, 2).map(([k, v]) => specOf(v.label) || k);

  // rate up and quantity down on the same quality
  const lyQ = group(lyB, qualityKey), cyQ = group(cyB, qualityKey);
  const dearer = [...lyQ].flatMap(([k, l]) => {
    const c = cyQ.get(k);
    // only a quality that matters (at least 10% of last year's KG)
    if (!c || l.qty < Math.max(500, ly * 0.1) || !c.qty || c.qty >= l.qty * 0.8) return [];
    const up = Math.round(((c.amt / c.qty) / (l.amt / l.qty) - 1) * 100);
    return up >= 5 ? [{ name: specOf(l.label) || l.label, up }] : [];
  }).sort((a, b) => b.up - a.up)[0];

  // usual gap between orders vs now
  const asOf = new Date(Date.UTC(Math.floor(end / 12), (end % 12) + 1, 0)).toISOString().slice(0, 10);
  const dates = [...new Set(bills.map((b) => b.date))].filter((d) => d <= asOf && days(d, asOf) <= 365).sort();
  const gaps = dates.slice(1).map((d, i) => days(dates[i], d)).sort((a, b) => a - b);
  const usual = gaps.length >= 2 ? gaps[Math.floor(gaps.length / 2)] : 0;
  const since = days(lastDate, asOf);

  // ---------- Situation ----------
  const lost = recent.length > 0 && nil.length === recent.length;
  if (n > 0 && (ly > 0 || cy > 0)) {
    const base = `${span(x.cyFyStart, end)}: ${amount(cy)} this year vs ${amount(ly)} last year`;
    if (ly === 0) situation.push(`New this year — ${amount(cy)} in ${span(x.cyFyStart, end)}, nothing in the same months last year.`);
    else if (Math.abs(trend) <= 10) situation.push(`Overall same as last year (${base}).`);
    else if (trend < 0) situation.push(`Overall down ${-trend}% this year (${base}).`);
    else situation.push(`Overall up ${trend}% this year (${base}).`);
  }
  if (lost) situation.push(`No order for ${recent.length} months — last bill on ${dmy(lastDate)}.`);
  else if (nil.length) situation.push(`No order in ${list(nil.map((m) => MON(m.k)))}${steadyBefore ? ' — the year was normal until then' : ''}.`);
  else if (usual && since > usual * 2) situation.push(`Last order ${dmy(lastDate)} — later than their usual ${usual}-day gap.`);
  if (mainName) situation.push(`Main item: ${mainName}${mainShare >= 30 ? ` (${mainShare}% of what they take)` : ''}.`);

  // ---------- Possible reason ----------
  if (dearer) reason.push(`Our rate on ${dearer.name} went up ${dearer.up}% and they took less of it — price is the likely reason.`);
  if (stoppedNames.length) reason.push(`They stopped taking ${list(stoppedNames)} from us — that job may have ended or moved to another supplier.`);
  if (lost && trend < -10) reason.push('Business was already falling before it stopped — most likely moved to another supplier.');
  else if (nil.length && steadyBefore) reason.push('A short gap after a normal run usually means stock in hand, a slow month, or a one-time offer from someone else.');
  else if (trend < -10 && !stoppedNames.length && !dearer) reason.push('They still take the same items, only less — part of their need is going to someone else, or their own work is down.');
  if (!reason.length) reason.push(trend > 10 ? 'Growing account — keep rate, quality and delivery steady.' : 'Nothing unusual in the numbers — ask directly how things are.');

  // ---------- On the call ----------
  if (lost) onCall.push(`Ask why orders stopped after ${dmy(lastDate)}, and who supplies them now.`);
  else if (nil.length) onCall.push(`Ask why ${list(nil.map((m) => MON(m.k)))} was skipped.`);
  if (nextLy > 0) onCall.push(`Lock the ${MON(x.refMonth)} order — last ${MON(x.refMonth)} they took ${amount(nextLy)}.`);
  if (dearer) onCall.push(`Check our rate on ${dearer.name} with the owner before calling.`);
  if (mainName && !lost) onCall.push(`Ask their monthly need of ${mainName} and how much of it comes to us.`);
  onCall.push('Check for any complaint on quality, delivery or payment terms.');

  // ---------- Offer ----------
  if (mainName) offer.push(`${mainName} at a sharp rate${nextLy > 0 ? ` for ${MON(x.refMonth)}` : ''}.`);
  if (stoppedNames.length) offer.push(`A trial lot of ${stoppedNames[0]} to win it back.`);
  if (!offer.length) offer.push('Current stock list and rates.');

  return { situation, reason, onCall, offer };
}
