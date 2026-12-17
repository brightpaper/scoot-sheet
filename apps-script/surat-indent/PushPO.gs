/*************************************************
 * PO PUSH — firm ke hisaab se alag-alag sheet me
 *
 * Kaam do hain:
 *   1. Jis row me ORDER STATUS (column S) = YES ho, uska PO
 *      number, date, supplier, party aur qty us firm ki PO FMS
 *      sheet me apne aap chala jaye.
 *   2. Source me supplier, qty, date waghairah EDIT ho to target
 *      me bhi apne aap sudhar jaye — nayi row banaye bina.
 *
 * PEHCHAN — PO NUMBER SE
 * ------------------------------------------------
 * PO number ek baar ban jaye to badalta nahi, isliye wahi pehchan
 * hai. Uske andar ka maal — supplier, qty, party, date — badalta
 * rehta hai, wahi sync hota hai.
 *
 * NISHAAN — sabse zaroori hissa
 * ------------------------------------------------
 * Target me do chhupe column bharte hain (default Z, AA):
 *     Z   = nishaan          <- script ne ye row khud likhi thi
 *     AA  = aakhri sudhaar
 *
 * Ye do kaam karte hain:
 *
 * (a) PURANA DATA BACHATE HAIN. Target me kuch rows Generate PO
 *     button ne banayi thin, source se aayi hi nahi. Un par
 *     nishaan nahi hai. Agar sirf "PO number dhoondho aur badal
 *     do" hota, to source ka PO 15 us purani row 15 ke upar likh
 *     deta — do bilkul alag order, ek hi number par. Isliye niyam
 *     hai: NISHAAN WALI ROWS HI SUDHARTI HAIN.
 *
 * (b) BEKAAR LIKHNA ROKTE HAIN. Tareekh likhne ke baad uska dikhna
 *     thoda badal jata hai. Seedha milaan karte to script har
 *     minute "ye to alag hai" samajh kar row dobara likhta rehta.
 *     Nishaan source ki values se banta hai, isliye ye jhamela nahi.
 *
 * FMS ka darpan formula sirf A:G kheenchta hai, isliye Z aur AA
 * staff ko dikhte hi nahi.
 *
 * ZAROORI: likhna hamesha 'Generate PO' sheet me hota hai, FMS tab
 * me nahi. FMS to sirf uska darpan hai —
 *     =index('Generate PO'!$A$2:$G)
 * Script pehle jaanchta hai ki target me formula to nahi — mila to
 * ruk jata hai.
 *************************************************/


/* ── Source (jahan se data aata hai) ────────────── */
var PP_SRC_ID    = "1C2biBh0XLkH3o0PnYUWwgXT7cMBO1433-cLa0RL587A";
var PP_SRC_SHEET = "FMS";     // tab ka naam (khali chhoda to pehla tab uthega)
var PP_SRC_HEADER_ROW = 6;    // FMS tab me header row 6 par hai, data row 7 se


/* ── Shart jo har firm par lagti hai ─────────────── */
var PP_STATUS_COL = 'S';           // ORDER STATUS
var PP_STATUS_VAL = 'YES';
var PP_FIRM_COL   = 'C';           // Firm Name


/* ── NISHAAN ─────────────────────────────────────
 * Target ka pehla chhupa column. Yahan se DO column lagte hain
 * (Z = nishaan, AA = aakhri sudhaar).
 *
 * Z khali hai ya nahi, ye checkTargets() bata dega. Bhara mile to
 * yahan koi aur khali column likh dein — jaise 'AE'.
 */
var PP_MARK_COL = 'Z';


/* ── EDIT SYNC ───────────────────────────────────
 * PP_SYNC_EDITS : false karne par purana bartav — ek baar bheja,
 *                 phir kabhi haath nahi lagaya.
 * PP_SYNC_COLS  : target ke wo column jo edit hone par badalne
 *                 chahiye. Baaki columns — Received Qty, Adjust
 *                 Qty, Completion Date, Actual, jo staff bharta
 *                 hai — kabhi nahi chhue jaate.
 *
 * B (PO No.) jaan-boojh kar list me nahi hai. Wahi to pehchan hai,
 * aur wo badalta nahi.
 */
var PP_SYNC_EDITS = true;
var PP_SYNC_COLS  = ['C', 'D', 'E', 'F', 'G'];


/*************************************************
 * ROUTES — kaun si firm, kaun si sheet me
 *************************************************/
var PP_ROUTES = [
  {
    name      : 'BRIGHT PAPER',
    firms     : ['BRIGHT PAPER'],
    dstId     : '15R3MK5RBhmQ1ek0rMbOZg3GO1cALda1t27EpPSGKn9M',
    dstSheet  : 'Generate PO',   // FMS me NAHI — wahan formula hai
    headerRow : 1                // Generate PO me data row 2 se
  },
  {
    name      : 'SHRI JAY AMBE',
    firms     : ['SHRI JAY AMBE ENTERPRISES', 'SHRI JAY AMBE GODOWN', 'SJAE'],
    dstId     : '1VSor95rhn1XDGCj9bVQbb355vLvHWJrWpwVaSh4mVAI',
    dstSheet  : 'Generate PO',
    headerRow : 1
  }
  // Aage ke liye namoona:
  // ,{
  //   name:'JPC', firms:['JPC'],
  //   dstId:'...', dstSheet:'Generate PO', headerRow:1
  // }
];


/*************************************************
 * NAKSHA — target ka column  <-  source ka column
 *
 *   A = Timestamp   (script khud bharta hai, edit par nahi badalta)
 *   B = PO No.      <- pehchan
 *   C = PO Date
 *   D = Supplier Name
 *   E = Customer Name
 *   F = Total Qty
 *   G = Location
 *************************************************/
var PP_MAP = {
  'B': 'W',    // PO No.          <- source W
  'C': 'P',    // PO Date         <- source P
  'D': 'U',    // Supplier Name   <- source U
  'E': 'D',    // Customer Name   <- source D
  'F': 'V',    // Total Qty       <- source V
  'G': 'H'     // Location        <- source H
};

var PP_KEY_COL = 'B';   // pehchan — PO No.


/*************************************************
 * LAKEER — yahan tak ka purana, iske baad ka naya
 *
 * Dhyan: lakeer sirf nayi rows nahi, EDIT bhi rokti hai. Jo source
 * row lakeer se upar hai, uska edit target tak nahi pahunchega.
 *************************************************/
function ppStartRow_() {
  var v = PropertiesService.getScriptProperties().getProperty('PP_START_ROW');
  return v ? Number(v) : 0;                 // 0 = koi lakeer nahi, sab dekho
}

/** Abhi tak ka sab purana maan lo — aage ka hi jayega */
function setStartFromNow() {
  var sh   = ppSrcSheet_();
  var last = sh.getLastRow();
  PropertiesService.getScriptProperties().setProperty('PP_START_ROW', String(last));
  Logger.log('Lakeer khinch di — row ' + last + ' tak.\n\n'
           + 'Ab sirf row ' + (last + 1) + ' se aage wali YES rows jaayengi.\n\n'
           + 'DHYAN: is sheet me formula neeche tak phaila ho to getLastRow()\n'
           + 'asli data se bahut aage ka number deta hai. Ek baar jaanchLakeer()\n'
           + 'chala kar dekh lein ki lakeer sahi jagah lagi hai ya nahi.');
}

/** Lakeer hata do — phir sab kuch dekha jayega (dhyan se) */
function clearStartRow() {
  PropertiesService.getScriptProperties().deleteProperty('PP_START_ROW');
  Logger.log('Lakeer hata di.\n\nAb pushAllPO SAARI YES wali rows dekhega, purani bhi.');
}

/** Abhi lakeer kahan hai */
function showStartRow() {
  var r  = ppStartRow_();
  var sh = ppSrcSheet_();
  Logger.log(r
    ? 'Lakeer row ' + r + ' par hai.\n\nRow ' + (r + 1) + ' se aage wali rows hi dekhi jaati hain.\n'
      + 'Sheet me abhi kul ' + sh.getLastRow() + ' rows hain.'
    : 'Koi lakeer nahi hai — pushAllPO SAB kuch dekhega, purana bhi.');
}


/*************************************************
 * MUKHYA KAAM
 *************************************************/
function pushAllPO() {
  ppClearOneShots_();          // ek-baar wale trigger ka kachra saaf

  var miss = [];
  for (var k in PP_MAP) if (!String(PP_MAP[k]).trim()) miss.push(k);
  if (miss.length) {
    throw new Error('PP_MAP me ye target column abhi khali hain: ' + miss.join(', '));
  }

  var src   = ppSrcSheet_();
  var first = PP_SRC_HEADER_ROW + 1;
  if (src.getLastRow() < first) { Logger.log('Source khali hai.'); return; }

  var from = Math.max(first, ppStartRow_() + 1);
  if (src.getLastRow() < from) {
    Logger.log('Lakeer row ' + ppStartRow_() + ' par hai — uske baad koi nayi row nahi.\n\n'
             + 'Lakeer galat jagah lagi lagti hai to jaanchLakeer() chalayein.');
    return;
  }

  var rows = src.getRange(from, 1, src.getLastRow() - from + 1,
                          src.getLastColumn()).getDisplayValues();

  var report = [], warn = [], nNew = 0, nUpd = 0;
  PP_ROUTES.forEach(function (route) {
    var n = ppPushRoute_(rows, route);
    nNew += n.sent;
    nUpd += n.upd;
    report.push('  ' + ppPad_(route.name, 18)
              + ppPad_(n.sent + ' nayi', 11)
              + ppPad_(n.upd + ' sudhri', 12)
              + ppPad_(n.same + ' waisi hi', 14)
              + n.legacy + ' purani (chhui nahi)');
    if (n.cancel.length) {
      warn.push('  ' + route.name + ' — target me hain par source me ab YES nahi: '
              + n.cancel.slice(0, 20).join(', ')
              + (n.cancel.length > 20 ? ' ... aur ' + (n.cancel.length - 20) : ''));
    }
  });

  Logger.log('PO SYNC HO GAYA\n\n' + report.join('\n')
           + '\n\n  Kul: ' + nNew + ' nayi rows, ' + nUpd + ' rows sudhri.'
           + (warn.length
              ? '\n\nDHYAN DEIN:\n' + warn.join('\n')
                + '\n\n  Ye rows target me padi rahengi. Script inhe khud nahi'
                + '\n  hatata — kya karna hai, ye aap tay karein.'
              : ''));
}


/** Ek route ke liye kaam — nayi rows jodna + nishaan wali sudharna */
function ppPushRoute_(rows, route) {
  var dst = SpreadsheetApp.openById(route.dstId).getSheetByName(route.dstSheet);
  if (!dst) throw new Error("'" + route.dstSheet + "' tab nahi mila — route: " + route.name);

  var map     = route.map || PP_MAP;
  var keyCol  = route.keyCol || PP_KEY_COL;
  var hRow    = route.headerRow || 1;
  var dFirst  = hRow + 1;
  var keyIdx  = ppColIndex_(keyCol);
  var markIdx = ppColIndex_(route.markCol || PP_MARK_COL);

  /* chhupe do column ke liye jagah bana lo */
  if (dst.getMaxColumns() < markIdx + 1) {
    dst.insertColumnsAfter(dst.getMaxColumns(), markIdx + 1 - dst.getMaxColumns());
  }

  var cols = Object.keys(map).sort(function (a, b) {
    return ppColIndex_(a) - ppColIndex_(b);
  });
  var firstCol = ppColIndex_(cols[0]);
  var width    = ppColIndex_(cols[cols.length - 1]) - firstCol + 1;

  /* target me abhi kya pada hai */
  var have = {}, curVals = [];
  var lastRow = dst.getLastRow();
  if (lastRow >= dFirst) {
    var n   = lastRow - dFirst + 1;
    var poV = dst.getRange(dFirst, keyIdx,  n, 1).getDisplayValues();
    var mkV = dst.getRange(dFirst, markIdx, n, 2).getDisplayValues();
    curVals = dst.getRange(dFirst, firstCol, n, width).getDisplayValues();
    for (var i = 0; i < n; i++) {
      var po0 = String(poV[i][0] || '').trim();
      if (po0 && !have.hasOwnProperty(po0)) {
        have[po0] = { row: dFirst + i, at: i, mark: String(mkV[i][0] || '').trim() };
      }
    }
  }

  var addVals = [], addMark = [], addStamp = [], updates = [], cancel = [];
  var same = 0, legacy = 0, match = 0;

  rows.forEach(function (r) {
    if (!ppFirmMatches_(r, route)) return;

    var po = String(r[ppColIndex_(map[keyCol]) - 1] || '').trim();

    /* pehle YES tha, ab nahi — target me padi row ka kya ho */
    if (!ppIsYes_(r)) {
      if (po && have.hasOwnProperty(po) && have[po].mark) cancel.push(po);
      return;
    }
    match++;
    if (!po) return;

    /* source se values utha lo */
    var vals = [];
    for (var w = 0; w < width; w++) vals.push('');
    cols.forEach(function (c) {
      var v = r[ppColIndex_(map[c]) - 1];
      vals[ppColIndex_(c) - firstCol] = (v == null ? '' : v);
    });
    var sig = ppSign_(vals);

    /* ── target me pehle se hai? ── */
    if (have.hasOwnProperty(po)) {
      var t = have[po];

      if (!t.mark)        { legacy++; return; }   // script ne nahi likhi — haath mat lagao
      if (t.row < 0)      { return; }             // isi chakkar me abhi jodi hai
      if (!PP_SYNC_EDITS) { same++;  return; }
      if (t.mark === sig) { same++;  return; }    // kuch nahi badla

      var line = (curVals[t.at] || vals).slice();
      cols.forEach(function (c) {
        if (PP_SYNC_COLS.indexOf(c) < 0) return;  // is column ko chhune ki ijazat nahi
        line[ppColIndex_(c) - firstCol] = vals[ppColIndex_(c) - firstCol];
      });

      updates.push({ row: t.row, vals: line, sig: sig });
      t.mark = sig;
      return;
    }

    /* ── nayi row ── */
    have[po] = { row: -1, at: -1, mark: sig };
    addVals.push(vals);
    addMark.push([sig, new Date()]);
    addStamp.push([new Date()]);
  });

  if (addVals.length || updates.length) {
    ppGuardNoFormula_(dst, dFirst, firstCol, width, route.name);
    ppGuardNoFormula_(dst, dFirst, markIdx, 2, route.name);
  }

  if (addVals.length) {
    var start = ppLastFilled_(dst, keyIdx, dFirst) + 1;
    dst.getRange(start, firstCol, addVals.length, width).setValues(addVals);
    dst.getRange(start, 1, addStamp.length, 1).setValues(addStamp);
    dst.getRange(start, markIdx, addMark.length, 2).setValues(addMark);
  }

  updates.forEach(function (u) {
    dst.getRange(u.row, firstCol, 1, width).setValues([u.vals]);
    dst.getRange(u.row, markIdx, 1, 2).setValues([[u.sig, new Date()]]);
  });

  if (addVals.length || updates.length) SpreadsheetApp.flush();

  return {
    sent: addVals.length, upd: updates.length,
    same: same, legacy: legacy, match: match, cancel: cancel
  };
}


/** Ye row is route ki firm ki hai ya nahi */
function ppFirmMatches_(r, route) {
  var firm = ppNorm_(r[ppColIndex_(PP_FIRM_COL) - 1]);
  return route.firms.some(function (f) { return ppNorm_(f) === firm; });
}

/** ORDER STATUS = YES hai ya nahi */
function ppIsYes_(r) {
  var st = String(r[ppColIndex_(PP_STATUS_COL) - 1] || '').trim().toUpperCase();
  return st === String(PP_STATUS_VAL).trim().toUpperCase();
}

/** Ye firm kis route me jaati hai */
function ppRouteFor_(firm) {
  var f = ppNorm_(firm);
  for (var i = 0; i < PP_ROUTES.length; i++) {
    if (PP_ROUTES[i].firms.some(function (x) { return ppNorm_(x) === f; })) return PP_ROUTES[i];
  }
  return null;
}


/*************************************************
 * TURANT CHALO — 1 minute ka intezaar bhi nahi
 *
 * updateDataRow() ke ant me ppQueuePush_() bulao. Ye ek baar
 * chalne wala trigger laga deta hai jo 10 second baad chalta hai.
 *
 * Seedha pushAllPO() kyun nahi bulaya: tab Save button 5-8 second
 * latka rehta aur staff ko lagta ki hang ho gaya. 10 second ka
 * antar FMS ke formula ko naya data ginne ka waqt bhi de deta hai.
 *************************************************/
function ppQueuePush_() {
  try {
    ppClearOneShots_();
    var t = ScriptApp.newTrigger('pushAllPO').timeBased().after(10 * 1000).create();
    PropertiesService.getScriptProperties()
      .setProperty('PP_ONESHOT', JSON.stringify([t.getUniqueId()]));
  } catch (e) {
    /* Save kabhi rukna nahi chahiye — 1 minute wala trigger sambhal lega */
    Logger.log('Turant push nahi lag paya: ' + e.message);
  }
}

/** Chal chuke ek-baar wale trigger hata do (Google 20 se zyada nahi deta) */
function ppClearOneShots_() {
  var props = PropertiesService.getScriptProperties();
  var raw = props.getProperty('PP_ONESHOT');
  if (!raw) return;
  var ids = [];
  try { ids = JSON.parse(raw) || []; } catch (e) { ids = []; }
  if (ids.length) {
    ScriptApp.getProjectTriggers().forEach(function (t) {
      if (ids.indexOf(t.getUniqueId()) >= 0) {
        try { ScriptApp.deleteTrigger(t); } catch (e) {}
      }
    });
  }
  props.deleteProperty('PP_ONESHOT');
}

/** Haath se turant chalana ho */
function syncNow() { pushAllPO(); }


/*************************************************
 * JAANCH KE FUNCTION — kuch likhte nahi
 *************************************************/

/** Dono target sheet ki halat */
function checkTargets() {
  var out = [];

  PP_ROUTES.forEach(function (route) {
    out.push('\n' + '\u2500'.repeat(56) + '\n' + route.name);

    var ss;
    try { ss = SpreadsheetApp.openById(route.dstId); }
    catch (e) {
      out.push('  SHEET HI NAHI KHULI — dstId galat hai ya permission nahi.');
      out.push('  ' + e.message);
      return;
    }

    out.push('  sheet ka naam : ' + ss.getName());
    out.push('  tab           : ' + ss.getSheets().map(function (s) { return s.getName(); }).join('  |  '));

    var dst = ss.getSheetByName(route.dstSheet);
    if (!dst) {
      out.push("  GADBAD        : config me tab '" + route.dstSheet + "' likha hai,");
      out.push('                  par is sheet me wo hai hi nahi.');
      return;
    }

    var keyCol   = route.keyCol || PP_KEY_COL;
    var hRow     = route.headerRow || 1;
    var dFirst   = hRow + 1;
    var keyIdx   = ppColIndex_(keyCol);
    var markIdx  = ppColIndex_(route.markCol || PP_MARK_COL);
    var lastFill = ppLastFilled_(dst, keyIdx, dFirst);

    out.push('  config ka tab : ' + route.dstSheet + '   (mil gaya)');
    out.push('  header row    : ' + hRow + '   ->  data row ' + dFirst + ' se');
    out.push('  ' + keyCol + ' bhara       : row ' + dFirst + ' se '
             + (lastFill < dFirst ? '(khali)' : lastFill));
    out.push('  agli row      : ' + (lastFill + 1));

    /* nishaan wala column */
    var mc = ppColLetter_(markIdx);
    if (dst.getMaxColumns() < markIdx || dst.getLastRow() < dFirst) {
      out.push('  ' + mc + ' column      : khali. Nishaan yahan lagega. Theek hai.');
    } else {
      var v = dst.getRange(dFirst, markIdx, dst.getLastRow() - dFirst + 1, 1).getDisplayValues();
      var nish = 0, ajeeb = 0;
      v.forEach(function (r) {
        var s = String(r[0] || '').trim();
        if (!s) return;
        if (/^[A-Za-z0-9_\-]{20,26}$/.test(s)) nish++; else ajeeb++;
      });
      if (!nish && !ajeeb) {
        out.push('  ' + mc + ' column      : khali. Nishaan yahan lagega. Theek hai.');
      } else if (!ajeeb) {
        out.push('  ' + mc + ' column      : ' + nish + ' rows par nishaan laga hai.');
        out.push('                  Sirf yahi ' + nish + ' rows sudhrengi — baaki');
        out.push('                  ' + Math.max(0, lastFill - dFirst + 1 - nish)
                 + ' purani rows kabhi chhui nahi jaayengi.');
      } else {
        out.push('  ' + mc + ' column      : KHATRA — isme ' + ajeeb + ' aisi rows hain jo');
        out.push('                  nishaan nahi lagtin. Yahan pehle se kuch pada hai.');
        out.push('                  PP_MARK_COL badal kar koi khali column dein.');
      }
    }

    try {
      ppGuardNoFormula_(dst, dFirst, ppColIndex_('B'), 6, route.name);
      out.push('  formula       : koi nahi  ->  likhna surakshit hai');
    } catch (e) {
      out.push('  KHATRA        : is tab me FORMULA hai — likhne se data mit jayega.');
      out.push('                  dstSheet badal kar wo tab dein jahan asli data rehta hai.');
    }
  });

  Logger.log('TARGET SHEET KI HALAT\n' + out.join('\n')
           + '\n' + '\u2500'.repeat(56)
           + '\n' + (ppStartRow_()
                     ? 'Lakeer row ' + ppStartRow_() + ' par hai.'
                     : 'Lakeer NAHI hai — pushAllPO saara purana data dekhega.')
           + '\nEdit sync: ' + (PP_SYNC_EDITS ? 'CHALU' : 'BAND')
           + '   |   badalne wale column: ' + PP_SYNC_COLS.join(', '));
}


/** PO number sach me alag-alag hain ya kahin dohra gaya hai */
function checkPoNumbers() {
  var sh    = ppSrcSheet_();
  var first = PP_SRC_HEADER_ROW + 1;
  if (sh.getLastRow() < first) { Logger.log('Source khali hai.'); return; }

  var rows = sh.getRange(first, 1, sh.getLastRow() - first + 1,
                         sh.getLastColumn()).getDisplayValues();

  var out = ['PO number ki jaanch (sirf YES wali rows):', ''];

  PP_ROUTES.forEach(function (route) {
    var seen = {}, dupes = {}, khali = 0, kul = 0;
    rows.forEach(function (r, i) {
      if (!ppFirmMatches_(r, route) || !ppIsYes_(r)) return;
      var po = String(r[ppColIndex_(PP_MAP[PP_KEY_COL]) - 1] || '').trim();
      if (!po) { khali++; return; }
      kul++;
      if (seen[po]) (dupes[po] = dupes[po] || [seen[po]]).push(first + i);
      else seen[po] = first + i;
    });

    out.push('  ' + route.name + '  —  ' + kul + ' YES rows, '
           + Object.keys(seen).length + ' alag PO number');
    if (khali) out.push('     ' + khali + ' rows me PO number hai hi nahi — wo nahi jaayengi.');

    var names = Object.keys(dupes);
    if (names.length) {
      out.push('     KHATRA — ' + names.length + ' PO number ek se zyada baar aaye:');
      names.slice(0, 10).forEach(function (p) {
        out.push('        PO ' + ppPad_(p, 10) + 'rows ' + dupes[p].join(', '));
      });
      out.push('     Aisi rows me sirf pehli jayegi, baaki uske upar sudhaar');
      out.push('     karti rahengi. Inhe theek karwa lein.');
    }
    out.push('');
  });

  Logger.log(out.join('\n'));
}


/** Source ke header dekhein */
function listSourceHeaders() {
  var sh = ppSrcSheet_();
  var head = sh.getRange(PP_SRC_HEADER_ROW, 1, 1, sh.getLastColumn()).getDisplayValues()[0];
  var lines = [];
  for (var i = 0; i < head.length; i++) {
    var name = String(head[i] || '').trim();
    if (name) lines.push('  ' + ppPad_(ppColLetter_(i + 1), 4) + name);
  }
  Logger.log("'" + sh.getName() + "' ke header (row " + PP_SRC_HEADER_ROW + "):\n\n"
           + lines.join('\n'));
}


/** Source me kaun si firm hain */
function listFirms() {
  var sh = ppSrcSheet_();
  var first = PP_SRC_HEADER_ROW + 1;
  if (sh.getLastRow() < first) { Logger.log('Source khali hai.'); return; }

  var col = sh.getRange(first, ppColIndex_(PP_FIRM_COL), sh.getLastRow() - first + 1, 1)
              .getDisplayValues();
  var count = {};
  col.forEach(function (r) {
    var f = String(r[0] || '').trim();
    if (f) count[f] = (count[f] || 0) + 1;
  });

  Logger.log('Column ' + PP_FIRM_COL + ' ki firms:\n\n'
           + Object.keys(count).sort().map(function (f) {
               var r = ppRouteFor_(f);
               return '  ' + ppPad_(f, 38) + ppPad_(count[f] + ' rows', 11)
                    + (r ? '-> ' + r.name : '-> kisi route me nahi');
             }).join('\n')
           + '\n\nSHRI/SHREE, ENTERPRISE/ENTERPRISES, ENT. — ye apne aap ek maan liye jaate hain.');
}


/** Kuch likhe bina batata hai kya jayega aur kya sudhrega */
function testPushPreview() {
  var src   = ppSrcSheet_();
  var first = PP_SRC_HEADER_ROW + 1;
  if (src.getLastRow() < first) { Logger.log('Source khali hai.'); return; }

  var from = Math.max(first, ppStartRow_() + 1);
  if (src.getLastRow() < from) {
    Logger.log('Lakeer row ' + ppStartRow_() + ' par hai — uske baad koi nayi row nahi.\n\n'
             + 'Lakeer galat jagah lagi lagti hai to jaanchLakeer() chalayein.');
    return;
  }

  var rows = src.getRange(from, 1, src.getLastRow() - from + 1,
                          src.getLastColumn()).getDisplayValues();

  var text = [];
  PP_ROUTES.forEach(function (route) {
    var map = route.map || PP_MAP;
    var hits = [], n = 0;
    rows.forEach(function (r, i) {
      if (!ppFirmMatches_(r, route) || !ppIsYes_(r)) return;
      n++;
      if (hits.length < 5) {
        var bits = [];
        for (var c in map) {
          if (!String(map[c]).trim()) continue;
          bits.push(c + '=' + (r[ppColIndex_(map[c]) - 1] || '\u2014'));
        }
        hits.push('     row ' + (from + i) + '   ' + bits.join('   '));
      }
    });
    text.push('  ' + route.name + '  \u2014  ' + n + ' rows'
            + (hits.length ? '\n' + hits.join('\n') : ''));
  });

  Logger.log('Lakeer: row ' + (ppStartRow_() || '\u2014 koi nahi')
           + '   |   dekhi gayi rows: ' + from + ' se ' + src.getLastRow()
           + '\n\nShart poori karne wali:\n\n' + text.join('\n\n')
           + '\n\n(Ye sirf dikhaya hai — kuch likha nahi gaya.'
           + '\n Inme se jo target me nishaan ke saath pehle se hain,'
           + '\n wo jodi nahi jaayengi — sudhari jaayengi.)');
}


/*************************************************
 * SURAKSHA — formula wali sheet par kabhi mat likho
 *************************************************/
function ppGuardNoFormula_(sheet, firstDataRow, firstCol, width, routeName) {
  var last = sheet.getLastRow();
  if (last < firstDataRow) return;                 // sheet khali hai, koi khatra nahi
  if (sheet.getMaxColumns() < firstCol) return;    // column abhi bana hi nahi
  width = Math.min(width, sheet.getMaxColumns() - firstCol + 1);

  var upto = Math.min(last, firstDataRow + 4);
  var f = sheet.getRange(firstDataRow, firstCol, upto - firstDataRow + 1, width).getFormulas();

  for (var i = 0; i < f.length; i++) {
    for (var j = 0; j < f[i].length; j++) {
      if (String(f[i][j] || '').trim()) {
        throw new Error(
          "RUK GAYA — '" + sheet.getName() + "' sheet me formula hai (route: " + routeName + ").\n\n"
        + "Cell " + ppColLetter_(firstCol + j) + (firstDataRow + i) + " me: " + f[i][j] + "\n\n"
        + "Yahan values likhne se wo formula mit jata aur poora purana data\n"
        + "gayab ho jata. Route ka dstSheet badal kar wo sheet dein jahan\n"
        + "asli data rehta hai (jaise 'Generate PO').");
      }
    }
  }
}


/*************************************************
 * CHOTE HELPERS
 *************************************************/
function ppSrcSheet_() {
  var ss = SpreadsheetApp.openById(PP_SRC_ID);
  var sh = String(PP_SRC_SHEET).trim() ? ss.getSheetByName(PP_SRC_SHEET) : ss.getSheets()[0];
  if (!sh) throw new Error("'" + PP_SRC_SHEET + "' tab source sheet me nahi mila.");
  return sh;
}

/** Values ka nishaan — isse pata chalta hai ki sach me kuch badla ya nahi */
function ppSign_(vals) {
  var s = vals.map(function (v) { return String(v == null ? '' : v); }).join('\u241F');
  return Utilities.base64EncodeWebSafe(
    Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, s)
  ).replace(/=+$/, '');
}

/** Firm ka naam saaf karke milaana — SHRI/SHREE, ENT/ENTERPRISES waghairah */
function ppNorm_(s) {
  return String(s || '').toUpperCase()
    .replace(/[.,\-_\/()]/g, ' ')
    .replace(/\bSHREE\b/g, 'SHRI')
    .replace(/\bENT\b/g, 'ENTERPRISES')
    .replace(/\bENTERPRISE\b/g, 'ENTERPRISES')
    .replace(/\bENTERPRISESS\b/g, 'ENTERPRISES')
    .replace(/\s+/g, ' ')
    .trim();
}

/** 'A' -> 1, 'W' -> 23, 'AB' -> 28 */
function ppColIndex_(letter) {
  var s = String(letter).trim().toUpperCase(), n = 0;
  for (var i = 0; i < s.length; i++) n = n * 26 + (s.charCodeAt(i) - 64);
  return n;
}

/** 1 -> 'A', 23 -> 'W' */
function ppColLetter_(n) {
  var s = '';
  while (n > 0) { var r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = (n - 1 - r) / 26; }
  return s;
}

function ppLastFilled_(sheet, col, from) {
  var last = sheet.getLastRow();
  if (last < from) return from - 1;
  var v = sheet.getRange(from, col, last - from + 1, 1).getDisplayValues();
  for (var i = v.length - 1; i >= 0; i--) {
    if (String(v[i][0]).trim() !== '') return from + i;
  }
  return from - 1;
}

function ppPad_(s, n) {
  s = String(s);
  while (s.length < n) s += ' ';
  return s;
}


/*************************************************
 * LAKEER SUDHAAR — lakeer galat jagah lag jaye to
 *************************************************/

/* Jaanch ke waqt kaun sa PO number dhoondhna hai */
var LK_DHOONDHO = '28';

/* Nayi lakeer ka number — pehle jaanchLakeer() chalaiye,
   wo khud bata dega ki yahan kya likhna hai. */
var LK_NAYI = 0;


function jaanchLakeer() {
  var sh      = ppSrcSheet_();
  var head    = PP_SRC_HEADER_ROW;
  var lastRow = sh.getLastRow();
  var lakeer  = ppStartRow_();

  var poCol = ppColIndex_(PP_MAP['B']);
  var stCol = ppColIndex_(PP_STATUS_COL);

  var n  = lastRow - head;
  var po = n > 0 ? sh.getRange(head + 1, poCol, n, 1).getDisplayValues() : [];
  var st = n > 0 ? sh.getRange(head + 1, stCol, n, 1).getDisplayValues() : [];

  var asli = head, bhari = 0, yes = 0;
  for (var i = 0; i < po.length; i++) {
    if (String(po[i][0]).trim() !== '') { bhari++; asli = head + 1 + i; }
    if (String(st[i][0]).trim().toUpperCase() === PP_STATUS_VAL) yes++;
  }

  var mile = [];
  for (var j = 0; j < po.length; j++) {
    if (String(po[j][0]).trim() === String(LK_DHOONDHO).trim()) mile.push(head + 1 + j);
  }

  var out = [];
  out.push('SOURCE : ' + sh.getName() + '   (header row ' + head + ')');
  out.push('');
  out.push('  Google ke hisaab se aakhri row  : ' + lastRow);
  out.push('  Asli me aakhri bhari row        : ' + asli);
  out.push('  PO number wali rows             : ' + bhari);
  out.push('  YES wali rows                   : ' + yes);
  out.push('');
  out.push('  LAKEER abhi                     : ' + (lakeer || '\u2014 koi nahi'));
  out.push('  Script inhe dekhta hai          : row ' + Math.max(head + 1, lakeer + 1)
                                                     + ' se ' + lastRow + ' tak');
  out.push('');

  if (lastRow - asli > 50) {
    out.push('>> DHYAN DEIN: Google row ' + lastRow + ' tak "bhara" gin raha hai,');
    out.push('   par asli data row ' + asli + ' par khatam ho jata hai.');
    out.push('   Beech ki ' + (lastRow - asli) + ' rows me formula ya formatting hai.');
    out.push('   Isi wajah se lakeer galat jagah khinch gayi thi.');
    out.push('');
  }

  if (mile.length) {
    out.push('>> PO ' + LK_DHOONDHO + ' mila — row ' + mile.join(', ') + ' par.');
    var pehla = mile[0];
    if (pehla > lakeer) {
      out.push('   Ye lakeer se neeche hai, yani script ise dekh raha hai.');
      out.push('   Dikkat kahin aur hai — testPushPreview ke Logs bhejiye.');
    } else {
      out.push('   Ye lakeer (' + lakeer + ') se UPAR hai, isliye chhup gaya.');
      out.push('');
      out.push('   >> LK_NAYI = ' + (pehla - 1) + '  likhiye, phir lakeerBadlo() chalaiye.');
    }
  } else {
    out.push('>> PO ' + LK_DHOONDHO + ' is tab me mila hi nahi (column ' + PP_MAP['B'] + ' me).');
  }

  Logger.log(out.join('\n'));
}


function lakeerBadlo() {
  var cur = String(ppStartRow_() || '');
  PropertiesService.getScriptProperties().setProperty('PP_START_ROW', String(LK_NAYI));
  Logger.log('Lakeer ' + (cur || '— koi nahi') + ' se badal kar ' + LK_NAYI + ' kar di.'
           + '\n\nAb testPushPreview chalaiye — PO ' + LK_DHOONDHO + ' wali row dikhni chahiye.'
           + '\n\nSirf ek-do rows aani chahiye. Bahut saari dikhein to RUK JAIYE'
           + '\naur Logs bhejiye — warna purana data ghus jayega.');
}