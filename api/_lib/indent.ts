import { promises as fs } from 'node:fs';
import path from 'node:path';
import { INDENT } from './config.js';
import { batchGet, batchUpdate, getTabs, rangeOf, type TabInfo } from './google.js';
import { cached, dropCached } from './sheetCache.js';

/**
 * Surat Indent FMS, mirroring its own web forms (apps-script/surat-indent):
 *  - form.gs submitForm():    new row in "Enquiry Sheet": A = timestamp, C..I = fields.
 *                             Column B (EQ no) is an ARRAYFORMULA and is NEVER written.
 *  - INDENT Form.gs submitIndent() STEP3: row in "Data": key, STEP3, time, '', YES/NO, remark, supplier, qty.
 *    The FMS tab picks both up with formulas; their own 5-minute trigger (poAssignAll) gives the PO No.
 *
 * Locally (DEV_DATA_DIR) nothing touches the real sheet: reads and writes go to devdata/indent-fms.json.
 */

const str = (v: unknown) => String(v ?? '').trim();

export interface Enquiry {
  eq: string;
  date: string; // as the sheet shows it, dd/MM/yyyy HH:mm:ss
  firm: string;
  party: string;
  required: string;
  salesPerson: string;
  mode: string;
  location: string;
  status: string; // '' = pending, YES / NO
  remark: string;
  supplier: string;
  qty: string;
  po: string;
  doer: string; // "Doer Name" of the Enquiry Sheet (Sales Co-ordinator); the FMS Doer columns hold the Sales Person
  source: 'indent' | 'factory'; // Surat Indent, or FACTORY ENQUIRY TO ORDER FMS (api/_lib/factory.ts)
}

/** Party names are typed by hand in the indent form: compare without spaces, dots, "(SJAE)" etc. */
export const partyKey = (s: string) =>
  str(s).toUpperCase().replace(/\(\s*SJAE\s*\)/g, '').replace(/\b(PVT|PRIVATE|LTD|LIMITED|LLP|M\/S)\b/g, '').replace(/[^A-Z0-9]/g, '');

const devDir = () => (!process.env.VERCEL && process.env.DEV_DATA_DIR) || '';
const devFile = () => path.join(devDir(), 'indent-fms.json');
const readDev = async (): Promise<string[][]> => JSON.parse(await fs.readFile(devFile(), 'utf8'));
const writeDev = (rows: string[][]) => fs.writeFile(devFile(), JSON.stringify(rows, null, 1));

/** FMS header (row 6) -> where each field sits. Two "Remark" / "Planned" columns: take the STEP3 ones. */
function fmsCols(header: unknown[]) {
  const h = header.map((x) => str(x).toLowerCase());
  const find = (name: string, from = 0) => h.findIndex((x, i) => i >= from && x === name);
  const status = find('order status');
  if (status < 0) throw new Error('Surat Indent FMS: no "Order Status" column in row 6.');
  return {
    date: find('timestamp'), eq: find('enquiry no.'), firm: find('firm name'), party: find('party name'),
    required: find('requirement'), salesPerson: find('sales person name'), mode: find('mode of communication'),
    location: find('location'), status, remark: find('remark', status), supplier: find('supplier name', status),
    qty: find('qty', status), po: find('po no', status),
  };
}

async function fmsRows(): Promise<unknown[][]> {
  if (devDir()) return readDev();
  const [rows] = await batchGet(INDENT.spreadsheetId, [rangeOf(INDENT.fmsTab, `A${INDENT.fmsHeaderRow}:AH`)]);
  return rows;
}

/** EQ number -> "Doer Name" from the Enquiry Sheet (column B = EQ, header row 1). Dev: indent-enquiry.json when present. */
async function doersByEq(): Promise<Map<string, string>> {
  let rows: unknown[][] = [];
  try {
    if (devDir()) {
      const f = path.join(devDir(), 'indent-enquiry.json');
      rows = await fs.readFile(f, 'utf8').then((x) => JSON.parse(x) as unknown[][]).catch(() => []);
    } else {
      [rows] = await batchGet(INDENT.spreadsheetId, [rangeOf(INDENT.enquiryTab, 'A1:Z')]);
    }
  } catch (e) {
    console.error('Enquiry Sheet Doer Name could not be read:', e);
  }
  const m = new Map<string, string>();
  if (!rows.length) return m;
  const h = rows[0].map((x) => str(x).toLowerCase());
  const doer = h.indexOf('doer name');
  if (doer < 0) return m;
  for (const r of rows.slice(1)) {
    const eq = str(r[1]).toUpperCase();
    if (eq) m.set(eq, str(r[doer]));
  }
  return m;
}

/** Cached for a minute (sheetCache); a write here drops it. */
export function readEnquiries(fresh = false): Promise<Enquiry[]> {
  return cached('indent', readEnquiriesNow, fresh || !!devDir());
}

async function readEnquiriesNow(): Promise<Enquiry[]> {
  const [rows, doers] = await Promise.all([fmsRows(), doersByEq()]);
  if (!rows.length) return [];
  const c = fmsCols(rows[0]);
  const at = (r: unknown[], i: number) => (i >= 0 ? str(r[i]) : '');
  const out: Enquiry[] = [];
  for (const r of rows.slice(1)) {
    const eq = at(r, c.eq);
    if (!eq || !at(r, c.date)) continue;
    out.push({
      eq, date: at(r, c.date), firm: at(r, c.firm), party: at(r, c.party), required: at(r, c.required),
      salesPerson: at(r, c.salesPerson), mode: at(r, c.mode), location: at(r, c.location),
      status: at(r, c.status).toUpperCase(), remark: at(r, c.remark), supplier: at(r, c.supplier),
      qty: at(r, c.qty), po: at(r, c.po), doer: doers.get(eq.toUpperCase()) ?? '', source: 'indent',
    });
  }
  return out;
}

/**
 * Which company a Surat Indent enquiry belongs to: only its Firm name decides. SJAE when it is
 * Shri Jay Ambe (SHRI JAY AMBE ENTERPRISES / SHRI JAY AMBE GODOWN); everything else, blank included,
 * is Bright Paper. "(SJAE)" in the party name does not count.
 */
export function indentCompany(e: Pick<Enquiry, 'firm'>): 'bp' | 'sjae' {
  return /^\s*SHRI\s+JAY\s+AMBE\b/i.test(e.firm) ? 'sjae' : 'bp';
}

/**
 * The enquiries of one party, newest first — from any firm: the indent form lets you pick
 * Bright Paper or SJAE for the same party, and the firm is shown next to each one.
 */
export function enquiriesFor(all: Enquiry[], partyName: string): Enquiry[] {
  const key = partyKey(partyName);
  return all.filter((e) => partyKey(e.party) === key).reverse();
}

// ---------- writing ----------

/** Now in India as a Sheets serial number (the server runs in UTC). */
function nowSerialIST(): number {
  return (Date.now() + 5.5 * 3600_000) / 86400000 + 25569;
}
const TS_FMT = { numberFormat: { type: 'DATE_TIME', pattern: 'dd/MM/yyyy HH:mm:ss' } };
const sv = (v: string) => ({ userEnteredValue: { stringValue: v } });

async function tabByTitle(title: string): Promise<TabInfo> {
  const t = (await getTabs(INDENT.spreadsheetId)).find((x) => x.title === title);
  if (!t) throw new Error(`Surat Indent: tab "${title}" not found.`);
  return t;
}

/** Last row with something in column A (1-based), like lastFilledRow_() in form.gs. */
async function lastFilledA(title: string): Promise<number> {
  const [col] = await batchGet(INDENT.spreadsheetId, [rangeOf(title, 'A:A')]);
  for (let i = col.length - 1; i >= 0; i--) if (str(col[i]?.[0])) return i + 1;
  return 1;
}

export interface NewEnquiry { firm: string; party: string; required: string; salesPerson: string; mode: string; location: string; doer: string }

/** submitForm(): one row in "Enquiry Sheet". Returns the EQ number the sheet's formula gives that row. */
export async function addEnquiry(e: NewEnquiry): Promise<string> {
  if (devDir()) {
    const rows = await readDev();
    const top = Math.max(0, ...rows.slice(1).map((r) => Number(str(r[1]).replace(/\D/g, '')) || 0));
    const eq = `EQ-${String(top + 1).padStart(3, '0')}`; // dev only: the sheet's formula numbers by row
    const d = new Date(Date.now() + 5.5 * 3600_000).toISOString();
    const ts = `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)} ${d.slice(11, 19)}`;
    const c = fmsCols(rows[0]);
    const row: string[] = Array(rows[0].length).fill('');
    Object.assign(row, { [c.date]: ts, [c.eq]: eq, [c.firm]: e.firm, [c.party]: e.party, [c.required]: e.required,
      [c.salesPerson]: e.salesPerson, [c.mode]: e.mode, [c.location]: e.location });
    rows.push(row);
    await writeDev(rows);
    return eq;
  }

  const tab = await tabByTitle(INDENT.enquiryTab);
  const row = (await lastFilledA(tab.title)) + 1;
  const requests: unknown[] = [];
  if (row > tab.rowCount) requests.push({ appendDimension: { sheetId: tab.sheetId, dimension: 'ROWS', length: 50 } });
  requests.push({
    updateCells: {
      start: { sheetId: tab.sheetId, rowIndex: row - 1, columnIndex: 0 },
      rows: [{ values: [{ userEnteredValue: { numberValue: nowSerialIST() }, userEnteredFormat: TS_FMT }] }],
      fields: 'userEnteredValue,userEnteredFormat.numberFormat',
    },
  });
  // B skipped on purpose: "DON'T WRITE ANYTHING" — EQ number comes from its ARRAYFORMULA
  requests.push({
    updateCells: {
      start: { sheetId: tab.sheetId, rowIndex: row - 1, columnIndex: 2 },
      rows: [{ values: [e.firm, e.party, e.required, e.salesPerson, e.mode, e.location, e.doer].map(sv) }],
      fields: 'userEnteredValue',
    },
  });
  await batchUpdate(INDENT.spreadsheetId, requests);
  dropCached('indent');
  return `EQ-${String(row - 1).padStart(3, '0')}`;
}

export interface StepAnswer { eq: string; status: 'YES' | 'NO'; remark: string; supplier: string; qty: number | '' }

/**
 * submitIndent() STEP3: the "Order Received or Not" answer. FMS reads the FIRST Data row for
 * key+STEP3, so an existing (blank) STEP3 row is filled in instead of adding a second one.
 */
export async function answerStep3(a: StepAnswer): Promise<void> {
  if (devDir()) {
    const rows = await readDev();
    const c = fmsCols(rows[0]);
    const r = rows.find((x, i) => i > 0 && str(x[c.eq]) === a.eq);
    if (!r) throw new Error(`${a.eq} not found.`);
    Object.assign(r, { [c.status]: a.status, [c.remark]: a.remark, [c.supplier]: a.supplier, [c.qty]: String(a.qty) });
    await writeDev(rows);
    return;
  }

  const tab = await tabByTitle(INDENT.dataTab);
  const [ab] = await batchGet(INDENT.spreadsheetId, [rangeOf(tab.title, 'A:C')]);
  let row = 0;
  for (let i = 1; i < ab.length; i++) {
    if (str(ab[i]?.[0]).toUpperCase() === a.eq.toUpperCase() && str(ab[i]?.[1]).toUpperCase() === 'STEP3') { row = i + 1; break; }
  }
  const hadTime = row > 0 && !!str(ab[row - 1]?.[2]);
  if (!row) {
    let last = 1;
    for (let i = ab.length - 1; i >= 0; i--) if (str(ab[i]?.[0])) { last = i + 1; break; }
    row = last + 1;
  }
  const requests: unknown[] = [];
  if (row > tab.rowCount) requests.push({ appendDimension: { sheetId: tab.sheetId, dimension: 'ROWS', length: 50 } });
  const qty = a.qty === '' ? { userEnteredValue: { stringValue: '' } } : { userEnteredValue: { numberValue: a.qty } };
  const values = [
    sv(a.eq), sv('STEP3'),
    hadTime ? null : { userEnteredValue: { numberValue: nowSerialIST() }, userEnteredFormat: TS_FMT },
    null, // D RRemark: STEP2 only
    sv(a.status), sv(a.remark), sv(a.supplier), qty,
  ];
  // write A..H, skipping cells we must leave alone (existing timestamp, RRemark)
  values.forEach((v, i) => {
    if (!v) return;
    requests.push({
      updateCells: {
        start: { sheetId: tab.sheetId, rowIndex: row - 1, columnIndex: i },
        rows: [{ values: [v] }],
        fields: 'userEnteredFormat' in v ? 'userEnteredValue,userEnteredFormat.numberFormat' : 'userEnteredValue',
      },
    });
  });
  await batchUpdate(INDENT.spreadsheetId, requests);
  dropCached('indent');
}
