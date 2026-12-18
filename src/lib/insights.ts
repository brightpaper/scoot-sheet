/**
 * "Why follow up" as a call guide for the Marketing Executive, from the party's bills:
 * why this call matters, how to open, what to talk about, what to ask, what not to say,
 * and how to close. Lines in quotes are meant to be spoken, warm and positive, so the
 * party enjoys the call. Our rate is never raised with the party (they would use it to
 * push the price down); a rate rise only shows up as an internal "check before calling".
 * Judgements use KG.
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
  owner?: string; // party owner, for the greeting
  caller?: string; // Marketing Executive making the call
  company?: string; // Bright Paper / Shri Jay Ambe Enterprises
}

export interface CallGuide {
  /** one line: what kind of call this is */
  mood: string;
  why: string[];
  open: string;
  talk: string[];
  ask: string[];
  avoid: string[];
  close: string;
}

const mk = (iso: string) => +iso.slice(0, 4) * 12 + (+iso.slice(5, 7) - 1);
const MON = (k: number) => MONTHS_SHORT[((k % 12) + 12) % 12];
const span = (a: number, b: number) => (a === b ? MON(a) : `${MON(a)}–${MON(b)}`);
const pct = (cy: number, ly: number) => Math.round(((cy - ly) / ly) * 100);
/** big quantities in MT, small ones in KG — easier to say on a call */
const amount = (kg: number) => (kg >= 1000 ? fmtMT(kg) : fmtKg(kg));
const dmy = (iso: string) => iso.split('-').reverse().join('/');
const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const title = (s: string) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
/** "ASHUTOSH JAIN" -> "Ashutosh ji"; "SAGAR BHAI" -> "Sagar bhai" */
function greetName(owner?: string): string {
  const w = String(owner || '').trim().split(/[\s,]+/).filter(Boolean);
  if (!w.length || /^\d+$/.test(w[0])) return 'Sir';
  if (w[1] && /^(BHAI|JI|SIR|SETH)$/i.test(w[1])) return `${title(w[0])} ${w[1].toLowerCase()}`;
  return `${title(w[0])} ji`;
}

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

export function callGuide(x: InsightInput): CallGuide {
  const who = greetName(x.owner);
  const me = x.caller ? title(x.caller) : '<your name>';
  const co = x.company || 'Bright Paper';
  const hello = `"Namaste ${who}, ${me} from ${co}.`;
  const bills = x.bills.filter((b) => b.date && (b.qty || b.amt));
  const thisMon = MON(x.refMonth);

  // ---------- no bills at all: an introduction call ----------
  if (!bills.length) {
    return {
      mood: 'New contact — introduce us',
      why: ['No bill from this party yet. Every regular customer started with one good first call.'],
      open: `${hello} We supply kraft paper and duplex board to many units around you — I wanted to introduce ourselves."`,
      talk: ['Find out what they make, which paper they use and how much in a month.', '"We can send samples so you can check the quality yourself."'],
      ask: ['"Which grades and GSM do you use most?"', '"What matters most to you — quality, delivery time or credit terms?"'],
      avoid: ['Do not talk rate on the first call; first understand their need.'],
      close: '"Shall I send samples of your main grade this week?"',
    };
  }

  // ---------- numbers ----------
  const end = Math.min(x.refMonth - 1, x.dataEnd); // last complete month with data
  const shift = x.cyFyStart - x.lyFyStart;
  const n = end - x.cyFyStart + 1;
  const qtyIn = (from: number, to: number) => bills.reduce((a, b) => { const k = mk(b.date); return k >= from && k <= to ? a + b.qty : a; }, 0);
  const inRange = (from: number, to: number) => bills.filter((b) => { const k = mk(b.date); return k >= from && k <= to; });
  const cy = n > 0 ? qtyIn(x.cyFyStart, end) : 0;
  const ly = n > 0 ? qtyIn(x.lyFyStart, end - shift) : 0;
  const trend = ly > 0 ? pct(cy, ly) : cy > 0 ? 100 : 0;
  const recent = [end - 2, end - 1, end].map((k) => ({ k, q: qtyIn(k, k) }));
  const nil = recent.filter((m) => m.q === 0);
  const lost = nil.length === recent.length;
  const lastDate = bills.map((b) => b.date).sort().pop()!;
  const nextLy = qtyIn(x.refMonth - 12, x.refMonth - 12);
  const lyFull = qtyIn(x.lyFyStart, x.lyFyStart + 11);
  const bestLy = Array.from({ length: 12 }, (_, i) => x.lyFyStart + i).map((k) => ({ k, q: qtyIn(k, k) })).sort((a, b) => b.q - a.q)[0];
  const nextIsPeak = nextLy > 0 && bestLy.k === x.refMonth - 12;

  const cyB = n > 0 ? inRange(x.cyFyStart, end) : [];
  const lyB = n > 0 ? inRange(x.lyFyStart, end - shift) : [];
  const cySpec = group(cyB, specKey), lySpec = group(lyB, specKey);
  const main = [...(cySpec.size ? cySpec : group(inRange(end - 11, end), specKey)).values()].sort((a, b) => b.qty - a.qty)[0];
  const mainName = main ? (specOf(main.label) || main.label) : 'your regular grade';
  const stopped = [...lySpec].filter(([k, v]) => !cySpec.has(k) && v.qty >= Math.max(200, ly * 0.03)).sort((a, b) => b[1].qty - a[1].qty)
    .slice(0, 2).map(([k, v]) => specOf(v.label) || k);
  const lyQ = group(lyB, qualityKey), cyQ = group(cyB, qualityKey);
  const dearer = [...lyQ].flatMap(([k, l]) => {
    const c = cyQ.get(k);
    if (!c || l.qty < Math.max(500, ly * 0.1) || !c.qty || c.qty >= l.qty * 0.8) return [];
    const up = Math.round(((c.amt / c.qty) / (l.amt / l.qty) - 1) * 100);
    return up >= 5 ? [{ name: specOf(l.label) || l.label, up }] : [];
  }).sort((a, b) => b.up - a.up)[0];

  const why: string[] = [], talk: string[] = [], ask: string[] = [];
  const avoid: string[] = ['Do not open with rate. If they raise it, listen, note it and say you will come back after checking.'];
  const year = n > 0 ? `${span(x.cyFyStart, end)}: ${amount(cy)} this year vs ${amount(ly)} last year` : '';
  const nextLine = nextLy > 0 ? `Last ${thisMon} they took ${amount(nextLy)}${nextIsPeak ? ' — their biggest month of the year' : ''}.` : '';

  let mood: string, open: string, close: string;

  if (lost) {
    // ---------- no order for 3 months: reconnect ----------
    mood = 'Reconnect — they have gone quiet';
    why.push(`No order since ${dmy(lastDate)}.${lyFull > 0 ? ` Last year they took ${amount(lyFull)} from us — a customer worth winning back.` : ''}`);
    if (nextLine) why.push(nextLine + ' This is the right moment to get back in.');
    open = `${hello} It has been a while since we worked together — I genuinely wanted to check how you and the business are doing."`;
    talk.push('Keep it personal first — ask about their work and the market before any order talk.');
    talk.push(`Remind them of the good run: "We supplied ${mainName} to you regularly — I hope it served you well."`);
    if (stopped.length) talk.push(`Mention you can supply ${list(stopped)} again whenever they need.`);
    ask.push('"Is work slow these days, or are you getting paper from somewhere else for now?"');
    ask.push('"Was there anything on our side — quality, delivery or a delay — that we should fix?"');
    ask.push(`"What is your plan for ${thisMon}?"`);
    avoid.push('Do not complain that they stopped ordering; make it easy for them to come back.');
    close = `"Let me keep ${mainName} ready for you — even a small trial order in ${thisMon} would be great to restart."`;
  } else if (nil.length) {
    // ---------- one or two empty months: gentle check-in ----------
    const gap = list(nil.map((m) => MON(m.k)));
    mood = `Gentle check-in — no order in ${gap}`;
    if (year) why.push(`${trend >= -10 ? 'A good year so far' : 'Business is a bit lower this year'} (${year}), but nothing came in ${gap}.`);
    if (nextLine) why.push(nextLine + ' A friendly call now can lock it in before someone else does.');
    open = `${hello} Thank you for the business this year. I did not see your order in ${gap} — just calling to make sure everything is fine."`;
    talk.push(`Appreciate them: "${mainName} has been going to you regularly — we value that."`);
    if (nextLy > 0) talk.push(`Plan ${thisMon} together: "Last ${thisMon} you needed around ${amount(nextLy)} — shall we plan the same?"`);
    if (stopped.length) talk.push(`Remind them we also have ${list(stopped)}, which they used to take.`);
    ask.push(`"Was ${gap} a slow month, or do you still have stock?"`);
    ask.push(`"How much ${mainName} will you need in ${thisMon}, and by which date?"`);
    ask.push('"Anything we can do better on delivery or quality?"');
    close = `"I will keep your ${thisMon} material${nextLy > 0 ? ` (around ${amount(nextLy)})` : ''} ready — shall I book it for the first week of ${thisMon}?"`;
  } else if (trend < -10) {
    // ---------- buying, but less: win back the share ----------
    mood = 'Win back the share — they are buying less';
    why.push(`They still buy from us, but less (${year}, ${trend}%). The relationship is alive — the missing quantity is going somewhere.`);
    if (stopped.length) why.push(`They have stopped taking ${list(stopped)} from us.`);
    if (nextLine) why.push(nextLine);
    open = `${hello} Thank you for continuing with us. I wanted to understand your requirement better so we can serve you fully."`;
    talk.push('Show interest in their work: which jobs are running, any new customers.');
    talk.push(`"We would like to supply your full requirement of ${mainName}, not just a part of it."`);
    if (stopped.length) talk.push(`"You used to take ${stopped[0]} from us — we can supply it again whenever you need."`);
    ask.push(`"What is your total monthly need of ${mainName}?"`);
    ask.push('"Is there anything on quality or delivery that made you split the order?"');
    ask.push(`"What is your plan for ${thisMon}?"`);
    close = `"Let us take care of your ${thisMon} requirement fully — shall I note the quantity now?"`;
  } else if (ly === 0 && cy > 0) {
    // ---------- new this year: build the relationship ----------
    mood = 'New account — build the relationship';
    why.push(`They started with us this year (${amount(cy)} in ${span(x.cyFyStart, end)}). The first months decide whether they stay.`);
    open = `${hello} Thank you for choosing us this year — I wanted to check how our material is working for you."`;
    talk.push(`Ask for honest feedback on ${mainName} — quality, packing, delivery time.`);
    talk.push('Tell them who to call for any issue, so they feel looked after.');
    ask.push('"How is the material running on your machines?"');
    ask.push('"What other grades do you use that we can also supply?"');
    ask.push(`"What will you need in ${thisMon}?"`);
    close = `"We would love to grow with you — shall I plan your ${thisMon} order?"`;
  } else {
    // ---------- steady or growing: thank and grow ----------
    mood = trend > 10 ? 'Growing account — thank them and grow more' : 'Steady account — keep it warm and grow';
    if (year) why.push(`${trend > 10 ? `Business is up ${trend}%` : 'Business is steady'} (${year}). A happy customer is the easiest one to grow.`);
    if (nextLine) why.push(nextLine + ' Book it early.');
    open = `${hello} Thank you for the business this year — it has been great working with you."`;
    talk.push(`Appreciate them: "${mainName} has been going to you regularly — thank you for the trust."`);
    if (nextLy > 0) talk.push(`Plan ${thisMon} together: "Last ${thisMon} you needed around ${amount(nextLy)} — shall we keep the same ready?"`);
    talk.push('Ask about new jobs or customers — every new job is a new grade to supply.');
    ask.push(`"How much ${mainName} will you need in ${thisMon}?"`);
    ask.push('"Is there any other grade or GSM you buy elsewhere that we can also give you?"');
    ask.push('"Anything we can do better on delivery?"');
    close = `"I will keep your ${thisMon} material ready — shall I book it now?"`;
  }

  // internal only: never said to the party
  if (dearer) avoid.push(`Internal: our rate on ${dearer.name} is ${dearer.up}% higher than last year and they took less — check with the owner before calling.`);

  return { mood, why, open, talk, ask, avoid, close };
}
