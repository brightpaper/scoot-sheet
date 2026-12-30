/**
 * Team Dashboard numbers: who called how much, follow ups, new parties (NBD) and the
 * parties that stopped exactly 3 months ago (same rule as the NBD of CRR page), plus CRR =
 * Customer Retention Rate.
 * Pure functions over the Scoot Sheet rows, so they are easy to test.
 */
import type { CallRow, MonthQA, ScootRow } from './analytics';

/** Who owns the follow up of a party: its Sales Co-ordinator, else its Marketing Executive. */
export const assigneeOf = (r: Pick<ScootRow, 'salesCor' | 'coordinator'>) => r.salesCor || r.coordinator || '';

/** Row for parties with neither a Sales Co-ordinator nor a Marketing Executive. */
export const NOT_ASSIGNED = 'Not assigned';

export interface PersonStat {
  name: string;
  role: 'Sales Co-ordinator' | 'Marketing Executive' | '';
  assigned: number; // parties whose follow up is theirs
  calls: number; // calls they logged in the month
  partiesCalled: number; // different parties they called in the month
  assignedCalled: number; // of their own parties, how many got a call in the month (by anyone)
  orderMilega: number; // "Order milega" calls in the month
  noAnswer: number; // "Phone nahi utha" calls in the month
  overdue: number; // own parties whose last call asked for a next call / order date that has passed
  urgentNotCalled: number; // own Urgent parties with no call in the month
  lastCall: Date | null;
}

const isOverdue = (r: ScootRow, today: Date) => {
  const last = r.calls[0];
  return !!last?.next && last.next.getTime() < today.getTime();
};

export function teamStats(rows: ScootRow[], calls: CallRow[], refMonth: number, salesCors: string[], today: Date): PersonStat[] {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const codes = new Set(rows.map((r) => r.code));
  const names = new Set(rows.map((r) => r.name));
  const monthCalls = calls.filter((c) => c.monthKey === refMonth && (codes.has(c.code) || names.has(c.party)));
  const cor = new Set(salesCors);
  const m = new Map<string, PersonStat>();
  const get = (name: string) => {
    let s = m.get(name);
    if (!s) {
      s = { name, role: name === NOT_ASSIGNED ? '' : cor.has(name) ? 'Sales Co-ordinator' : 'Marketing Executive', assigned: 0, calls: 0, partiesCalled: 0, assignedCalled: 0, orderMilega: 0, noAnswer: 0, overdue: 0, urgentNotCalled: 0, lastCall: null };
      m.set(name, s);
    }
    return s;
  };

  for (const r of rows) {
    const who = assigneeOf(r) || NOT_ASSIGNED; // no Sales Cor and no Sales Exe in the Company Master
    const s = get(who);
    s.assigned++;
    if (r.callsThisMonth > 0) s.assignedCalled++;
    else if (r.status.kind === 'red') s.urgentNotCalled++;
    if (isOverdue(r, start)) s.overdue++;
  }
  const called = new Map<string, Set<string>>();
  for (const c of monthCalls) {
    const who = c.coordinator || '(blank)';
    const s = get(who);
    s.calls++;
    if (/^order\s*milega$/i.test(c.outcome.trim())) s.orderMilega++;
    if (/phone\s*nahi\s*utha/i.test(c.outcome)) s.noAnswer++;
    if (c.date && (!s.lastCall || c.date > s.lastCall)) s.lastCall = c.date;
    const set = called.get(who) ?? new Set<string>();
    set.add(c.code || c.party);
    called.set(who, set);
  }
  for (const [who, set] of called) get(who).partiesCalled = set.size;
  return [...m.values()].sort((a, b) => b.calls - a.calls || b.assigned - a.assigned || a.name.localeCompare(b.name));
}

export interface NewParty {
  id: string;
  code: string;
  name: string;
  firstMonth: number; // month of the first bill
  firstQty: number; // KG in that month
  fytdQty: number;
  salesCor: string;
  coordinator: string;
  callsThisMonth: number;
}

/**
 * NBD: parties whose first bill in the data falls in this financial year, i.e. they bought
 * nothing in the whole of last year. The sale data starts with last year's April, so a party
 * that first billed then cannot be called new.
 */
export function newParties(rows: ScootRow[], partyMonthly: Map<string, Map<number, MonthQA>>, cyFyStart: number, refMonth: number): NewParty[] {
  const out: NewParty[] = [];
  for (const r of rows) {
    const pm = partyMonthly.get(r.code);
    if (!pm) continue;
    let first = Infinity;
    for (const [k, v] of pm) if (v.qty > 0 && k < first) first = k;
    if (first < cyFyStart || first > refMonth) continue;
    out.push({
      id: r.code, code: r.code, name: r.name, firstMonth: first, firstQty: pm.get(first)?.qty ?? 0, fytdQty: r.cyFytdQty,
      salesCor: r.salesCor, coordinator: r.coordinator, callsThisMonth: r.callsThisMonth,
    });
  }
  return out.sort((a, b) => b.firstMonth - a.firstMonth || b.fytdQty - a.fytdQty);
}

export interface LostParty {
  id: string;
  code: string;
  name: string;
  lyQty: number; // KG bought last financial year
  lastMonth: number | null; // month of the last bill
  salesCor: string;
  coordinator: string;
  lastCall: string; // "date · outcome", '' = never called
}

export interface Retention {
  base: number; // parties that bought last financial year
  retained: number; // of those, bought again this financial year (up to the picked month)
  lost: LostParty[];
  byPerson: Map<string, { base: number; retained: number }>; // by assigneeOf
}

/**
 * CRR = Customer Retention Rate: of the parties that bought anything last financial year
 * (Apr–Mar), how many have bought again this financial year up to the picked month.
 */
export function retention(rows: ScootRow[], partyMonthly: Map<string, Map<number, MonthQA>>, lyFyStart: number, cyFyStart: number, refMonth: number,
  fmtCall: (r: ScootRow) => string = () => ''): Retention {
  let base = 0, retained = 0;
  const lost: LostParty[] = [];
  const byPerson = new Map<string, { base: number; retained: number }>();
  for (const r of rows) {
    const pm = partyMonthly.get(r.code);
    if (!pm) continue;
    let ly = 0, cy = 0, last: number | null = null;
    for (const [k, v] of pm) {
      if (!(v.qty > 0)) continue;
      if (k >= lyFyStart && k < cyFyStart) ly += v.qty;
      if (k >= cyFyStart && k <= refMonth) cy += v.qty;
      if (k <= refMonth && (last === null || k > last)) last = k;
    }
    if (!(ly > 0)) continue;
    base++;
    const who = assigneeOf(r) || NOT_ASSIGNED;
    const p = byPerson.get(who) ?? { base: 0, retained: 0 };
    p.base++;
    if (cy > 0) { retained++; p.retained++; }
    else lost.push({ id: r.code, code: r.code, name: r.name, lyQty: ly, lastMonth: last, salesCor: r.salesCor, coordinator: r.coordinator, lastCall: fmtCall(r) });
    byPerson.set(who, p);
  }
  return { base, retained, lost: lost.sort((a, b) => b.lyQty - a.lyQty), byPerson };
}

export interface DndOrder {
  id: string;
  code: string;
  name: string;
  cyQty: number; // KG this financial year, up to the top month
  cyAmt: number;
  lyQty: number; // KG last financial year
  pickedQty: number; // KG in the months picked on the page
  monthsCy: number; // months with a bill this FY
  lastMonth: number | null; // month of the newest bill (<= the top month)
  recent: boolean; // billed in the top month or the month before: still being served
  salesCor: string;
  coordinator: string;
  lastCall: string;
}

export interface DndSummary {
  total: number; // Do Not Deal parties in scope
  parties: DndOrder[]; // those with any bill last FY or this FY, most KG this FY first
  cyParties: number; // billed this FY
  lyParties: number; // billed last FY
  recent: number; // billed in the top month or the month before
  cyQty: number;
  cyAmt: number;
  byMonth: { mk: number; qty: number; parties: number }[]; // this FY, April .. top month
  byPerson: [string, number, number][]; // [Sales Co-ordinator (else Marketing Executive), parties billed this FY, KG], most KG first
}

/**
 * Do Not Deal parties that still get bills. They are left out of retention and every other
 * count, so this is the only place their sales show up.
 */
export function dndOrders(rows: ScootRow[], partyMonthly: Map<string, Map<number, MonthQA>>, lyFyStart: number, cyFyStart: number, refMonth: number,
  inMonths: (mk: number) => boolean, fmtCall: (r: ScootRow) => string = () => ''): DndSummary {
  const parties: DndOrder[] = [];
  const months = new Map<number, { qty: number; codes: Set<string> }>();
  for (let k = cyFyStart; k <= refMonth; k++) months.set(k, { qty: 0, codes: new Set() });
  const people = new Map<string, [number, number]>();
  for (const r of rows) {
    const pm = partyMonthly.get(r.code);
    if (!pm) continue;
    let ly = 0, cy = 0, amt = 0, picked = 0, n = 0, last: number | null = null;
    for (const [k, v] of pm) {
      if (!(v.qty > 0) || k > refMonth) continue;
      if (k >= lyFyStart && k < cyFyStart) ly += v.qty;
      if (k >= cyFyStart) {
        cy += v.qty; amt += v.amount || 0; n++;
        const m = months.get(k);
        if (m) { m.qty += v.qty; m.codes.add(r.code); }
      }
      if (inMonths(k)) picked += v.qty;
      if (last === null || k > last) last = k;
    }
    if (!(ly > 0) && !(cy > 0)) continue;
    if (cy > 0) {
      const who = assigneeOf(r) || NOT_ASSIGNED;
      const p = people.get(who) ?? [0, 0];
      p[0]++; p[1] += cy;
      people.set(who, p);
    }
    parties.push({
      id: r.code, code: r.code, name: r.name, cyQty: cy, cyAmt: amt, lyQty: ly, pickedQty: picked, monthsCy: n, lastMonth: last,
      recent: last !== null && last >= refMonth - 1, salesCor: r.salesCor, coordinator: r.coordinator, lastCall: fmtCall(r),
    });
  }
  parties.sort((a, b) => b.cyQty - a.cyQty || b.lyQty - a.lyQty);
  const cyRows = parties.filter((p) => p.cyQty > 0);
  return {
    total: rows.length, parties,
    cyParties: cyRows.length, lyParties: parties.filter((p) => p.lyQty > 0).length, recent: parties.filter((p) => p.recent).length,
    cyQty: cyRows.reduce((a, p) => a + p.cyQty, 0), cyAmt: cyRows.reduce((a, p) => a + p.cyAmt, 0),
    byMonth: [...months].map(([mk, m]) => ({ mk, qty: m.qty, parties: m.codes.size })),
    byPerson: [...people].map(([name, [n, q]]) => [name, n, q] as [string, number, number]).sort((a, b) => b[2] - a[2]),
  };
}

/* ---------- Surat Indent enquiries (Order Status YES / NO) ---------- */

export interface EnquiryLike { eq: string; date: string; status: string; qty: string; party: string; partyName?: string; salesPerson: string; doer?: string; code: string }

/** "dd/MM/yyyy …" -> month key (year * 12 + month index), null when unreadable. */
export function enquiryMonth(date: string): number | null {
  const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/.exec(date.trim());
  return m ? +m[3] * 12 + (+m[2] - 1) : null;
}

const qtyOf = (s: string) => {
  const n = Number(String(s).replace(/,/g, '').trim());
  return Number.isFinite(n) && n > 0 ? n : 0;
};

export interface EnquiryTotals { total: number; yes: number; no: number; pending: number; yesQty: number }
export interface EnquiryPerson extends EnquiryTotals {
  id: string; name: string; exec?: string;
  /** The other role's names on these enquiries, most first: "Narendra 20, Suresh 15". */
  others: string;
  /** Sale data: what the parties of their YES enquiries were billed in the months picked (each party once). */
  billedAmt: number;
}
export type EnquiryBy = 'doer' | 'salesPerson' | 'both';

const blankTotals = (): EnquiryTotals => ({ total: 0, yes: 0, no: 0, pending: 0, yesQty: 0 });
const add = (t: EnquiryTotals, e: EnquiryLike) => {
  t.total++;
  const s = e.status.trim().toUpperCase();
  if (s === 'YES') { t.yes++; t.yesQty += qtyOf(e.qty); }
  else if (s === 'NO') t.no++;
  else t.pending++;
};

/**
 * Enquiries filed in the months picked: YES / NO / pending, KG of the YES ones, split by
 * the YES / NO Doer (Sales Co-ordinator), by the Sales Person Name (Marketing Executive) or by
 * the pair of both, and the YES KG by party (Company Master name, else as typed in the sheet).
 */
export function enquiryStats(list: EnquiryLike[], inMonths: (mk: number) => boolean, by: EnquiryBy, billed: (code: string) => number = () => 0) {
  const all = blankTotals();
  const people = new Map<string, EnquiryPerson>();
  const party = new Map<string, number>();
  const others = new Map<string, Map<string, number>>();
  const yesCodes = new Map<string, Set<string>>(); // per person: party codes with a YES
  const allYes = new Set<string>();
  for (const e of list) {
    const mk = enquiryMonth(e.date);
    if (mk === null || !inMonths(mk)) continue;
    add(all, e);
    const doer = (e.doer || '').trim() || 'No doer';
    const sp = (e.salesPerson || '').trim() || 'No sales person';
    const name = by === 'salesPerson' ? sp : doer;
    const exec = by === 'both' ? sp : undefined;
    const key = (exec === undefined ? name : `${name}|${exec}`).toUpperCase();
    const p = people.get(key) ?? { id: key, name, ...(exec === undefined ? {} : { exec }), others: '', billedAmt: 0, ...blankTotals() };
    add(p, e);
    people.set(key, p);
    const o = by === 'salesPerson' ? doer : sp;
    const oc = others.get(key) ?? new Map<string, number>();
    oc.set(o, (oc.get(o) ?? 0) + 1);
    others.set(key, oc);
    if (e.status.trim().toUpperCase() === 'YES') {
      if (e.code) {
        allYes.add(e.code);
        const c = yesCodes.get(key) ?? new Set<string>();
        c.add(e.code);
        yesCodes.set(key, c);
      }
      const n = (e.partyName || e.party).trim() || '(no party)';
      party.set(n, (party.get(n) ?? 0) + qtyOf(e.qty));
    }
  }
  for (const [key, p] of people) {
    p.others = [...(others.get(key) ?? [])].sort((a, b) => b[1] - a[1]).map(([n, c]) => `${n} ${c}`).join(', ');
    p.billedAmt = [...(yesCodes.get(key) ?? [])].reduce((a, c) => a + billed(c), 0);
  }
  return {
    ...all,
    billedAmt: [...allYes].reduce((a, c) => a + billed(c), 0),
    people: [...people.values()].sort((a, b) => b.total - a.total),
    parties: [...party.entries()].filter(([, q]) => q > 0).sort((a, b) => b[1] - a[1]),
  };
}

/* ---------- CRR enquiry analysis: month trend, party conversion, pending age ---------- */

export interface TrendPoint { mk: number; yes: number; no: number; pending: number }

/** YES / NO / pending enquiries per month, for the months given (oldest first). */
export function enquiryTrend(list: EnquiryLike[], months: number[]): TrendPoint[] {
  const by = new Map(months.map((mk) => [mk, { mk, yes: 0, no: 0, pending: 0 }]));
  for (const e of list) {
    const mk = enquiryMonth(e.date);
    const p = mk === null ? undefined : by.get(mk);
    if (!p) continue;
    const s = e.status.trim().toUpperCase();
    if (s === 'YES') p.yes++; else if (s === 'NO') p.no++; else p.pending++;
  }
  return [...by.values()].sort((a, b) => a.mk - b.mk);
}

export interface PartyConversion extends EnquiryTotals { id: string; name: string; lastDate: string; lastMk: number }

/**
 * Per party: enquiries in the months picked, YES / NO / pending, YES KG and the latest enquiry.
 * Sorted by enquiries, so a party that keeps asking but rarely says YES stands out.
 */
export function partyConversion(list: EnquiryLike[], inMonths: (mk: number) => boolean): PartyConversion[] {
  const by = new Map<string, PartyConversion>();
  for (const e of list) {
    const mk = enquiryMonth(e.date);
    if (mk === null || !inMonths(mk)) continue;
    const name = (e.partyName || e.party).trim() || '(no party)';
    const key = e.code || name.toUpperCase();
    const p = by.get(key) ?? { id: key, name, lastDate: '', lastMk: -1, ...blankTotals() };
    add(p, e);
    if (mk >= p.lastMk) { p.lastMk = mk; p.lastDate = e.date; }
    by.set(key, p);
  }
  return [...by.values()].sort((a, b) => b.total - a.total || b.yesQty - a.yesQty);
}
