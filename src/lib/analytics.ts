import type { ApiCall, ApiData } from './api';
import { mk, mkMonth, mkYear } from './format';
import { missedFrom, uniqItems } from './followup';
import { KIND_RANK, statusOf, type StatusKind } from './status';

export interface PartyStatus {
  label: string;
  kind: StatusKind;
  rank: number; // KIND_RANK — red first
  group: StatusGroup; // the COMP sheet's status name without the number, e.g. "DOWN ≥ 40%"
}

/** Status names as the COMP sheet writes them, grouped so "DOWN 51%" and "DOWN 62%" count together. Order = urgency. */
export const STATUS_GROUPS = [
  { key: 'noOrder', label: 'NO ORDER · 3 MONTHS', kind: 'red' },
  { key: 'down2', label: 'DOWN · 2 MONTHS NIL', kind: 'red' },
  { key: 'downPct', label: 'DOWN ≥ 40%', kind: 'red' },
  { key: 'watch1', label: 'WATCH · 1 MONTH NIL', kind: 'amber' },
  { key: 'watchPct', label: 'WATCH · DOWN 15–40%', kind: 'amber' },
  { key: 'uneven', label: 'UNEVEN · MONTH LOW', kind: 'amber' },
  // NEW (switched off): { key: 'new', label: 'NEW · RECENTLY STARTED', kind: 'fresh' },
  { key: 'dormant', label: 'DORMANT', kind: 'dormant' },
  { key: 'up', label: 'UP', kind: 'green' },
  { key: 'steady', label: 'STEADY', kind: 'green' },
] as const satisfies readonly { key: string; label: string; kind: StatusKind }[];
export type StatusGroup = (typeof STATUS_GROUPS)[number]['key'];

export function statusGroup(label: string): StatusGroup {
  const t = label.toUpperCase();
  if (t.startsWith('NO ORDER')) return 'noOrder';
  if (t.startsWith('DOWN ·')) return 'down2';
  if (t.startsWith('DOWN')) return 'downPct';
  if (t.startsWith('WATCH · 1')) return 'watch1';
  if (t.startsWith('WATCH')) return 'watchPct';
  if (t.startsWith('UNEVEN')) return 'uneven';
  // NEW (switched off): if (t.startsWith('NEW')) return 'new';
  if (t.startsWith('DORMANT')) return 'dormant';
  if (t.startsWith('UP')) return 'up';
  return 'steady';
}

export interface MonthQA { monthKey: number; qty: number; amount: number }

export interface CallRow {
  row: number;
  date: Date | null;
  monthKey: number | null;
  party: string;
  code: string;
  coordinator: string;
  remark: string;
  outcome: string;
  contact: string;
  contactNo: string;
  next: Date | null;
  nextHasTime: boolean; // a time was given, so a reminder pops up before it
}

export interface ScootRow {
  id: string;
  code: string;
  name: string;
  owner: string;
  city: string;
  area: string;
  mobile: string;
  gst: string;
  coordinator: string; // Marketing Executive
  salesCor: string; // Sales Co-ordinator: makes the calls (blank = the Marketing Executive does)
  doNotDeal: boolean; // Status "Do Not Deal" (Company Master / Do Not Deal tab)
  markedDormant: boolean; // Status "Dormant", set by hand
  nonActive: boolean; // Status "Non Active": approved, but switched off by the CRM
  lyItems: string[];
  cyItems: string[];
  missedItems: string[];
  lyMonth: MonthQA; // last year, same month — the baseline
  last3: MonthQA[]; // the 3 months before the reference month (old -> new)
  avg3Qty: number;
  nilMonths: number;
  gapKg: number;
  dropPct: number; // signed, like statusOf_: (avg - ly) / ly
  status: PartyStatus;
  callsThisMonth: number;
  callDays: number[];
  calls: CallRow[]; // newest first
  lastCall: CallRow | null;
  lastOrderDate: Date | null;
  cyFytdQty: number;
  cyFytdAmt: number;
  lyFytdQty: number;
  lyFytdAmt: number;
  /** NBD of CRR: last order exactly 4 months back (Dec -> Aug), then nothing in Sep, Oct, Nov or Dec */
  nbd: boolean;
  lastBuyMonth: number | null; // newest month (<= refMonth) with a sale
  lastBuyQty: number; // KG in that month
  lastBuyItems: string[]; // grades bought in that month
}

/** Indian financial year Apr–Mar: month key of its April */
export function fyStart(monthKey: number): number {
  const y = mkYear(monthKey);
  return mkMonth(monthKey) >= 3 ? mk(y, 3) : mk(y - 1, 3);
}

export function fyLabel(startKey: number): string {
  const y = mkYear(startKey);
  return `FY ${y}-${String(y + 1).slice(2)}`;
}


/** "YYYY-MM-DD" or "YYYY-MM-DDTHH:mm" (local time) -> Date */
export const parseISO = (s: string | null): Date | null => {
  if (!s) return null;
  const [day, time] = s.split('T');
  const [y, m, d] = day.split('-').map(Number);
  const [hh, mm] = time ? time.split(':').map(Number) : [0, 0];
  return new Date(y, m - 1, d, hh || 0, mm || 0);
};

export function toCallRow(c: ApiCall): CallRow {
  const date = parseISO(c.date);
  return {
    row: c.row, date, monthKey: date ? mk(date.getFullYear(), date.getMonth()) : null,
    party: c.party, code: c.code, coordinator: c.coordinator, remark: c.remark, outcome: c.outcome,
    contact: c.contact, contactNo: c.contactNo, next: parseISO(c.next), nextHasTime: !!c.next && c.next.includes('T'),
  };
}

export interface Model {
  refMonth: number;
  cyFyStart: number;
  lyFyStart: number;
  rows: ScootRow[];
  byParty: Map<string, ScootRow>;
  partyMonthly: Map<string, Map<number, MonthQA>>;
  billAgents: Map<string, Record<string, Record<string, number>>>; // party -> sm
  calls: CallRow[];
  minMonth: number;
  maxMonth: number;
}

const nameKey = (s: string) => String(s ?? '').trim().replace(/\s+/g, ' ').toUpperCase();

export function buildModel(data: ApiData, refMonth: number): Model {
  const cyFy = fyStart(refMonth);
  const lyFy = cyFy - 12;
  const elapsed = refMonth - cyFy; // months of this FY up to and including refMonth

  const calls = data.calls.map(toCallRow);
  const callsByKey = new Map<string, CallRow[]>();
  for (const c of calls) {
    for (const k of [c.code, nameKey(c.party)]) {
      if (!k) continue;
      if (!callsByKey.has(k)) callsByKey.set(k, []);
      callsByKey.get(k)!.push(c);
    }
  }

  const partyMonthly = new Map<string, Map<number, MonthQA>>();
  const billAgents = new Map<string, Record<string, Record<string, number>>>();
  const rows: ScootRow[] = [];

  for (const p of data.parties) {
    const pm = new Map<number, MonthQA>();
    for (const [k, v] of Object.entries(p.m)) pm.set(+k, { monthKey: +k, qty: v[0], amount: v[1] });
    partyMonthly.set(p.code, pm);
    billAgents.set(p.code, p.sm);
    const get = (k: number): MonthQA => pm.get(k) ?? { monthKey: k, qty: 0, amount: 0 };

    const lyMonth = get(refMonth - 12);
    const last3 = [get(refMonth - 3), get(refMonth - 2), get(refMonth - 1)];
    const q = last3.map((m) => m.qty) as [number, number, number];
    const calc = statusOf(lyMonth.qty, q);
    // Only the sheet decides Do Not Deal (its tab or Status) and Dormant (Status); sales never
    // move a party there. A Company Master party with no business stays in the list, under Watch.
    const noBusiness = calc.kind === 'dormant';
    const doNotDeal = !!p.doNotDeal;
    const st = doNotDeal ? { ...calc, label: 'DO NOT DEAL', kind: 'dormant' as const }
      : p.markedDormant ? { ...calc, label: 'DORMANT', kind: 'dormant' as const }
      : noBusiness ? { ...calc, label: 'WATCH · NO BUSINESS', kind: 'amber' as const } : calc;
    const drop = lyMonth.qty > 0 ? Math.round(((st.avg - lyMonth.qty) / lyMonth.qty) * 100) : st.avg > 0 ? 100 : 0;

    let cyQ = 0, cyA = 0, lyQ = 0, lyA = 0;
    for (let i = 0; i <= elapsed; i++) {
      const c = get(cyFy + i), l = get(lyFy + i);
      cyQ += c.qty; cyA += c.amount; lyQ += l.qty; lyA += l.amount;
    }

    // NBD of CRR: stopped exactly 3 months ago. For Dec: last order in Aug, none in Sep, Oct, Nov.
    // A bill this month moves lastBuyMonth, so the party drops off. Moves with the month picker.
    let lastBuyMonth: number | null = null;
    for (const [k, v] of pm) {
      if (!(v.qty > 0) || k > refMonth) continue;
      if (lastBuyMonth === null || k > lastBuyMonth) lastBuyMonth = k;
    }
    const lastBuyItems = lastBuyMonth === null ? []
      : uniqItems(Object.entries(p.g).filter(([, ms]) => ms.includes(lastBuyMonth)).map(([g]) => g).sort());

    const lyItems: string[] = [];
    const cyItems: string[] = [];
    for (const [grade, months] of Object.entries(p.g)) {
      if (months.some((k) => k >= lyFy && k < cyFy)) lyItems.push(grade);
      if (months.some((k) => k >= cyFy && k < cyFy + 12)) cyItems.push(grade);
    }
    const lastList = uniqItems(lyItems.sort());
    const curList = uniqItems(cyItems.sort());

    const seen = new Set<CallRow>();
    const pc: CallRow[] = [];
    for (const k of [p.code, nameKey(p.name)]) for (const c of callsByKey.get(k) ?? []) if (!seen.has(c)) { seen.add(c); pc.push(c); }
    pc.sort((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0) || b.row - a.row);
    const monthCalls = pc.filter((c) => c.monthKey === refMonth);

    rows.push({
      id: p.code,
      code: p.code,
      name: p.name,
      owner: p.owner,
      city: p.city,
      area: p.area,
      mobile: p.mobile,
      gst: p.gst,
      coordinator: p.coordinator,
      salesCor: p.salesCor || '',
      doNotDeal,
      markedDormant: !!p.markedDormant,
      nonActive: !!p.nonActive && !p.doNotDeal,
      lyItems: lastList,
      cyItems: curList,
      missedItems: missedFrom(lastList, curList),
      lyMonth,
      last3,
      avg3Qty: st.avg,
      nilMonths: q.filter((x) => x === 0).length,
      gapKg: st.gap,
      dropPct: drop,
      status: { label: st.label, kind: st.kind, rank: KIND_RANK[st.kind], group: statusGroup(st.label) },
      callsThisMonth: monthCalls.length,
      callDays: [...new Set(monthCalls.map((c) => c.date!.getDate()))].sort((a, b) => a - b),
      calls: pc,
      lastCall: pc[0] ?? null,
      lastOrderDate: parseISO(p.lastOrder),
      cyFytdQty: cyQ,
      cyFytdAmt: cyA,
      lyFytdQty: lyQ,
      lyFytdAmt: lyA,
      nbd: lastBuyMonth === refMonth - 4,
      lastBuyMonth,
      lastBuyQty: lastBuyMonth === null ? 0 : get(lastBuyMonth).qty,
      lastBuyItems,
    });
  }

  // biggest 3-month average quantity first (both companies); the old listData_() order was
  // red -> amber -> dormant -> green, biggest gap first: a.status.rank - b.status.rank || b.gapKg - a.gapKg
  rows.sort((a, b) => b.avg3Qty - a.avg3Qty || b.gapKg - a.gapKg || a.name.localeCompare(b.name));

  return {
    refMonth,
    cyFyStart: cyFy,
    lyFyStart: lyFy,
    rows,
    byParty: new Map(rows.map((r) => [r.code, r])),
    partyMonthly,
    billAgents,
    calls,
    minMonth: data.minMonth ?? refMonth,
    maxMonth: data.maxMonth ?? refMonth,
  };
}

/** Totals of the given parties for the 12 months of a FY (Apr..Mar) */
export function monthlyTotals(model: Model, codes: Iterable<string>, fyStartKey: number) {
  const qty = new Array(12).fill(0);
  const amt = new Array(12).fill(0);
  for (const code of codes) {
    const pm = model.partyMonthly.get(code);
    if (!pm) continue;
    for (let i = 0; i < 12; i++) {
      const m = pm.get(fyStartKey + i);
      if (m) { qty[i] += m.qty; amt[i] += m.amount; }
    }
  }
  return { qty, amt };
}

export function growthPct(cur: number, prev: number): number | null {
  if (!prev) return null;
  return ((cur - prev) / prev) * 100;
}

/**
 * Who logs a call for this party (same rule as callerFor in api/_lib/scope.ts): its Sales
 * Co-ordinator; with none, its Marketing Executive. '' = this user may only look.
 */
export function callerOf(user: { owner: boolean; scope: string[] }, r: Pick<ScootRow, 'coordinator' | 'salesCor'>): string {
  if (r.salesCor) return user.scope.includes(r.salesCor) ? r.salesCor : '';
  return user.scope.includes(r.coordinator) ? r.coordinator : '';
}
