import fs from 'node:fs';
import path from 'node:path';
import type { CompanyServerConfig } from './config.js';
import { batchGet, rangeOf, tabByGid } from './google.js';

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
}

export interface Party {
  code: string;
  name: string;
  owner: string;
  coordinator: string; // Code sheet "SalesP" = Sales Co-ordinator
  city: string;
  area: string;
  state: string;
  gst: string;
  mobile: string;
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
}

/* ---------- Helpers ---------- */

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
  reel: ['Reel size'], gsm: ['GSM'], qty: ['QTY'], amt: ['Net Amt'], grade: ['Grade'],
  salesman: ['Sales Man Name', 'Sales Person', 'SalesP', 'Salesman', 'Sales Man', 'Sales Executive', 'Sales Exe', 'Marketing Executive'],
};
const CODE_COLS = {
  code: ['Code', 'Party Code'], name: ['Party', 'Party Name'], owner: ['Owner Name', 'Owner'],
  coordinator: ['SalesP', 'Sales Person', 'Sales Co-ordinator', 'Sales Coordinator', 'Marketing Executive'],
  city: ['City'], area: ['Area'], state: ['State'], gst: ['GST No', 'GST'], mobile: ['Mobile', 'Mobile No'],
};
export const CALL_COLS = {
  date: ['Date'], party: ['Party Name'], code: ['Party Code'], salesman: ['Sales Co-ordinator', 'Sales Coordinator', 'Marketing Executive', 'Salesman'],
  remark: ['Remark'], outcome: ['Outcome'], contact: ['Contact Person'], contactNo: ['Contact Number', 'Contact No'],
  next: ['Next Call Date', 'Next call on'],
};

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
  return { sales, parties, calls: callRows, duplicatesRemoved, loadedAt: new Date().toISOString() };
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
const TTL = 60_000; // 60 s, like the 45 s list cache in Code.gs

export async function loadCompany(c: CompanyServerConfig, fresh = false): Promise<CompanyData> {
  const hit = cache.get(c.id);
  if (!fresh && hit && Date.now() - hit.at < TTL) return hit.data;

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

/** After a call is written, add it to the cached copy so the next read shows it at once. */
export function addCachedCall(companyId: string, call: Call) {
  const hit = cache.get(companyId);
  if (hit) hit.data.calls.push(call);
}
