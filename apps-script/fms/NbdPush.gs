/* =========================================================
   NBD OF CRR -> FMS sheet  (same list as the app's NBD of CRR tab)

   Every EVERY_MINUTES it reads LAST YEAR SALE + CURRENT YEAR SALE and the
   Code tab of both Scoot Sheets (Bright Paper and SJAE) and finds the
   parties whose last order was exactly 4 months back with nothing since
   (today in Dec: last order in Aug, nothing in Sep, Oct, Nov, Dec).

   Each such party that is not already in the FMS tab is ADDED as a new
   row below the last filled row:
     Timestamp (now) | Code | Party | City | Marketing Executive | Last order | Firm Name
   Only these columns are written. Planned / Actual / Status / Time Delay
   and every other formula column is never touched, and no row is ever
   deleted, so the FMS steps keep working.

   "Firm Name" is filled only if the header row has a column with that
   name (insert it yourself where you want it). Rows added before that
   column existed get their firm filled in on the next run (matched by
   Code + Party name against each firm's Code tab). Without the column, a
   party is matched by Code + Party name to avoid adding it twice.

   Setup (one time, in the FMS sheet: Extensions > Apps Script):
   1. Paste this file. Services (+) > add "Google Sheets API".
   2. Run nbdPushCheck  -> every line should say OK.
   3. Run nbdPushNow    -> adds today's parties, see the log.
   4. Run nbdPushInstallTrigger -> runs by itself every 30 minutes.
========================================================= */

const NBD_PUSH = {
  FMS_ID: '18_gCW7ZhcKFoC_5T_A9eCJFrTAsRVD5fYhUY9KjqEu8',
  FMS_TAB: 'FMS',
  HEADER_ROW: 6,
  EVERY_MINUTES: 30,
  MONTHS_BACK: 4, // last order this many months before the current month
  FIRMS: [
    {
      name: 'Bright Paper',
      id: '1qHccZTrgJBvBW86v0CWgXXrpJVj1P4w8vvCofS95U0U',
      saleGids: ['0', '831607698'], // LAST YEAR SALE, CURRENT YEAR SALE
      codeGid: '1642642206',
    },
    {
      name: 'SJAE',
      id: '13un8IeQrGG-INrJOil93afeRT0ZfiyBEK17Uxt3uB0c',
      saleGids: ['0', '831607698'],
      codeGid: '1642642206',
    },
  ],
};

const NBD_SALE_COLS = { date: ['Date'], code: ['Party Code'], party: ['Party Name'], qty: ['QTY'] };
const NBD_CODE_COLS = {
  code: ['Code', 'Party Code'], party: ['Party', 'Party Name'], city: ['City'],
  exec: ['SalesP', 'Sales Person', 'Sales Co-ordinator', 'Sales Coordinator', 'Marketing Executive'],
};
const NBD_FMS_COLS = {
  ts: ['Timestamp'], code: ['Code'], party: ['Party'], city: ['City'],
  exec: ['Marketing Executive'], last: ['Last order'], firm: ['Firm Name'],
};


/** Add the new NBD of CRR parties to the FMS tab. */
function nbdPushNow() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) { Logger.log('Another run is still going, skipped.'); return; }
  try {
    const fms = nbdFms_(nbdFirmOf_());
    const today = new Date();
    const target = today.getFullYear() * 12 + today.getMonth() - NBD_PUSH.MONTHS_BACK;
    const log = [];
    const add = [];

    NBD_PUSH.FIRMS.forEach(function (f) {
      const list = nbdFirmList_(f, target);
      let fresh = 0;
      list.forEach(function (p) {
        if (fms.has(f.name, p.code, p.party)) return;
        fms.remember(f.name, p.code, p.party);
        add.push([f.name, p]);
        fresh++;
      });
      log.push(f.name + ': ' + list.length + ' parties in NBD of CRR, ' + fresh + ' new for FMS');
    });

    fms.append(add, today);
    if (fms.firmsFilled) log.push('Firm Name filled in ' + fms.firmsFilled + ' older rows');
    log.push('Added ' + add.length + ' rows to ' + NBD_PUSH.FMS_TAB +
      (fms.hasFirmCol ? '' : '  (no "Firm Name" column in row ' + NBD_PUSH.HEADER_ROW + ', firm not written)'));
    Logger.log(log.join('\n'));
  } finally {
    lock.releaseLock();
  }
}

function nbdPushInstallTrigger() {
  nbdPushRemoveTrigger();
  ScriptApp.newTrigger('nbdPushNow').timeBased().everyMinutes(NBD_PUSH.EVERY_MINUTES).create();
  Logger.log('nbdPushNow will run every ' + NBD_PUSH.EVERY_MINUTES + ' minutes.');
}

function nbdPushRemoveTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'nbdPushNow') ScriptApp.deleteTrigger(t);
  });
}

/** Read-only: checks every sheet and header, then shows the list it would add. */
function nbdPushCheck() {
  const out = [];
  const ok = function (m) { out.push('OK    ' + m); };
  const bad = function (m) { out.push('FAIL  ' + m); };
  out.push('Sheets API service: ' + (typeof Sheets !== 'undefined' ? 'on' : 'off (slower SpreadsheetApp is used)'));
  try {
    const fms = nbdFms_();
    ok('FMS tab "' + NBD_PUSH.FMS_TAB + '", ' + fms.count + ' rows already filled, next row ' + fms.nextRow +
      (fms.hasFirmCol ? ', Firm Name column found' : ', no Firm Name column'));
  } catch (e) { bad('FMS: ' + e.message); }

  const today = new Date();
  const target = today.getFullYear() * 12 + today.getMonth() - NBD_PUSH.MONTHS_BACK;
  NBD_PUSH.FIRMS.forEach(function (f) {
    try {
      const list = nbdFirmList_(f, target);
      ok(f.name + ': ' + list.length + ' parties (last order in ' + nbdMonthLabel_(target) + ')');
      list.slice(0, 5).forEach(function (p) {
        out.push('        ' + p.code + '  ' + p.party + '  ' + p.city + '  ' + p.exec + '  ' +
          Utilities.formatDate(p.last, Session.getScriptTimeZone(), 'dd/MM/yyyy'));
      });
    } catch (e) { bad(f.name + ': ' + e.message); }
  });
  Logger.log(out.join('\n'));
}


/* ---------- NBD of CRR for one firm ---------- */

function nbdFirmList_(f, target) {
  // party code -> { month -> qty }, newest order date, name from the bills
  const per = {};
  f.saleGids.forEach(function (gid) {
    const rows = nbdRead_(f.id, gid);
    const h = nbdHeader_(rows, NBD_SALE_COLS, ['date', 'code', 'qty'], 'sale tab gid ' + gid);
    for (let i = h.row + 1; i < rows.length; i++) {
      const r = rows[i];
      const code = String(r[h.c.code] == null ? '' : r[h.c.code]).trim();
      const qty = Number(r[h.c.qty]) || 0;
      const d = nbdDate_(r[h.c.date]);
      if (!code || !d) continue;
      const k = d.getFullYear() * 12 + d.getMonth();
      const p = per[code] || (per[code] = { m: {}, dates: {}, party: '' });
      p.m[k] = (p.m[k] || 0) + qty;
      if (qty > 0 && (!p.dates[k] || d > p.dates[k])) p.dates[k] = d;
      if (h.c.party >= 0 && r[h.c.party]) p.party = String(r[h.c.party]).trim();
    }
  });

  const now = new Date();
  const cur = now.getFullYear() * 12 + now.getMonth();
  const master = nbdMaster_(f);
  const list = [];
  Object.keys(per).forEach(function (code) {
    const p = per[code];
    let last = null;
    Object.keys(p.m).forEach(function (k) {
      k = +k;
      if (k <= cur && p.m[k] > 0 && (last === null || k > last)) last = k;
    });
    if (last !== target) return;
    const m = master[code] || {};
    list.push({ code: code, party: m.party || p.party || code, city: m.city || '', exec: m.exec || '', last: p.dates[last] });
  });
  list.sort(function (a, b) { return a.party < b.party ? -1 : a.party > b.party ? 1 : 0; });
  return list;
}

function nbdMaster_(f) {
  const rows = nbdRead_(f.id, f.codeGid);
  const h = nbdHeader_(rows, NBD_CODE_COLS, ['code'], 'Code tab');
  const out = {};
  for (let i = h.row + 1; i < rows.length; i++) {
    const r = rows[i];
    const code = String(r[h.c.code] == null ? '' : r[h.c.code]).trim();
    if (!code) continue;
    const g = function (k) { return h.c[k] >= 0 ? String(r[h.c[k]] == null ? '' : r[h.c[k]]).trim() : ''; };
    out[code] = { party: g('party'), city: g('city'), exec: g('exec') };
  }
  return out;
}


/* ---------- FMS tab ---------- */

/** Code + party name -> firm, from each firm's Code tab and sale tabs (for rows added before Firm Name existed). */
function nbdFirmOf_() {
  const norm = function (x) { return String(x == null ? '' : x).trim().toUpperCase().replace(/\s+/g, ' '); };
  const byCode = {};
  const byPair = {};
  NBD_PUSH.FIRMS.forEach(function (f) {
    const m = nbdMaster_(f);
    Object.keys(m).forEach(function (code) {
      (byCode[code] = byCode[code] || []).push(f.name);
      byPair[code + '|' + norm(m[code].party)] = f.name;
    });
  });
  return function (code, party) {
    code = String(code == null ? '' : code).trim();
    const hit = byPair[code + '|' + norm(party)];
    if (hit) return hit;
    const firms = byCode[code] || [];
    return firms.length === 1 ? firms[0] : '';
  };
}

function nbdFms_(firmOf) {
  const sh = SpreadsheetApp.openById(NBD_PUSH.FMS_ID).getSheetByName(NBD_PUSH.FMS_TAB);
  if (!sh) throw new Error('tab "' + NBD_PUSH.FMS_TAB + '" not found');
  const hr = NBD_PUSH.HEADER_ROW;
  const lastCol = sh.getLastColumn();
  const head = sh.getRange(hr, 1, 1, lastCol).getDisplayValues()[0];
  const c = nbdCols_(head, NBD_FMS_COLS);
  ['ts', 'code', 'party', 'city', 'exec', 'last'].forEach(function (k) {
    if (c[k] < 0) throw new Error('header "' + NBD_FMS_COLS[k][0] + '" not found in row ' + hr);
  });

  // filled rows = rows below the header with a Timestamp, Code or Party
  const n = Math.max(0, sh.getLastRow() - hr);
  const data = n ? sh.getRange(hr + 1, 1, n, lastCol).getValues() : [];
  const seen = {};
  let lastFilled = hr;
  const key = function (firm, code, party) {
    return c.firm >= 0 ? firm + '|' + String(code).trim() : String(code).trim() + '|' + String(party).trim().toUpperCase();
  };
  let firmsFilled = 0;
  data.forEach(function (r, i) {
    if (r[c.ts] === '' && r[c.code] === '' && r[c.party] === '') return;
    lastFilled = hr + 1 + i;
    let firm = c.firm >= 0 ? String(r[c.firm]).trim() : '';
    // a row added before the Firm Name column existed: work out its firm once and write it
    if (c.firm >= 0 && !firm && firmOf) {
      firm = firmOf(r[c.code], r[c.party]);
      if (firm) { sh.getRange(hr + 1 + i, c.firm + 1).setValue(firm); firmsFilled++; }
    }
    seen[key(firm, r[c.code], r[c.party])] = true;
  });

  return {
    hasFirmCol: c.firm >= 0,
    firmsFilled: firmsFilled,
    count: Object.keys(seen).length,
    nextRow: lastFilled + 1,
    has: function (firm, code, party) { return !!seen[key(firm, code, party)]; },
    remember: function (firm, code, party) { seen[key(firm, code, party)] = true; },
    append: function (items, now) {
      if (!items.length) return;
      const start = lastFilled + 1;
      if (start + items.length - 1 > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), start + items.length - 1 - sh.getMaxRows());
      // write one cell column at a time, so no formula column in between is touched
      const put = function (col, values, fmt) {
        const rg = sh.getRange(start, col + 1, values.length, 1);
        rg.setValues(values.map(function (v) { return [v]; }));
        if (fmt) rg.setNumberFormat(fmt);
      };
      put(c.ts, items.map(function () { return now; }), 'dd/MM/yyyy HH:mm:ss');
      put(c.code, items.map(function (x) { return x[1].code; }));
      put(c.party, items.map(function (x) { return x[1].party; }));
      put(c.city, items.map(function (x) { return x[1].city; }));
      put(c.exec, items.map(function (x) { return x[1].exec; }));
      put(c.last, items.map(function (x) { return x[1].last || ''; }), 'dd/MM/yyyy');
      if (c.firm >= 0) put(c.firm, items.map(function (x) { return x[0]; }));
      lastFilled += items.length;
    },
  };
}


/* ---------- helpers ---------- */

/** Whole tab as rows. Sheets API (fast, dates as serial numbers) or SpreadsheetApp. */
function nbdRead_(id, gid) {
  if (typeof Sheets !== 'undefined' && Sheets.Spreadsheets) {
    const meta = Sheets.Spreadsheets.get(id, { fields: 'sheets.properties(sheetId,title)' });
    const prop = (meta.sheets || []).map(function (s) { return s.properties; })
      .filter(function (pr) { return pr.sheetId === Number(gid); })[0];
    if (!prop) throw new Error('tab gid ' + gid + ' not found');
    const r = Sheets.Spreadsheets.Values.get(id, "'" + prop.title.replace(/'/g, "''") + "'",
      { valueRenderOption: 'UNFORMATTED_VALUE', dateTimeRenderOption: 'SERIAL_NUMBER' });
    return r.values || [];
  }
  const sh = SpreadsheetApp.openById(id).getSheets().filter(function (s) { return s.getSheetId() === Number(gid); })[0];
  if (!sh) throw new Error('tab gid ' + gid + ' not found');
  return sh.getDataRange().getValues();
}

/** Finds the header row (first 10 rows) that has every required column. */
function nbdHeader_(rows, cols, required, what) {
  for (let i = 0; i < Math.min(10, rows.length); i++) {
    const c = nbdCols_(rows[i], cols);
    if (required.every(function (k) { return c[k] >= 0; })) return { row: i, c: c };
  }
  throw new Error(what + ': header ' + required.map(function (k) { return '"' + cols[k][0] + '"'; }).join(', ') + ' not found');
}

function nbdCols_(head, cols) {
  const norm = function (s) { return String(s == null ? '' : s).toUpperCase().replace(/[^A-Z0-9]/g, ''); };
  const h = head.map(norm);
  const c = {};
  Object.keys(cols).forEach(function (k) {
    c[k] = -1;
    cols[k].some(function (a) { const i = h.indexOf(norm(a)); if (i >= 0) { c[k] = i; return true; } return false; });
  });
  return c;
}

function nbdDate_(v) {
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

function nbdMonthLabel_(k) {
  return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][k % 12] + '-' + String(Math.floor(k / 12)).slice(2);
}
