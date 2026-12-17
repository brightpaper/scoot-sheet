/*************************************************
 * INDENT - Step update form
 *
 * === SAVE ATAKNE KI ASLI WAJAH AUR USKA HAL ===
 *
 * 1. flush() LOCK KE ANDAR THA
 *    flush() sirf likhta nahi — POORI SPREADSHEET ka hisaab
 *    dobara lagne ka INTEZAAR karta hai. Is sheet ke FMS aur
 *    DB_Format me hazaaron ARRAYFORMULA hain, to wo 30-60 second
 *    khada rehta tha — LOCK PAKDE HUE. Hata diya. Zarurat bhi
 *    nahi: execution khatam hote hi Google khud likh deta hai.
 *
 * 2. TRIGGER WAHI LOCK MAANG RAHE THE
 *    LockService.getScriptLock() poore project ka EK hi lock hai.
 *    Trigger use pakad lete the aur form ka Submit atak jata tha.
 *    Ab trigger SOFT LOCK use karte hain (Triggers.gs me), aur
 *    getScriptLock() sirf do form ke paas hai. Form ko bas doosre
 *    form se bachna hai — wo hamesha turant mil jata hai.
 *
 * 3. LOCK KE ANDAR SIRF DO KAAM
 *    Row dhoondho aur likho. Sheet kholna, validation — sab bahar.
 *
 * DHYAN: code badalne ke baad Deploy > Manage deployments >
 * edit > Version: New version karna zaroori hai, warna web app
 * purane version par hi chalta rahega.
 *************************************************/

var INDENT_SHEET  = "Data";
var INDENT_SS_ID  = "1C2biBh0XLkH3o0PnYUWwgXT7cMBO1433-cLa0RL587A";
var INDENT_COLS   = 8;
var INDENT_HTML   = "indentform";

/* Column mapping:
   A = Unique Key | B = Step Code | C = Timestamp | D = RRemark
   E = Status | F = ORemark | G = Supplier Name | H = QTY
*/


/*************************************************
 * PAGE - ise form.gs ka doGet() bulata hai
 *************************************************/
function indentPage_(e) {

  var t;
  try {
    t = HtmlService.createTemplateFromFile(INDENT_HTML);
  } catch (err) {
    throw new Error("'" + INDENT_HTML + "' naam ki HTML file nahi mili. " +
                    "Files list me naam bilkul '" + INDENT_HTML + "' hona chahiye. " +
                    "(" + err.message + ")");
  }

  t.uniqueKey = (e && e.parameter && e.parameter.key)  ? e.parameter.key  : '';
  t.stepCode  = (e && e.parameter && e.parameter.step) ? e.parameter.step : '';

  return t.evaluate()
      .setTitle('INDENT')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}


/*************************************************
 * FORM SUBMIT - nayi row hamesha sabse neeche
 *************************************************/
function submitIndent(data) {

  if (!data || typeof data !== 'object') {
    throw new Error("Form ka data nahi mila. Testing ke liye testIndentStep2() Run karein.");
  }

  if (blank_(data.uniqueKey)) throw new Error("Unique Key khaali hai.");
  if (blank_(data.stepCode))  throw new Error("Step Code khaali hai.");

  var step   = String(data.stepCode).trim();
  var status = String(data.status || "").trim();

  var need = [];
  if (step === 'STEP2') {
    need = ['rremark'];
  } else if (step === 'STEP3') {
    need = ['status'];
    if (status === 'YES') need.push('supplier', 'qty');
  } else {
    throw new Error("Step Code galat hai: " + step);
  }

  var missing = [];
  for (var i = 0; i < need.length; i++) {
    if (blank_(data[need[i]])) missing.push(need[i]);
  }
  if (missing.length) throw new Error("Ye fields khaali hain: " + missing.join(", "));

  var rremark  = (step === 'STEP2') ? String(data.rremark || "").trim() : "";
  var oremark  = (step === 'STEP3') ? String(data.oremark || "").trim() : "";
  var supplier = (step === 'STEP3' && status === 'YES') ? String(data.supplier || "").trim() : "";

  var qty = "";
  if (step === 'STEP3' && status === 'YES') {
    qty = Number(String(data.qty).trim());
    if (isNaN(qty)) throw new Error("QTY me number likhein.");
  }
  if (step === 'STEP2') status = "";

  var line = [
    String(data.uniqueKey).trim(),   // A
    step,                            // B
    new Date(),                      // C
    rremark,                         // D
    status,                          // E
    oremark,                         // F
    supplier,                        // G
    qty                              // H
  ];

  /* Sheet lock se BAHAR khol lete hain */
  var sheet = indentSheet_();

  var lock = LockService.getScriptLock();
  try { lock.waitLock(25 * 1000); }
  catch (err) {
    throw new Error("Sheet abhi busy hai. 15 second ruk kar dobara Submit dabaiye. "
                  + "Baar-baar aaye to Apps Script me checkLock() Run karke dekhiye.");
  }

  var row;
  try {
    /* Sirf do kaam. flush() JAAN-BOOJH KAR nahi hai — dekhiye upar. */
    row = indentLastRow_(sheet) + 1;
    sheet.getRange(row, 1, 1, INDENT_COLS).setValues([line]);
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }

  Logger.log("Save ho gaya - row " + row);
  return "Row " + row;
}


/*************************************************
 * HELPERS
 *************************************************/
function blank_(v) {
  return v === undefined || v === null || String(v).trim() === "";
}

var IND_SS_CACHE_ = null;
var IND_SH_CACHE_ = null;

function indentSheet_() {
  if (IND_SH_CACHE_) return IND_SH_CACHE_;

  if (!IND_SS_CACHE_) {
    try {
      var act = SpreadsheetApp.getActiveSpreadsheet();
      if (act && act.getId() === INDENT_SS_ID) IND_SS_CACHE_ = act;
    } catch (e) {}
    if (!IND_SS_CACHE_) IND_SS_CACHE_ = SpreadsheetApp.openById(INDENT_SS_ID);
  }
  if (!IND_SS_CACHE_) throw new Error("Spreadsheet nahi mili. INDENT_SS_ID check karein.");

  var sheet = IND_SS_CACHE_.getSheetByName(INDENT_SHEET);
  if (!sheet) throw new Error("'" + INDENT_SHEET + "' sheet nahi mili.");
  IND_SH_CACHE_ = sheet;
  return sheet;
}

/** Column A ki aakhri bhari hui row — sirf aakhri 200 rows dekhta hai */
function indentLastRow_(sheet) {
  var last = sheet.getLastRow();
  if (last < 1) return 1;

  var TAIL = 200;
  var from = Math.max(1, last - TAIL + 1);
  var v    = sheet.getRange(from, 1, last - from + 1, 1).getValues();

  for (var i = v.length - 1; i >= 0; i--) {
    if (String(v[i][0]).trim() !== "") return from + i;
  }

  if (from === 1) return 1;

  var all = sheet.getRange(1, 1, last, 1).getValues();
  for (var j = all.length - 1; j >= 0; j--) {
    if (String(all[j][0]).trim() !== "") return j + 1;
  }
  return 1;
}


/*************************************************
 * TEST
 *************************************************/
function testIndentPage() {
  var out = indentPage_({ parameter: { key: "EQ-005", step: "STEP3" } });
  Logger.log("THEEK CHALA - HTML mil gaya, lambai: " + out.getContent().length);
}

function testIndentStep2() {
  Logger.log(submitIndent({
    uniqueKey: "TEST-001", stepCode: "STEP2", rremark: "test remark"
  }));
}

function testIndentStep3_YES() {
  Logger.log(submitIndent({
    uniqueKey: "TEST-002", stepCode: "STEP3", status: "YES",
    oremark: "test o remark", supplier: "BRIGHT PAPER", qty: "500"
  }));
}

function testIndentStep3_NO() {
  Logger.log(submitIndent({
    uniqueKey: "TEST-003", stepCode: "STEP3", status: "NO",
    oremark: "order nahi mila"
  }));
}

/** Submit ka har hissa kitna waqt le raha hai */
function testIndentSpeed() {
  var t0 = new Date().getTime();
  var sheet = indentSheet_();
  var t1 = new Date().getTime();
  var row = indentLastRow_(sheet);
  var t2 = new Date().getTime();

  var lock = LockService.getScriptLock();
  var got;
  try { lock.waitLock(25000); got = true; } catch (e) { got = false; }
  var t3 = new Date().getTime();
  if (got) { try { lock.releaseLock(); } catch (e) {} }

  Logger.log('Sheet kholne me         : ' + (t1 - t0) + ' ms\n'
           + 'Aakhri row dhoondhne me : ' + (t2 - t1) + ' ms\n'
           + 'LOCK milne me           : ' + (t3 - t2) + ' ms  '
           + (got ? '(mil gaya)' : '(NAHI MILA)') + '\n'
           + 'Sheet me kul rows       : ' + sheet.getLastRow() + '\n'
           + 'Aakhri bhari row        : ' + row + '\n\n'
           + 'Lock 100 ms se zyada le to koi doosra script use pakde hai.\n'
           + 'Tab Triggers.gs ka checkLock() Run karke dekhiye.');
}