import fs from 'node:fs';
import path from 'node:path';
import { COMPANIES, MASTER, type CompanyServerConfig } from './config.js';
import { batchGet, batchUpdate, rangeOf, tabByGid, type TabInfo } from './google.js';

/* ---------- Types ---------- */

export interface Sale {
  date: string; // yyyy-mm-dd
  mk: number; // month key = year*12 + monthIndex
  bill: string;
  code: string;
  party: string;
  item: string;
  reel: number;
  gsm: number;
  qty: number;
  amt: number;
  salesman: string; // "Sales Man Name" on the bill
  grade: string;
  division: string; // CRAFT / DUPLEX / FBB / ... (HNS "division", else from the item name)
}

export interface Party {
  code: string;
  name: string;
  owner: string;
  coordinator: string; // Marketing Executive: Company Master "Sales Exe" (old Code tab: "SalesP")
  /** Sales Co-ordinator: Company Master "Sales Cor". Makes the calls; blank = the Marketing Executive does. */
  salesCor?: string;
  city: string;
  area: string;
  state: string;
  gst: string;
  mobile: string;
  /** Status "Do Not Deal" (or listed in the Do Not Deal tab with a blank Status) */
  doNotDeal?: boolean;
  /** Status "Dormant", set by hand in the Company Master or the Do Not Deal tab */
  markedDormant?: boolean;
  /** Status "Active" written in the sheet (not just blank) */
  markedActive?: boolean;
  /** Status "Non Active": an approved party the CRM has switched off */
  nonActive?: boolean;
}

export interface Call {
  row: number;
  date: string | null; // yyyy-mm-dd
  party: string;
  code: string;
  coordinator: string;
  remark: string;
  outcome: string;
  contact: string;
  contactNo: string;
  next: string | null;
}

export interface CompanyData {
  sales: Sale[];
  parties: Party[];
  calls: Call[];
  duplicatesRemoved: number;
  loadedAt: string;
  /** true: parties are the Company Master's (only those count); false: the old Code tab */
  fromMaster: boolean;
}

/** One row of the Company Master tab (both companies in one list). */
export interface MasterRow {
  code: string;
  name: string;
  owner: string; // "Group"
  area: string;
  exec: string; // "Sales Exe" = Marketing Executive
  salesCor: string; // "Sales Cor" = Sales Co-ordinator ("-" = none)
  mobile: string;
  status: string; // "Status": Active / Dormant / Do Not Deal (blank = Active)
}

/* ---------- Helpers ---------- */

/** A person's name from a sheet cell: trimmed, upper case, inner spaces squeezed; "-" or "–" = nobody. */
export function personName(v: string): string {
  const s = v.trim().replace(/\s+/g, ' ').toUpperCase();
  return /^[-–—.]*$/.test(s) ? '' : s;
}

const str = (v: unknown) => String(v ?? '').trim();
export const nameKey = (s: unknown) => str(s).replace(/\s+/g, ' ').toUpperCase(); // nameKey_()
const num = (v: unknown) => {
  if (typeof v === 'number') return v;
  const n = parseFloat(str(v).replace(/[^0-9.-]/g, ''));
  return isFinite(n) ? n : 0;
};

/** dd/mm/yyyy (sheet format), yyyy-mm-dd, or a Sheets serial number -> yyyy-mm-dd */
export function toISO(v: unknown): string | null {
  if (typeof v === 'number' && v > 20000 && v < 80000) {
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(v + 1e-9) * 86400000); // floor: a time of day must not move the date
    return d.toISOString().slice(0, 10);
  }
  const s = str(v);
  let m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/.exec(s);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  return null;
}

/**
 * Like toISO, but keeps a time if the cell has one: "YYYY-MM-DD" or "YYYY-MM-DDTHH:mm".
 * Reads "10/12/2026 16:00", "10/12/2026 4:00 PM", "2026-12-10 16:00:00" or a serial number.
 */
export function toISODateTime(v: unknown): string | null {
  const day = toISO(v);
  if (!day) return null;
  let h = -1, mi = 0;
  if (typeof v === 'number') {
    const frac = v - Math.floor(v);
    const mins = Math.round(frac * 1440);
    if (mins > 0 && mins < 1440) { h = Math.floor(mins / 60); mi = mins % 60; }
  } else {
    const m = /\s(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp][Mm])?/.exec(str(v));
    if (m) {
      h = +m[1]; mi = +m[2];
      const ap = (m[3] || '').toUpperCase();
      if (ap === 'PM' && h < 12) h += 12;
      if (ap === 'AM' && h === 12) h = 0;
      if (h === 0 && mi === 0 && !ap) h = -1; // "00:00:00" = no time given
    }
  }
  if (h < 0 || h > 23) return day;
  return `${day}T${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}`;
}

/** Find columns by header text (owner's rule: never rely on fixed letters). */
export function headerIndex(header: unknown[], aliases: Record<string, string[]>): Record<string, number> {
  const norm = header.map((h) => str(h).toLowerCase().replace(/[^a-z0-9]/g, ''));
  const out: Record<string, number> = {};
  for (const [key, names] of Object.entries(aliases)) {
    out[key] = -1;
    for (const n of names) {
      const i = norm.indexOf(n.toLowerCase().replace(/[^a-z0-9]/g, ''));
      if (i >= 0) { out[key] = i; break; }
    }
  }
  return out;
}

const SALE_COLS = {
  date: ['Date'], bill: ['Bill'], code: ['Party Code'], party: ['Party Name'], item: ['Item Name'],
  reel: ['Reel size'], gsm: ['GSM'], qty: ['QTY'], amt: ['Net Amt'], grade: ['Grade'], division: ['Division'],
  salesman: ['Sales Man Name', 'Sales Person', 'SalesP', 'Salesman', 'Sales Man', 'Sales Executive', 'Sales Exe', 'Marketing Executive'],
};
const CODE_COLS = {
  code: ['Code', 'Party Code'], name: ['Party', 'Party Name'], owner: ['Owner Name', 'Owner'],
  coordinator: ['SalesP', 'Sales Person', 'Sales Co-ordinator', 'Sales Coordinator', 'Marketing Executive'],
  city: ['City'], area: ['Area'], state: ['State'], gst: ['GST No', 'GST'], mobile: ['Mobile', 'Mobile No'],
};
const DND_COLS = {
  code: ['Code', 'Party Code'], name: ['Party', 'Party Name'], city: ['City'], owner: ['Owner Name', 'Owner', 'Group'],
  firm: ['Firm', 'Firm Name', 'Company'], mobile: ['Mobile', 'Mobile No'], status: ['Status'],
};
const MASTER_COLS = {
  code: ['Party Code', 'Code'], name: ['Party Name', 'Party'], owner: ['Group', 'Owner Name', 'Owner'], area: ['Area'],
  exec: ['Sales Exe', 'Sales Executive', 'Marketing Executive'], salesCor: ['Sales Cor', 'Sales Co-ordinator', 'Sales Coordinator'], mobile: ['Mobile', 'Mobile No'], status: ['Status'],
};
export const CALL_COLS = {
  date: ['Date'], party: ['Party Name'], code: ['Party Code'], salesman: ['Sales Co-ordinator', 'Sales Coordinator', 'Marketing Executive', 'Salesman'],
  remark: ['Remark'], outcome: ['Outcome'], contact: ['Contact Person'], contactNo: ['Contact Number', 'Contact No'],
  next: ['Next Call Date', 'Next call on'],
};

/** Division from the item name when the sheet has no Division column: CP -> CRAFT, DB -> DUPLEX, FBB -> FBB. */
export function divisionOf(item: string): string {
  const w = item.trim().toUpperCase().split(/\s+/)[0] || '';
  if (w === 'CP') return 'CRAFT';
  if (w === 'DB') return 'DUPLEX';
  if (w === 'FBB') return 'FBB';
  return 'OTHER';
}

function toSales(rows: unknown[][]): Sale[] {
  if (!rows.length) return [];
  const c = headerIndex(rows[0], SALE_COLS);
  const out: Sale[] = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const date = toISO(r[c.date]);
    const code = str(r[c.code]);
    if (!date || !code) continue;
    const item = str(r[c.item]);
    out.push({
      date,
      mk: +date.slice(0, 4) * 12 + (+date.slice(5, 7) - 1),
      bill: str(r[c.bill]),
      code,
      party: str(r[c.party]),
      item,
      reel: num(r[c.reel]),
      gsm: num(r[c.gsm]),
      qty: num(r[c.qty]),
      amt: num(r[c.amt]),
      salesman: str(r[c.salesman]).toUpperCase(),
      grade: str(r[c.grade]) || item,
      division: (c.division >= 0 && str(r[c.division]).toUpperCase()) || divisionOf(item),
    });
  }
  return out;
}

function parse(ly: unknown[][], cy: unknown[][], code: unknown[][], calls: unknown[][]): CompanyData {
  // LAST YEAR SALE + CURRENT YEAR SALE, bucketed by date. CURRENT YEAR SALE also holds
  // copies of last year's rows — remove exact copies (multiset, so legit repeats survive).
  const lySales = toSales(ly);
  const key = (s: Sale) => `${s.date}|${s.bill}|${s.code}|${s.item}|${s.qty}|${s.amt}`;
  const left = new Map<string, number>();
  for (const s of lySales) left.set(key(s), (left.get(key(s)) ?? 0) + 1);
  const sales = [...lySales];
  let duplicatesRemoved = 0;
  for (const s of toSales(cy)) {
    const k = key(s);
    const n = left.get(k) ?? 0;
    if (n > 0) { left.set(k, n - 1); duplicatesRemoved++; continue; }
    sales.push(s);
  }

  const parties: Party[] = [];
  if (code.length) {
    const c = headerIndex(code[0], CODE_COLS);
    for (let i = 1; i < code.length; i++) {
      const r = code[i];
      const p = {
        code: str(r[c.code]), name: str(r[c.name]), owner: str(r[c.owner]),
        coordinator: str(r[c.coordinator]).toUpperCase(), city: str(r[c.city]), area: str(r[c.area]),
        state: str(r[c.state]), gst: str(r[c.gst]), mobile: str(r[c.mobile]),
      };
      if (p.code || p.name) parties.push(p);
    }
  }

  const callRows: Call[] = [];
  if (calls.length) {
    const c = headerIndex(calls[0], CALL_COLS);
    for (let i = 1; i < calls.length; i++) {
      const r = calls[i];
      const call: Call = {
        row: i + 1, date: toISO(r[c.date]), party: str(r[c.party]), code: str(r[c.code]),
        coordinator: str(r[c.salesman]).toUpperCase(), remark: str(r[c.remark]), outcome: str(r[c.outcome]),
        contact: str(r[c.contact]), contactNo: str(r[c.contactNo]), next: c.next >= 0 ? toISODateTime(r[c.next]) : null,
      };
      if (call.party || call.code) callRows.push(call);
    }
  }
  return { sales, parties, calls: callRows, duplicatesRemoved, loadedAt: new Date().toISOString(), fromMaster: false };
}

function toMaster(rows: unknown[][]): MasterRow[] {
  if (!rows.length) return [];
  const c = headerIndex(rows[0], MASTER_COLS);
  if (c.code < 0) throw new Error('Company Master: "Party Code" header not found');
  const out: MasterRow[] = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const g = (k: keyof typeof MASTER_COLS) => (c[k] >= 0 ? str(r[c[k]]) : '');
    if (g('code')) out.push({ code: g('code'), name: g('name'), owner: g('owner'), area: g('area'), exec: personName(g('exec')), salesCor: personName(g('salesCor')), mobile: g('mobile'), status: g('status') });
  }
  return out;
}

/** One row of the "Do Not Deal" tab. */
export interface DndRow { code: string; name: string; city: string; owner: string; firm: string; mobile: string; status: string }

function toDnd(rows: unknown[][]): DndRow[] {
  if (!rows.length) return [];
  const c = headerIndex(rows[0], DND_COLS);
  if (c.code < 0) throw new Error('Do Not Deal: "Code" header not found');
  const out: DndRow[] = [];
  for (let i = 1; i < rows.length; i++) {
    const g = (k: keyof typeof DND_COLS) => (c[k] >= 0 ? str(rows[i][c[k]]) : '');
    if (g('code')) out.push({ code: g('code'), name: g('name'), city: g('city'), owner: g('owner'), firm: g('firm').toUpperCase(), mobile: g('mobile'), status: g('status') });
  }
  return out;
}

/** Firm "BRIGHT PAPER" -> bp, "SJAE" -> sjae, "BRIGHT PAPER + SJAE" -> both. Blank: by the name, like the master. */
export function dndIn(companyId: string, d: DndRow): boolean {
  const bp = /BRIGHT/.test(d.firm), sjae = /SJAE|JAY\s*AMBE/.test(d.firm);
  if (!bp && !sjae) return /\(\s*SJAE\s*\)/i.test(d.name) ? companyId === 'sjae' : companyId === 'bp';
  return companyId === 'bp' ? bp : sjae;
}

export type ListStatus = 'active' | 'inactive' | 'dormant' | 'dnd' | '';

/** A "Status" cell: Active / Dormant / Do Not Deal; anything else (or blank) is '' = not set. */
export function listStatus(v: string): ListStatus {
  const t = v.trim().toUpperCase();
  if (!t) return '';
  if (/NOT\s*DEAL|^DND$|NO\s*DEAL/.test(t)) return 'dnd';
  if (/DORMANT|DORMAINT/.test(t)) return 'dormant';
  if (/NON[\s-]*ACTIVE|INACTIVE|NOT\s*ACTIVE/.test(t)) return 'inactive';
  if (/ACTIVE/.test(t)) return 'active';
  return '';
}

/**
 * The company's parties plus its "Do Not Deal" tab ones, sorted by their Status:
 * - Do Not Deal tab row: its own Status decides; blank means Do Not Deal.
 * - Company Master row: its Status decides; blank means Active.
 * The Do Not Deal tab wins when a party is in both (its Status, when set).
 * "Do Not Deal" -> doNotDeal (own section, out of every total); "Dormant" -> markedDormant;
 * "Active" -> the normal list with its sale-based status.
 * Marketing Executive of a party only in the Do Not Deal tab: the old Code tab's.
 */
export function withDoNotDeal(companyId: string, parties: Party[], dnd: DndRow[], codeTab: Party[], master: MasterRow[] = []): Party[] {
  const old = new Map(codeTab.filter((p) => p.code).map((p) => [p.code, p]));
  const mine = new Map(dnd.filter((d) => dndIn(companyId, d)).map((d) => [d.code, d]));
  const mStatus = new Map(master.map((m) => [m.code, listStatus(m.status)]));
  // the Status written in the sheet; '' = nothing written (Do Not Deal tab row -> dnd)
  const decide = (code: string): ListStatus => {
    const d = mine.get(code);
    if (d) return listStatus(d.status) || mStatus.get(code) || 'dnd';
    return mStatus.get(code) || '';
  };
  const flag = (p: Party): Party => {
    const st = decide(p.code);
    const { doNotDeal: _a, markedDormant: _b, markedActive: _c, nonActive: _d, ...rest } = p;
    if (st === 'dnd') return { ...rest, doNotDeal: true };
    if (st === 'dormant') return { ...rest, markedDormant: true };
    if (st === 'active') return { ...rest, markedActive: true };
    if (st === 'inactive') return { ...rest, nonActive: true };
    return rest;
  };
  const out = parties.map(flag);
  const have = new Set(parties.map((p) => p.code));
  for (const d of mine.values()) {
    if (have.has(d.code)) continue;
    const o = old.get(d.code);
    out.push(flag({
      code: d.code, name: d.name || o?.name || d.code, owner: d.owner || o?.owner || '', coordinator: o?.coordinator || '',
      city: d.city || o?.city || '', area: o?.area || '', state: o?.state || '', gst: o?.gst || '',
      mobile: hasMobile(d.mobile) || !o?.mobile ? d.mobile : o.mobile,
    }));
  }
  return out;
}

/** At least one valid 10-digit mobile in the cell (Sheets can turn "98..,93.." into one big number). */
const hasMobile = (s: string) => s.split(/[/,;|&\n]+|\bor\b/i).some((part) => {
  let d = part.replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d);
});

/**
 * The parties of one company, from the Company Master: a party belongs here when it has a
 * bill here, or has no bill in either company and its name says so ("(SJAE)" -> SJAE, else
 * Bright Paper). Marketing Executive is the master's "Sales Exe" only (blank stays blank);
 * City / GST / State and a missing owner, area or broken mobile come from the old Code tab.
 */
export function partiesFromMaster(companyId: string, master: MasterRow[], codeTab: Party[], hereCodes: Set<string>, otherCodes: Set<string>): Party[] {
  const old = new Map(codeTab.filter((p) => p.code).map((p) => [p.code, p]));
  const seen = new Set<string>();
  const out: Party[] = [];
  for (const m of master) {
    if (seen.has(m.code)) continue;
    const sjaeName = /\(\s*SJAE\s*\)/i.test(m.name);
    const mine = hereCodes.has(m.code) || (!otherCodes.has(m.code) && (sjaeName ? companyId === 'sjae' : companyId === 'bp'));
    if (!mine) continue;
    seen.add(m.code);
    const o = old.get(m.code);
    out.push({
      code: m.code, name: m.name || o?.name || m.code, owner: m.owner || o?.owner || '', coordinator: m.exec, salesCor: m.salesCor,
      city: o?.city || '', area: m.area || o?.area || '', state: o?.state || '', gst: o?.gst || '',
      mobile: hasMobile(m.mobile) || !o?.mobile ? m.mobile : o.mobile,
    });
  }
  return out;
}

/* ---------- Dev-only CSV source (no sheet access needed) ---------- */

function readCsv(file: string): unknown[][] {
  const text = fs.readFileSync(file, 'utf8');
  const rows: string[][] = [];
  let row: string[] = [], cell = '', inQ = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQ) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') inQ = false;
      else cell += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x !== ''));
}

/* ---------- Cache + entry point ---------- */

const cache = new Map<string, { at: number; data: CompanyData }>();
let masterCache: { at: number; rows: MasterRow[] } | null = null;
let dndCache: { at: number; rows: DndRow[] } | null = null;
const TTL = 60_000; // 60 s, like the 45 s list cache in Code.gs
// The other company is read only for which parties have bills there: that may be 5 minutes old.
const OTHER_TTL = 5 * 60_000;
// Requests that arrive together share one read (Google allows 60 reads a minute for everyone)
const reading = new Map<string, Promise<unknown>>();
function once<T>(key: string, load: () => Promise<T>): Promise<T> {
  let p = reading.get(key) as Promise<T> | undefined;
  if (!p) {
    p = load().finally(() => reading.delete(key));
    reading.set(key, p);
  }
  return p;
}

/** One company's own sheet: sales, Code tab, call log. */
async function loadRaw(c: CompanyServerConfig, fresh = false, maxAge = TTL): Promise<CompanyData> {
  const hit = cache.get(c.id);
  if (!fresh && hit && Date.now() - hit.at < maxAge) return hit.data;
  return fresh ? readRaw(c, true) : once(`raw:${c.id}`, () => readRaw(c, false));
}

async function readRaw(c: CompanyServerConfig, fresh: boolean): Promise<CompanyData> {
  let data: CompanyData;
  const devDir = !process.env.VERCEL && process.env.DEV_DATA_DIR;
  if (devDir) {
    const f = (gid: string) => path.join(devDir, c.id, `${gid}.csv`);
    const read = (gid: string) => (fs.existsSync(f(gid)) ? readCsv(f(gid)) : []);
    data = parse(read(c.gids.lastYearSale), read(c.gids.currentYearSale), read(c.gids.partyMaster), read(c.gids.callLog));
  } else {
    const [tLy, tCy, tCode, tCall] = await Promise.all([
      tabByGid(c.spreadsheetId, c.gids.lastYearSale, fresh),
      tabByGid(c.spreadsheetId, c.gids.currentYearSale),
      tabByGid(c.spreadsheetId, c.gids.partyMaster),
      tabByGid(c.spreadsheetId, c.gids.callLog),
    ]);
    const [ly, cy, code, calls] = await batchGet(c.spreadsheetId, [
      rangeOf(tLy.title), rangeOf(tCy.title), rangeOf(tCode.title), rangeOf(tCall.title),
    ]);
    data = parse(ly, cy, code, calls);
  }
  cache.set(c.id, { at: Date.now(), data });
  return data;
}

/** The Company Master tab (shared by both companies). Empty when it can't be read. */
async function loadMaster(fresh = false): Promise<MasterRow[]> {
  if (!fresh && masterCache && Date.now() - masterCache.at < TTL) return masterCache.rows;
  return fresh ? readMaster(true) : once('master', () => readMaster(false));
}

async function readMaster(fresh: boolean): Promise<MasterRow[]> {
  let rows: MasterRow[] = [];
  try {
    const devDir = !process.env.VERCEL && process.env.DEV_DATA_DIR;
    if (devDir) {
      const f = path.join(devDir, 'master.csv');
      rows = fs.existsSync(f) ? toMaster(readCsv(f)) : [];
    } else {
      const t = await tabByGid(MASTER.spreadsheetId, MASTER.gid, fresh);
      const [vals] = await batchGet(MASTER.spreadsheetId, [rangeOf(t.title)]);
      rows = toMaster(vals);
    }
  } catch (e) {
    // keep the app working on the old Code tab rather than failing every page
    console.error('Company Master could not be read, using the Code tab:', e);
  }
  masterCache = { at: Date.now(), rows };
  return rows;
}

/** The "Do Not Deal" tab of the Company Master sheet. Empty when it can't be read. */
async function loadDnd(fresh = false): Promise<DndRow[]> {
  if (!fresh && dndCache && Date.now() - dndCache.at < TTL) return dndCache.rows;
  return fresh ? readDnd(true) : once('dnd', () => readDnd(false));
}

async function readDnd(fresh: boolean): Promise<DndRow[]> {
  let rows: DndRow[] = [];
  try {
    const devDir = !process.env.VERCEL && process.env.DEV_DATA_DIR;
    if (devDir) {
      const f = path.join(devDir, 'donotdeal.csv');
      rows = fs.existsSync(f) ? toDnd(readCsv(f)) : [];
    } else {
      const t = await tabByGid(MASTER.spreadsheetId, MASTER.doNotDealGid, fresh);
      const [vals] = await batchGet(MASTER.spreadsheetId, [rangeOf(t.title)]);
      rows = toDnd(vals);
    }
  } catch (e) {
    console.error('Do Not Deal tab could not be read:', e);
  }
  dndCache = { at: Date.now(), rows };
  return rows;
}

export async function loadCompany(c: CompanyServerConfig, fresh = false): Promise<CompanyData> {
  const other = COMPANIES.find((x) => x.id !== c.id);
  const [raw, master, dnd, otherRaw] = await Promise.all([
    loadRaw(c, fresh),
    loadMaster(fresh),
    loadDnd(fresh),
    other ? loadRaw(other, false, OTHER_TTL).catch(() => null) : Promise.resolve(null),
  ]);
  if (!master.length) return withFixedPeople(c, raw);
  const here = new Set(raw.sales.map((s) => s.code));
  const there = new Set((otherRaw?.sales ?? []).map((s) => s.code));
  // same calls array as the cache, so addCachedCall() still shows a new call at once
  const parties = withDoNotDeal(c.id, partiesFromMaster(c.id, master, raw.parties, here, there), dnd, raw.parties, master);
  return withFixedPeople(c, { ...raw, parties, fromMaster: true });
}

/** A company with fixed people (SJAE) puts them on every party, over the Company Master's names. */
export function withFixedPeople(c: Pick<CompanyServerConfig, 'fixedPeople'>, d: CompanyData): CompanyData {
  const f = c.fixedPeople;
  if (!f) return d;
  return { ...d, parties: d.parties.map((p) => ({ ...p, coordinator: f.exec, salesCor: f.salesCor })) };
}

/* ---------- Status column: written from the app ---------- */

export const STATUS_WORDS = ['Active', 'Non Active', 'Dormant', 'Do Not Deal'] as const;
export type StatusWord = (typeof STATUS_WORDS)[number];

const csvCell = (v: unknown) => { const t = String(v ?? ''); return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };

/**
 * Row and column of a party's "Status" cell: the Do Not Deal tab first, else the Company
 * Master. A missing "Status" header in the Do Not Deal tab is added after its last column.
 */
function statusCell(rows: unknown[][], codeAliases: string[]) {
  const h = headerIndex(rows[0] ?? [], { code: codeAliases, status: ['Status'] });
  return { code: h.code, status: h.status, width: (rows[0] ?? []).length };
}

/** Set a party's Status (Active / Dormant / Do Not Deal). Returns which tab was written. */
export async function setPartyStatus(code: string, status: StatusWord): Promise<'Do Not Deal' | 'Company Master'> {
  const find = (rows: unknown[][], aliases: string[]) => {
    const c = statusCell(rows, aliases);
    const i = c.code < 0 ? -1 : rows.findIndex((r, k) => k > 0 && str(r[c.code]).toUpperCase() === code.toUpperCase());
    return { ...c, row: i };
  };
  const devDir = !process.env.VERCEL && process.env.DEV_DATA_DIR;
  try {
    if (devDir) {
      for (const [file, aliases, tab] of [['donotdeal.csv', DND_COLS.code, 'Do Not Deal'], ['master.csv', MASTER_COLS.code, 'Company Master']] as const) {
        const f = path.join(devDir, file);
        if (!fs.existsSync(f)) continue;
        const rows = readCsv(f).map((r) => r.map(String));
        const at = find(rows, [...aliases]);
        if (at.row < 0) continue;
        let col = at.status;
        if (col < 0) { col = at.width; rows[0][col] = 'Status'; }
        rows[at.row][col] = status;
        fs.writeFileSync(f, rows.map((r) => r.map(csvCell).join(',')).join('\n') + '\n');
        return tab;
      }
      throw new Error(`${code} is not in the Do Not Deal tab or the Company Master.`);
    }

    const write = async (t: TabInfo, row: number, col: number, header: boolean) => {
      const cell = (r: number, v: string) => ({
        updateCells: { start: { sheetId: t.sheetId, rowIndex: r, columnIndex: col }, rows: [{ values: [{ userEnteredValue: { stringValue: v } }] }], fields: 'userEnteredValue' },
      });
      const req: unknown[] = [];
      if (col >= t.columnCount) req.push({ appendDimension: { sheetId: t.sheetId, dimension: 'COLUMNS', length: col - t.columnCount + 1 } });
      if (header) req.push(cell(0, 'Status'));
      req.push(cell(row, status));
      await batchUpdate(MASTER.spreadsheetId, req);
    };
    const tD = await tabByGid(MASTER.spreadsheetId, MASTER.doNotDealGid);
    const [dRows] = await batchGet(MASTER.spreadsheetId, [rangeOf(tD.title, 'A:AZ')]);
    const d = find(dRows, DND_COLS.code);
    if (d.row > 0) {
      await write(tD, d.row, d.status >= 0 ? d.status : d.width, d.status < 0);
      return 'Do Not Deal';
    }
    const tM = await tabByGid(MASTER.spreadsheetId, MASTER.gid);
    const [mRows] = await batchGet(MASTER.spreadsheetId, [rangeOf(tM.title, 'A:AZ')]);
    const m = find(mRows, MASTER_COLS.code);
    if (m.row < 0) throw new Error(`${code} is not in the Do Not Deal tab or the Company Master.`);
    if (m.status < 0) throw new Error('The Company Master has no "Status" column.');
    await write(tM, m.row, m.status, false);
    return 'Company Master';
  } finally {
    // the next read shows the change at once
    masterCache = null;
    dndCache = null;
  }
}

/** After a call is written, add it to the cached copy so the next read shows it at once. */
export function addCachedCall(companyId: string, call: Call) {
  const hit = cache.get(companyId);
  if (hit) hit.data.calls.push(call);
}
