/*************************************************
 * SURAT INDENT CLIENT FMS - Enquiry
 * Web App backend
 *
 * NOTE: Code.gs (BMP Formulas) se koi lena dena nahi.
 *
 * === IS BAAR KYA BADLA ===
 *
 * Form me "Doer Name" dropdown add hua (Vishal / Sunny / Dev).
 * Uski value Enquiry Sheet ke COLUMN I me jaati hai.
 *
 * Sales Person Name ab asli sales person ke naam hain
 * (Suresh / Lokesh / Narendra / Harsh) aur pehle ki tarah
 * column F me hi jaata hai.
 *
 * DHYAN: Enquiry Sheet ke I1 cell me header "Doer Name" bana lijiye.
 *
 * === PICHHLI BAAR KYA BADLA THA ===
 *
 * LockService.getScriptLock() poore project ka EK hi lock hai.
 * Pehle trigger bhi wahi lock maangte the aur 30-60 second pakde
 * rehte the, isliye form ka Submit atak jata tha:
 *      "Server abhi busy hai"
 *
 * Ab trigger SOFT LOCK use karte hain (Triggers.gs me), aur
 * getScriptLock() sirf do form ke paas hai — submitForm aur
 * submitIndent. Form ko sirf DOOSRE FORM se bachna hai (do log
 * ek saath Submit karein to ek hi row par dono na likhein), aur
 * wo intezaar milliseconds ka hota hai.
 *
 * waitLock 30s se 25s kiya aur error message saaf kiya.
 *
 * Yahan flush() kabhi tha hi nahi — isiliye ye form pehle se
 * theek chal raha tha, aur step form atak raha tha.
 *
 * DHYAN: code badalne ke baad Deploy > Manage deployments >
 * edit > Version: New version karna zaroori hai.
 *************************************************/
var RESPONSE_SHEET = "Enquiry Sheet";
var SPREADSHEET_ID = "1C2biBh0XLkH3o0PnYUWwgXT7cMBO1433-cLa0RL587A";

/* Column mapping:
   A = Timestamp
   B = DON'T WRITE ANYTHING   <-- EQ number apne aap
   C = Firm Name | D = Party | E = Required
   F = Sales Person Name | G = Mode of Communication | H = Location
   I = Doer Name
*/
var EQ_REQUIRED = ['firmName', 'party', 'required', 'salesPerson', 'doerName', 'mode', 'location'];


/*************************************************
 * WEB APP - saare form yahin se khulte hain
 *************************************************/
function doGet(e) {
  try {
    var form = (e && e.parameter && e.parameter.form) ? String(e.parameter.form).trim() : '';

    if (form === 'indent') return indentPage_(e);
    if (form === 'edit')   return editPage_(e);

    return HtmlService.createHtmlOutputFromFile('index')
        .setTitle('Surat Indent Client FMS')
        .addMetaTag('viewport', 'width=device-width, initial-scale=1')
        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);

  } catch (err) {
    return errorPage_(err);
  }
}


function errorPage_(err) {
  var msg = (err && err.message) ? err.message : String(err);
  var html =
    '<div style="font-family:Segoe UI,Tahoma,sans-serif;max-width:640px;margin:40px auto;' +
    'background:#fce8e6;border:1px solid #f5b5b0;border-radius:8px;padding:24px">' +
    '<h2 style="margin-top:0;color:#c5221f">Form khul nahi paya</h2>' +
    '<p style="font-size:14px;color:#202124">Error:</p>' +
    '<pre style="white-space:pre-wrap;font-size:13px;background:#fff;padding:12px;' +
    'border-radius:4px;color:#c5221f">' + escapeHtml_(msg) + '</pre>' +
    '</div>';

  return HtmlService.createHtmlOutput(html)
      .setTitle('Error')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}


/*************************************************
 * FORM SUBMIT - nayi row hamesha sabse neeche
 *************************************************/
function submitForm(data) {

  if (!data || typeof data !== 'object') {
    throw new Error("Form ka data nahi mila. Testing ke liye testWrite() Run karein.");
  }

  var missing = [];
  for (var i = 0; i < EQ_REQUIRED.length; i++) {
    if (isBlank_(data[EQ_REQUIRED[i]])) missing.push(EQ_REQUIRED[i]);
  }
  if (missing.length) throw new Error("Ye fields khaali hain: " + missing.join(", "));

  /* Sheet lock se BAHAR khol lete hain */
  var sheet = eqSheet_();

  var lock = LockService.getScriptLock();
  try { lock.waitLock(25 * 1000); }
  catch (err) {
    throw new Error("Sheet abhi busy hai. 15 second ruk kar dobara Submit dabaiye. "
                  + "Baar-baar aaye to Apps Script me checkLock() Run karke dekhiye.");
  }

  var row;
  try {
    row = lastFilledRow_(sheet, 1) + 1;

    // A = Timestamp  (B chhod diya — EQ number wahan apne aap)
    sheet.getRange(row, 1).setValue(new Date());

    // C se I tak, ek hi call me
    sheet.getRange(row, 3, 1, 7).setValues([[
      cleanText_(data.firmName),     // C
      cleanText_(data.party),        // D
      cleanText_(data.required),     // E
      cleanText_(data.salesPerson),  // F
      cleanText_(data.mode),         // G
      cleanText_(data.location),     // H
      cleanText_(data.doerName)      // I
    ]]);

  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }

  Logger.log("Save ho gaya - row " + row);
  return { row: row };
}


/*************************************************
 * HELPERS
 *************************************************/
function isBlank_(v) {
  return v === undefined || v === null || String(v).trim() === "";
}

/* Extra space hata deta hai — "Through  Call" ab "Through Call" */
function cleanText_(v) {
  return (v === undefined || v === null) ? "" : String(v).replace(/\s+/g, ' ').trim();
}

function escapeHtml_(s) {
  return String(s).replace(/[&<>"]/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
  });
}

/* Spreadsheet ek hi baar kholte hain */
var SS_CACHE_    = null;
var SHEET_CACHE_ = {};

function eqSheet_() { return sheetByName_(RESPONSE_SHEET); }

function sheetByName_(name) {
  if (SHEET_CACHE_[name]) return SHEET_CACHE_[name];

  if (!SS_CACHE_) SS_CACHE_ = SpreadsheetApp.openById(SPREADSHEET_ID);
  if (!SS_CACHE_) throw new Error("Spreadsheet nahi mili. SPREADSHEET_ID check karein.");

  var sheet = SS_CACHE_.getSheetByName(name);
  if (!sheet) {
    throw new Error("'" + name + "' sheet nahi mili. Tab ke naam: " +
                    SS_CACHE_.getSheets().map(function (s) { return s.getName(); }).join(", "));
  }
  SHEET_CACHE_[name] = sheet;
  return sheet;
}

/* Diye gaye column me sabse aakhri bhari row — sirf aakhri 500
   rows se shuru karta hai, utne me na mile tabhi poora column. */
function lastFilledRow_(sheet, col) {
  col = col || 1;
  var last = sheet.getLastRow();
  if (last < 1) return 1;

  var start = Math.max(1, last - 499);
  var found = scanUp_(sheet, col, start, last - start + 1);
  if (found) return found;

  if (start > 1) {
    found = scanUp_(sheet, col, 1, start - 1);
    if (found) return found;
  }
  return 1;
}

function scanUp_(sheet, col, start, count) {
  if (count < 1) return 0;
  var values = sheet.getRange(start, col, count, 1).getValues();
  for (var i = values.length - 1; i >= 0; i--) {
    if (String(values[i][0]).trim() !== "") return start + i;
  }
  return 0;
}


/*************************************************
 * TEST
 *************************************************/
function testSheetSize() {
  var sheet = eqSheet_();
  var last  = sheet.getLastRow();
  var real  = lastFilledRow_(sheet, 1);

  Logger.log('Tab: ' + sheet.getName()
    + '\n  Google ke hisaab se aakhri row : ' + last
    + '\n  Asli me aakhri bhari row       : ' + real
    + '\n  Agli entry jayegi row          : ' + (real + 1)
    + (last - real > 100
        ? '\n\n  Beech ki ' + (last - real) + ' rows me formula/formatting hai.'
        : ''));
}

function testWrite() {
  Logger.log(JSON.stringify(submitForm({
    firmName: "BRIGHT PAPER",
    party: "TEST PARTY",
    required: "PRICE",
    salesPerson: "Suresh",
    doerName: "Vishal",
    mode: "Through Call",
    location: "SURAT"
  })));
}



function checkAllTabs() {
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  var out = ['TAB                    GOOGLE    ASLI    KHALI', ''];

  ss.getSheets().forEach(function (sh) {
    var t0 = new Date().getTime();
    var last = sh.getLastRow();
    var real = 0;

    if (last > 0) {
      var w = Math.min(sh.getLastColumn(), 10);
      var v = sh.getRange(1, 1, last, w).getDisplayValues();
      for (var i = v.length - 1; i >= 0; i--) {
        if (v[i].join('').trim() !== '') { real = i + 1; break; }
      }
    }

    var gap = last - real;
    var n = sh.getName(); while (n.length < 22) n += ' ';
    var a = String(last);  while (a.length < 10) a += ' ';
    var b = String(real);  while (b.length < 8)  b += ' ';

    out.push('  ' + n + a + b + gap
           + (gap > 500 ? '   << SAAF KARO' : '')
           + '   (' + (new Date().getTime() - t0) + ' ms)');
  });

  out.push('');
  out.push('"SAAF KARO" wale tab me: asli data ke 2 row neeche click karo,');
  out.push('Ctrl+Shift+Down, phir right-click > Delete rows.');
  out.push('FMS / DB_Format me pehle File > Make a copy kar lena.');

  Logger.log(out.join('\n'));
}