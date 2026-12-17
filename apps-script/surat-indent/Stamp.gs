/*************************************************
 * PO FMS — TIMESTAMP APNE AAP
 *
 * Ye file BRIGHT PAPER PO FMS wali SHEET ke apne
 * Apps Script me daalni hai (Extensions > Apps Script),
 * us project me nahi jahan PushPO.gs hai.
 *
 * Kaam: jaise hi PO No. bhara jaye, column A me us waqt
 * ka timestamp jam jaye — aur hamesha wahi rahe.
 *
 * NOW() se ye nahi ho sakta. NOW() volatile hai — sheet
 * jab bhi dobara ginti karti hai, saare rows ka waqt
 * aaj ka ho jata hai aur purana record mit jaata hai.
 *************************************************/

var TS_SHEETS    = ['FMS'];   // jin tab me timestamp chahiye
var TS_HEADER_ROW = 6;        // header kis row me hai
var TS_STAMP_COL  = 1;        // A — timestamp yahan
var TS_WATCH_COL  = 2;        // B — PO No. bharte hi stamp lagega
var TS_FORMAT     = 'dd/MM/yyyy HH:mm:ss';


/*************************************************
 * Simple trigger — apne aap chalta hai, kuch lagana nahi
 *************************************************/
function onEdit(e) {
  try {
    if (!e || !e.range) return;

    var sh = e.range.getSheet();
    if (TS_SHEETS.indexOf(sh.getName()) === -1) return;

    var top  = e.range.getRow();
    var rows = e.range.getNumRows();
    var c1   = e.range.getColumn();
    var c2   = c1 + e.range.getNumColumns() - 1;

    /* jo badla usme PO No. wala column hai ya nahi */
    if (TS_WATCH_COL < c1 || TS_WATCH_COL > c2) return;

    /* Sab kuch ek hi baar padha aur ek hi baar likha jata hai.
       Row-by-row karne se 999 rows paste karne par ~3000 call hoti
       thi aur simple trigger 30 second ki hadd paar kar jata tha. */
    var start = Math.max(top, TS_HEADER_ROW + 1);
    var end   = top + rows - 1;
    if (end < start) return;

    var n  = end - start + 1;
    var po = sh.getRange(start, TS_WATCH_COL, n, 1).getDisplayValues();
    var ts = sh.getRange(start, TS_STAMP_COL, n, 1).getDisplayValues();

    var now = new Date(), out = [], touched = false;

    for (var i = 0; i < n; i++) {
      var hasPo   = String(po[i][0]).trim() !== '';
      var hasStmp = String(ts[i][0]).trim() !== '';

      if (hasPo && !hasStmp) { out.push([now]); touched = true; }
      else                   { out.push(['']); }           // is row ko chhedna nahi
    }

    if (!touched) return;

    /* Jinpar pehle se stamp hai unhe waise hi rakhna hai, isliye
       sirf khali wali cell likhi jaati hain. */
    for (var j = 0; j < n; j++) {
      if (out[j][0] === '') continue;
      sh.getRange(start + j, TS_STAMP_COL).setValue(now).setNumberFormat(TS_FORMAT);
    }
  } catch (err) {
    /* chup-chaap chhod do — sheet ka kaam rukna nahi chahiye */
  }
}


/*************************************************
 * PURANI ROWS JINPAR STAMP NAHI HAI
 * Ek baar Run se chala lein.
 *
 * Jo timestamp pehle se hai use haath nahi lagata.
 *************************************************/
function backfillStamps() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var done = [];

  TS_SHEETS.forEach(function (name) {
    var sh = ss.getSheetByName(name);
    if (!sh) { done.push('  ' + name + '  ->  tab nahi mila'); return; }

    var first = TS_HEADER_ROW + 1;
    if (sh.getLastRow() < first) { done.push('  ' + name + '  ->  khali'); return; }

    var n  = sh.getLastRow() - first + 1;
    var po = sh.getRange(first, TS_WATCH_COL, n, 1).getDisplayValues();
    var ts = sh.getRange(first, TS_STAMP_COL, n, 1).getDisplayValues();

    /* Lagataar khali rows ko ek saath likha jata hai — 900 rows par
       900 alag call ki jagah kuch hi call lagti hain. */
    var now = new Date(), filled = 0, run = [], runAt = -1;

    function flushRun() {
      if (!run.length) return;
      sh.getRange(first + runAt, TS_STAMP_COL, run.length, 1)
        .setValues(run).setNumberFormat(TS_FORMAT);
      filled += run.length;
      run = []; runAt = -1;
    }

    for (var i = 0; i < n; i++) {
      var need = String(po[i][0]).trim() !== '' && String(ts[i][0]).trim() === '';
      if (need) {
        if (runAt === -1) runAt = i;
        run.push([now]);
      } else {
        flushRun();
      }
    }
    flushRun();

    done.push('  ' + name + '  ->  ' + filled + ' rows par stamp laga');
  });

  SpreadsheetApp.flush();
  Logger.log('Backfill ho gaya:\n\n' + done.join('\n')
           + '\n\n(Jo timestamp pehle se the, unhe chhua nahi gaya.)');
}


/*************************************************
 * JAANCH — kitni rows par stamp nahi hai
 *************************************************/
function checkStamps() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var out = [];

  TS_SHEETS.forEach(function (name) {
    var sh = ss.getSheetByName(name);
    if (!sh) { out.push('  ' + name + '  ->  tab nahi mila'); return; }

    var first = TS_HEADER_ROW + 1;
    if (sh.getLastRow() < first) { out.push('  ' + name + '  ->  khali'); return; }

    var n  = sh.getLastRow() - first + 1;
    var po = sh.getRange(first, TS_WATCH_COL, n, 1).getDisplayValues();
    var ts = sh.getRange(first, TS_STAMP_COL, n, 1).getDisplayValues();

    var total = 0, missing = 0;
    for (var i = 0; i < n; i++) {
      if (!String(po[i][0]).trim()) continue;
      total++;
      if (!String(ts[i][0]).trim()) missing++;
    }

    out.push('  ' + name + '  ->  ' + total + ' PO, ' + missing + ' par stamp nahi');
  });

  Logger.log(out.join('\n') + '\n\nstamp nahi hai to backfillStamps() chala dein.');
}