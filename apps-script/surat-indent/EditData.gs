/*************************************************
 * DATA ROW EDITOR
 *
 * Ye file "Enquiry Code" project ke andar rehti hai.
 * Isme doGet() NAHI hai — wo form.gs me hai.
 *
 *
 * === IS BAAR KYA BADLA — GALAT ROW KHULNE KI WAJAH ===
 *
 * Edit link ek JAMA HUA TEXT hai:
 *     =HYPERLINK(".../exec?form=edit&row=1679","Edit")
 *
 * Jab Data sheet me upar rows insert ya delete hoti hain, cell to
 * neeche khisak jata hai, par string ke andar ka "1679" waise ka
 * waisa reh jata hai. Isliye row 1696 ka button row 1679 khol
 * deta tha.
 *
 * Aur purana addEditUrlToData ise theek bhi nahi karta tha:
 *     if (hasCur) { out.push([cur[i][0]]); continue; }
 * yani jahan link pehle se tha, wahan PURANA HI rehne deta tha —
 * chahe wo galat row par ishara kar raha ho.
 *
 * AB DO TAALE:
 *
 * 1. LINK HAR BAAR DOBARA BANTA HAI
 *    Har row ka link uske apne row number se naya likha jata hai.
 *    Purana galat link apne aap sudhar jata hai. Batch me hi hota
 *    hai — ek setFormulas call, isliye tez.
 *
 * 2. LINK ME UNIQUE KEY BHI JATI HAI
 *    ...&row=1696&key=EQ-1472
 *    Kholte waqt script dekhta hai ki us row me wahi key hai ya
 *    nahi. Na mile to key se sahi row KHUD dhoondh leta hai.
 *    Isliye rows khisak jayein to bhi sahi entry hi khulegi.
 *
 *
 * === PICHHLI BAAR KYA BADLA THA ===
 *
 * addEditUrlToData pehle har row ke liye 8 alag call karta tha
 * (setFormula, setBackground, setFontColor, ...). 3000 rows =
 * ~24,000 call = 8-9 MINUTE har run. Ab poori column ek baar
 * padhi jaati hai aur sab ek setFormulas me likha jata hai.
 *
 * flush() hata diya tha — wo poori sheet ka hisaab dobara lagne
 * ka intezaar karta hai (30-60 second is sheet me).
 *************************************************/

var EDIT_SS_ID    = "1C2biBh0XLkH3o0PnYUWwgXT7cMBO1433-cLa0RL587A";
var EDIT_SHEET    = "Data";
var EDIT_LINK_COL = 9;            // Column I
var EDIT_HTML     = "DataEdit";

var EDIT_WEB_APP_URL = "https://script.google.com/macros/s/AKfycbzwV5HcYvGP9GaVEYRj7Ac_2r2QHgIK9xpq162A5OdNzappkcDjXu968zR_V07-Iyd1/exec";

/* Column mapping:
   A = Unique Key (read only) | B = Step Code (read only)
   C = Timestamp (read only)  | D = RRemark | E = Status
   F = ORemark | G = Supplier Name | H = QTY | I = Edit link
*/

var EDIT_STEP_FIELDS = {
  '*': ['rremark', 'status', 'oremark', 'supplier', 'qty']
};

var EDIT_STEP_HTML = {};


function editFieldsFor_(stepCode) {
  var key = String(stepCode || '').trim().toUpperCase();
  var all = ['rremark', 'status', 'oremark', 'supplier', 'qty'];

  for (var k in EDIT_STEP_FIELDS) {
    if (k !== '*' && k.toUpperCase() === key) return EDIT_STEP_FIELDS[k];
  }
  return EDIT_STEP_FIELDS['*'] || all;
}

function editHtmlFor_(stepCode) {
  var key = String(stepCode || '').trim().toUpperCase();
  for (var k in EDIT_STEP_HTML) {
    if (k.toUpperCase() === key) return EDIT_STEP_HTML[k];
  }
  return EDIT_HTML;
}


/*************************************************
 * PAGE — ise form.gs ka doGet() bulata hai
 *
 * Link me key ho to pehle jaancha jata hai ki us row me wahi key
 * hai ya nahi. Na mile to key se sahi row dhoondh li jaati hai.
 *************************************************/
function editPage_(e) {
  var row = (e && e.parameter && e.parameter.row) ? Number(e.parameter.row) : 2;
  var key = (e && e.parameter && e.parameter.key) ? String(e.parameter.key).trim() : '';

  if (key) {
    var fixed = editRowForKey_(key, row);
    if (fixed) row = fixed;
  }

  var info = { stepCode: '', uniqueKey: '' };
  try { info = getDataRow(row); } catch (err) {}

  var fields   = editFieldsFor_(info.stepCode);
  var htmlName = editHtmlFor_(info.stepCode);

  var t;
  try {
    t = HtmlService.createTemplateFromFile(htmlName);
  } catch (err) {
    throw new Error("'" + htmlName + "' naam ki HTML file nahi mili. (" + err.message + ")");
  }

  t.row       = row;
  t.suppliers = EDIT_SUPPLIERS;
  t.fields    = fields;
  t.stepCode  = info.stepCode || '';

  return t.evaluate()
      .setTitle("Edit entry")
      .addMetaTag("viewport", "width=device-width, initial-scale=1")
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/** Key us row me hai? nahi to poori column me dhoondh lo.
 *  Mil jaye to sahi row number, warna 0 (purana hi chalne do). */
function editRowForKey_(key, guess) {
  var sh = editSheet_();
  var want = String(key).trim().toUpperCase();

  /* pehle wahi row jaanch lo — 99% baar yahin mil jayega */
  if (guess >= 2 && guess <= sh.getLastRow()) {
    var at = String(sh.getRange(guess, 1).getDisplayValue() || '').trim().toUpperCase();
    if (at === want) return guess;
  }

  /* nahi mila — poori column dhoondho */
  var last = sh.getLastRow();
  if (last < 2) return 0;

  var col = sh.getRange(2, 1, last - 1, 1).getDisplayValues();
  for (var i = 0; i < col.length; i++) {
    if (String(col[i][0] || '').trim().toUpperCase() === want) {
      Logger.log('Link me row ' + guess + ' tha, par ' + key + ' row ' + (i + 2) + ' par mila.');
      return i + 2;
    }
  }
  return 0;
}


/*************************************************
 * ROW PADHO
 *************************************************/
function getDataRow(row) {
  var sh = editSheet_();

  row = Number(row);
  if (row < 2 || row > sh.getLastRow()) {
    throw new Error("Row " + row + " Data sheet me hai hi nahi.");
  }

  var v = sh.getRange(row, 1, 1, 8).getDisplayValues()[0];
  return {
    row      : row,
    uniqueKey: v[0],
    stepCode : v[1],
    timestamp: v[2],
    rremark  : v[3],
    status   : v[4],
    oremark  : v[5],
    supplier : v[6],
    qty      : v[7],
    fields   : editFieldsFor_(v[1])
  };
}


/*************************************************
 * ROW UPDATE — sirf wahi column jo form ne bheje
 *************************************************/
function updateDataRow(data) {
  var sh = editSheet_();

  var row = Number(data.row);
  if (row < 2 || row > sh.getLastRow()) {
    throw new Error("Row " + row + " Data sheet me hai hi nahi.");
  }

  var COL = { rremark: 4, status: 5, oremark: 6, supplier: 7, qty: 8 };
  var wrote = [], pairs = [];

  Object.keys(COL).forEach(function (key) {
    if (!data.hasOwnProperty(key)) return;        // bheja hi nahi -> haath mat lagao

    var val = data[key];
    if (key === 'qty') {
      var raw = String(val == null ? '' : val).replace(/,/g, '').trim();
      val = raw === '' ? '' : (isNaN(Number(raw)) ? raw : Number(raw));
    } else {
      val = val || '';
    }

    pairs.push({ col: COL[key], val: val });
    wrote.push(key);
  });

  /* Aas-paas ke column ek hi setValues me */
  pairs.sort(function (a, b) { return a.col - b.col; });
  var i = 0;
  while (i < pairs.length) {
    var vals = [pairs[i].val];
    var j = i + 1;
    while (j < pairs.length && pairs[j].col === pairs[j - 1].col + 1) {
      vals.push(pairs[j].val);
      j++;
    }
    sh.getRange(row, pairs[i].col, 1, vals.length).setValues([vals]);
    i = j;
  }

  Logger.log('Row ' + row + ' update — likhe gaye: ' + (wrote.join(', ') || 'kuch nahi'));

  /* PO push turant — ek-baar wala trigger lagta hai, Save latakta nahi */
  try { ppQueuePush_(); } catch (e) { Logger.log('push queue: ' + e.message); }

  return 'Saved';
}


/*************************************************
 * COLUMN I me Edit button
 *
 * Har link HAR BAAR dobara banta hai — purane galat link apne
 * aap sudhar jate hain. Batch me, isliye tez.
 *************************************************/
function editLinkFor_(row, key) {
  var url = EDIT_WEB_APP_URL + '?form=edit&row=' + row;
  if (key) url += '&key=' + encodeURIComponent(key);
  return '=HYPERLINK("' + url + '","\u270F\uFE0F Edit")';
}

function addEditUrlToData() {
  if (EDIT_WEB_APP_URL.indexOf("http") !== 0) {
    throw new Error("Pehle upar EDIT_WEB_APP_URL me apna /exec URL paste karein.");
  }
  if (EDIT_WEB_APP_URL.indexOf('/macros/u/') > -1) {
    throw new Error("EDIT_WEB_APP_URL me '/u/1/' ghusa hai. Wo link doosre account me\n"
                  + "khulta hi nahi. Deploy > Manage deployments se saaf URL lein.");
  }

  var sh = editSheet_();
  var lastRow = sh.getLastRow();
  if (lastRow < 2) { Logger.log('Data sheet khali hai.'); return; }

  var t0 = new Date().getTime();
  var n  = lastRow - 1;

  /* Header ek baar */
  var head = sh.getRange(1, EDIT_LINK_COL);
  if (String(head.getDisplayValue()).trim() !== 'Edit') {
    head.setValue("Edit")
        .setFontWeight("bold")
        .setBackground("#1B4D3E")
        .setFontColor("#FFFFFF")
        .setHorizontalAlignment("center");
    sh.setColumnWidth(EDIT_LINK_COL, 110);
  }

  /* Do call me sab padh liya */
  var keys = sh.getRange(2, 1, n, 1).getDisplayValues();
  var cur  = sh.getRange(2, EDIT_LINK_COL, n, 1).getFormulas();

  var out = [], naye = 0, sudhre = 0, hataye = 0, waise = 0;

  for (var i = 0; i < n; i++) {
    var row = i + 2;
    var key = String(keys[i][0] || '').trim();
    var old = String(cur[i][0] || '').trim();

    if (!key) {                       // khali row — link nahi chahiye
      out.push(['']);
      if (old) hataye++;
      continue;
    }

    var want = editLinkFor_(row, key);
    out.push([want]);

    if (!old)            naye++;
    else if (old !== want) sudhre++;
    else                 waise++;
  }

  if (!naye && !sudhre && !hataye) {
    Logger.log('Sab ' + waise + ' link pehle se sahi hain — kuch likhne ki zarurat nahi. ('
             + (new Date().getTime() - t0) + ' ms)');
    return;
  }

  /* EK setFormulas, phir poori range par ek-ek formatting call */
  var rng = sh.getRange(2, EDIT_LINK_COL, n, 1);
  rng.setFormulas(out);
  rng.setBackground("#1B4D3E")
     .setFontColor("#FFFFFF")
     .setFontWeight("bold")
     .setHorizontalAlignment("center")
     .setVerticalAlignment("middle")
     .setBorder(true, true, true, true, true, true);

  Logger.log('Edit links (rows 2 se ' + lastRow + ')\n'
    + '  naye lage     : ' + naye + '\n'
    + '  SUDHARE GAYE  : ' + sudhre + (sudhre ? '   << ye galat row par ishara kar rahe the' : '') + '\n'
    + '  hataye        : ' + hataye + '\n'
    + '  pehle se sahi : ' + waise + '\n'
    + '  (' + (new Date().getTime() - t0) + ' ms)');
}


/*************************************************
 * JAANCH — kitne link galat row par ishara kar rahe hain
 * Kuch badalta nahi.
 *************************************************/
function checkEditLinks() {
  var sh = editSheet_();
  var lastRow = sh.getLastRow();
  if (lastRow < 2) { Logger.log('Data sheet khali hai.'); return; }

  var n    = lastRow - 1;
  var keys = sh.getRange(2, 1, n, 1).getDisplayValues();
  var cur  = sh.getRange(2, EDIT_LINK_COL, n, 1).getFormulas();

  var galat = [], khali = 0, sahi = 0, extra = 0;

  for (var i = 0; i < n; i++) {
    var row = i + 2;
    var key = String(keys[i][0] || '').trim();
    var old = String(cur[i][0] || '').trim();

    if (!key) { if (old) extra++; continue; }
    if (!old) { khali++; continue; }

    var m = old.match(/[?&]row=(\d+)/);
    var points = m ? Number(m[1]) : 0;

    if (points === row) sahi++;
    else if (galat.length < 15) galat.push('  row ' + row + ' (' + key + ')  ->  link kholta hai row ' + points);
    else galat.push('');
  }

  var kulGalat = galat.filter(function (x) { return x !== ''; }).length
               + galat.filter(function (x) { return x === ''; }).length;

  Logger.log('EDIT LINK KI HALAT  (rows 2 se ' + lastRow + ')\n\n'
    + '  sahi hain          : ' + sahi + '\n'
    + '  GALAT ROW PAR      : ' + kulGalat + '\n'
    + '  link hai hi nahi   : ' + khali + '\n'
    + '  khali row par link : ' + extra + '\n'
    + (kulGalat ? '\nKuch udaharan:\n' + galat.filter(function (x) { return x; }).join('\n')
                 + '\n\n>> addEditUrlToData() chalao, sab sudhar jayenge.'
                : '\nSab theek hai.'));
}


/*************************************************
 * SHEET ME KAUN SE STEP CODE HAIN
 *************************************************/
function listStepCodes() {
  var sh = editSheet_();
  if (sh.getLastRow() < 2) { Logger.log('Data sheet khali hai.'); return; }

  var col = sh.getRange(2, 2, sh.getLastRow() - 1, 1).getDisplayValues();
  var count = {};
  col.forEach(function (r) {
    var c = String(r[0] || '').trim();
    if (c) count[c] = (count[c] || 0) + 1;
  });

  var lines = Object.keys(count).sort().map(function (c) {
    return '  ' + c + '   ->  ' + count[c] + ' rows   |  abhi ke field: '
         + editFieldsFor_(c).join(', ');
  });

  Logger.log('Data sheet ke step code:\n\n' + lines.join('\n'));
}


/*************************************************
 * HELPERS — spreadsheet ek hi baar kholte hain
 *************************************************/
var EDIT_SS_CACHE_ = null;
var EDIT_SH_CACHE_ = null;

function editSheet_() {
  if (EDIT_SH_CACHE_) return EDIT_SH_CACHE_;

  if (!EDIT_SS_CACHE_) {
    try {
      var act = SpreadsheetApp.getActiveSpreadsheet();
      if (act && act.getId() === EDIT_SS_ID) EDIT_SS_CACHE_ = act;
    } catch (e) {}
    if (!EDIT_SS_CACHE_) EDIT_SS_CACHE_ = SpreadsheetApp.openById(EDIT_SS_ID);
  }

  var sh = EDIT_SS_CACHE_.getSheetByName(EDIT_SHEET);
  if (!sh) throw new Error("'" + EDIT_SHEET + "' sheet nahi mili.");
  EDIT_SH_CACHE_ = sh;
  return sh;
}


/*************************************************
 * TEST
 *************************************************/
function testGetDataRow() {
  Logger.log(JSON.stringify(getDataRow(2)));
}

function testEditPage() {
  var out = editPage_({ parameter: { row: "2" } });
  Logger.log("THEEK CHALA — HTML mil gaya, lambai: " + out.getContent().length);
}

function testLinkSpeed() {
  var t0 = new Date().getTime();
  addEditUrlToData();
  Logger.log('Kul waqt: ' + (new Date().getTime() - t0) + ' ms\n\n'
    + 'Purana code isi kaam me 8-9 minute lagata tha.\n'
    + '2000-4000 ms tak theek hai.');
}


/*************************************************
 * SUPPLIER LIST
 *************************************************/
var EDIT_SUPPLIERS = [
  "DAMAN GANGA BOARD MILLS PRIVATE LIMITED",
  "JP FUEL ENERGY",
  "ACTION ROADWAYS",
  "A.K. TRADELINK",
  "ADARSH COALHUB LLP",
  "AADITYA PAPTECH PVT LTD",
  "ARYAN PAPER MILLS PRIVATE LIMITED",
  "AGARWAL COAL CORPORATION PVT LTD.",
  "ANGEL RESOURCES PRIVATE LIMITED",
  "BALAJI CREATION",
  "B N PAPERS",
  "BEST PAPER MILLS PVT LTD",
  "BEST PAPER MILLS PVT. LTD. (UNIT-2)",
  "DIYAN PAPERS LLP.",
  "DELISHA TRADING COMPANY",
  "DEVANG PAPER MILLS PRIVATE LIMITED",
  "GARNETT PAPER",
  "GLOBAL TRADELINK",
  "GLOBAL PAPER INDUSTRIES PVT LTD.",
  "GLOBAL COAL RESOURCES",
  "GANESH INFRAWORLD LIIMITED",
  "GANPATI ENERGY PVT LTD",
  "INFO EDGE INDIA LTD",
  "JAGDAMBA PAPER CORPORATION (M)",
  "JAY BHAWANI COAL FIELDS PVT LTD",
  "JAY BHARAT ENTERPRISE (HAZIRA)",
  "JAY BHARAT ENTERPRISE (MAGDALA)",
  "JAY BHARAT ENTERPRISE (KRIBHCO)",
  "JAGDAMBA PAPER CORPORATION",
  "JAGDAMBA PAPER CORPORATION IN",
  "KALYANI CRAFT PAPER MILL PVT LTD.",
  "KANAM PAPER LLP",
  "KALRA COAL MINES PRIVATE LIMITED",
  "LEMIT PAPERS LLP",
  "MLM INDIA LIMITED(MAHARASHTRA)",
  "MAHESHWARI LOGISTICS LIMITED - PAPER DIVISION",
  "NIOX SPECIALLITY PAPER MILLS",
  "NAVIN CORRUGATORS (A UNIT OF AMBICA SYNTEX P LTD.)",
  "NEXOIS PAPER LLP",
  "ORIENTAL PAPER LIMITED",
  "PARADISE COAL AND ENERGY",
  "PACKSCAPE VENTURES PVT LTD.",
  "R.S. TRADERS",
  "RAJSHREE PAPER PRODUCTS",
  "STAR PAPER MILLS LIMITED",
  "SHREE GAJANAN PAPER & BOARDS PVT.LTD.UNIT II",
  "SAI TRANSPORT",
  "SAGAR TECHNOLOGIES",
  "SHREE VARUDI PAPERMILL LLP",
  "SKYWIN ENTERPRISE",
  "SHREE SHIV SHAKTI TRADING CO.",
  "SHUBHAM GLOBE INC",
  "SHREE CHAMUNDA FIREWOOD",
  "S N GLOBAL MINERALS LLP",
  "SANYAM INTERNATIONAL PVT LIMITED",
  "SHRI JAY AMBE GODOWN IN",
  "SHREEJI KELA PAPERS PRIVATE LTD.",
  "SMARQ INTERNATIONAL PRIVATE LIMITED",
  "SHREE AJIT PULP AND PAPER LIMITED UNIT I",
  "SWARAJ PULP AND PAPERS PRIVATE LIMITED",
  "SHREE VARUDI PAPER MILL LIMITED",
  "SAMARTH SAI GLOBAL PRIVATE LIMITED",
  "SHIVAM BLACKROCK",
  "SUBHASHISH PAPER PRODUCTS PVT LTD",
  "SRI SHYAM PACKAGING INDUSTRIES",
  "TARANJOT ENERGY SOLUTIONS PRIVATE LIMITED",
  "TIRUPATI PAPERS",
  "TAMIL NADU NEWSPRINT AND PAPERS LIMITED- UNIT1",
  "VENKY GLOBAL FZ-LLC",
  "YAJUR COMTRADE PRIVATE LIMITED"
];