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
