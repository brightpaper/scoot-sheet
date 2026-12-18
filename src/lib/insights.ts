/**
 * Business analysis of one party for the follow-up call: LY vs CY over the same months
 * (month, quarter, half year), quality / division / GSM mix, rate per KG, order rhythm,
 * what last year's coming months looked like, and from all that an action plan and the
 * questions to ask. Quantities are KG; status-type judgements use KG only, ₹ is shown beside.
 */
import { fmtINRShort, fmtKg, mkLabel, MONTHS_SHORT } from './format';

export interface InsightBill {
  date: string; // yyyy-mm-dd
  bill: string;
  item: string;
  grade: string;
  division: string;
  gsm: number;
  reel: number;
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

export interface InsightSection { title: string; points: string[] }
export interface Insights {
  /** the window compared, e.g. "Apr–Oct" */
  window: string;
  headline: string;
  sections: InsightSection[];
  actions: string[];
  asks: string[];
  copyText: string;
}

const mk = (iso: string) => +iso.slice(0, 4) * 12 + (+iso.slice(5, 7) - 1);
const MON = (k: number) => MONTHS_SHORT[((k % 12) + 12) % 12];
const pct = (cy: number, ly: number) => (ly > 0 ? Math.round(((cy - ly) / ly) * 100) : cy > 0 ? 100 : 0);
const sgn = (p: number) => (p > 0 ? `+${p}%` : `${p}%`);
/** change vs last year; "new" when last year had nothing */
const chg = (cy: number, ly: number): string => (ly > 0 ? sgn(pct(cy, ly)) : cy > 0 ? 'new' : '0%');
const kg = (n: number) => fmtKg(n);
const inr = (n: number) => fmtINRShort(n);
const rateOf = (amt: number, qty: number) => (qty > 0 ? amt / qty : 0);
const rs = (r: number) => `₹ ${r.toFixed(2)}/KG`;

/** "DB AADITYA GOLD 200 GSM" and "DB 200 GSM AADITYA GOLD" are the same quality */
const qualityKey = (g: string) => String(g || '').toUpperCase().split(/[^A-Z0-9.]+/).filter(Boolean).sort().join(' ');

/** The spec without the mill: "CP 16 BF 120 GSM VARUDI NATURAL" -> "CP 16 BF 120 GSM" */
export function specOf(name: string): string {
  const t = String(name || '').toUpperCase();
  const kind = (t.match(/^(CP|DB|FBB|WB|GB|GD|SBS)\b/) || [])[1] || '';
  const bf = (t.match(/(\d+)\s*BF/) || [])[1];
  const gsm = (t.match(/(\d+)\s*GSM/) || [])[1];
  if (!gsm) return '';
  return [kind, bf ? `${bf} BF` : '', `${gsm} GSM`].filter(Boolean).join(' ');
}
const span = (a: number, b: number) => (a === b ? MON(a) : `${MON(a)}–${MON(b)}`);

const GSM_BANDS: [string, number][] = [
  ['80-90', 90], ['95-120', 120], ['130-170', 170], ['180-230', 230], ['250-300', 300], ['310-350', 350], ['360-400', 400], ['420+', Infinity],
];
const gsmBand = (g: number) => (g > 0 ? GSM_BANDS.find(([, max]) => g <= max)![0] : 'No GSM');

type Agg = { qty: number; amt: number };
const add = (m: Map<string, Agg>, k: string, q: number, a: number) => {
  const x = m.get(k) ?? { qty: 0, amt: 0 };
  x.qty += q; x.amt += a;
  m.set(k, x);
};

interface MixRow { key: string; label: string; ly: Agg; cy: Agg; dQty: number }
function mix(lyBills: InsightBill[], cyBills: InsightBill[], keyOf: (b: InsightBill) => string, labelOf: (b: InsightBill) => string): MixRow[] {
  const ly = new Map<string, Agg>(), cy = new Map<string, Agg>(), label = new Map<string, string>();
  for (const b of lyBills) { const k = keyOf(b); add(ly, k, b.qty, b.amt); if (!label.has(k)) label.set(k, labelOf(b)); }
  for (const b of cyBills) { const k = keyOf(b); add(cy, k, b.qty, b.amt); if (!label.has(k)) label.set(k, labelOf(b)); }
  const keys = new Set([...ly.keys(), ...cy.keys()]);
  return [...keys].map((k) => {
    const l = ly.get(k) ?? { qty: 0, amt: 0 }, c = cy.get(k) ?? { qty: 0, amt: 0 };
    return { key: k, label: label.get(k) || k, ly: l, cy: c, dQty: c.qty - l.qty };
  });
}

/** Days between two yyyy-mm-dd dates */
const days = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
const median = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
};
const lastDay = (k: number) => {
  const y = Math.floor(k / 12), m = k % 12;
  return new Date(Date.UTC(y, m + 1, 0)).toISOString().slice(0, 10);
};

export function analyseParty(x: InsightInput): Insights {
  const bills = x.bills.filter((b) => b.date && (b.qty || b.amt));
  // compare only complete months that have data: Apr .. min(month before refMonth, last data month)
  const end = Math.min(x.refMonth - 1, x.dataEnd);
  const n = Math.max(0, end - x.cyFyStart + 1);
  const shift = x.cyFyStart - x.lyFyStart; // 12
  const inCy = (k: number) => k >= x.cyFyStart && k <= end;
  const inLy = (k: number) => k >= x.lyFyStart && k < x.lyFyStart + n;
  const cyB = bills.filter((b) => inCy(mk(b.date)));
  const lyB = bills.filter((b) => inLy(mk(b.date)));
  const lyFull = bills.filter((b) => { const k = mk(b.date); return k >= x.lyFyStart && k < x.lyFyStart + 12; });
  const window = n > 0 ? `${MON(x.cyFyStart)}–${MON(end)}` : '–';

  const sum = (bs: InsightBill[]) => bs.reduce((a, b) => ({ qty: a.qty + b.qty, amt: a.amt + b.amt }), { qty: 0, amt: 0 });
  const LY = sum(lyB), CY = sum(cyB), LYF = sum(lyFull);
  const rLy = rateOf(LY.amt, LY.qty), rCy = rateOf(CY.amt, CY.qty);
  const rP = rLy > 0 && rCy > 0 ? Math.round(((rCy - rLy) / rLy) * 1000) / 10 : 0;

  const sections: InsightSection[] = [];
  const actions: string[] = [];
  const asks: string[] = [];

  // ---------- 1. Sales snapshot ----------
  const snap: string[] = [];
  if (n === 0) {
    snap.push('No complete month of this financial year yet to compare.');
  } else {
    snap.push(`${window} this year: ${kg(CY.qty)} (${inr(CY.amt)}) against ${kg(LY.qty)} (${inr(LY.amt)}) in the same months last year — ${chg(CY.qty, LY.qty)} in KG, ${chg(CY.amt, LY.amt)} in ₹.`);
    if (LY.qty > CY.qty) {
      const perMonth = (LY.qty - CY.qty) / n;
      snap.push(`Short by ${kg(LY.qty - CY.qty)} so far (${inr(Math.max(0, LY.amt - CY.amt))}), about ${kg(perMonth)} a month. At this pace the year ends near ${kg(CY.qty / n * 12)} against ${kg(LYF.qty)} last year.`);
    } else if (CY.qty > LY.qty) {
      snap.push(`Ahead by ${kg(CY.qty - LY.qty)} (${inr(Math.max(0, CY.amt - LY.amt))}). At this pace the year ends near ${kg(CY.qty / n * 12)} against ${kg(LYF.qty)} last year.`);
    }
    if (rLy > 0 && rCy > 0) {
      snap.push(`Average rate ${rs(rCy)} this year vs ${rs(rLy)} last year (${rP > 0 ? '+' : ''}${rP}%).`);
    }
  }
  sections.push({ title: `Sales snapshot · ${window} LY vs CY`, points: snap });

  // ---------- 2. Month / quarter / half year ----------
  const per: string[] = [];
  if (n > 0) {
    const monthQty = (k: number) => bills.filter((b) => mk(b.date) === k).reduce((a, b) => a + b.qty, 0);
    const monthAmt = (k: number) => bills.filter((b) => mk(b.date) === k).reduce((a, b) => a + b.amt, 0);
    // quarters of the FY that have started (Q1 Apr–Jun ...)
    for (let q = 0; q < 4; q++) {
      const from = x.cyFyStart + q * 3;
      if (from > end) break;
      const to = Math.min(from + 2, end);
      let cq = 0, ca = 0, lq = 0, la = 0;
      for (let k = from; k <= to; k++) { cq += monthQty(k); ca += monthAmt(k); lq += monthQty(k - shift); la += monthAmt(k - shift); }
      const part = to < from + 2 ? ` (${span(from, to)} so far)` : '';
      per.push(`Q${q + 1}${part}: ${kg(cq)} vs ${kg(lq)} LY (${chg(cq, lq)}) · ${inr(ca)} vs ${inr(la)}`);
    }
    for (let h = 0; h < 2; h++) {
      const from = x.cyFyStart + h * 6;
      if (from > end) break;
      const to = Math.min(from + 5, end);
      let cq = 0, lq = 0, ca = 0, la = 0;
      for (let k = from; k <= to; k++) { cq += monthQty(k); lq += monthQty(k - shift); ca += monthAmt(k); la += monthAmt(k - shift); }
      const part = to < from + 5 ? ` (${span(from, to)} so far)` : '';
      per.push(`H${h + 1}${part}: ${kg(cq)} vs ${kg(lq)} LY (${chg(cq, lq)}) · ${inr(ca)} vs ${inr(la)}`);
    }
    // month by month: weakest months and the latest run
    const ms = Array.from({ length: n }, (_, i) => x.cyFyStart + i).map((k) => ({ k, cy: monthQty(k), ly: monthQty(k - shift) }));
    const worst = ms.filter((m) => m.ly > 0 && m.cy < m.ly).sort((a, b) => (a.cy - a.ly) - (b.cy - b.ly)).slice(0, 2);
    if (worst.length) per.push(`Biggest monthly falls: ${worst.map((m) => `${MON(m.k)} ${kg(m.cy)} vs ${kg(m.ly)}`).join(', ')}.`);
    const best = [...ms].sort((a, b) => b.cy - a.cy)[0];
    if (best && best.cy > 0) per.push(`Best month this year: ${MON(best.k)} with ${kg(best.cy)} — the party can take this volume.`);
    let fall = 0;
    for (let i = ms.length - 1; i > 0 && ms[i].cy < ms[i - 1].cy; i--) fall++;
    if (fall >= 2) per.push(`Volume has fallen ${fall} months in a row (${ms.slice(-fall - 1).map((m) => `${MON(m.k)} ${kg(m.cy)}`).join(' → ')}).`);
    let rise = 0;
    for (let i = ms.length - 1; i > 0 && ms[i].cy > ms[i - 1].cy; i--) rise++;
    if (rise >= 2) per.push(`Volume has risen ${rise} months in a row — momentum is with us.`);
    const nil = ms.filter((m) => m.cy === 0).map((m) => MON(m.k));
    if (nil.length) per.push(`No billing this year in: ${nil.join(', ')}.`);
  }
  if (per.length) sections.push({ title: 'Month, quarter and half year', points: per });

  // ---------- 3. Quality-wise ----------
  const qual = mix(lyB, cyB, (b) => qualityKey(b.grade || b.item), (b) => b.grade || b.item);
  // the same spec (BF + GSM) from another mill counts as still bought
  const specOfRow = (r: MixRow) => specOf(r.label);
  const specs = mix(lyB, cyB, (b) => specOf(b.grade || b.item) || qualityKey(b.grade || b.item), (b) => specOf(b.grade || b.item) || b.grade || b.item);
  const specCy = new Map(specs.map((r) => [r.key, r.cy.qty]));
  const stoppedAll = qual.filter((r) => r.ly.qty > 0 && r.cy.qty === 0).sort((a, b) => b.ly.qty - a.ly.qty);
  const swapped = stoppedAll.filter((r) => specOfRow(r) && (specCy.get(specOfRow(r)) ?? 0) > 0);
  const stopped = stoppedAll.filter((r) => !swapped.includes(r));
  const fell = specs.filter((r) => r.ly.qty > 0 && r.cy.qty > 0 && r.cy.qty < r.ly.qty * 0.7).sort((a, b) => a.dQty - b.dQty);
  const specGone = specs.filter((r) => r.ly.qty > 0 && r.cy.qty === 0).sort((a, b) => b.ly.qty - a.ly.qty);
  const grew = specs.filter((r) => r.ly.qty > 0 && r.cy.qty > r.ly.qty * 1.2).sort((a, b) => b.dQty - a.dQty);
  const freshSpec = specs.filter((r) => r.ly.qty === 0 && r.cy.qty > 0).sort((a, b) => b.cy.qty - a.cy.qty);
  const ql: string[] = [];
  const line = (r: MixRow) => `${r.label}: ${kg(r.cy.qty)} vs ${kg(r.ly.qty)} LY (${chg(r.cy.qty, r.ly.qty)})`;
  if (stopped.length) {
    const lost = stopped.reduce((a, r) => a + r.ly.qty, 0), lostA = stopped.reduce((a, r) => a + r.ly.amt, 0);
    ql.push(`Stopped (${stopped.length}): ${kg(lost)} / ${inr(lostA)} in ${window} last year, nothing of the same spec this year — ${stopped.slice(0, 4).map((r) => `${r.label} (${kg(r.ly.qty)})`).join(', ')}${stopped.length > 4 ? ` and ${stopped.length - 4} more` : ''}.`);
  }
  if (swapped.length) {
    const by = (sp: string) => qual.filter((r) => specOfRow(r) === sp && r.cy.qty > 0).sort((a, b) => b.cy.qty - a.cy.qty).map((r) => r.label);
    ql.push(`Mill changed, spec still bought: ${swapped.slice(0, 3).map((r) => `${r.label} → now ${by(specOfRow(r)).slice(0, 2).join(' / ')}`).join('; ')}. Not a lost item — check they are happy with the new mill.`);
  }
  if (fell.length) ql.push(`Falling (spec, any mill): ${fell.slice(0, 3).map(line).join('; ')}.`);
  if (grew.length) ql.push(`Growing (spec, any mill): ${grew.slice(0, 3).map(line).join('; ')}.`);
  if (freshSpec.length) ql.push(`New spec this year: ${freshSpec.slice(0, 3).map((r) => `${r.label} (${kg(r.cy.qty)})`).join(', ')}.`);
  // rate per quality where both years have volume
  const rated = qual
    .filter((r) => r.ly.qty > 0 && r.cy.qty > 0)
    .map((r) => ({ ...r, rl: rateOf(r.ly.amt, r.ly.qty), rc: rateOf(r.cy.amt, r.cy.qty) }))
    .map((r) => ({ ...r, rp: r.rl > 0 ? ((r.rc - r.rl) / r.rl) * 100 : 0 }));
  const dearer = rated.filter((r) => r.rp >= 5 && r.cy.qty < r.ly.qty).sort((a, b) => b.rp - a.rp);
  if (dearer.length) {
    ql.push(`Rate up and volume down — likely price pressure: ${dearer.slice(0, 3).map((r) => `${r.label} ${rs(r.rc)} vs ${rs(r.rl)} (+${r.rp.toFixed(1)}%), KG ${chg(r.cy.qty, r.ly.qty)}`).join('; ')}.`);
  }
  // concentration
  const top = [...qual].filter((r) => r.cy.qty > 0).sort((a, b) => b.cy.qty - a.cy.qty)[0];
  if (top && CY.qty > 0 && top.cy.qty / CY.qty >= 0.6) {
    ql.push(`${Math.round((top.cy.qty / CY.qty) * 100)}% of this year's KG is one quality (${top.label}) — the account depends on it.`);
  }
  if (ql.length) sections.push({ title: 'Quality-wise', points: ql });

  // ---------- 4. Division and GSM mix ----------
  const dl: string[] = [];
  const divs = mix(lyB, cyB, (b) => (b.division || 'OTHER').toUpperCase(), (b) => (b.division || 'OTHER').toUpperCase())
    .filter((r) => r.ly.qty > 0 || r.cy.qty > 0).sort((a, b) => b.ly.qty + b.cy.qty - (a.ly.qty + a.cy.qty));
  if (divs.length) dl.push(divs.map((r) => `${r.label} ${kg(r.cy.qty)} vs ${kg(r.ly.qty)} (${chg(r.cy.qty, r.ly.qty)})`).join(' · '));
  const bands = mix(lyB, cyB, (b) => gsmBand(b.gsm), (b) => gsmBand(b.gsm)).filter((r) => r.ly.qty > 0 || r.cy.qty > 0);
  const bandLost = bands.filter((r) => r.ly.qty > 0 && r.cy.qty < r.ly.qty * 0.5).sort((a, b) => a.dQty - b.dQty);
  if (bandLost.length) dl.push(`GSM range losing most: ${bandLost.slice(0, 2).map((r) => `${r.label} GSM ${kg(r.cy.qty)} vs ${kg(r.ly.qty)}`).join(', ')}.`);
  const everDiv = new Set(bills.map((b) => (b.division || '').toUpperCase()));
  const notBought = ['CRAFT', 'DUPLEX', 'FBB'].filter((d) => !everDiv.has(d));
  if (notBought.length && bills.length) dl.push(`Never bought from us: ${notBought.join(', ')} — room to cross-sell.`);
  const reelLy = lyB.filter((b) => b.reel > 0).reduce((a, b) => a + b.qty, 0), reelCy = cyB.filter((b) => b.reel > 0).reduce((a, b) => a + b.qty, 0);
  const shLy = LY.qty - reelLy, shCy = CY.qty - reelCy;
  if (LY.qty > 0 && CY.qty > 0 && Math.abs(reelCy / CY.qty - reelLy / LY.qty) >= 0.2) {
    dl.push(`Form has shifted: reels ${Math.round((reelCy / CY.qty) * 100)}% of KG this year vs ${Math.round((reelLy / LY.qty) * 100)}% last year (sheets ${kg(shCy)} vs ${kg(shLy)}).`);
  }
  if (dl.length) sections.push({ title: 'Division and GSM mix', points: dl });

  // ---------- 5. Order rhythm ----------
  const ol: string[] = [];
  const billKey = (b: InsightBill) => `${b.bill}|${b.date}`;
  const cyOrders = new Set(cyB.map(billKey)).size, lyOrders = new Set(lyB.map(billKey)).size;
  if (lyOrders || cyOrders) {
    ol.push(`${cyOrders} bill${cyOrders === 1 ? '' : 's'} this year vs ${lyOrders} last year in ${window}; average ${kg(cyOrders ? CY.qty / cyOrders : 0)} per bill vs ${kg(lyOrders ? LY.qty / lyOrders : 0)}.`);
    if (lyOrders > 0 && cyOrders < lyOrders * 0.7 && CY.qty / Math.max(cyOrders, 1) >= (LY.qty / lyOrders) * 0.9) {
      ol.push('Fewer orders but the same size — they are ordering less often, so a regular call can win the gaps back.');
    } else if (lyOrders > 0 && cyOrders >= lyOrders * 0.9 && CY.qty < LY.qty * 0.8) {
      ol.push('They order as often as before but take less each time — part of their requirement is going to someone else.');
    }
  }
  const asOf = lastDay(Math.min(x.refMonth - 1, x.dataEnd));
  const dates = [...new Set(bills.map((b) => b.date))].filter((d) => d <= asOf).sort();
  const recent = dates.filter((d) => days(d, asOf) <= 365);
  const gaps = recent.slice(1).map((d, i) => days(recent[i], d));
  const usual = median(gaps);
  const last = dates[dates.length - 1];
  let overdue = 0;
  if (last) {
    const since = days(last, asOf);
    ol.push(`Last bill ${last.split('-').reverse().join('/')} — ${since} days before ${asOf.split('-').reverse().join('/')}${usual ? `; usually orders every ${usual} days` : ''}.`);
    if (usual && since > usual * 1.5) { overdue = since - usual; ol.push(`About ${overdue} days overdue against their own rhythm.`); }
  }
  if (ol.length) sections.push({ title: 'Order rhythm', points: ol });

  // ---------- 6. Coming months (last year) ----------
  const cl: string[] = [];
  const next = [x.refMonth, x.refMonth + 1].filter((k) => k < x.cyFyStart + 12);
  for (const k of next) {
    const lb = bills.filter((b) => mk(b.date) === k - shift);
    const t = sum(lb);
    if (t.qty <= 0) continue;
    const q = mix(lb, [], (b) => qualityKey(b.grade || b.item), (b) => b.grade || b.item).sort((a, b) => b.ly.qty - a.ly.qty).slice(0, 2);
    cl.push(`${mkLabel(k - shift)} last year: ${kg(t.qty)} (${inr(t.amt)}), mainly ${q.map((r) => `${r.label} ${kg(r.ly.qty)}`).join(', ')}. Book ${MON(k)} now.`);
  }
  const restLy = lyFull.filter((b) => mk(b.date) >= x.lyFyStart + n);
  const rest = sum(restLy);
  if (rest.qty > 0 && n < 12) cl.push(`${MON(x.cyFyStart + n)}–Mar last year they took ${kg(rest.qty)} (${inr(rest.amt)}) more — that is the business still open this year.`);
  if (cl.length) sections.push({ title: 'Coming months · what they took last year', points: cl });

  // ---------- Action plan ----------
  const monthlyGap = n > 0 ? (LY.qty - CY.qty) / n : 0;
  if (CY.qty === 0 && LY.qty > 0) actions.push(`Call the owner today: ${kg(LY.qty)} (${inr(LY.amt)}) of last year's business in ${window} has gone to zero. Find out who is supplying them now and at what rate.`);
  else if (overdue > 0) actions.push(`Call now — the order is ${overdue} days late against their usual rhythm.`);
  if (specGone.length) actions.push(`Win back ${specGone[0].label}: ${kg(specGone[0].ly.qty)} last year in ${window}, nothing this year in any mill.`);
  if (stopped.length && !specGone.some((r) => stopped.some((q) => specOf(q.label) === r.key))) actions.push(`Offer a trial order of ${stopped[0].label}${stopped[1] ? ` and ${stopped[1].label}` : ''}: last year ${kg(stopped[0].ly.qty)}${stopped[1] ? ` and ${kg(stopped[1].ly.qty)}` : ''} in ${window}.`);
  if (dearer.length) actions.push(`Check the rate on ${dearer[0].label} (${rs(dearer[0].rc)} vs ${rs(dearer[0].rl)} last year) with the owner before the call; carry a revised rate if margin allows.`);
  if (fell.length) actions.push(`Ask for the full requirement of ${fell[0].label} — down ${kg(-fell[0].dQty)} vs last year; they are likely splitting it with another supplier.`);
  if (cl.length && next.length) actions.push(`Pre-book ${next.map(MON).join(' / ')} requirement now, using last year's quantity as the target.`);
  if (monthlyGap > 0) actions.push(`Target this month: ${kg(Math.round(LY.qty / n))} (last year's ${window} monthly average); this year's average is ${kg(Math.round(CY.qty / n))}.`);
  if (grew.length) actions.push(`Thank them for growing ${grew[0].label} and ask what else they buy in the same GSM.`);
  if (notBought.length && bills.length) actions.push(`Introduce ${notBought[0]} with samples.`);
  if (!actions.length) actions.push('Steady account: a courtesy call, confirm next month’s plan and share any new stock.');

  // ---------- Questions ----------
  if (CY.qty < LY.qty) asks.push(`Last year in ${window} you took ${kg(LY.qty)} from us, this year ${kg(CY.qty)}. Has your own production dropped, or are you buying part of it elsewhere?`);
  if (swapped.length) asks.push(`You moved from ${swapped[0].label} to another mill's ${specOf(swapped[0].label)} — is the new one fine on quality and rate?`);
  if (specGone.length) asks.push(`You used to take ${specGone[0].label}. Has that job stopped, or are you buying it elsewhere? At what rate?`);
  else if (stopped.length) asks.push(`You used to take ${stopped[0].label}. Have you stopped that job, or are you getting it from someone else? At what rate?`);
  if (dearer.length) asks.push(`Is our rate on ${dearer[0].label} the reason the quantity came down? What rate are you being offered?`);
  if (fell.length) asks.push(`How much ${fell[0].label} do you use in a month in total, and how much of it can we supply?`);
  if (overdue > 0) asks.push('Your order is later than usual this time — is there stock, payment or a quality issue we should know about?');
  if (next.length && cl.length) asks.push(`Last year in ${MON(next[0])} you took a good quantity — what is the plan this ${MON(next[0])}?`);
  asks.push('Any complaint on GSM, BF, shade, moisture or delivery time on the last lot?');
  asks.push('Is the payment or credit period holding back the next order?');

  const headline = n === 0 ? 'Not enough data this year yet'
    : CY.qty === 0 && LY.qty > 0 ? `Lost: ${kg(LY.qty)} last year in ${window}, nothing this year`
    : `${window}: ${chg(CY.qty, LY.qty)} KG, ${chg(CY.amt, LY.amt)} ₹ vs last year${specGone.length ? ` · ${specGone.length} spec${specGone.length > 1 ? 's' : ''} stopped` : ''}${overdue ? ` · order ${overdue} days late` : ''}`;

  const copy: string[] = ['BUSINESS ANALYSIS', headline, ''];
  for (const s of sections) { copy.push(s.title + ':'); s.points.forEach((p) => copy.push('  - ' + p)); copy.push(''); }
  copy.push('Action plan:'); actions.forEach((a, i) => copy.push(`  ${i + 1}. ${a}`)); copy.push('');
  copy.push('Ask the party:'); asks.forEach((a) => copy.push('  - ' + a));

  return { window, headline, sections, actions, asks, copyText: copy.join('\n') };
}
