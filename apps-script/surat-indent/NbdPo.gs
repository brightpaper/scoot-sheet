/*************************************************
 * NBD OF CRR  ->  PO NUMBER  (Direct Delivery)
 *
 * YE FILE "SURAT INDENT" KE APPS SCRIPT ME JAYEGI (wahi project jisme
 * PoAssign aur softLock_ hain). NBD OF CRR me nahi.
 *
 * Number usi PO_COUNTER se, usi POASSIGN soft lock ke andar aata hai
 * jisse Indent ka apna PO banta hai. Counter +1 hota hai, isliye:
 *
 *     NBD ne 1467 liya   ->  Indent ka agla order 1468
 *     Indent ne 1468 liya -> NBD ka agla 1469
 *
 * KOI ENTRY BAHAR NAHI JAATI. Sirf NBD OF CRR ke "Unique Key" cell me
 * number likha jata hai, aur PO_COUNTER ka number aage badhta hai
 * (wahi counter jo PO ki line chalata hai).
 *
 * Rules:
 *   - Follow Up = Yes  aur  Type = Direct Delivery  ->  PO number
 *   - Firm Name se series: Bright Paper -> BRIGHT, SJAE -> SJAE
 *   - Ek row ka number sirf ek baar
 *   - Same Code + Firm Name ka number pehle ban chuka -> dobara nahi
 *   - Cutting / Godown ko ye file chhoti bhi nahi — wo Factory wali
 *     NbdAgr.gs ka kaam hai
 *
 * SETUP (ek baar):  nbdPoSetup  Run karo.
 *************************************************/

var NBDP_TAB      = 'FMS';
var NBDP_HEAD_ROW = 6;
/* NBD_ID PoAssign me hai */


function nbdpNorm_(s) {
  return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().toLowerCase();
}

function nbdpCols_(sh) {
  var h = sh.getRange(NBDP_HEAD_ROW, 1, 1, sh.getLastColumn()).getDisplayValues()[0];
  var at = function (name) {
    for (var i = 0; i < h.length; i++) if (nbdpNorm_(h[i]) === nbdpNorm_(name)) return i + 1;
    return 0;
  };
  var c = { key: at('Unique Key'), follow: at('Follow Up'), type: at('Type'),
            code: at('Code'), firm: at('Firm Name') };
  for (var k in c) if (!c[k]) return null;
  return c;
}

function nbdpNote_(sh, r, col, msg) {
  try { sh.getRange(r, col).setNote(msg); } catch (e) {}
}


/* ---------- TRIGGER (NBD OF CRR sheet par onEdit) ---------- */

function nbdPoOnEdit(e) {
  try {
    if (!e || !e.range) return;
    var sh = e.range.getSheet();
    if (sh.getName() !== NBDP_TAB) return;
    if (sh.getParent().getId() !== NBD_ID) return;
    if (e.range.getLastRow() <= NBDP_HEAD_ROW) return;

    var c = nbdpCols_(sh);
    if (!c) return;

    /* Unique Key ka cell khali kiya (galti wala number hataya) */
    if (e.range.getNumRows() === 1 && e.range.getNumColumns() === 1 && e.range.getColumn() === c.key) {
      var now = String(e.range.getDisplayValue() || '').trim();
      var old = String(e.oldValue == null ? '' : e.oldValue).trim();
      if (!now && /^\d+$/.test(old)) nbdpRelease_(sh, c, e.range.getRow(), Number(old));
      return;
    }

    var c1 = e.range.getColumn(), c2 = e.range.getLastColumn();
    var hit = function (col) { return col >= c1 && col <= c2; };
    if (!hit(c.follow) && !hit(c.type)) return;

    var start = Math.max(e.range.getRow(), NBDP_HEAD_ROW + 1);
    for (var r = start; r <= e.range.getLastRow(); r++) {
      try { nbdpRow_(sh, c, r); } catch (err) { console.error('NBD row ' + r + ': ' + err); }
    }
  } catch (err) {
    console.error('nbdPoOnEdit: ' + err);
  }
}

function nbdpRow_(sh, c, r) {
  var w   = Math.max(c.key, c.follow, c.type, c.code, c.firm);
  var row = sh.getRange(r, 1, 1, w).getDisplayValues()[0];

  if (nbdpNorm_(row[c.follow - 1]) !== 'yes') return;
  if (String(row[c.key - 1] || '').trim()) return;                  // pehle se bana hai
  if (nbdpNorm_(row[c.type - 1]).indexOf('direct') !== 0) return;   // sirf Direct Delivery

  var firmKey = poFirmKey_(row[c.firm - 1]);
  if (!firmKey) {
    nbdpNote_(sh, r, c.follow, 'Firm Name "' + row[c.firm - 1] + '" se PO series pata nahi chali (Bright Paper / SJAE).');
    return;
  }

  /* Same Code + Firm — party pehle hi customer ban chuki? */
  var code = nbdpNorm_(row[c.code - 1]), firm = nbdpNorm_(row[c.firm - 1]);
  var n = sh.getLastRow() - NBDP_HEAD_ROW;
  if (code && n > 0) {
    var v = sh.getRange(NBDP_HEAD_ROW + 1, 1, n, w).getDisplayValues();
    for (var i = 0; i < v.length; i++) {
      var rr = NBDP_HEAD_ROW + 1 + i;
      if (rr === r) continue;
      var k = String(v[i][c.key - 1] || '').trim();
      if (k && nbdpNorm_(v[i][c.code - 1]) === code && nbdpNorm_(v[i][c.firm - 1]) === firm) {
        nbdpNote_(sh, r, c.follow, 'Ye party pehle hi order de chuki hai (Unique Key ' + k
          + ', row ' + rr + '). Ab ye apna customer hai — dobara key nahi banegi.');
        return;
      }
    }
  }

  /* Wahi lock jo Indent ka PO assign leta hai. Busy ho to thoda ruko. */
  var got = false;
  for (var t = 0; t < 10 && !got; t++) {
    try { got = softLock_('POASSIGN', 60 * 1000); } catch (e) { got = true; }
    if (!got) Utilities.sleep(2000);
  }
  if (!got) {
    nbdpNote_(sh, r, c.follow, 'PO counter abhi busy tha — Follow Up ko No karke dobara Yes kar do.');
    return;
  }

  try {
    var keyCell = sh.getRange(r, c.key);
    if (String(keyCell.getDisplayValue() || '').trim()) return;      // beech me ban gaya

    var csh  = poCounterSheet_();
    var cell = csh.getRange(poCounterRow_(csh, firmKey), 2);
    var next = Number(cell.getValue() || 0) + 1;
    if (isNaN(next) || next < PO_START[firmKey] + 1) next = PO_START[firmKey] + 1;

    cell.setValue(next);                    // counter aage — Indent ab next+1 dega
    keyCell.setValue(next);
    try { sh.getRange(r, c.follow).setNote(null); } catch (e) {}

    SpreadsheetApp.flush();
    console.log('NBD row ' + r + ' (' + firmKey + ')  ->  PO ' + next);
  } finally {
    try { softUnlock_('POASSIGN'); } catch (e) {}
  }
}


/** Galti wala PO number wapas.
 *  Sirf tab jab wo counter ka AAKHRI number ho — yani uske baad kisi ne
 *  (Indent / New / NBD) koi PO nahi liya. Tab counter ek peeche aata hai
 *  aur agla PO phir wahi number lega.
 *  Beech ka number ho to gap rehta hai — peeche jaate to duplicate banta. */
function nbdpRelease_(sh, c, r, num) {
  var row = sh.getRange(r, 1, 1, Math.max(c.firm, c.follow)).getDisplayValues()[0];
  var firmKey = poFirmKey_(row[c.firm - 1]);
  if (!firmKey) return;

  var got = false;
  for (var t = 0; t < 10 && !got; t++) {
    try { got = softLock_('POASSIGN', 60 * 1000); } catch (e) { got = true; }
    if (!got) Utilities.sleep(2000);
  }
  if (!got) {
    nbdpNote_(sh, r, c.follow, 'PO ' + num + ' hata diya, par counter busy tha — number wapas nahi hua (gap rahega).');
    return;
  }

  try {
    var csh  = poCounterSheet_();
    var cell = csh.getRange(poCounterRow_(csh, firmKey), 2);
    var cur  = Number(cell.getValue() || 0);

    if (cur === num && num - 1 >= PO_START[firmKey]) {
      cell.setValue(num - 1);
      SpreadsheetApp.flush();
      nbdpNote_(sh, r, c.follow, 'PO ' + num + ' wapas ho gaya — agla PO (' + firmKey + ') phir ' + num + ' banega.');
      console.log('NBD row ' + r + ': PO ' + num + ' wapas, counter ' + firmKey + ' = ' + (num - 1));
    } else {
      nbdpNote_(sh, r, c.follow, 'PO ' + num + ' hata diya. Iske baad ' + firmKey + ' ke aur PO ban chuke hain (counter '
        + cur + '), isliye ye number wapas nahi aayega — gap rahega, duplicate nahi banega.');
    }
  } finally {
    try { softUnlock_('POASSIGN'); } catch (e) {}
  }
}


/** EK BAAR Run karo — NBD OF CRR sheet par trigger lagata hai */
function nbdPoSetup() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'nbdPoOnEdit') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('nbdPoOnEdit').forSpreadsheet(NBD_ID).onEdit().create();
  console.log('NBD PO trigger lag gaya. Counter abhi: \n' + (function () {
    var sh = poCounterSheet_();
    return 'BRIGHT ' + sh.getRange(poCounterRow_(sh, 'BRIGHT'), 2).getValue()
         + ',  SJAE ' + sh.getRange(poCounterRow_(sh, 'SJAE'), 2).getValue();
  })());
}