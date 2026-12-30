import type { Lead } from './api';
import { enquiryMonth } from './team';

/** "dd/MM/yyyy HH:mm:ss" -> Date (local), null when unreadable. */
export function sheetDate(s: string): Date | null {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(s.trim());
  return m ? new Date(+m[3], +m[2] - 1, +m[1], +(m[4] ?? 0), +(m[5] ?? 0), +(m[6] ?? 0)) : null;
}

const qtyOf = (s: string) => {
  const n = Number(String(s).replace(/,/g, '').trim());
  return Number.isFinite(n) && n > 0 ? n : 0;
};
const DAY = 86_400_000;

/**
 * Location as typed in the sheet -> one place name: the last part after a comma ("gorwa, vadodara"
 * -> VADODARA), capitals, "GIDC" dropped, Baroda / Vadodara and Surat spellings joined. Blank -> "Not given".
 */
export function leadPlace(loc: string): string {
  const parts = loc.split(',').map((x) => x.trim()).filter(Boolean);
  let p = (parts[parts.length - 1] ?? '').toUpperCase().replace(/\bGIDC\b/g, '').replace(/[.\s]+/g, ' ').trim();
  if (/VADODARA|BARODA/.test(p)) p = 'VADODARA';
  else if (/\bSURAT\b/.test(p)) p = 'SURAT';
  return p || 'Not given';
}

export interface LeadRow extends Lead {
  id: string;
  open: boolean;
  /** The first step with no Actual (open leads only). */
  nextStep: string;
  nextPlanned: Date | null;
  /** Days past the next step's Planned date, counting a started day (0 = not yet due). */
  overdueDays: number;
  stepsDone: number;
}

export interface NbdPerson { id: string; name: string; leads: number; yes: number; no: number; open: number; overdue: number; yesQty: number }

export function leadRow(l: Lead, now: Date): LeadRow {
  const open = !l.status;
  const next = open ? l.steps.find((s) => !s.actual) : undefined;
  const nextPlanned = next ? sheetDate(next.planned) : null;
  return {
    ...l, id: l.eq, open,
    nextStep: open ? next?.name ?? 'Order status' : '',
    nextPlanned,
    overdueDays: nextPlanned ? Math.max(0, Math.ceil((now.getTime() - nextPlanned.getTime()) / DAY)) : 0,
    stepsDone: l.steps.filter((s) => s.actual).length,
  };
}

/**
 * New-client leads filed in the months picked: how many came, became an order (YES) or were
 * lost (NO), how far each got in the five steps, who is behind on the next step, and where
 * the leads came from.
 */
export function nbdStats(leads: Lead[], inMonths: (mk: number) => boolean, now: Date) {
  const rows = leads.filter((l) => { const mk = enquiryMonth(l.date); return mk !== null && inMonths(mk); }).map((l) => leadRow(l, now));
  const yes = rows.filter((r) => r.status === 'YES');
  const no = rows.filter((r) => r.status === 'NO');
  const open = rows.filter((r) => r.open);
  const steps = leads[0]?.steps.map((s) => s.name) ?? [];
  // funnel: leads -> each step done (Actual filled) -> order YES
  const funnel: [string, number][] = [
    ['Enquiry', rows.length],
    ...steps.slice(0, -1).map((name, i): [string, number] => [name, rows.filter((r) => r.steps[i]?.actual).length]),
    ['Order YES', yes.length],
  ];
  const people = new Map<string, NbdPerson>();
  for (const r of rows) {
    const name = r.salesPerson || 'No sales person';
    const p = people.get(name) ?? { id: name, name, leads: 0, yes: 0, no: 0, open: 0, overdue: 0, yesQty: 0 };
    p.leads++;
    if (r.status === 'YES') { p.yes++; p.yesQty += qtyOf(r.qty); } else if (r.status === 'NO') p.no++; else p.open++;
    if (r.open && r.overdueDays > 0) p.overdue++;
    people.set(name, p);
  }
  const src = new Map<string, { leads: number; yes: number }>();
  for (const r of rows) {
    const s = src.get(r.source) ?? { leads: 0, yes: 0 };
    s.leads++;
    if (r.status === 'YES') s.yes++;
    src.set(r.source, s);
  }
  const plc = new Map<string, { leads: number; yes: number }>();
  for (const r of rows) {
    const k = leadPlace(r.location);
    const v = plc.get(k) ?? { leads: 0, yes: 0 };
    v.leads++;
    if (r.status === 'YES') v.yes++;
    plc.set(k, v);
  }
  return {
    rows,
    places: [...plc.entries()].sort((a, b) => b[1].leads - a[1].leads || b[1].yes - a[1].yes),
    total: rows.length, yes: yes.length, no: no.length, open: open.length,
    yesQty: yes.reduce((a, r) => a + qtyOf(r.qty), 0),
    overdue: open.filter((r) => r.overdueDays > 0).length,
    /** YES clients not yet in Company Master: a party code is still to be made. */
    notInMaster: yes.filter((r) => !r.code).length,
    funnel,
    people: [...people.values()].sort((a, b) => b.leads - a.leads),
    sources: [...src.entries()].sort((a, b) => b[1].leads - a[1].leads),
    followUps: open.sort((a, b) => b.overdueDays - a.overdueDays),
    lost: no,
  };
}
