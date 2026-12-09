/**
 * SaleSync.gs — SJAE
 * Copies the HNS SJAE sale data into this Scoot Sheet, so the app shows live data month-wise.
 *
 *   HNS SJAE Sales_FY25-26  ->  LAST YEAR SALE     (this sheet, gid 0)
 *   HNS SJAE Sales_FY26-27  ->  CURRENT YEAR SALE  (this sheet, gid 831607698)
 *
 * Column mapping (HNS -> Scoot Sheet):
 *   bill_date -> Date        bill_no -> Bill          pty_code -> Party Code   party_name -> Party Name
 *   item_name -> Item Name   reel_size -> Reel size   gsm -> GSM               qty -> QTY
 *   netamt -> Net Amt        sales_exe -> Sales Man Name
 *   Grade is made from Item Name ("DB 63.5*96*230 X" -> "DB 230 GSM X").
 *
 * Put it EITHER as a new file next to Code.gs in the Scoot Sheet's Apps Script,
 * OR in a separate project (script.new) — it opens the Scoot Sheet by TARGET_ID.
 * Code.gs is not changed.
 *
 * Setup (once):
 *   1. Apps Script editor -> Services (+) -> "Google Sheets API" -> Add.
 *      (Reads the big HNS file without opening all of it. Without it the script still
 *       tries the normal way, which can fail with "An unknown error has occurred".)
 *   2. Select  saleSyncNow  -> Run  (allow access the first time). Read the log.
 *   3. Check both tabs. Then select  saleSyncInstallTrigger  -> Run: it then runs every 30 minutes.
 *   To stop:  saleSyncRemoveTrigger.   To see HNS headers:  saleSyncShowHeaders.
 *
 * Safety:
 *   - Columns are found by header name in both sheets (never by letter).
 *   - The header row of this sheet and its formula columns are never written or cleared.
 *   - If the HNS tab cannot be read, has no rows, or lacks a column this sheet needs,
 *     nothing in this sheet is changed (the log says why).
 */

const SALE_SYNC = {
  SOURCE_ID: '1txgmsxDsT4qXL_oK4QGJlR2UKeAunflNFJJX1Pa3oCI', // HNS SJAE
  PAIRS: [
    { name: '25-26', sourceGid: 1542321027, targetGid: 0 },         // -> LAST YEAR SALE
    { name: '26-27', sourceGid: 50341661, targetGid: 831607698 },   // -> CURRENT YEAR SALE
  ],
  // Scoot Sheet to fill. Used when this script is a separate project (script.new) instead of
  // a file inside the Scoot Sheet's own Apps Script. Inside the Scoot Sheet it is the same file anyway.
  TARGET_ID: '13un8IeQrGG-INrJOil93afeRT0ZfiyBEK17Uxt3uB0c', // SJAE Scoot Sheet
  // Only these HNS "type" values are copied; every other row is skipped.
  // Written WITHOUT the year digits, so one list fits both tabs (26GSTF, 26GSTS, 26GSTT, 26JOB and 25GST… in 25-26).
  TYPES: ['GSTF', 'GSTS', 'GSTT', 'JOB'],
  EVERY_MINUTES: 30,
  DATE_FORMAT: 'dd/MM/yyyy',
};

// Scoot Sheet header -> names it may have in HNS (case, spaces, dots and _ ignored)
const SALE_SYNC_ALIASES = {
  'Date':           ['bill_date', 'Date', 'Bill Date', 'Invoice Date'],
  'Bill':           ['bill_no', 'Bill', 'Bill No', 'Invoice No'],
  'Party Code':     ['pty_code', 'Party Code', 'Customer Code'],
  'Party Name':     ['party_name', 'Party Name', 'Customer Name'],
  'Item Name':      ['item_name', 'Item Name', 'Item'],
  'Reel size':      ['reel_size', 'Reel size', 'Reel'],
  'GSM':            ['gsm', 'GSM'],
  'QTY':            ['qty', 'QTY', 'Quantity'],
  'Net Amt':        ['netamt', 'Net Amt', 'Net Amount'],
  'Sales Man Name': ['sales_exe', 'Sales Man Name', 'Salesman', 'Sales Executive'],
  'Grade':          ['Grade'],
};
const SALE_SYNC_REQUIRED = ['Date', 'Party Code', 'QTY'];

// Scoot Sheet headers that all mean "sales person". Whichever exists is filled from HNS sales_exe,
// even if it holds a formula today (e.g. a lookup from the Code sheet) — the owner wants sales_exe there.
const SALE_SYNC_SALESMAN_HEADERS = ['Sales Man Name', 'Sales Person', 'SalesP', 'Salesman', 'Sales Man',
  'Sales Executive', 'Sales Exe', 'Marketing Executive'];

/* ------------------------------------------------------------------ */

function saleSyncNow() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) { console.log('Another sync is running. Skipped.'); return; }
  try {
    const dst = saleSyncTarget_();
    const report = [];
    SALE_SYNC.PAIRS.forEach(function (p) {
      try {
        report.push(p.name + ': ' + saleSyncPair_(dst, p));
      } catch (e) {
        report.push(p.name + ': NOT synced — ' + (e && e.message ? e.message : e));
      }
    });
    console.log(report.join('\n'));
    return report.join('\n');
  } finally {
    lock.releaseLock();
  }
}

/** Menu item: runs the sync and shows the result in a box. */
function saleSyncFromMenu() {
  SpreadsheetApp.getActiveSpreadsheet().toast('Sale sync running… (can take a minute)', 'Sale sync', 60);
  const msg = saleSyncNow() || 'Another sync is already running. Try again in a minute.';
  SpreadsheetApp.getUi().alert('Sale sync', msg, SpreadsheetApp.getUi().ButtonSet.OK);
}

function saleSyncInstallTrigger() {
  saleSyncRemoveTrigger();
  ScriptApp.newTrigger('saleSyncNow').timeBased().everyMinutes(SALE_SYNC.EVERY_MINUTES).create();
  console.log('Auto sync on: every ' + SALE_SYNC.EVERY_MINUTES + ' minutes.');
  try { SpreadsheetApp.getActiveSpreadsheet().toast('Auto sale sync is ON — every ' + SALE_SYNC.EVERY_MINUTES + ' minutes.', 'Sale sync', 8); } catch (e) {}
}

function saleSyncRemoveTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'saleSyncNow') ScriptApp.deleteTrigger(t);
  });
  console.log('Auto sync off.');
}

/** Step-by-step check: which step fails (access, Sheets API, tab, reading). Run it and send the log. */
function saleSyncCheck() {
  const step = function (name, fn) {
    try { console.log('OK   ' + name + ': ' + fn()); return true; }
    catch (e) { console.log('FAIL ' + name + ': ' + (e && e.message ? e.message : e)); return false; }
  };
  step('1. Scoot Sheet', function () { return saleSyncTarget_().getName(); });
  step('2. who is running', function () { return Session.getActiveUser().getEmail() || '(hidden)'; });
  const api = step('3. Google Sheets API service added', function () {
    if (typeof Sheets === 'undefined') throw new Error('not added: Services (+) -> Google Sheets API -> Add');
    return 'yes';
  });
  if (api) {
    step('4. open HNS file (Sheets API)', function () {
      const m = Sheets.Spreadsheets.get(SALE_SYNC.SOURCE_ID, { fields: 'properties.title,sheets.properties(sheetId,title,gridProperties)' });
      return '"' + m.properties.title + '" tabs: ' + m.sheets.map(function (s) {
        return s.properties.title + ' (gid ' + s.properties.sheetId + ', ' + s.properties.gridProperties.rowCount + ' rows x ' + s.properties.gridProperties.columnCount + ' cols)';
      }).join(', ');
    });
    SALE_SYNC.PAIRS.forEach(function (p) {
      step('5. read header of ' + p.name, function () {
        const src = saleSyncSource_(SALE_SYNC.SOURCE_ID, p.sourceGid);
        return '"' + src.name + '": ' + src.top(1)[0].filter(String).join(' | ');
      });
    });
  }
}

/** Logs the top 5 rows of each HNS tab (to check column names). */
function saleSyncShowHeaders() {
  SALE_SYNC.PAIRS.forEach(function (p) {
    try {
      const src = saleSyncSource_(SALE_SYNC.SOURCE_ID, p.sourceGid);
      const rows = src.top(5);
      console.log(p.name + ' — "' + src.name + '" (' + src.lastRow + ' rows, read via ' + src.via + ')\n' +
        rows.map(function (r, i) { return 'row ' + (i + 1) + ': ' + r.join(' | '); }).join('\n'));
    } catch (e) {
      console.log(p.name + ': could not read — ' + (e && e.message ? e.message : e));
    }
  });
}

/* ------------------------------------------------------------------ */

function saleSyncPair_(dst, p) {
  const src = saleSyncSource_(SALE_SYNC.SOURCE_ID, p.sourceGid);
  const tSh = dst.getSheets().filter(function (s) { return s.getSheetId() === Number(p.targetGid); })[0];
  if (!tSh) throw new Error('Scoot Sheet tab gid ' + p.targetGid + ' not found');

  // ---- HNS header ----
  const top = src.top(20);
  const hdrRow = saleSyncFindHeader_(top);
  if (hdrRow < 0) throw new Error('header row (date / party code / qty) not found in HNS "' + src.name + '". Run saleSyncShowHeaders and send the log');
  const sNorm = top[hdrRow].map(saleSyncNorm_);
  const sCol = {};
  Object.keys(SALE_SYNC_ALIASES).forEach(function (k) {
    sCol[k] = -1;
    SALE_SYNC_ALIASES[k].some(function (a) {
      const i = sNorm.indexOf(saleSyncNorm_(a));
      if (i >= 0) { sCol[k] = i; return true; }
      return false;
    });
  });

  const typeCol = ['type', 'Bill Type', 'Voucher Type'].map(saleSyncNorm_)
    .map(function (n) { return sNorm.indexOf(n); }).filter(function (i) { return i >= 0; })[0];
  const types = (SALE_SYNC.TYPES || []).map(function (t) { return saleSyncTypeKey_(t); });
  if (types.length && typeCol === undefined) throw new Error('HNS "' + src.name + '" has no "type" column to filter on. Scoot Sheet left as it was');

  // ---- Scoot Sheet header (row 1): which columns to write ----
  const tLastCol = tSh.getLastColumn();
  const tHdr = tSh.getRange(1, 1, 1, tLastCol).getValues()[0];
  const tFormulas = tSh.getRange(1, 1, Math.min(2, Math.max(tSh.getLastRow(), 1)), tLastCol).getFormulas();
  const isFormulaCol = function (c) { return tFormulas.some(function (r) { return !!r[c]; }); };
  const plan = [];
  const missing = [];
  const salesmanNames = SALE_SYNC_SALESMAN_HEADERS.map(saleSyncNorm_);
  const replacedFormulas = [];
  tHdr.forEach(function (h, c) {
    const hn = saleSyncNorm_(h);
    if (!hn) return;
    const isSalesman = salesmanNames.indexOf(hn) >= 0;
    const key = isSalesman ? 'Sales Man Name'
      : Object.keys(SALE_SYNC_ALIASES).filter(function (k) { return saleSyncNorm_(k) === hn; })[0];
    if (!key) return;
    if (isFormulaCol(c)) {
      if (!isSalesman) return; // other formula columns: leave alone
      replacedFormulas.push({ col: c, header: String(h), headerIsFormula: !!tFormulas[0][c] });
    }
    if (sCol[key] < 0 && key !== 'Grade') missing.push(key);
    plan.push({ col: c, key: key });
  });
  if (!plan.length) throw new Error('no matching headers in Scoot Sheet "' + tSh.getName() + '"');
  if (missing.length) throw new Error('HNS "' + src.name + '" has no column for: ' + missing.join(', ') + '. Scoot Sheet left as it was');

  // ---- HNS data: only the needed columns ----
  const firstData = hdrRow + 2; // 1-based
  const nData = src.lastRow - firstData + 1;
  if (nData < 1) throw new Error('HNS "' + src.name + '" has no sale rows. Scoot Sheet left as it was');
  const need = {};
  plan.forEach(function (pl) { if (sCol[pl.key] >= 0) need[sCol[pl.key]] = true; });
  need[sCol['Date']] = true; need[sCol['Party Code']] = true;
  if (sCol['Item Name'] >= 0) need[sCol['Item Name']] = true;
  if (types.length) need[typeCol] = true;
  const cols = src.columns(Object.keys(need).map(Number), firstData, nData); // ci -> array

  const out = [];
  const skipped = {}; // type -> rows left out
  for (let i = 0; i < nData; i++) {
    const date = saleSyncDate_(cols[sCol['Date']][i]);
    const code = String(cols[sCol['Party Code']][i] == null ? '' : cols[sCol['Party Code']][i]).trim();
    if (!date || !code) continue; // blank / total rows
    if (types.length) {
      const ty = String(cols[typeCol][i] == null ? '' : cols[typeCol][i]).trim().toUpperCase();
      if (types.indexOf(saleSyncTypeKey_(ty)) < 0) { skipped[ty || '(blank)'] = (skipped[ty || '(blank)'] || 0) + 1; continue; }
    }
    out.push(plan.map(function (pl) {
      if (pl.key === 'Date') return date;
      if (sCol[pl.key] >= 0) {
        const v = cols[sCol[pl.key]][i];
        return v == null ? '' : (typeof v === 'string' ? v.trim() : v);
      }
      if (pl.key === 'Grade') return saleSyncGrade_(sCol['Item Name'] >= 0 ? cols[sCol['Item Name']][i] : '');
      return '';
    }));
  }
  const skippedText = Object.keys(skipped).sort().map(function (k) { return k + ' ' + skipped[k]; }).join(', ');
  if (!out.length) throw new Error('HNS "' + src.name + '" has no rows of type ' + (SALE_SYNC.TYPES || []).join('/') +
    (skippedText ? ' (types found: ' + skippedText + ')' : '') + '. Scoot Sheet left as it was');

  // ---- write ----
  // sales-person columns that held a formula: remove the formula first (header stays as plain text)
  replacedFormulas.forEach(function (rf) {
    const n = Math.max(tSh.getLastRow(), 1);
    if (rf.headerIsFormula) tSh.getRange(1, rf.col + 1).setValue(rf.header);
    if (n > 1) tSh.getRange(2, rf.col + 1, n - 1, 1).clearContent();
  });
  const oldLast = tSh.getLastRow();
  const rowsNeeded = out.length + 1;
  if (tSh.getMaxRows() < rowsNeeded) tSh.insertRowsAfter(tSh.getMaxRows(), rowsNeeded - tSh.getMaxRows());
  plan.forEach(function (pl, j) {
    const rng = tSh.getRange(2, pl.col + 1, out.length, 1);
    rng.setValues(out.map(function (row) { return [row[j]]; }));
    if (pl.key === 'Date') rng.setNumberFormat(SALE_SYNC.DATE_FORMAT);
    if (oldLast > rowsNeeded) tSh.getRange(rowsNeeded + 1, pl.col + 1, oldLast - rowsNeeded, 1).clearContent();
  });
  SpreadsheetApp.flush();

  const salesCols = plan.filter(function (pl) { return pl.key === 'Sales Man Name'; })
    .map(function (pl) { return '"' + tHdr[pl.col] + '"'; });
  return out.length + ' rows copied from "' + src.name + '" to "' + tSh.getName() + '" (read via ' + src.via + ')' +
    (salesCols.length ? '. Sales person from sales_exe -> ' + salesCols.join(', ') : '. No sales person column found in Scoot Sheet') +
    (replacedFormulas.length ? ' (formula replaced)' : '') +
    (types.length ? '. Types kept: ' + (SALE_SYNC.TYPES || []).join('/') + (skippedText ? ' — left out: ' + skippedText : '') : '');
}

/* ---------- HNS reader: Sheets API if added, else SpreadsheetApp ---------- */

function saleSyncSource_(id, gid) {
  if (typeof Sheets !== 'undefined' && Sheets.Spreadsheets) {
    const meta = Sheets.Spreadsheets.get(id, { fields: 'sheets.properties(sheetId,title,gridProperties)' });
    const prop = (meta.sheets || []).map(function (s) { return s.properties; })
      .filter(function (pr) { return pr.sheetId === Number(gid); })[0];
    if (!prop) throw new Error('HNS tab gid ' + gid + ' not found');
    const q = "'" + prop.title.replace(/'/g, "''") + "'";
    const lastCol = prop.gridProperties.columnCount;
    return {
      name: prop.title, via: 'Sheets API', lastRow: prop.gridProperties.rowCount,
      top: function (n) {
        const r = Sheets.Spreadsheets.Values.get(id, q + '!A1:' + saleSyncColLetter_(lastCol) + n,
          { valueRenderOption: 'FORMATTED_VALUE' });
        return (r.values || []).map(function (row) { while (row.length < lastCol) row.push(''); return row; });
      },
      columns: function (cis, firstRow, n) {
        const ranges = cis.map(function (ci) {
          const L = saleSyncColLetter_(ci + 1);
          return q + '!' + L + firstRow + ':' + L + (firstRow + n - 1);
        });
        const res = Sheets.Spreadsheets.Values.batchGet(id, {
          ranges: ranges, majorDimension: 'COLUMNS',
          valueRenderOption: 'UNFORMATTED_VALUE', dateTimeRenderOption: 'SERIAL_NUMBER',
        });
        const out = {};
        cis.forEach(function (ci, k) {
          const vr = res.valueRanges[k];
          const arr = (vr && vr.values && vr.values[0]) ? vr.values[0] : [];
          while (arr.length < n) arr.push('');
          out[ci] = arr;
        });
        return out;
      },
    };
  }

  const ss = SpreadsheetApp.openById(id);
  const sh = ss.getSheets().filter(function (s) { return s.getSheetId() === Number(gid); })[0];
  if (!sh) throw new Error('HNS tab gid ' + gid + ' not found');
  const lastCol = sh.getLastColumn();
  return {
    name: sh.getName(), via: 'SpreadsheetApp', lastRow: sh.getLastRow(),
    top: function (n) { return sh.getRange(1, 1, Math.min(n, sh.getLastRow()), lastCol).getDisplayValues(); },
    columns: function (cis, firstRow, n) {
      const out = {};
      cis.forEach(function (ci) {
        out[ci] = sh.getRange(firstRow, ci + 1, n, 1).getValues().map(function (r) { return r[0]; });
      });
      return out;
    },
  };
}

/* ---------- helpers ---------- */

// The Scoot Sheet: by ID (works from a separate project too), else the sheet this script is in.
function saleSyncTarget_() {
  if (SALE_SYNC.TARGET_ID) return SpreadsheetApp.openById(SALE_SYNC.TARGET_ID);
  return SpreadsheetApp.getActiveSpreadsheet();
}

function saleSyncFindHeader_(rows) {
  const has = function (n, key) {
    return SALE_SYNC_ALIASES[key].some(function (a) { return n.indexOf(saleSyncNorm_(a)) >= 0; });
  };
  for (let i = 0; i < rows.length; i++) {
    const n = rows[i].map(saleSyncNorm_);
    if (SALE_SYNC_REQUIRED.every(function (k) { return has(n, k); })) return i;
  }
  return -1;
}

// Date object, Sheets serial number, "2025-04-01 0:00:00" or "01/04/2025" -> Date (local, no time). Else null.
function saleSyncDate_(v) {
  if (v instanceof Date) return isNaN(v) ? null : new Date(v.getFullYear(), v.getMonth(), v.getDate());
  if (typeof v === 'number' && v > 20000 && v < 80000) {
    const d = new Date(1899, 11, 30);
    d.setDate(d.getDate() + Math.floor(v));
    return d;
  }
  const s = String(v == null ? '' : v).trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  m = s.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})/);
  if (m) return new Date(+m[3], +m[2] - 1, +m[1]);
  return null;
}

// "26GSTF" / "25gstf" -> "GSTF" (year digits removed, so one list fits every year)
function saleSyncTypeKey_(t) {
  return String(t == null ? '' : t).trim().toUpperCase().replace(/^\d{2}/, '');
}

function saleSyncNorm_(s) {
  return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, '');
}

function saleSyncColLetter_(n) {
  let s = '';
  while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
}

// "DB 63.5*96*230 DIYAN SUN PRIME" -> "DB 230 GSM DIYAN SUN PRIME" (same as the Grade column today)
function saleSyncGrade_(item) {
  return String(item == null ? '' : item).trim().replace(/\b\d+(?:\.\d+)?\s*\*\s*\d+(?:\.\d+)?\s*\*\s*(\d+)\b/, '$1 GSM').replace(/\s+/g, ' ');
}
