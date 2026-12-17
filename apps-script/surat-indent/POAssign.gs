/***** ============ CONFIG ============ *****/

var WHICH = 'INDENT';        // ye INDENT project hai   (NEW project me 'NEW' hi rehne dena)

/* Ye "floor" hai — counter kabhi ise neeche nahi jayega.
   ISE AB MAT BADALNA. Badalne se hi duplicate bana tha (1044).
   Number kahan pahucha ye "Counter dekho" se dekhna. */
var PO_START = { BRIGHT: 1465, SJAE: 61 };

/***** ---- niche kuch mat chhedo ---- *****/

var INDENT_ID = '1C2biBh0XLkH3o0PnYUWwgXT7cMBO1433-cLa0RL587A';
var NEW_ID    = '1rEcAJn874-9SHeT8HwpTIV_w-32YkF6XKHEr8x32eI8';
var MASTER_ID = INDENT_ID;
var COUNTER_SHEET = 'PO_COUNTER';
var MAX_ROW = 5000;

/* NBD OF CRR — Direct Delivery wale PO bhi isi line se lete hain.
   Yahan sirf PADHA jata hai (audit / sync / dhoondho), taaki
   "Counter sync" kabhi NBD ke number se neeche na jaye. */
var NBD_ID       = '18_gCW7ZhcKFoC_5T_A9eCJFrTAsRVD5fYhUY9KjqEu8';
var NBD_TAB      = 'FMS';
var NBD_HEAD_ROW = 6;

var PO_CFG = {
  INDENT: { SHEET:'FMS', FIRST_ROW:7, FIRM:'C', STATUS:'S',  SUPPLIER:'U',  QTY:'V',  PO:'W',  CONF_TS:'' },
  NEW:    { SHEET:'FMS', FIRST_ROW:7, FIRM:'C', STATUS:'AP', SUPPLIER:'AS', QTY:'AT', PO:'AU', CONF_TS:'' }
};

var CFG = PO_CFG[WHICH];

/***** ============ CONFIG KHATAM ============ *****/


/*************************************************
 * PO number dono spreadsheets ke liye EK hi line se aata hai.
 * Counter INDENT ki hidden PO_COUNTER sheet me hai.
 *
 * NBD OF CRR (Direct Delivery) bhi isi counter se number leta hai —
 * NbdPo.gs ke zariye, isi POASSIGN soft lock ke andar.
 *
 * Isliye ek sheet akeli dekhoge to beech me number chhoote dikhenge —
 * wo doosri me pade hote hain. "Gap / duplicate check" se confirm karo.
 * Gap se kuch nahi bigadta; DUPLICATE se bigadta hai.
 *
 * PO CELL KABHI DELETE MAT KARNA — row turant agla naya number le
 * leti hai. Kisi row ko khaas number dena ho to poSetRowPO use karo.
 *************************************************/


/* ---------- helpers ---------- */

function poCol_(letter) {
  var s = String(letter).toUpperCase(), n = 0;
  for (var i = 0; i < s.length; i++) n = n * 26 + (s.charCodeAt(i) - 64);
  return n;
}

function poLetter_(n) {
  var s = '';
  while (n > 0) { var r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = (n - 1 - r) / 26; }
  return s;
}

function poFirmKey_(raw) {
  var s = String(raw || '').toUpperCase().replace(/[^A-Z]/g, '');
  if (!s) return '';
  if (s.indexOf('BRIGHT') > -1) return 'BRIGHT';
  if (s.indexOf('JAYAMBE') > -1 || s.indexOf('SJAE') > -1) return 'SJAE';
  return '';
}

function poRowCount_(sh, cfg) {
  cfg = cfg || CFG;
  var end = Math.min(MAX_ROW, sh.getMaxRows());
  var n = end - cfg.FIRST_ROW + 1;
  return n > 0 ? n : 0;
}

/* NBD OF CRR ka config — column header ke NAAM se (Firm Name, Unique Key).
   Unique Key me Cutting/Godown ke AGRCO / AGSO bhi hote hain; wo number
   nahi hain, isliye audit/sync unhe apne aap chhod dete hain. */
function poNbdCfg_() {
  try {
    var sh = SpreadsheetApp.openById(NBD_ID).getSheetByName(NBD_TAB);
    if (!sh) return null;
    var h = sh.getRange(NBD_HEAD_ROW, 1, 1, sh.getLastColumn()).getDisplayValues()[0];
    var at = function (name) {
      for (var i = 0; i < h.length; i++) {
        if (String(h[i]).replace(/\s+/g, ' ').trim().toLowerCase() === name) return i + 1;
      }
      return 0;
    };
    var cFirm = at('firm name'), cKey = at('unique key');
    if (!cFirm || !cKey) return null;
    return { SHEET: NBD_TAB, FIRST_ROW: NBD_HEAD_ROW + 1, FIRM: poLetter_(cFirm), PO: poLetter_(cKey) };
  } catch (e) {
    console.log('NBD OF CRR padhi nahi gayi: ' + e);
    return null;
  }
}

/* Teeno jagah jahan PO number padte hain */
function poSources_() {
  var list = [
    { name: 'INDENT', id: INDENT_ID, cfg: PO_CFG.INDENT },
    { name: 'NEW',    id: NEW_ID,    cfg: PO_CFG.NEW }
  ];
  var nb = poNbdCfg_();
  if (nb) list.push({ name: 'NBD', id: NBD_ID, cfg: nb });
  return list;
}

function poCounterSheet_() {
  var ss = SpreadsheetApp.openById(MASTER_ID);
  var sh = ss.getSheetByName(COUNTER_SHEET);
  if (!sh) {
    sh = ss.insertSheet(COUNTER_SHEET);
    sh.getRange('A1:B1').setValues([['FIRM', 'LAST_PO']]).setFontWeight('bold');
    sh.getRange('A2:B3').setValues([
      ['BRIGHT', PO_START.BRIGHT],
      ['SJAE',   PO_START.SJAE]
    ]);
    sh.hideSheet();
  }
  return sh;
}

function poCounterRow_(sh, firmKey) {
  var v = sh.getRange(2, 1, Math.max(sh.getLastRow() - 1, 1), 1).getValues();
  for (var i = 0; i < v.length; i++) {
    if (String(v[i][0]).trim().toUpperCase() === firmKey) return i + 2;
  }
  var r = sh.getLastRow() + 1;
  sh.getRange(r, 1, 1, 2).setValues([[firmKey, PO_START[firmKey] || 0]]);
  return r;
}


/* ---------- ASLI KAAM ---------- */

function poAssignAll() {
  var sh = SpreadsheetApp.getActive().getSheetByName(CFG.SHEET);
  if (!sh) return 0;

  var n = poRowCount_(sh);
  if (!n) return 0;

  var po     = sh.getRange(CFG.FIRST_ROW, poCol_(CFG.PO),       n, 1).getValues();
  var status = sh.getRange(CFG.FIRST_ROW, poCol_(CFG.STATUS),   n, 1).getValues();
  var sup    = sh.getRange(CFG.FIRST_ROW, poCol_(CFG.SUPPLIER), n, 1).getValues();
  var qty    = sh.getRange(CFG.FIRST_ROW, poCol_(CFG.QTY),      n, 1).getValues();
  var firm   = sh.getRange(CFG.FIRST_ROW, poCol_(CFG.FIRM),     n, 1).getValues();

  var todo = [];
  for (var i = 0; i < n; i++) {
    if (po[i][0] !== '' && po[i][0] !== null) continue;
    if (String(status[i][0]).trim().toUpperCase() !== 'YES') continue;
    if (!String(sup[i][0]).trim() || !String(qty[i][0]).trim()) continue;
    var k = poFirmKey_(firm[i][0]);
    if (!k) continue;
    todo.push({ row: CFG.FIRST_ROW + i, key: k });
  }

  if (!todo.length) { console.log('assigned: 0'); return 0; }

  var haveLock = false;
  try { haveLock = softLock_('POASSIGN', 5 * 60 * 1000); }
  catch (e) { haveLock = true; }

  if (!haveLock) { console.log('pichhla PO assign abhi chal raha hai — chhod diya'); return 0; }

  var done = 0, cNum = {};
  try {
    var csh  = poCounterSheet_();
    var cRow = {};

    ['BRIGHT', 'SJAE'].forEach(function (k) {
      cRow[k] = poCounterRow_(csh, k);
      var v = Number(csh.getRange(cRow[k], 2).getValue() || 0);
      if (isNaN(v) || v < PO_START[k]) v = PO_START[k];
      cNum[k] = v;
    });

    var now = new Date();
    for (var j = 0; j < todo.length; j++) {
      var key = todo[j].key;
      cNum[key] = cNum[key] + 1;
      sh.getRange(todo[j].row, poCol_(CFG.PO)).setValue(cNum[key]);
      if (CFG.CONF_TS) sh.getRange(todo[j].row, poCol_(CFG.CONF_TS)).setValue(now);
      done++;
    }

    ['BRIGHT', 'SJAE'].forEach(function (k) {
      csh.getRange(cRow[k], 2).setValue(cNum[k]);
    });

    SpreadsheetApp.flush();

  } finally {
    try { softUnlock_('POASSIGN'); } catch (e) {}
  }

  console.log('assigned: ' + done
    + '   |   BRIGHT last: ' + cNum.BRIGHT + ', SJAE last: ' + cNum.SJAE);
  return done;
}


function poAssignRow_(sh, row) {
  var po = sh.getRange(row, poCol_(CFG.PO)).getValue();
  if (po !== '' && po !== null) return false;

  if (String(sh.getRange(row, poCol_(CFG.STATUS)).getValue()).trim().toUpperCase() !== 'YES') return false;

  var sup = String(sh.getRange(row, poCol_(CFG.SUPPLIER)).getValue()).trim();
  var qty = String(sh.getRange(row, poCol_(CFG.QTY)).getValue()).trim();
  if (!sup || !qty) return false;

  var firmKey = poFirmKey_(sh.getRange(row, poCol_(CFG.FIRM)).getValue());
  if (!firmKey) return false;

  var haveLock = false;
  try { haveLock = softLock_('POASSIGN', 60 * 1000); } catch (e) { haveLock = true; }
  if (!haveLock) return false;

  try {
    var csh  = poCounterSheet_();
    var cell = csh.getRange(poCounterRow_(csh, firmKey), 2);
    var next = Number(cell.getValue() || 0) + 1;
    if (next < PO_START[firmKey] + 1) next = PO_START[firmKey] + 1;
    cell.setValue(next);

    sh.getRange(row, poCol_(CFG.PO)).setValue(next);
    if (CFG.CONF_TS) sh.getRange(row, poCol_(CFG.CONF_TS)).setValue(new Date());

    SpreadsheetApp.flush();

  } finally {
    try { softUnlock_('POASSIGN'); } catch (e) {}
  }

  return true;
}

function poOnEdit(e) {
  if (!e || !e.range) return;
  var sh = e.range.getSheet();
  if (sh.getName() !== CFG.SHEET) return;
  /* NBD OF CRR ka edit is project me bhi aa sakta hai (NbdPo.gs ka
     trigger) — wo poOnEdit ka kaam nahi */
  if (sh.getParent().getId() === NBD_ID) return;

  var watch = [poCol_(CFG.STATUS), poCol_(CFG.SUPPLIER), poCol_(CFG.QTY), poCol_(CFG.FIRM)];
  if (watch.indexOf(e.range.getColumn()) === -1) return;

  var r1 = e.range.getRow(), r2 = r1 + e.range.getNumRows() - 1;
  for (var r = Math.max(r1, CFG.FIRST_ROW); r <= r2; r++) {
    try { poAssignRow_(sh, r); } catch (err) { console.error('row ' + r + ': ' + err); }
  }
}


/* ---------- AUDIT ---------- */

function poAudit() {
  var srcs = poSources_();
  var seen = {};

  srcs.forEach(function (s) {
    var sh;
    try { sh = SpreadsheetApp.openById(s.id).getSheetByName(s.cfg.SHEET); } catch (e) { return; }
    if (!sh) return;

    var n = poRowCount_(sh, s.cfg);
    if (!n) return;

    var po   = sh.getRange(s.cfg.FIRST_ROW, poCol_(s.cfg.PO),   n, 1).getValues();
    var firm = sh.getRange(s.cfg.FIRST_ROW, poCol_(s.cfg.FIRM), n, 1).getValues();

    for (var i = 0; i < n; i++) {
      var num = Number(po[i][0]);
      if (!num || isNaN(num)) continue;
      var k = poFirmKey_(firm[i][0]) || 'FIRM-BLANK';
      if (!seen[k]) seen[k] = {};
      if (!seen[k][num]) seen[k][num] = [];
      seen[k][num].push(s.name + ' row ' + (s.cfg.FIRST_ROW + i));
    }
  });

  var out = [];
  Object.keys(seen).forEach(function (k) {
    var nums = Object.keys(seen[k]).map(Number).sort(function (a, b) { return a - b; });
    if (!nums.length) return;

    var lo = nums[0], hi = nums[nums.length - 1];
    var gaps = [], dups = [];
    for (var v = lo; v <= hi; v++) if (!seen[k][v]) gaps.push(v);
    nums.forEach(function (v) {
      if (seen[k][v].length > 1) dups.push('  ' + v + '  ->  ' + seen[k][v].join('   +   '));
    });

    out.push(k + ':  ' + lo + ' se ' + hi + '   (' + nums.length + ' number)' +
      '\n  GAP (theek hai) : ' + (gaps.length ? gaps.join(', ') : 'koi nahi') +
      '\n  DUPLICATE       : ' + (dups.length ? '<<< FIX KARO >>>\n' + dups.join('\n') : 'koi nahi'));
  });

  var msg = out.join('\n\n') || 'koi PO number mila hi nahi';
  console.log(msg);
  return msg;
}

function poFindPO() {
  var ui = SpreadsheetApp.getUi();
  var res = ui.prompt('PO number daalo (jaise 1044)');
  if (res.getSelectedButton() !== ui.Button.OK) return;
  var want = Number(String(res.getResponseText()).trim());
  if (!want) return;

  var srcs = poSources_();
  var hits = [];

  srcs.forEach(function (s) {
    var sh;
    try { sh = SpreadsheetApp.openById(s.id).getSheetByName(s.cfg.SHEET); } catch (e) { return; }
    if (!sh) return;
    var n = poRowCount_(sh, s.cfg);
    if (!n) return;
    var po = sh.getRange(s.cfg.FIRST_ROW, poCol_(s.cfg.PO), n, 1).getValues();
    for (var i = 0; i < n; i++) {
      if (Number(po[i][0]) === want) hits.push(s.name + '  ->  row ' + (s.cfg.FIRST_ROW + i));
    }
  });

  ui.alert(hits.length
    ? 'PO ' + want + ' yahan hai:\n\n' + hits.join('\n')
    : 'PO ' + want + ' kisi sheet me nahi mila.');
}


/* ---------- setup / maintenance ---------- */

// Counter ko TEENO jagah (INDENT, NEW, NBD) ke sabse bade number par le jata hai — SAFE
function poSyncCounters() {
  var srcs = poSources_();
  var max = { BRIGHT: PO_START.BRIGHT, SJAE: PO_START.SJAE };

  srcs.forEach(function (s) {
    var sh;
    try { sh = SpreadsheetApp.openById(s.id).getSheetByName(s.cfg.SHEET); } catch (e) { return; }
    if (!sh) return;
    var n = poRowCount_(sh, s.cfg);
    if (!n) return;
    var po   = sh.getRange(s.cfg.FIRST_ROW, poCol_(s.cfg.PO),   n, 1).getValues();
    var firm = sh.getRange(s.cfg.FIRST_ROW, poCol_(s.cfg.FIRM), n, 1).getValues();
    for (var i = 0; i < n; i++) {
      var num = Number(po[i][0]);
      if (!num || isNaN(num)) continue;
      var k = poFirmKey_(firm[i][0]);
      if (k && num > max[k]) max[k] = num;
    }
  });

  var csh = poCounterSheet_();
  csh.getRange(poCounterRow_(csh, 'BRIGHT'), 2).setValue(max.BRIGHT);
  csh.getRange(poCounterRow_(csh, 'SJAE'),   2).setValue(max.SJAE);
  SpreadsheetApp.flush();

  var msg = 'Counter sync ho gaya.\n\nBRIGHT next: ' + (max.BRIGHT + 1) +
            '\nSJAE   next: ' + (max.SJAE + 1);
  console.log(msg);
  return msg;
}


/*************************************************
 * KISI ROW KO KHUD SE PO NUMBER DENA
 *
 * Neeche SET_ROW aur SET_PO bharo, phir editor me dropdown se
 * poSetRowPO select karke Run karo.
 *
 *  1. Check karta hai ki ye number kisi AUR row me to nahi
 *     (teeno sheets me). Mila to ruk jata hai — duplicate nahi banega.
 *  2. Row me number likhta hai.
 *  3. Counter ko teeno sheets ke sabse bade number par le jata hai,
 *     taaki agla order uske turant baad ka number le.
 *
 * Dobara chal gaya to bhi kuch nahi bigadta.
 *************************************************/
var SET_ROW = 1426;   // INDENT FMS ki row number
var SET_PO  = 1088;   // is row ko ye PO chahiye

// ye number kis-kis row me hai (ek row ko chhod kar)
function poWhereIs_(num, firmKey, skipName, skipRow) {
  var srcs = poSources_();
  var hits = [];
  srcs.forEach(function (s) {
    var sh;
    try { sh = SpreadsheetApp.openById(s.id).getSheetByName(s.cfg.SHEET); } catch (e) { return; }
    if (!sh) return;
    var n = poRowCount_(sh, s.cfg);
    if (!n) return;
    var po   = sh.getRange(s.cfg.FIRST_ROW, poCol_(s.cfg.PO),   n, 1).getValues();
    var firm = sh.getRange(s.cfg.FIRST_ROW, poCol_(s.cfg.FIRM), n, 1).getValues();
    for (var i = 0; i < n; i++) {
      var row = s.cfg.FIRST_ROW + i;
      if (s.name === skipName && row === skipRow) continue;
      if (Number(po[i][0]) !== num) continue;
      if (poFirmKey_(firm[i][0]) !== firmKey) continue;
      hits.push(s.name + ' row ' + row);
    }
  });
  return hits;
}

function poSetRowPO() {
  var sh = SpreadsheetApp.getActive().getSheetByName(CFG.SHEET);
  if (!sh) { console.log('STOP: ' + CFG.SHEET + ' sheet nahi mili.'); return; }

  var firmKey = poFirmKey_(sh.getRange(SET_ROW, poCol_(CFG.FIRM)).getValue());
  if (!firmKey) {
    console.log('STOP: row ' + SET_ROW + ' me Firm BRIGHT ya SJAE nahi hai.');
    return;
  }

  var clash = poWhereIs_(SET_PO, firmKey, WHICH, SET_ROW);
  if (clash.length) {
    console.log('STOP: PO ' + SET_PO + ' pehle se yahan hai: ' + clash.join(', ') +
                '\nDuplicate ban jata, isliye kuch nahi badla.');
    return;
  }

  var cell = sh.getRange(SET_ROW, poCol_(CFG.PO));
  var old  = cell.getValue();

  var haveLock = false;
  try { haveLock = softLock_('POASSIGN', 2 * 60 * 1000); } catch (e) { haveLock = true; }
  if (!haveLock) { console.log('PO assign abhi chal raha hai — 1 minute baad dobara Run karo.'); return; }

  var msg = '';
  try {
    cell.setValue(SET_PO);
    SpreadsheetApp.flush();
    msg = poSyncCounters();
  } finally {
    try { softUnlock_('POASSIGN'); } catch (e) {}
  }

  console.log('Row ' + SET_ROW + ' (' + firmKey + '):  ' +
              (old === '' ? '(khali)' : old) + '  ->  ' + SET_PO);
  console.log(msg);
}


function poShowCounters() {
  var sh = poCounterSheet_();
  var b = sh.getRange(poCounterRow_(sh, 'BRIGHT'), 2).getValue();
  var s = sh.getRange(poCounterRow_(sh, 'SJAE'),   2).getValue();
  var msg = 'BRIGHT last: ' + b + ' (agla ' + (Math.max(Number(b), PO_START.BRIGHT) + 1) + ')\n' +
            'SJAE   last: ' + s + ' (agla ' + (Math.max(Number(s), PO_START.SJAE) + 1) + ')';
  console.log(msg);
  SpreadsheetApp.getUi().alert(msg);
}

function poWhyNot() {
  var ui = SpreadsheetApp.getUi();
  var res = ui.prompt('Row number daalo (comma se alag, jaise: 1398,1399)');
  if (res.getSelectedButton() !== ui.Button.OK) return;

  var sh = SpreadsheetApp.getActive().getSheetByName(CFG.SHEET);
  var out = [];
  String(res.getResponseText()).split(',').forEach(function (x) {
    var r = parseInt(String(x).trim(), 10);
    if (!r) return;
    var firm   = sh.getRange(r, poCol_(CFG.FIRM)).getValue();
    var status = sh.getRange(r, poCol_(CFG.STATUS)).getValue();
    var sup    = sh.getRange(r, poCol_(CFG.SUPPLIER)).getValue();
    var qty    = sh.getRange(r, poCol_(CFG.QTY)).getValue();
    var po     = sh.getRange(r, poCol_(CFG.PO)).getValue();

    var why = [];
    if (po !== '' && po !== null) why.push('PO pehle se hai: ' + po);
    if (String(status).trim().toUpperCase() !== 'YES') why.push('STATUS YES nahi [' + status + ']');
    if (!String(sup).trim()) why.push('SUPPLIER khali');
    if (!String(qty).trim()) why.push('QTY khali');
    if (!poFirmKey_(firm)) why.push('FIRM match nahi [' + firm + ']');

    out.push('ROW ' + r + ' -> ' + (why.length ? why.join(' | ') : 'SAB OK, number milna chahiye'));
  });
  ui.alert(out.join('\n\n'));
}

function poShowHeaders() {
  var sh = SpreadsheetApp.getActive().getSheetByName(CFG.SHEET);
  var lastCol = Math.min(60, sh.getMaxColumns());
  var hdr = sh.getRange(CFG.FIRST_ROW - 1, 1, 1, lastCol).getValues()[0];
  var out = [];
  for (var i = 0; i < hdr.length; i++) {
    if (String(hdr[i]).trim()) {
      out.push(sh.getRange(1, i + 1).getA1Notation().replace(/\d/g, '') + ' = ' + hdr[i]);
    }
  }
  console.log(out.join('\n'));
}


/* ---------- menu + install ---------- */

function poOnOpen() {
  SpreadsheetApp.getUi().createMenu('PO No')
    .addItem('Missing PO bharo',      'poAssignAllUI')
    .addItem('Counter dekho',         'poShowCounters')
    .addSeparator()
    .addItem('Gap / duplicate check', 'poAuditUI')
    .addItem('PO number dhoondho',    'poFindPO')
    .addItem('Row kyun nahi chali?',  'poWhyNot')
    .addSeparator()
    .addItem('Counter sync karo',     'poSyncCountersUI')
    .addToUi();
}

function poAssignAllUI() {
  SpreadsheetApp.getUi().alert(poAssignAll() + ' row ko PO number mila.');
}

function poAuditUI() {
  SpreadsheetApp.getUi().alert(poAudit());
}

function poSyncCountersUI() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.alert('Counter ko teeno sheets (Indent, New, NBD) ke sabse bade number par le jayein?',
                   ui.ButtonSet.YES_NO);
  if (r === ui.Button.YES) ui.alert(poSyncCounters());
}

function poInstallTriggers() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction().indexOf('po') === 0) ScriptApp.deleteTrigger(t);
  });
  var ss = SpreadsheetApp.getActive();
  ScriptApp.newTrigger('poOnEdit').forSpreadsheet(ss).onEdit().create();
  ScriptApp.newTrigger('poOnOpen').forSpreadsheet(ss).onOpen().create();
  ScriptApp.newTrigger('poAssignAll').timeBased().everyMinutes(5).create();
  console.log('triggers ready — sheet reload karo');
}