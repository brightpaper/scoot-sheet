/*************************************************
 * FMS — FORMULA APNE AAP NEECHE
 *
 * DIKKAT
 * ------------------------------------------------
 * FMS ke kai column me ROW-WISE formula hai:
 *
 *   =IF(ISBLANK(O1422),"",IFNA(VLOOKUP(B1422&$P$1, ... )))
 *
 * Isme row number bandha hua hai, isliye apne aap neeche nahi
 * jata. Nayi enquiry aaye to us row me khali reh jata hai.
 *
 *
 * HAL
 * ------------------------------------------------
 * Aakhri formula wali row ka formula padh kar neeche utaar deta
 * hai — bilkul waise jaise tum cell ka corner pakad kar kheenchte
 * ho. Row number Google khud badal deta hai.
 *
 * KOI FORMULA IS FILE ME LIKHA HI NAHI HAI — sab sheet se hi
 * uthaya jata hai. Har column ka apna.
 *
 *
 * AAGE KI ROWS BHI TAIYAR  <-- ye naya hai
 * ------------------------------------------------
 * Pehle sirf jitni rows me data tha, utni tak bharta tha. Isliye
 * nayi entry aane par us row me formula nahi hota tha, aur dobara
 * chalana padta tha.
 *
 * Ab FF_AHEAD (neeche config me) ke hisaab se data ke AAGE ki
 * rows bhi bhar deta hai. 50 rakha hai — agli 50 entry ke liye
 * formula pehle se taiyar rahega. Koi trigger nahi, koi intezaar
 * nahi.
 *
 * 50 khali rows se koi bojh nahi padta. Bojh tab banta hai jab
 * hazaaron ban jaayein — wahi 7000 wali dikkat thi.
 *
 *
 * ARRAYFORMULA WALE COLUMN — CHHOD DIYE JAATE HAIN
 * ------------------------------------------------
 * ARRAYFORMULA me formula SIRF EK CELL me hota hai, neeche sirf
 * uska nateeja girta hai. Bina suraksha ke script uski DOOSRI
 * COPY utaar deta aur #REF! se poori column ud jaati.
 *
 * Do taale:
 *   1. Formula me ARRAYFORMULA shabd mile  ->  chhod do
 *   2. Poori column me formula 1-2 rows me hi mile  ->  chhod do
 *
 * Row-wise formula 1400 rows me hota hai, arrayformula ek me.
 * Isi ginti se pehchan ho jaati hai.
 *
 *
 * AUR BHI
 *   - Jis cell me PEHLE SE kuch hai, use KABHI nahi chhuta.
 *   - SIRF 'FMS' tab. Baaki tab ko haath bhi nahi lagata.
 *
 * Saare naam 'ff' se shuru hain — kisi file se nahi takrayega.
 *************************************************/


/***** ============ CONFIG ============ *****/

var FF_SHEET     = 'FMS';
var FF_FIRST_ROW = 7;        // data row 7 se (header row 6)

/* Is column me kuch ho tabhi row "asli data" maani jaati hai */
var FF_KEY_COL = 'B';        // Enquiry No

/* Data ke AAGE kitni khali rows me formula pehle se bhar dein.
 * 50 = agli 50 entry taiyar. 0 = sirf jahan data hai wahan tak.
 * 200 se zyada mat rakhiye — bekaar ka bojh banta hai. */
var FF_AHEAD = 50;

/* Jin column me formula neeche utarna hai — I se W tak.
 * Jisme formula nahi, ya ARRAYFORMULA hai, script khud chhod dega. */
var FF_COLS = ['I', 'J', 'K', 'L', 'M', 'N', 'O', 'P',
               'Q', 'R', 'S', 'T', 'U', 'V', 'W'];

/* Itne se kam rows me formula mile to ARRAYFORMULA maan kar chhod do */
var FF_MIN_FORMULAS = 3;

var FF_MAX_ROW = 20000;

/***** ============ CONFIG KHATAM ============ *****/


/* ---------- helpers ---------- */

function ffCol_(letter) {
  var s = String(letter).trim().toUpperCase(), n = 0;
  for (var i = 0; i < s.length; i++) n = n * 26 + (s.charCodeAt(i) - 64);
  return n;
}

function ffPad_(s, n) {
  s = String(s);
  while (s.length < n) s += ' ';
  return s;
}

function ffSheet_() {
  var sh = SpreadsheetApp.getActive().getSheetByName(FF_SHEET);
  if (!sh) throw new Error("'" + FF_SHEET + "' tab nahi mila.");
  return sh;
}

/** ASLI aakhri bhari row — key column ke hisaab se */
function ffLastData_(sh) {
  var end = Math.min(FF_MAX_ROW, sh.getMaxRows());
  var n   = end - FF_FIRST_ROW + 1;
  if (n < 1) return FF_FIRST_ROW - 1;

  var v = sh.getRange(FF_FIRST_ROW, ffCol_(FF_KEY_COL), n, 1).getDisplayValues();
  for (var i = v.length - 1; i >= 0; i--) {
    if (String(v[i][0]).trim() !== '') return FF_FIRST_ROW + i;
  }
  return FF_FIRST_ROW - 1;
}

/** Kahan tak bharna hai — data + FF_AHEAD, par sheet se bahar nahi */
function ffTarget_(sh, lastData) {
  var want = lastData + Math.max(0, FF_AHEAD);
  var have = sh.getMaxRows();

  if (want > have) {
    sh.insertRowsAfter(have, Math.min(want - have, 500));   // jagah bana do
    have = sh.getMaxRows();
  }
  return Math.min(want, have, FF_MAX_ROW);
}

/** Ek column ki jaanch — kis tarah ka formula hai, kya karna hai.
 *  ffFill aur ffCheck dono isi ko bulate hain, isliye dono ka
 *  jawab hamesha ek jaisa rehta hai. */
function ffScanCol_(sh, L, upto) {
  var col = ffCol_(L);
  if (col > sh.getMaxColumns()) return { skip: true, why: 'column sheet me hai hi nahi' };

  var n = upto - FF_FIRST_ROW + 1;
  if (n < 1) return { skip: true, why: 'koi row nahi' };

  var f = sh.getRange(FF_FIRST_ROW, col, n, 1).getFormulas();
  var v = sh.getRange(FF_FIRST_ROW, col, n, 1).getDisplayValues();

  var count = 0, tpl = -1, filledTo = -1;
  for (var i = 0; i < n; i++) {
    if (String(f[i][0]).trim() !== '') { count++; tpl = i; }
  }
  for (var j = n - 1; j >= 0; j--) {
    if (String(f[j][0]).trim() !== '' || String(v[j][0]).trim() !== '') { filledTo = j; break; }
  }

  if (tpl === -1) return { skip: true, why: 'koi formula nahi' };

  /* ---- TAALA 1: ARRAYFORMULA shabd ---- */
  if (/ARRAYFORMULA/i.test(String(f[tpl][0]))) {
    return { skip: true, why: 'ARRAYFORMULA — apne aap phailta hai' };
  }

  /* ---- TAALA 2: bahut kam formula = arrayformula ka namoona ---- */
  if (count < FF_MIN_FORMULAS) {
    return { skip: true, why: 'sirf ' + count + ' formula — shayad ARRAYFORMULA' };
  }

  return {
    skip    : false,
    col     : col,
    f       : f,
    v       : v,
    count   : count,
    tplRow  : FF_FIRST_ROW + tpl,
    tplIdx  : tpl,
    filledTo: FF_FIRST_ROW + filledTo
  };
}


/*************************************************
 * ASLI KAAM
 *************************************************/
function ffFill() {
  var sh   = ffSheet_();
  var last = ffLastData_(sh);
  if (last < FF_FIRST_ROW) { console.log('FMS me koi data row nahi.'); return 0; }

  var upto = ffTarget_(sh, last);
  var n    = upto - FF_FIRST_ROW + 1;

  var bhare = [], chhode = [], total = 0;

  FF_COLS.forEach(function (L) {
    var s = ffScanCol_(sh, L, upto);
    if (s.skip) { chhode.push('  ' + ffPad_(L, 4) + s.why); return; }
    if (s.tplIdx === n - 1) { chhode.push('  ' + ffPad_(L, 4) + 'pehle se aakhir tak bhara'); return; }

    var tplRange = sh.getRange(s.tplRow, s.col);

    /* Namoone ke neeche khali cell ke tukde. Jisme pehle se kuch
       hai — formula ho ya haath ka — use chhuna nahi hai. */
    var filled = 0, runAt = -1;

    function flushRun(endAt) {
      if (runAt === -1) return;
      var len = endAt - runAt + 1;
      tplRange.copyTo(sh.getRange(FF_FIRST_ROW + runAt, s.col, len, 1),
                      SpreadsheetApp.CopyPasteType.PASTE_NORMAL, false);
      filled += len;
      runAt = -1;
    }

    for (var j = s.tplIdx + 1; j < n; j++) {
      var khali = String(s.f[j][0]).trim() === '' && String(s.v[j][0]).trim() === '';
      if (khali) { if (runAt === -1) runAt = j; }
      else       { flushRun(j - 1); }
    }
    flushRun(n - 1);

    if (filled) {
      total += filled;
      bhare.push('  ' + ffPad_(L, 4) + 'namoona row ' + ffPad_(s.tplRow, 8) + '->  ' + filled + ' rows');
    } else {
      chhode.push('  ' + ffPad_(L, 4) + 'kuch bharna nahi tha');
    }
  });

  var msg = 'FMS FORMULA BHARE\n\n'
          + (bhare.length ? bhare.join('\n') : '  (kisi column me kuch bharna nahi tha)')
          + '\n\nChhode gaye:\n' + (chhode.length ? chhode.join('\n') : '  koi nahi')
          + '\n\n  Asli data aakhri row : ' + last
          + '\n  Formula bhara yahan tak : ' + upto + '   (data + ' + FF_AHEAD + ' aage)'
          + '\n  Kul bhari : ' + total + ' cell';

  console.log(msg);
  return total;
}


/*************************************************
 * JAANCH — kuch likhta nahi, sirf batata hai
 *************************************************/
function ffCheck() {
  var sh   = ffSheet_();
  var last = ffLastData_(sh);
  var upto = Math.min(last + Math.max(0, FF_AHEAD), sh.getMaxRows(), FF_MAX_ROW);

  var rows = [], skips = [];

  FF_COLS.forEach(function (L) {
    var s = ffScanCol_(sh, L, upto);
    if (s.skip) { skips.push('  ' + ffPad_(L, 4) + s.why); return; }

    var baaki = upto - s.tplRow;
    rows.push('  ' + ffPad_(L, 6)
            + ffPad_(s.count, 10)
            + ffPad_(s.tplRow, 14)
            + ffPad_(s.filledTo, 12)
            + (baaki > 0 ? baaki + ' rows bharni hain' : 'poora bhara hai'));
  });

  var out = ['FMS KI HALAT', '',
    '  Google ke hisaab se aakhri row : ' + sh.getLastRow(),
    '  Asli data aakhri row           : ' + last,
    '  Formula yahan tak hona chahiye : ' + upto + '   (data + ' + FF_AHEAD + ' aage)',
    '',
    'ROW-WISE COLUMN (inhi me formula utarega):', '',
    '  COL   FORMULA   NAMOONA ROW   BHARA TAK   BAAKI', ''];

  out = out.concat(rows.length ? rows : ['  (koi nahi)']);

  out.push('');
  out.push('CHHODE GAYE COLUMN (inhe haath nahi lagega):');
  out.push('');
  out = out.concat(skips.length ? skips : ['  koi nahi']);

  out.push('');
  out.push('  FORMULA = kitni rows me formula hai. 1000+ ho to row-wise,');
  out.push('            1-2 ho to ARRAYFORMULA — wo chhod diya jata hai.');
  out.push('');
  out.push('  "bharni hain" dikhe to menu se "Formula bharo" daba dijiye.');

  var msg = out.join('\n');
  console.log(msg);
  try { SpreadsheetApp.getUi().alert(msg); } catch (e) {}
}


/** Kisi ek row ka har column ka formula dikhata hai */
function ffShowRow() {
  var ui  = SpreadsheetApp.getUi();
  var res = ui.prompt('Row number daalo (jaise 1421)');
  if (res.getSelectedButton() !== ui.Button.OK) return;

  var r = parseInt(String(res.getResponseText()).trim(), 10);
  if (!r) return;

  var sh = ffSheet_();
  var out = ['ROW ' + r, ''];

  FF_COLS.forEach(function (L) {
    var col = ffCol_(L);
    if (col > sh.getMaxColumns()) return;
    var f = sh.getRange(r, col).getFormula();
    var v = sh.getRange(r, col).getDisplayValue();
    out.push('  ' + L + '  ' + (String(f).trim()
      ? f
      : (String(v).trim() ? '(value) ' + v : '(khali)')));
  });

  console.log(out.join('\n'));
  ui.alert(out.join('\n\n'));
}


/*************************************************
 * MENU + TRIGGER
 *
 * ffInstallMenu — sirf menu ka trigger. Background me kabhi
 * nahi chalta, isliye form ko kabhi slow nahi karega.
 *
 * ffInstallAuto — iske alawa har 15 minute wala bhi lagata hai.
 * Sirf tab lagaiye jab FF_AHEAD khatam hone lage aur haath se
 * chalana bhool jaate ho.
 *************************************************/
function ffOnOpen() {
  SpreadsheetApp.getUi().createMenu('FMS Formula')
    .addItem('Formula bharo',           'ffFillUI')
    .addItem('Halat dekho',             'ffCheck')
    .addItem('Ek row ka formula dekho', 'ffShowRow')
    .addToUi();
}

function ffFillUI() {
  var n = ffFill();
  SpreadsheetApp.getUi().alert(n + ' cell me formula bhara.\n\n'
    + 'Poori report Execution log me hai.');
}

/** Sirf menu — koi background trigger nahi (SAFE) */
function ffInstallMenu() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction().indexOf('ff') === 0) ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('ffOnOpen').forSpreadsheet(SpreadsheetApp.getActive()).onOpen().create();
  console.log('Menu ka trigger lag gaya. Koi background trigger nahi.\n'
    + 'Sheet reload karo, "FMS Formula" menu aayega.');
}

/** Menu + har 15 minute apne aap */
function ffInstallAuto() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction().indexOf('ff') === 0) ScriptApp.deleteTrigger(t);
  });
  var ss = SpreadsheetApp.getActive();
  ScriptApp.newTrigger('ffOnOpen').forSpreadsheet(ss).onOpen().create();
  ScriptApp.newTrigger('ffFill').timeBased().everyMinutes(15).create();
  console.log('Menu + har 15 minute wala trigger lag gaya.');
}

/** Saare ff trigger hata do */
function ffRemoveTriggers() {
  var n = 0;
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction().indexOf('ff') === 0) { ScriptApp.deleteTrigger(t); n++; }
  });
  console.log(n + ' ff trigger hata diye.');
}