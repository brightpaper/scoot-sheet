import type { WebUser } from './auth.js';
import { nameKey, type Call, type CompanyData, type Party, type Sale } from './load.js';

/** Party code -> Sales Co-ordinator (Code sheet SalesP), like salesMap_() — by code, falling back to name. */
function coordinatorMap(d: CompanyData) {
  const byCode = new Map<string, string>();
  const byName = new Map<string, string>();
  for (const p of d.parties) {
    if (p.code && p.coordinator) byCode.set(p.code, p.coordinator);
    if (p.name && p.coordinator) byName.set(nameKey(p.name), p.coordinator);
  }
  return (code: string, name: string) => byCode.get(code) || byName.get(nameKey(name)) || '';
}

/**
 * Who logs a call for this party: its Sales Co-ordinator; a party with no Sales Co-ordinator
 * is called by its Marketing Executive. Returns the name the call goes under, or '' when this
 * user may only look (a Marketing Executive whose party has a Sales Co-ordinator).
 */
export function callerFor(u: WebUser, p: Party): string {
  if (p.salesCor) return u.scope.includes(p.salesCor) ? p.salesCor : '';
  return u.scope.includes(p.coordinator) ? p.coordinator : '';
}

export interface Scoped {
  codes: Set<string>;
  names: Set<string>; // nameKey of allowed parties (CALL LOG matches by name)
  parties: Party[];
  sales: Sale[];
  calls: Call[];
}

/**
 * allowedRows_() equivalent: owners see everything; anyone else sees a party when a name in
 * their scope is its Marketing Executive ("Sales Exe") or its Sales Co-ordinator ("Sales Cor").
 * Enforced on the server only.
 */
export function scopeFor(u: WebUser, d: CompanyData): Scoped {
  const coord = coordinatorMap(d);
  const master = new Map(d.parties.filter((p) => p.code).map((p) => [p.code, p]));
  const lastName = new Map<string, string>();
  for (const s of d.sales) lastName.set(s.code, s.party);

  // Company Master = the active parties: only those count. Old Code tab: also bill-only codes.
  const all = new Set<string>(d.fromMaster ? master.keys() : [...master.keys(), ...lastName.keys()]);
  const codes = new Set<string>();
  const names = new Set<string>();
  for (const code of all) {
    const name = master.get(code)?.name || lastName.get(code) || code;
    const who = d.fromMaster ? master.get(code)?.coordinator ?? '' : coord(code, name);
    const cor = master.get(code)?.salesCor ?? '';
    if (u.owner || (who && u.scope.includes(who)) || (cor && u.scope.includes(cor))) {
      codes.add(code);
      names.add(nameKey(name));
      if (lastName.has(code)) names.add(nameKey(lastName.get(code)));
    }
  }

  const parties: Party[] = [...codes].map((code) => {
    const p = master.get(code);
    const name = p?.name || lastName.get(code) || code;
    return p ? { ...p, coordinator: d.fromMaster ? p.coordinator : p.coordinator || coord(code, name) } : {
      code, name, owner: '', coordinator: coord(code, name), city: '', area: '', state: '', gst: '', mobile: '',
    };
  });

  return {
    codes,
    names,
    parties,
    sales: d.sales.filter((s) => codes.has(s.code)),
    calls: d.calls.filter((c) => codes.has(c.code) || names.has(nameKey(c.party))),
  };
}

/** Compact per-party aggregates (raw bill lines stay on the server; see /api/bills). */
export function aggregate(s: Scoped) {
  type Agg = {
    m: Record<number, [number, number]>; // monthKey -> [qty KG, amount ₹]
    g: Record<string, number[]>; // grade -> month keys bought
    sm: Record<string, Record<number, number>>; // bill "Sales Man Name" -> monthKey -> qty
    lastOrder: string | null;
  };
  const agg = new Map<string, Agg>();
  let minMk = Infinity, maxMk = -Infinity;
  for (const x of s.sales) {
    let a = agg.get(x.code);
    if (!a) agg.set(x.code, (a = { m: {}, g: {}, sm: {}, lastOrder: null }));
    const m = (a.m[x.mk] ??= [0, 0]);
    m[0] += x.qty;
    m[1] += x.amt;
    const g = (a.g[x.grade] ??= []);
    if (!g.includes(x.mk)) g.push(x.mk);
    const sm = (a.sm[x.salesman || '(blank)'] ??= {});
    sm[x.mk] = (sm[x.mk] ?? 0) + x.qty;
    if (!a.lastOrder || x.date > a.lastOrder) a.lastOrder = x.date;
    if (x.mk < minMk) minMk = x.mk;
    if (x.mk > maxMk) maxMk = x.mk;
  }
  const r2 = (n: number) => Math.round(n * 100) / 100;
  return {
    parties: s.parties.map((p) => {
      const a = agg.get(p.code);
      const m: Record<number, [number, number]> = {};
      if (a) for (const [k, v] of Object.entries(a.m)) m[+k] = [r2(v[0]), r2(v[1])];
      return { ...p, lastOrder: a?.lastOrder ?? null, m, g: a?.g ?? {}, sm: a?.sm ?? {} };
    }),
    minMonth: isFinite(minMk) ? minMk : null,
    maxMonth: isFinite(maxMk) ? maxMk : null,
  };
}
