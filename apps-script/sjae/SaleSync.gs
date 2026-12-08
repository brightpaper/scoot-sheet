/**
 * SaleSync.gs — SJAE
 * Copies the HNS SJAE sale data into this Scoot Sheet, so the app shows live data month-wise.
 *
 *   HNS SJAE 25-26  ->  LAST YEAR SALE     (this sheet, gid 0)
 *   HNS SJAE 26-27  ->  CURRENT YEAR SALE  (this sheet, gid 831607698)
 *
 * Add this as a NEW file next to Code.gs. Code.gs is not changed.
 *
 * How to use (once):
 *   1. Apps Script editor -> select  saleSyncNow  -> Run  (allow access the first time).
 *   2. Check both tabs. Then select  saleSyncInstallTrigger  -> Run.
 *      From then on it runs by itself every 30 minutes.
 *   To stop:  run  saleSyncRemoveTrigger.
 *
 * Safety:
 *   - Columns are found by header name in both sheets (never by letter).
 *   - The header row of this sheet is never touched.
 *   - Columns that hold a formula in this sheet are never written or cleared.
 *   - If the HNS tab cannot be read, has no rows, or lacks a column this sheet has
 *     (Grade excepted: it is made from Item Name), nothing in this sheet is changed.
 *     Run saleSyncNow from the editor and read the log to see why.
 */

const SALE_SYNC = {
  SOURCE_ID: '1txgmsxDsT4qXL_oK4QGJlR2UKeAunflNFJJX1Pa3oCI', // HNS SJAE
  PAIRS: [
    { name: '25-26', sourceGid: 1542321027, targetGid: 0 },         // -> LAST YEAR SALE
    { name: '26-27', sourceGid: 50341661, targetGid: 831607698 },   // -> CURRENT YEAR SALE
  ],
  EVERY_MINUTES: 30,
  DATE_FORMAT: 'dd/MM/yyyy',
};

/* ------------------------------------------------------------------ */

// Scoot Sheet header -> names it may have in the HNS sheet (case, spaces and dots ignored)
const SALE_SYNC_ALIASES = {
  'Date':           ['Date', 'Bill Date', 'Inv Date', 'Invoice Date', 'Voucher Date', 'Vch Date', 'Doc Date', 'Sale Date'],
  'Bill':           ['Bill', 'Bill No', 'Bill Number', 'Invoice', 'Invoice No', 'Inv No', 'Voucher No', 'Vch No', 'Doc No'],
  'Party Code':     ['Party Code', 'PartyCode', 'Customer Code', 'Cust Code', 'Account Code', 'Acc Code', 'Ledger Code', 'Code'],
  'Party Name':     ['Party Name', 'Party', 'Customer Name', 'Customer', 'Account Name', 'Ledger Name', 'Buyer'],
  'Item Name':      ['Item Name', 'Item', 'Product Name', 'Product', 'Item Description', 'Description'],
  'Reel size':      ['Reel size', 'Reel', 'Size', 'Reel Size (Inch)'],
  'GSM':            ['GSM'],
  'QTY':            ['QTY', 'Quantity', 'Qty (KG)', 'Qty KG', 'Weight', 'Net Wt', 'Net Weight', 'Kgs'],
  'Net Amt':        ['Net Amt', 'NetAmt', 'Net Amount', 'Amount', 'Net Value', 'Taxable Amt', 'Taxable Value'],
  'Sales Man Name': ['Sales Man Name', 'Salesman Name', 'Sales Man', 'Salesman', 'Agent', 'Agent Name', 'Broker'],
  'Grade':          ['Grade'],
};
const SALE_SYNC_REQUIRED = ['Date', 'Party Code', 'QTY'];

function saleSyncNow() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) { console.log('Another sync is running. Skipped.'); return; }
  try {
    const src = SpreadsheetApp.openById(SALE_SYNC.SOURCE_ID);
    const dst = SpreadsheetApp.getActiveSpreadsheet();
    const report = [];
    SALE_SYNC.PAIRS.forEach(function (p) {
      try {
        report.push(p.name + ': ' + saleSyncPair_(src, dst, p));
      } catch (e) {
        report.push(p.name + ': NOT synced — ' + e.message);
      }
    });
    console.log(report.join('\n'));
    return report.join('\n');
  } finally {
    lock.releaseLock();
  }
}

function saleSyncInstallTrigger() {
  saleSyncRemoveTrigger();
  ScriptApp.newTrigger('saleSyncNow').timeBased().everyMinutes(SALE_SYNC.EVERY_MINUTES).create();
  console.log('Auto sync on: every ' + SALE_SYNC.EVERY_MINUTES + ' minutes.');
}

function saleSyncRemoveTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'saleSyncNow') ScriptApp.deleteTrigger(t);
  });
}

/* ------------------------------------------------------------------ */

function saleSyncPair_(src, dst, p) {
  const sSh = saleSyncSheetByGid_(src, p.sourceGid);
  const tSh = saleSyncSheetByGid_(dst, p.targetGid);
  if (!sSh) throw new Error('HNS tab gid ' + p.sourceGid + ' not found');
  if (!tSh) throw new Error('Scoot Sheet tab gid ' + p.targetGid + ' not found');

  // ---- read HNS: top 20 rows for the header, then only the columns we need (big sheets) ----
  const sLastRow = sSh.getLastRow();
  const sLastCol = sSh.getLastColumn();
  if (sLastRow < 2 || sLastCol < 1) throw new Error('HNS ' + sSh.getName() + ' is empty');
  const sTop = sSh.getRange(1, 1, Math.min(20, sLastRow), sLastCol).getValues();
  const sHdrRow = saleSyncFindHeader_(sTop);
  if (sHdrRow < 0) throw new Error('header row with Date / Party Code / QTY not found in HNS ' + sSh.getName() + '. Run saleSyncShowHeaders and send the log');
  const sNorm = sTop[sHdrRow].map(saleSyncNorm_);
  const sCol = {};
  Object.keys(SALE_SYNC_ALIASES).forEach(function (k) {
    sCol[k] = -1;
    SALE_SYNC_ALIASES[k].some(function (a) {
      const i = sNorm.indexOf(saleSyncNorm_(a));
      if (i >= 0) { sCol[k] = i; return true; }
      return false;
    });
  });
  SALE_SYNC_REQUIRED.forEach(function (k) {
    if (sCol[k] < 0) throw new Error('HNS ' + sSh.getName() + ' has no "' + k + '" column');
  });

  // ---- Scoot Sheet header (row 1) ----
  const tLastCol = tSh.getLastColumn();
  const tHdr = tSh.getRange(1, 1, 1, tLastCol).getValues()[0];
  const tFormulas = tSh.getRange(1, 1, Math.min(2, Math.max(tSh.getLastRow(), 1)), tLastCol).getFormulas();
  const isFormulaCol = function (c) { return tFormulas.some(function (r) { return r[c] && r[c] !== ''; }); };

  // which Scoot Sheet columns we write
  const plan = []; // { col, key }
  const missing = [];
  tHdr.forEach(function (h, c) {
    const key = Object.keys(SALE_SYNC_ALIASES).filter(function (k) { return saleSyncNorm_(k) === saleSyncNorm_(h); })[0];
    if (!key) return;
    if (isFormulaCol(c)) return; // formula column: leave it alone
    if (sCol[key] < 0 && key !== 'Grade') missing.push(key);
    plan.push({ col: c, key: key });
  });
  if (!plan.length) throw new Error('no matching headers in Scoot Sheet ' + tSh.getName());
  // a Scoot Sheet column with no match in HNS would be wiped — stop and change nothing instead
  if (missing.length) throw new Error('HNS ' + sSh.getName() + ' has no column for: ' + missing.join(', ') +
    '. Add its HNS header name to SALE_SYNC_ALIASES. Scoot Sheet left as it was');

  // read just the needed HNS columns, each as one block
  const firstData = sHdrRow + 2; // 1-based row after the header
  const nData = sLastRow - firstData + 1;
  if (nData < 1) throw new Error('HNS ' + sSh.getName() + ' has no sale rows — Scoot Sheet left as it was');
  const colData = {}; // HNS column index -> values
  Object.keys(sCol).forEach(function (k) {
    const ci = sCol[k];
    if (ci >= 0 && !colData[ci]) colData[ci] = sSh.getRange(firstData, ci + 1, nData, 1).getValues();
  });
  const cell = function (row, ci) { return colData[ci][row][0]; };

  // ---- build rows (skip blank / total rows: need a date and a party code) ----
  const out = [];
  for (let i = 0; i < nData; i++) {
    const r = { };
    Object.keys(colData).forEach(function (ci) { r[ci] = cell(i, ci); });
    const date = r[sCol['Date']];
    const code = String(r[sCol['Party Code']] || '').trim();
    if (!date || !code) continue;
    if (!(date instanceof Date) && isNaN(Date.parse(date)) && !/^\d{1,2}[\/-]\d{1,2}[\/-]\d{2,4}$/.test(String(date).trim())) continue;
    out.push(plan.map(function (pl) {
      if (sCol[pl.key] >= 0) {
        const v = r[sCol[pl.key]];
        return typeof v === 'string' ? v.trim() : v;
      }
      if (pl.key === 'Grade') return saleSyncGrade_(sCol['Item Name'] >= 0 ? r[sCol['Item Name']] : '');
      return '';
    }));
  }
  if (!out.length) throw new Error('HNS ' + sSh.getName() + ' has no sale rows — Scoot Sheet left as it was');

  // ---- write: one column block at a time (formula columns in between are skipped) ----
  const oldLast = tSh.getLastRow();
  const need = out.length + 1;
  if (tSh.getMaxRows() < need) tSh.insertRowsAfter(tSh.getMaxRows(), need - tSh.getMaxRows());

  plan.forEach(function (pl, j) {
    const colVals = out.map(function (row) { return [row[j]]; });
    const rng = tSh.getRange(2, pl.col + 1, out.length, 1);
    rng.setValues(colVals);
    if (pl.key === 'Date') rng.setNumberFormat(SALE_SYNC.DATE_FORMAT);
    if (oldLast > need) tSh.getRange(need + 1, pl.col + 1, oldLast - need, 1).clearContent();
  });

  return out.length + ' rows copied from "' + sSh.getName() + '" to "' + tSh.getName() + '"' +
         (sCol['Grade'] < 0 ? ' (Grade made from Item Name)' : '');
}

function saleSyncSheetByGid_(ss, gid) {
  return ss.getSheets().filter(function (s) { return s.getSheetId() === Number(gid); })[0] || null;
}

// first row (of the top 20) that has a Date, a Party Code and a QTY column under any of their names
function saleSyncFindHeader_(vals) {
  const has = function (n, key) {
    return SALE_SYNC_ALIASES[key].some(function (a) { return n.indexOf(saleSyncNorm_(a)) >= 0; });
  };
  for (let i = 0; i < Math.min(20, vals.length); i++) {
    const n = vals[i].map(saleSyncNorm_);
    if (SALE_SYNC_REQUIRED.every(function (k) { return has(n, k); })) return i;
  }
  return -1;
}

/** Run this from the editor to see the top rows of each HNS tab in the log (to match column names). */
function saleSyncShowHeaders() {
  const src = SpreadsheetApp.openById(SALE_SYNC.SOURCE_ID);
  SALE_SYNC.PAIRS.forEach(function (p) {
    const sh = saleSyncSheetByGid_(src, p.sourceGid);
    if (!sh) { console.log(p.name + ': tab gid ' + p.sourceGid + ' not found'); return; }
    const n = Math.min(5, sh.getLastRow());
    const rows = n ? sh.getRange(1, 1, n, sh.getLastColumn()).getDisplayValues() : [];
    console.log(p.name + ' — "' + sh.getName() + '"' + String.fromCharCode(10) + rows.map(function (r, i) { return 'row ' + (i + 1) + ': ' + r.join(' | '); }).join(String.fromCharCode(10)));
  });
}

function saleSyncNorm_(s) {
  return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, '');
}

// "FBB 56*57*320 TNPL AURA FOLD PLUS" -> "FBB 320 GSM TNPL AURA FOLD PLUS" (same as the Grade column today)
function saleSyncGrade_(item) {
  return String(item || '').trim().replace(/\b\d+(?:\.\d+)?\s*\*\s*\d+(?:\.\d+)?\s*\*\s*(\d+)\b/, '$1 GSM').replace(/\s+/g, ' ');
}
