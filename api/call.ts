import { HttpError, requireUser } from './_lib/auth.js';
import { CALL_LOG, companyById } from './_lib/config.js';
import { batchGet, batchUpdate, rangeOf, tabByGid } from './_lib/google.js';
import { handler } from './_lib/http.js';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { addCachedCall, CALL_COLS, headerIndex, loadCompany, type Call } from './_lib/load.js';
import { callerFor, scopeFor } from './_lib/scope.js';

const str = (v: unknown) => String(v ?? '').trim();

/** Today in India (the server runs in UTC). */
function todayIST(): { y: number; m: number; d: number } {
  const t = new Date(Date.now() + 5.5 * 3600_000);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}
const serial = (y: number, m: number, d: number) => (Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 86400000;
const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const dmy = (s: string) => `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;

function rgb(hex: string) {
  const h = hex.replace('#', '');
  return { red: parseInt(h.slice(0, 2), 16) / 255, green: parseInt(h.slice(2, 4), 16) / 255, blue: parseInt(h.slice(4, 6), 16) / 255 };
}

/**
 * POST /api/call — mirror of submitCallLog() in Code.gs:
 *  - the party's Sales Co-ordinator logs under their own name (its Marketing Executive when it has none); owners pick the name
 *  - only for a party assigned to them
 *  - outcome required; contact number exactly 10 digits (+91 trimmed), stored as text
 *  - date = today; column C (Party Code) is a formula and is NEVER written
 */
export default handler(async (req) => {
  if (req.method !== 'POST') throw new HttpError(405, 'Use POST.');
  const b = (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}) as Record<string, unknown>;
  const c = companyById(str(b.company));
  if (!c) throw new HttpError(400, 'Unknown company.');
  const u = await requireUser(req.headers.authorization, c);

  const data = await loadCompany(c);
  const s = scopeFor(u, data);
  const code = str(b.code);
  if (!s.codes.has(code)) throw new HttpError(403, 'This party is not assigned to you.');
  const party = s.parties.find((p) => p.code === code)!;

  // the party's Sales Co-ordinator makes the call; owners pick the name
  const salesman = u.owner ? str(b.salesman).toUpperCase() : callerFor(u, party);
  if (!salesman && !u.owner) throw new HttpError(403, `Calls for ${party.name} are made by its Sales Co-ordinator ${party.salesCor}.`);
  if (!salesman) throw new HttpError(400, 'Please select the Sales Co-ordinator first.');
  const outcome = str(b.outcome);
  if (!outcome) throw new HttpError(400, 'Please select the call outcome.');

  const len = CALL_LOG.CONTACT_NO_LEN;
  let contactNo = str(b.contactNo).replace(/[^0-9]/g, '');
  if (contactNo.length > len) contactNo = contactNo.slice(-len);
  if (contactNo && contactNo.length !== len) {
    throw new HttpError(400, `Contact number must be ${len} digits. It has ${contactNo.length}.`);
  }

  // next call: "YYYY-MM-DD" or "YYYY-MM-DDTHH:mm" (IST) — the time is optional
  let next: string | null = null;
  let nextMin: number | null = null; // minutes after midnight
  const nx = str(b.next);
  if (nx) {
    const m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{2}))?$/.exec(nx);
    if (!m) throw new HttpError(400, 'Next call date is not valid.');
    next = iso(+m[1], +m[2], +m[3]);
    if (m[4] !== undefined) {
      const h = +m[4], mi = +m[5];
      if (h > 23 || mi > 59) throw new HttpError(400, 'Next call time is not valid.');
      nextMin = h * 60 + mi;
      next += `T${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}`;
    }
  }
  const remark = str(b.remark);
  const contact = str(b.contact);

  // Local dev (DEV_DATA_DIR): there is no Google login on this computer, so the call goes to a
  // local file instead of the real CALL LOG. Live (Vercel) always writes the sheet.
  const devDir = !process.env.VERCEL && process.env.DEV_DATA_DIR;
  if (devDir) {
    const t0 = todayIST();
    const call: Call = { row: 0, date: iso(t0.y, t0.m, t0.d), party: party.name, code, coordinator: salesman, remark, outcome, contact, contactNo, next };
    const file = path.join(devDir, 'calls-local.json');
    const old = await fs.readFile(file, 'utf8').then((x) => JSON.parse(x) as Call[]).catch(() => [] as Call[]);
    await fs.writeFile(file, JSON.stringify([...old, { ...call, company: c.id }], null, 1));
    addCachedCall(c.id, call);
    return { call, msg: 'Saved on this computer only (local test) — not in the CALL LOG sheet.' };
  }

  // ---- where to write: first empty row after the last row that has Date / Party / Sales Co-ordinator ----
  const tab = await tabByGid(c.spreadsheetId, c.gids.callLog, true);
  const [rows] = await batchGet(c.spreadsheetId, [rangeOf(tab.title, 'A:Z')]);
  const hi = headerIndex(rows[0] ?? [], CALL_COLS);
  const col = (k: keyof typeof CALL_LOG.COLS) => (hi[k] >= 0 ? hi[k] + 1 : CALL_LOG.COLS[k]);
  let row = 2;
  for (let i = rows.length - 1; i >= 1; i--) {
    const r = rows[i];
    if (str(r[col('date') - 1]) || str(r[col('party') - 1]) || str(r[col('salesman') - 1])) { row = i + 2; break; }
  }

  const t = todayIST();
  const dateFmt = { numberFormat: { type: 'DATE', pattern: 'dd/MM/yyyy' } };
  const cell = (k: keyof typeof CALL_LOG.COLS, data: Record<string, unknown>, fields: string) => ({
    updateCells: {
      start: { sheetId: tab.sheetId, rowIndex: row - 1, columnIndex: col(k) - 1 },
      rows: [{ values: [data] }],
      fields,
    },
  });

  const requests: unknown[] = [];
  if (row > tab.rowCount) requests.push({ appendDimension: { sheetId: tab.sheetId, dimension: 'ROWS', length: 50 } });
  requests.push(cell('date', { userEnteredValue: { numberValue: serial(t.y, t.m, t.d) }, userEnteredFormat: dateFmt }, 'userEnteredValue,userEnteredFormat.numberFormat'));
  requests.push(cell('party', { userEnteredValue: { stringValue: party.name } }, 'userEnteredValue'));
  // column C (Party Code) intentionally skipped — it is a formula
  requests.push(cell('salesman', { userEnteredValue: { stringValue: salesman } }, 'userEnteredValue'));
  if (remark) requests.push(cell('remark', { userEnteredValue: { stringValue: remark } }, 'userEnteredValue'));
  const colour = CALL_LOG.OUTCOME_COLORS[outcome];
  requests.push(cell('outcome',
    colour ? { userEnteredValue: { stringValue: outcome }, userEnteredFormat: { backgroundColor: rgb(colour) } } : { userEnteredValue: { stringValue: outcome } },
    colour ? 'userEnteredValue,userEnteredFormat.backgroundColor' : 'userEnteredValue'));
  if (contact) requests.push(cell('contact', { userEnteredValue: { stringValue: contact } }, 'userEnteredValue'));
  if (contactNo) {
    requests.push(cell('contactNo', { userEnteredValue: { stringValue: contactNo }, userEnteredFormat: { numberFormat: { type: 'TEXT', pattern: '@' } } },
      'userEnteredValue,userEnteredFormat.numberFormat'));
  }
  if (next) {
    // a date-time is the same day number plus the fraction of the day
    const day = serial(+next.slice(0, 4), +next.slice(5, 7), +next.slice(8, 10));
    const value = nextMin === null ? day : day + nextMin / 1440;
    const fmt = nextMin === null ? dateFmt : { numberFormat: { type: 'DATE_TIME', pattern: 'dd/MM/yyyy HH:mm' } };
    requests.push(cell('next', { userEnteredValue: { numberValue: value }, userEnteredFormat: fmt },
      'userEnteredValue,userEnteredFormat.numberFormat'));
  }

  await batchUpdate(c.spreadsheetId, requests);

  const call: Call = {
    row, date: iso(t.y, t.m, t.d), party: party.name, code, coordinator: salesman,
    remark, outcome, contact, contactNo, next,
  };
  addCachedCall(c.id, call);
  return { call, msg: `Saved to CALL LOG row ${row} (${dmy(call.date!)}).` };
});
