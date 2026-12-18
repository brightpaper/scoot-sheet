/**
 * Port of the analysis part of rowData_() in Code.gs: priority, plain-language reasons,
 * questions to ask, the internal note (copyText) and the WhatsApp list (waList).
 * Keep wording identical to Code.gs.
 */
import { formatIndian } from './status';
import { whatsappMessage } from './whatsapp';

const DROP_ALERT_PCT = 40; // CFG.DROP_ALERT_PCT
const LOW_PCT = 20; // CFG.STATUS.LOW_PCT

const fmtQty = (n: number) => formatIndian(n) + ' KG';
const fmtAmt = (n: number) => '₹ ' + formatIndian(n);

/** normKey_(): "CP 16 BF 100 GSM" and "CP16BF 100GSM" are the same item */
export const normKey = (s: string) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

/** uniqItems_() */
export function uniqItems(list: string[]): string[] {
  const seen: Record<string, boolean> = {};
  const out: string[] = [];
  for (const i of list) {
    const k = normKey(i);
    if (!k || seen[k]) continue;
    seen[k] = true;
    out.push(i);
  }
  return out;
}

/** missedFrom_(): last year's items that never came this year */
export function missedFrom(lastList: string[], curList: string[]): string[] {
  const have: Record<string, boolean> = {};
  for (const i of curList) { const k = normKey(i); if (k) have[k] = true; }
  return lastList.filter((i) => { const k = normKey(i); return k && !have[k]; });
}

export interface FollowUpInput {
  partyName: string;
  partyCode: string;
  lyLabel: string; // e.g. Dec-25
  mLabels: [string, string, string]; // e.g. Sep, Oct, Nov
  lyQty: number;
  lyAmt: number;
  q: [number, number, number];
  a: [number, number, number];
  missedList: string[];
  companies: string[]; // CFG.COMPANIES
}

export type Priority = 'DORMANT' | 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'HEALTHY';
// NEW (switched off): export type Priority = 'DORMANT' | 'CRITICAL' | 'NEW' | 'HIGH' | 'MEDIUM' | 'HEALTHY';

export function followUp(x: FollowUpInput) {
  const [m1Label, m2Label, m3Label] = x.mLabels;
  const { lyQty, lyAmt, lyLabel, missedList } = x;
  const [m1Qty, m2Qty, m3Qty] = x.q;
  const cur3Qty = m1Qty + m2Qty + m3Qty;
  const cur3Amt = x.a[0] + x.a[1] + x.a[2];
  const avgQty = cur3Qty / 3;
  const avgAmt = cur3Amt / 3;

  let dropPct: number | null = null;
  if (lyQty > 0) dropPct = Math.round(((avgQty - lyQty) / lyQty) * 100);
  else if (avgQty > 0) dropPct = 100;

  const diffAmt = avgAmt - lyAmt;
  const diffQty = avgQty - lyQty;

  const months = [
    { label: m1Label, qty: m1Qty, amt: x.a[0] },
    { label: m2Label, qty: m2Qty, amt: x.a[1] },
    { label: m3Label, qty: m3Qty, amt: x.a[2] },
  ];
  const zeroMonths = months.filter((m) => m.qty === 0).map((m) => m.label);

  // NEW (switched off):
  // const gapAfter = (m2Qty === 0 && m1Qty > 0) || (m3Qty === 0 && (m1Qty > 0 || m2Qty > 0));
  // const isNew = lyQty === 0 && lyAmt === 0 && cur3Qty > 0 && !gapAfter;

  const bestMon = Math.max(m1Qty, m2Qty, m3Qty);
  const lowCut = bestMon * (LOW_PCT / 100);
  const lowMonths = months.filter((m) => m.qty > 0 && bestMon > 0 && m.qty < lowCut).map((m) => m.label);

  const bigDrop = dropPct !== null && dropPct <= -DROP_ALERT_PCT;
  const pctTxt = (p: number) => (Math.abs(p) > 999 ? '999%+' : Math.abs(p) + '%');

  // ---- priority ----
  let priority: Priority, priReason: string;
  if (cur3Qty === 0 && lyQty === 0 && lyAmt === 0) {
    priority = 'DORMANT'; priReason = 'No business last year or this year';
  } else if (cur3Qty === 0) {
    priority = 'CRITICAL'; priReason = 'No KG billed in 3 months';
  // NEW (switched off):
  // } else if (isNew) {
  //   priority = 'NEW'; priReason = 'Recently started buying from us';
  } else if (missedList.length && bigDrop) {
    priority = 'HIGH';
    priReason = missedList.length + ' items stopped + average down ' + pctTxt(dropPct!) + ' (KG)';
  } else if (missedList.length || bigDrop) {
    priority = 'MEDIUM';
    priReason = missedList.length
      ? missedList.length + ' items stopped this year'
      : 'Monthly average down ' + pctTxt(dropPct!) + ' (KG)';
  } else if (lowMonths.length) {
    priority = 'MEDIUM'; priReason = lowMonths.join(', ') + ' order was unusually low';
  } else {
    priority = 'HEALTHY'; priReason = 'Items active, average steady';
  }

  // ---- why follow up ----
  const reasons: string[] = [];
  if (priority === 'DORMANT') {
    reasons.push('No business at all — neither in ' + lyLabel + ' nor in ' +
      m1Label + '–' + m3Label + '. Check whether the party is still trading, ' +
      'and which supplier they are buying from.');
  }
  if (cur3Qty === 0 && priority !== 'DORMANT') {
    reasons.push('No billing at all in ' + m1Label + ', ' + m2Label + ' and ' +
      m3Label + '. Check whether the party has moved to another supplier.');
  } else if (zeroMonths.length) {
    reasons.push('No billing at all in ' + zeroMonths.join(' and ') + '.');
  }
  // NEW (switched off):
  // if (isNew) {
  //   reasons.push('This is a newly started account — nothing was purchased in ' +
  //     lyLabel + ' last year. Now is the right time to build the relationship: keep ' +
  //     'rate, quality and delivery tight so the next order is secured.');
  // }
  if (lowMonths.length) {
    reasons.push('Order in ' + lowMonths.join(' and ') + ' was far below the ' +
      'other months (' +
      months.filter((m) => lowMonths.indexOf(m.label) >= 0).map((m) => m.label + ' ' + fmtQty(m.qty)).join(', ') +
      ' against a best of ' + fmtQty(bestMon) + '). Ask what happened that month ' +
      '— did they buy elsewhere, or was there no requirement?');
  }
  if (missedList.length) {
    reasons.push(missedList.length + ' item(s) bought last year have not been repeated this year.');
  }
  if (lyQty > 0 && cur3Qty === 0) {
    reasons.push('Same month last year the party lifted ' + fmtQty(lyQty) +
      ' (' + fmtAmt(lyAmt) + '). That entire volume is at risk.');
  }
  if (cur3Qty > 0 && bigDrop) {
    reasons.push('Monthly average is down ' + Math.abs(dropPct!) + '% in KG against ' +
      lyLabel + ' (' + fmtQty(avgQty) + ' vs ' + fmtQty(lyQty) +
      '). Look for a rate, quality or credit reason.');
  }
  if (diffAmt < 0 && cur3Qty > 0) {
    reasons.push(fmtAmt(Math.abs(diffAmt)) + ' (' + fmtQty(Math.abs(diffQty)) +
      ') less business every month compared to last year.');
  }
  if (!reasons.length) {
    reasons.push('Buying pattern looks steady. Keep the relationship warm and ' +
      'push the grades they have not taken yet.');
  }

  // ---- what to ask ----
  const asks = [
    'Is our rate competitive against what they get elsewhere?',
    'Any complaint on GSM, BF, quality or delivery time?',
    'Is outstanding or credit period holding back new orders?',
    'What is their requirement for the coming month?',
  ];
  if (missedList.length) asks.push('Can we push ' + missedList[0] + ' with a trial order?');

  // ---- internal note (copyText) — Code.gs writes "(Row n)"; here the party code identifies the party ----
  const note: string[] = [];
  note.push('FOLLOW-UP  |  ' + (x.partyName || 'Unknown Party') + '  (' + x.partyCode + ')');
  note.push('Priority: ' + priority + '  —  ' + priReason);
  note.push('');
  note.push(lyLabel + ' (last year) : ' + fmtQty(lyQty) + '  |  ' + fmtAmt(lyAmt));
  note.push(m1Label + ' + ' + m2Label + ' + ' + m3Label + ' : ' + fmtQty(cur3Qty) + '  |  ' + fmtAmt(cur3Amt));
  note.push('Monthly average : ' + fmtQty(avgQty) +
    (dropPct === null ? '' : ' (' + (dropPct > 0 ? '+' : '') + dropPct + '% vs ' + lyLabel + ')') +
    '  |  ' + fmtAmt(avgAmt));
  for (const m of months) note.push('   ' + m.label + ' : ' + fmtQty(m.qty) + '  |  ' + fmtAmt(m.amt));
  if (missedList.length) {
    note.push('');
    note.push('Stopped items (' + missedList.length + '):');
    missedList.forEach((i, n) => note.push('  ' + (n + 1) + '. ' + i));
  }
  note.push('');
  note.push('Why follow up:');
  reasons.forEach((r) => note.push('  - ' + r));
  note.push('');
  note.push('Ask the party:');
  asks.forEach((a) => note.push('  - ' + a));
  const copyText = note.join('\n');

  // ---- whatsapp ----
  const monthsText = m1Label + ', ' + m2Label + ' aur ' + m3Label;
  const waList = x.companies.map((co) => ({
    name: co,
    msg: whatsappMessage(co, missedList, cur3Qty, bigDrop, monthsText, priority === 'DORMANT'),
  }));

  return { priority, priReason, reasons, asks, copyText, waList, dropPct, bigDrop, avgQty, avgAmt, cur3Qty, cur3Amt, diffAmt, diffQty };
}

/**
 * All valid 10-digit mobile numbers in a cell, e.g. "98250 21606 / 9376512345" -> two numbers.
 * Parts are split on / , ; | & "or" and new lines; spaces inside one number are allowed.
 * A part that is not 10 digits (after removing +91 / 0) is dropped, so a cell that Sheets
 * turned into one big number (70,698,428,089,376,500,000) gives an empty list.
 */
export function mobileList(raw: string): string[] {
  const out: string[] = [];
  for (const part of String(raw ?? '').split(/[/,;|&\n]+|\bor\b/i)) {
    let d = part.replace(/\D/g, '');
    if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
    else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
    if (/^[6-9]\d{9}$/.test(d) && !out.includes(d)) out.push(d);
  }
  return out;
}

/** cleanMobile_() — 10 digits -> 91XXXXXXXXXX for wa.me links */
export function cleanMobile(raw: string): string {
  let d = String(raw ?? '').replace(/[^0-9]/g, '');
  if (!d) return '';
  if (d.length > 10 && d.indexOf('00') === 0) d = d.slice(2);
  if (d.length === 11 && d.charAt(0) === '0') d = d.slice(1);
  if (d.length === 10) d = '91' + d;
  return d.length >= 11 && d.length <= 15 ? d : '';
}
