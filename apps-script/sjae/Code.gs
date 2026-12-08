/**********************************************************
 *  PARTY PURCHASE ANALYSIS  —  SALES FOLLOW-UP
 *  ⚡ Speed + Item naam safai + Call outcome + Contact
 *  ✨ Premium look — background priority ka rang leta hai
 *  ↕ Qty / Amount column par click karke sorting
 *
 *  📊 Call Dashboard — sales person wise calls (daily / weekly / monthly)
 *
 *  EK HI FILE. Paste karo, save karo, sheet refresh karo.
 *  Menu me Open Party Dashboard aur 📊 Call Dashboard aayenge.
 *
 *  DATA SHEET (COMP) columns:
 *    B  Party Name
 *    C  Last Year Items      D  Current Year Items
 *    E  Missed Items
 *    F  Last-Year same-month Qty   G  Amt
 *    H  Month-1 Qty                I  Amt
 *    J  Month-2 Qty                K  Amt
 *    L  Month-3 Qty                M  Amt
 *
 *  CALL LOG sheet columns:
 *    A Date   B Party Name   C Party Code   D Sales Co-ordinator
 *    E Remark   F Outcome   G Contact Person   H Contact Number
 *
 *  F, G, H column pehli entry par khud ban jayenge.
 *  Contact Number sirf 10 digit ka hi chalega.
 **********************************************************/

const CFG = {

  HEADER_ROW: 2,          // row jisme "Aug-25 Qty", "May Qty" likha hai
  DROP_ALERT_PCT: 40,     // itne % giravat par flag uthega

  COMPANIES: [
    "BRIGHT PAPER",
   
  ],

  // ---- WhatsApp message ----
  ITEM_WORD: "grade",     // party ko kya kehna hai: grade / quality / item
  COMPANY_TAGLINE: "Kraft Paper & Duplex Board",
  COMPANY_PHONE: "",      // jaise "+91 98765 43210" — khaali chhodo to nahi dikhega
  COMPANY_LINE: "\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500",

  MOBILE_COL: 0,          // COMP sheet me number ka column. 0 = hai hi nahi
  COUNTRY_CODE: "91",

  PDF_FOLDER: "Party Purchase Reports",   // PDF yahan save honge

  /* ================= WEB APP =================
     Har sales person ko ek hi link milta hai. Kholte hi code dekh leta
     hai ki kaun khol raha hai, aur sirf uski party dikhata hai.
     Sheet ka access kisi ko dene ki zarurat nahi.

     ZARURI: apna (owner ka) email OWNERS me daal do, warna aap khud
     web app nahi khol paoge.                                        */

  WEB: {
    TITLE: "Party Insights",
    DATA_SHEET: "COMP",       // party ka data
    CODE_SHEET: "Code",       // party -> sales person ki jodi
    CODE_NAME_COL: 2,         // B — party naam
    CODE_SALES_COL: 3,        // C — sales person

    /* Sheet view me ye column BILKUL nahi aayenge.
       N (14) me tarikh wale helper hain (N1..N4) — dekhne layak nahi. */
    DROP_COLS: [14],

    /* Ye column shuru me chhipe rahenge, par upar ke button se dikhaye
       ja sakte hain. C, D, E = Last Year / Current Year / Missed Items
       (item ke naam bahut lambe hote hain). */
    HIDE_COLS: [3, 4, 5],

    /* ADMIN — inhe SAARI party dikhengi, aur ye dekh sakte hain ki
       kaun kis party se baat kar raha hai.                          */
    OWNERS: [
      "arunasawa@brightpaper.co.in",
      "pc@brightpaper.co.in",
      "admin@brightpaper.co.in",
      "ea@brightpaper.co.in",
      "mis@brightpaper.co.in",
      "mis1@brightpaper.co.in"
    ],

    /* SALES PERSON — inhe sirf apni party dikhengi.

       Ek naam likho  -> sirf uski party.
       List likho     -> saare naamon ki party dikhengi (team).
                         Pehla naam uska apna hai — call log usi naam
                         se jayega. Baaki sirf DEKH sakta hai.

       Neeche LOKESH aur RAMESH ek doosre ki party dekh sakte hain.  */
    USERS: {
      "marketinghead1@brightpaper.co.in": "SURESH",
      "marketinghead2@brightpaper.co.in": ["LOKESH", "RAMESH"],
      "salesco1@brightpaper.co.in":       ["RAMESH", "LOKESH"],
      "marketing3@brightpaper.co.in":     "NARENDRA",
      "salesvapi@brightpaper.co.in":      "HARSH"
    }
  },

  // ---- Nayi party dhoondh kar "Code" sheet me jodne ke liye ----
  NEW_PARTY: {
    SHEET: "Code",        // list kis sheet me hai
    HEADER_ROW: 1,        // uska header row
    NAME_COL: 2,          // B — party ka naam (A me formula se code aata hai)
    SALE_SHEETS: ["CURRENT YEAR SALE", "LAST YEAR SALE"],
    SALE_NAME_COL: 4      // D — sale sheet me party ka naam
  },

  // ---- COMP sheet ke number format ----
  FMT: {
    QTY: '#,##,##0" KG"',        // 63,884 KG
    AMT: '\u20B9 #,##,##0',      // ₹ 19,08,977
    PLAIN: "0",                   // Aug Calls jaisi ginti
    CALLS_COL: 15                 // O — sirf ginti wala column. 0 = chhod do
  },

  // ---- COMP sheet ka rangeen STATUS column ----
  STATUS: {
    COL: 17,              // Q — Sales Co-ordinator ke turant baad. 0 = band
    GAP_COL: 18,          // R — har mahine ka nuksan (0 = mat banao)
    INSERT: true,         // jagah khaali nahi hai to nayi column ghusa do
    WARN_PCT: 15,         // itna gira to ORANGE (40% par RED — DROP_ALERT_PCT se)
    LOW_PCT: 20           // koi mahina party ke sabse achhe mahine ke itne %
                          // se neeche gira to wo "gaddha" mana jayega
  },

  /* ---- 🔔 AGLI CALL KA REMINDER ----
     Call log karte waqt "Next call on" me tarikh daalo. Us tarikh se
     AHEAD_DAYS din pehle se hi page kholte hi popup saamne aa jayega,
     aur tarikh nikal jaye to laal hokar "late" dikhayega.

     Reminder apne aap hat jaata hai: jaise hi us party ki nayi call
     log hoti hai, ab aakhri row nayi wali ho jaati hai — usme jo
     tarikh daloge wahi naya reminder, aur khaali chhodo to reminder
     khatam.                                                        */
  REMIND: {
    AHEAD_DAYS: 2,        // tarikh se itne din pehle se dikhne lage
    MAX: 40               // popup me zyada se zyada itni party
  },

  CACHE_SEC: 3600,        // party list / labels kitni der cache me rahein
  LIST_CACHE_SEC: 21600,  // sales co-ordinator / outcome dropdown (6 ghante)
                          // ye list sheet ke data validation se aati hai jo
                          // padhne me sabse dheemi cheez hai — isliye lambi cache

  COL: {
    PARTY: 2,
    LAST_ITEMS: 3,
    CUR_ITEMS: 4,
    MISSED: 5,
    LY_QTY: 6,  LY_AMT: 7,
    M1_QTY: 8,  M1_AMT: 9,
    M2_QTY: 10, M2_AMT: 11,
    M3_QTY: 12, M3_AMT: 13,
    PARTY_CODE: 0         // COMP sheet me party code ka column, warna 0
  },

  CALL_LOG: {
    SHEET_NAME: "CALL LOG",
    HEADER_ROW: 1,
    DATE_COL: 1,          // A
    PARTY_COL: 2,         // B
    CODE_COL: 0,          // C — 0 rakho agar C me formula hai
    SALESMAN_COL: 4,      // D — Sales Co-ordinator
    REMARK_COL: 5,        // E
    OUTCOME_COL: 6,       // F — baat ka Result
    CONTACT_COL: 7,       // G — kis se baat hui
    CONTACT_NO_COL: 8,    // H — unka number
    CONTACT_NO_LEN: 10,   // mobile number kitne digit ka hota hai
    NEXT_COL: 9,          // I — agli call kab karni hai (khaali = koi reminder nahi)
    DATE_FORMAT: "dd/MM/yyyy",
    SETUP_ROWS: 2000,     // kitni row tak setup lagana hai
    HISTORY_MAX: 8,       // dashboard me kitni purani call dikhani hain

    SALESMEN: ["SURESH", "LOKESH", "RAMESH", "NARENDRA", "HARSH"],

    OUTCOMES: [
      "Order milega",
      "Rate zyada hai",
      "Quality / GSM issue",
      "Credit / outstanding",
      "Competitor se le rahe",
      "Abhi requirement nahi",
      "Baad me call karna",
      "Phone nahi utha",
      "Party band / shifted"
    ],

    OUTCOME_COLORS: {
      "Order milega":          "#d6f2e0",
      "Rate zyada hai":        "#fdeacf",
      "Quality / GSM issue":   "#fdeacf",
      "Credit / outstanding":  "#fdeacf",
      "Competitor se le rahe": "#fbd5d1",
      "Abhi requirement nahi": "#eef2f7",
      "Baad me call karna":    "#e4edfb",
      "Phone nahi utha":       "#eef2f7",
      "Party band / shifted":  "#fbd5d1"
    }
  }
};


function openSelectedCellText() {

  const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  const row = sheet.getActiveCell().getRow();

  if (row <= CFG.HEADER_ROW) {
    SpreadsheetApp.getUi().alert("Please select a party row, not the header.");
    return;
  }

  showRow(row);
}


function showRow(row) {

  const sheet = webSheet_();

  // pehle se usi row par hain to selection hilane ki zarurat nahi (ek write bacha)
  try {
    if (sheet.getActiveCell().getRow() !== row) {
      sheet.setActiveSelection(sheet.getRange(row, CFG.COL.PARTY));
    }
  } catch (e) {
    sheet.setActiveSelection(sheet.getRange(row, CFG.COL.PARTY));
  }

  buildDialog_(sheet, row);
}


/* =========================================================
   🧹 ITEM NAAM SAFAI
   "CP 16 BF 100 GSM" aur "CP16BF 100GSM" ek hi maane jayenge
========================================================= */

function normKey_(s) {
  return String(s == null ? "" : s).toUpperCase().replace(/[^A-Z0-9]/g, "");
}


/** Duplicate hatao (naam saaf karke milate hue) */
function uniqItems_(list) {

  const seen = {};
  const out = [];

  list.forEach(function (i) {
    const k = normKey_(i);
    if (!k || seen[k]) return;
    seen[k] = true;
    out.push(i);
  });

  return out;
}


/** Pichle saal ke wo Item jo Ye saal ek baar bhi nahi aaye */
function missedFrom_(lastList, curList) {

  const have = {};
  curList.forEach(function (i) {
    const k = normKey_(i);
    if (k) have[k] = true;
  });

  return lastList.filter(function (i) {
    const k = normKey_(i);
    return k && !have[k];
  });
}


function sameSet_(a, b) {
  if (a.length !== b.length) return false;
  const s = {};
  a.forEach(function (i) { s[normKey_(i)] = true; });
  return b.every(function (i) { return s[normKey_(i)]; });
}


/**
 * Popup ke andar wale link se chalta hai.
 * Problem mile to naya dialog kholta hai, warna sirf jawab lauta deta hai
 * (taki popup ka spinner atke nahi).
 */
function itemNameCheck() {

  const sheet = webSheet_();
  const lastRow = sheet.getLastRow();

  if (lastRow <= CFG.HEADER_ROW) {
    return { shown: false, empty: true, total: 0 };
  }

  const vals = sheet.getRange(CFG.HEADER_ROW + 1, CFG.COL.LAST_ITEMS,
                              lastRow - CFG.HEADER_ROW, 2).getDisplayValues();

  const map = {};

  vals.forEach(function (r) {
    splitItems_(r[0]).concat(splitItems_(r[1])).forEach(function (i) {
      const k = normKey_(i);
      if (!k) return;
      if (!map[k]) map[k] = {};
      map[k][i] = (map[k][i] || 0) + 1;
    });
  });

  const problems = [];

  Object.keys(map).forEach(function (k) {
    const spellings = Object.keys(map[k]);
    if (spellings.length > 1) {
      problems.push({
        spellings: spellings.sort(function (a, b) { return map[k][b] - map[k][a]; })
                            .map(function (s) { return { t: s, n: map[k][s] }; })
      });
    }
  });

  const total = Object.keys(map).length;

  if (!problems.length) {
    return { shown: false, empty: false, total: total };
  }

  const lines = [];
  problems.forEach(function (p, n) {
    lines.push((n + 1) + ".");
    p.spellings.forEach(function (s) {
      lines.push("   " + s.t + "   (" + s.n + " places)");
    });
  });

  const rowsHtml = problems.map(function (p, n) {
    const best = p.spellings[0].t;
    return '<div class="grp">' +
      '<div class="gnum">' + (n + 1) + '</div>' +
      '<div class="gbody">' +
        p.spellings.map(function (s, i) {
          return '<div class="sp' + (i === 0 ? ' keep' : '') + '">' +
                   '<span class="txt">' + escapeHtml_(s.t) + '</span>' +
                   '<span class="cnt">' + s.n + ' places</span>' +
                 '</div>';
        }).join("") +
        '<div class="tip">Change them all to <b>' + escapeHtml_(best) + '</b></div>' +
      '</div></div>';
  }).join("");

  const html = HtmlService.createHtmlOutput(`
<!DOCTYPE html><html><head><base target="_top"><style>
  *{box-sizing:border-box}
  body{margin:0;padding:16px;
       font-family:"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;
       color:#1f3350;background:#eef3fb;
       background-image:
         radial-gradient(700px 300px at 0% 0%, rgba(96,165,250,.18), transparent 60%),
         radial-gradient(600px 320px at 100% 100%, rgba(251,146,60,.14), transparent 60%);
       -webkit-font-smoothing:antialiased}
  .head{font-size:15px;font-weight:700;color:#12325a;margin-bottom:4px;
        letter-spacing:-.2px}
  .sub{font-size:11px;color:#6d84a0;line-height:1.55;margin-bottom:14px}
  .grp{display:flex;gap:11px;
       background:linear-gradient(180deg,#fff,#fcfdff);
       border:1px solid rgba(31,55,80,.08);
       border-left:4px solid #ea580c;border-radius:13px;padding:11px 13px;
       margin-bottom:10px;
       box-shadow:0 1px 2px rgba(16,40,74,.04),0 10px 22px -14px rgba(16,40,74,.28)}
  .gnum{font-size:11px;font-weight:700;color:#93a5b8;flex-shrink:0;width:18px}
  .gbody{flex:1;min-width:0}
  .sp{display:flex;justify-content:space-between;gap:10px;font-size:11px;
      color:#6d84a0;padding:4px 0;border-bottom:1px dashed #eef3f9}
  .sp:last-of-type{border-bottom:none}
  .sp.keep .txt{color:#12325a;font-weight:700}
  .txt{word-break:break-word}
  .cnt{color:#a8b7c8;font-size:10px;white-space:nowrap;flex-shrink:0}
  .tip{margin-top:8px;font-size:10px;color:#12694a;
       background:linear-gradient(180deg,#e7f8ef,#ddf3e8);
       border:1px solid rgba(22,163,74,.16);
       padding:6px 9px;border-radius:8px;line-height:1.5}
  .btn{width:100%;margin-top:8px;padding:11px;border:none;border-radius:11px;
       background:linear-gradient(135deg,#2563eb,#4f8df7);color:#fff;
       font-family:inherit;font-size:11.5px;font-weight:700;cursor:pointer;
       box-shadow:0 6px 16px -6px rgba(37,99,235,.6);letter-spacing:.3px}
  .btn:hover{filter:brightness(1.07)}
  ::-webkit-scrollbar{width:10px}
  ::-webkit-scrollbar-thumb{background:rgba(31,55,80,.20);border-radius:99px;
       border:3px solid transparent;background-clip:content-box}
  ::-webkit-scrollbar-track{background:transparent}
</style></head><body>

  <div class="head">🔎 ${problems.length} item(s) written more than one way</div>
  <div class="sub">These are the same goods spelt differently, so the system
    treats them as separate items and creates false "missed items".
    Make them identical in the LAST YEAR SALE / CURRENT YEAR SALE sheets.</div>

  ${rowsHtml}

  <button class="btn" id="c" type="button">📋 Copy full list</button>

<script>
  var TXT = ${JSON.stringify(lines.join("\n"))};
  document.getElementById("c").addEventListener("click", function () {
    var b = this, t = document.createElement("textarea");
    t.value = TXT; t.style.position = "fixed"; t.style.top = "-1000px";
    document.body.appendChild(t); t.focus(); t.select();
    var ok = false; try { ok = document.execCommand("copy"); } catch (e) {}
    document.body.removeChild(t);
    b.textContent = ok ? "✓ Copied" : "⚠ Copy failed";
    setTimeout(function(){ b.textContent = "📋 Copy full list"; }, 1700);
  });
</script>
</body></html>
  `).setWidth(560).setHeight(600);

  SpreadsheetApp.getUi().showModalDialog(html, "🔎 Item naam check");

  return { shown: true, total: total, problems: problems.length };
}


/* =========================================================
   ⚡ SPEED
========================================================= */

/**
 * Code padhne ke liye khula-khula likha hai — comment, indentation, khaali
 * line sab ke saath. Par browser ko ye sab bhejne ki zarurat nahi.
 *
 * Yahan bhejne se pehle teen cheezein dabayi jaati hain:
 *   1. CSS  — comment aur har extra jagah
 *   2. JS   — indentation aur khaali line (newline rehne diye, warna
 *             // wale comment agli line kha jayenge)
 *   3. Markup — tag ke beech ki indentation
 *
 * Source file waisi ki waisi rehti hai. Sirf jo bheja jaata hai wo
 * lagbhag 22% chhota ho jaata hai, isliye popup jaldi khulta hai.
 */
function slimHtml_(html) {

  try {

    // ---- 1. CSS ----
    html = html.replace(/<style>[\s\S]*?<\/style>/, function (b) {
      return b
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/\s+/g, " ")
        .replace(/\s*([{}:;,>])\s*/g, "$1")
        .replace(/;}/g, "}");
    });

    // ---- 2. JS ----
    html = html.replace(/<script>[\s\S]*?<\/script>/, function (b) {
      return b
        .replace(/^[ \t]+/gm, "")
        .replace(/[ \t]+$/gm, "")
        .replace(/\n{2,}/g, "\n");
    });

    // ---- 3. Markup (script se pehle wala hissa hi) ----
    const cut = html.indexOf("<script>");
    if (cut > 0) {
      html = html.slice(0, cut).replace(/>\s+</g, "><") + html.slice(cut);
    }

    return html;

  } catch (e) {
    return html;   // kuch bhi gadbad ho to jaisa hai waisa bhej do
  }
}


/* =========================================================
   ⚡ CACHE
========================================================= */

/* Ek hi execution me CacheService / PropertiesService ko baar-baar chhune se
   har baar 30-80ms lagta hai. MEMO usi run ke liye jawab yaad rakh leta hai. */
var MEMO = { cache: {}, props: null, user: null, allow: undefined,
              url: null, sheet: null, ss: null };


/** Spreadsheet ka handle ek hi baar */
function ss_() {
  if (!MEMO.ss) MEMO.ss = SpreadsheetApp.getActiveSpreadsheet();
  return MEMO.ss;
}


/**
 * Web app ka URL. ScriptApp.getService().getUrl() har baar ~200ms leta hai,
 * isliye ek hi baar nikaal kar yaad rakh lete hain.
 */
function webUrl_() {
  if (MEMO.url !== null) return MEMO.url;
  try { MEMO.url = ScriptApp.getService().getUrl() || ""; }
  catch (e) { MEMO.url = ""; }
  return MEMO.url;
}


/** Ek hi call me kai cache key le aao — alag-alag call se bahut tez */
function cachePrefetch_(keys) {
  try {
    const got = CacheService.getScriptCache().getAll(keys);
    keys.forEach(function (k) {
      MEMO.cache[k] = (got && got[k]) ? JSON.parse(got[k]) : null;
    });
  } catch (e) {}
}


/** Saari user properties ek hi baar me */
function props_() {
  if (MEMO.props) return MEMO.props;
  try { MEMO.props = PropertiesService.getUserProperties().getProperties() || {}; }
  catch (e) { MEMO.props = {}; }
  return MEMO.props;
}


function cacheGet_(key) {
  if (Object.prototype.hasOwnProperty.call(MEMO.cache, key)) return MEMO.cache[key];
  try {
    const v = CacheService.getScriptCache().get(key);
    MEMO.cache[key] = v ? JSON.parse(v) : null;
    return MEMO.cache[key];
  } catch (e) { return null; }
}


function cachePut_(key, val, sec) {
  MEMO.cache[key] = val;
  try {
    CacheService.getScriptCache()
      .put(key, JSON.stringify(val), sec || CFG.CACHE_SEC);
  } catch (e) {}
}


/* Pehle ye column B ko alag se padhta tha aur partyNames_ dobara. Ab dono
   ek hi read se bante hain — ek sheet read aur ek cache call bach gaya. */
function partyRows_(sheet) {
  return partyNames_(sheet).map(function (x) { return x.r; });
}


/* =========================================================
   KAUN KHOL RAHA HAI  +  KISKI PARTY DIKHEGI
========================================================= */

/** Abhi jo khol raha hai uska email, naam aur haq */
function webUser_() {

  if (MEMO.user) return MEMO.user;

  const W = CFG.WEB || {};
  let email = "";

  try { email = str_(Session.getActiveUser().getEmail()).toLowerCase(); }
  catch (e) { email = ""; }

  const owners = (W.OWNERS || []).map(function (x) { return str_(x).toLowerCase(); });

  let u;

  if (email && owners.indexOf(email) >= 0) {
    u = { ok: true, email: email, name: "OWNER", scope: [], owner: true };
  } else {
    const users = W.USERS || {};
    let match = null;

    Object.keys(users).forEach(function (k) {
      if (str_(k).toLowerCase() === email) match = users[k];
    });

    if (match) {
      // ek naam ho ya list — dono chalte hain
      const arr = (Object.prototype.toString.call(match) === "[object Array]")
        ? match : [match];
      const scope = arr.map(function (x) { return str_(x).toUpperCase(); })
                       .filter(function (x) { return x; });
      u = {
        ok: true, email: email,
        name: scope[0] || "",   // apna naam — call log isi se jayega
        scope: scope,           // ye saare naamon ki party dikhengi
        owner: false
      };
    } else {
      u = { ok: false, email: email, name: "", scope: [], owner: false };
    }
  }

  MEMO.user = u;
  return u;
}


/** Code sheet se: party ka naam -> sales person ka naam */
function salesMap_() {

  const W = CFG.WEB || {};

  // Code sheet me row ghatein-badhein to key badal jayegi aur nayi jodi
  // turant aa jayegi — 3 minute ka intezaar nahi karna padega.
  let key = "PPA_SALESMAP";
  try {
    const s0 = ss_().getSheetByName(W.CODE_SHEET || "Code");
    if (s0) key += "_" + s0.getLastRow();
  } catch (e) {}

  const hit = cacheGet_(key);
  if (hit) return hit;

  const map = {};

  try {
    const sh = ss_().getSheetByName(W.CODE_SHEET || "Code");
    if (sh) {
      const last = sh.getLastRow();
      if (last > 1) {
        const nc = W.CODE_NAME_COL || 2;
        const sc = W.CODE_SALES_COL || 3;
        const vals = sh.getRange(2, 1, last - 1, Math.max(nc, sc)).getDisplayValues();
        vals.forEach(function (r) {
          const nm = str_(r[nc - 1]);
          const sp = str_(r[sc - 1]);
          if (nm && sp) map[nameKey_(nm)] = sp.toUpperCase();
        });
      }
    }
  } catch (e) {}

  /* Party kis sales person ki hai — ye aksar badalta hai, isliye sirf
     3 minute. Turant chahiye to web app me Refresh dabao. */
  cachePut_(key, map, 180);
  return map;
}


/**
 * Kaunsi row is user ko dikhengi.
 *   null  = koi rok nahi (owner, ya sheet me kaam kar raha admin)
 *   {row:true, ...} = sirf yahi row
 */
function allowedRows_(sheet) {

  if (MEMO.allow !== undefined) return MEMO.allow;

  const u = webUser_();

  // Owner ko sab. Jo list me hai hi nahi, uspar sheet ke andar rok nahi
  // lagti (usko sheet ka access mila hai to wo waise bhi sab dekh sakta hai).
  if (!u.ok || u.owner) { MEMO.allow = null; return null; }

  const map = salesMap_();
  const allow = {};
  const scope = (u.scope && u.scope.length) ? u.scope : [u.name];

  partyNamesRaw_(sheet).forEach(function (x) {
    const owner = map[nameKey_(x.n)];
    if (owner && scope.indexOf(owner) >= 0) allow[x.r] = true;
  });

  MEMO.allow = allow;
  return allow;
}


/** Sirf is user ko dikhne wali party */
function partyNames_(sheet) {
  const all = partyNamesRaw_(sheet);
  const allow = allowedRows_(sheet);
  if (!allow) return all;
  return all.filter(function (x) { return allow[x.r]; });
}


/** Sheet ki saari party — bina kisi filter ke */
function partyNamesRaw_(sheet) {

  const key = "PPA_NAMES_" + sheet.getName();
  const lastRow = sheet.getLastRow();

  const hit = cacheGet_(key);
  if (hit && hit.lastRow === lastRow && hit.list) return hit.list;

  const n = Math.max(1, lastRow - CFG.HEADER_ROW);
  const vals = sheet.getRange(CFG.HEADER_ROW + 1, CFG.COL.PARTY, n, 1).getValues();

  const list = [];
  vals.forEach(function (r, i) {
    const nm = str_(r[0]);
    if (nm) list.push({ r: CFG.HEADER_ROW + 1 + i, n: nm });
  });

  cachePut_(key, { lastRow: lastRow, list: list });
  return list;
}


function labels_(sheet) {

  const key = "PPA_LBL_" + sheet.getName();
  const hit = cacheGet_(key);
  if (hit && hit.ly) return hit;

  const h = sheet.getRange(CFG.HEADER_ROW, CFG.COL.LY_QTY, 1, 8).getDisplayValues()[0];

  const out = {
    ly: cleanLabel_(h[0], "Last Year"),
    m1: cleanLabel_(h[2], "Month 1"),
    m2: cleanLabel_(h[4], "Month 2"),
    m3: cleanLabel_(h[6], "Month 3")
  };

  // Sirf 5 minute. Mahina badalte hi naye naam turant dikhein.
  cachePut_(key, out, 300);
  return out;
}


/* ---- yaad rakhne wali cheezein ---- */

function saveCompany(index) {
  try {
    PropertiesService.getUserProperties().setProperty("PPA_COMPANY", String(index));
  } catch (e) {}
}

function getSavedCompany_() {
  try {
    const n = parseInt(props_()["PPA_COMPANY"], 10);
    return (!isNaN(n) && n >= 0 && n < CFG.COMPANIES.length) ? n : 0;
  } catch (e) { return 0; }
}

function getSavedSalesman_() {
  try {
    return props_()["PPA_SALESMAN"] || "";
  } catch (e) { return ""; }
}


/* =========================================================
   CALL LOG
========================================================= */

function logWidth_() {
  const L = CFG.CALL_LOG;
  return Math.max(L.DATE_COL, L.PARTY_COL, L.SALESMAN_COL,
                  L.REMARK_COL || 1, L.OUTCOME_COL || 1,
                  L.CONTACT_COL || 1, L.CONTACT_NO_COL || 1,
                  L.NEXT_COL || 1);
}


/**
 * Padhne ke liye kitni chaudai — sheet me jitne column hain usse zyada
 * mat maango. Naya column (Next Call Date) pehli call log hone par banta
 * hai; usse pehle sheet patli ho sakti hai aur getRange phat jaata.
 */
function logReadWidth_(sh) {
  return Math.min(logWidth_(), sh.getMaxColumns());
}


function copyHdrFormat_(sh, col) {
  const L = CFG.CALL_LOG;
  try {
    sh.getRange(L.HEADER_ROW, L.REMARK_COL)
      .copyFormatToRange(sh, col, col, L.HEADER_ROW, L.HEADER_ROW);
  } catch (e) {}
}


/**
 * Outcome / Contact Person / Contact Number column khud bana deta hai.
 * Jo pehle se bane hue hain, unhe haath nahi lagata.
 */
function ensureCallLogSetup_(sh) {

  const L = CFG.CALL_LOG;

  try {

    const need = logWidth_();

    if (sh.getMaxColumns() < need) {
      sh.insertColumnsAfter(sh.getMaxColumns(), need - sh.getMaxColumns());
    }

    // ---- F : Outcome (dropdown ke saath) ----

    if (L.OUTCOME_COL) {
      const hdr = sh.getRange(L.HEADER_ROW, L.OUTCOME_COL);
      if (!str_(hdr.getDisplayValue())) {

        hdr.setValue("Outcome");
        copyHdrFormat_(sh, L.OUTCOME_COL);

        const rule = SpreadsheetApp.newDataValidation()
          .requireValueInList(L.OUTCOMES, true)
          .setAllowInvalid(true)
          .build();

        sh.getRange(L.HEADER_ROW + 1, L.OUTCOME_COL, L.SETUP_ROWS, 1)
          .setDataValidation(rule);

        sh.setColumnWidth(L.OUTCOME_COL, 180);

        try { CacheService.getScriptCache().remove("PPA_OC"); } catch (e) {}
      }
    }

    // ---- G : Contact Person (khaali, dropdown nahi) ----

    if (L.CONTACT_COL) {
      const h2 = sh.getRange(L.HEADER_ROW, L.CONTACT_COL);
      if (!str_(h2.getDisplayValue())) {
        h2.setValue("Contact Person");
        copyHdrFormat_(sh, L.CONTACT_COL);
        sh.setColumnWidth(L.CONTACT_COL, 165);
      }
    }

    // ---- H : Contact Number (text format + 10 digit validation) ----

    if (L.CONTACT_NO_COL) {

      const h3 = sh.getRange(L.HEADER_ROW, L.CONTACT_NO_COL);

      if (!str_(h3.getDisplayValue())) {

        h3.setValue("Contact Number");
        copyHdrFormat_(sh, L.CONTACT_NO_COL);

        const body = sh.getRange(L.HEADER_ROW + 1, L.CONTACT_NO_COL, L.SETUP_ROWS, 1);
        body.setNumberFormat("@");

        const len = L.CONTACT_NO_LEN || 10;
        const ref = colLetter_(L.CONTACT_NO_COL) + (L.HEADER_ROW + 1);

        const rule2 = SpreadsheetApp.newDataValidation()
          .requireFormulaSatisfied(
            '=OR(LEN(TO_TEXT(' + ref + '))=0, REGEXMATCH(TO_TEXT(' + ref +
            '),"^[0-9]{' + len + '}$"))')
          .setAllowInvalid(false)
          .setHelpText(len + "-digit mobile number only — no +91, no spaces.")
          .build();

        body.setDataValidation(rule2);

        sh.setColumnWidth(L.CONTACT_NO_COL, 145);
      }
    }

    // ---- I : Next Call Date (reminder isi se uthta hai) ----

    if (L.NEXT_COL) {

      const h4 = sh.getRange(L.HEADER_ROW, L.NEXT_COL);

      if (!str_(h4.getDisplayValue())) {

        h4.setValue("Next Call Date");
        copyHdrFormat_(sh, L.NEXT_COL);

        const nb = sh.getRange(L.HEADER_ROW + 1, L.NEXT_COL, L.SETUP_ROWS, 1);
        nb.setNumberFormat(L.DATE_FORMAT || "dd/MM/yyyy");

        const rule3 = SpreadsheetApp.newDataValidation()
          .requireDate()
          .setAllowInvalid(false)
          .setHelpText("Agli call ki tarikh. Khaali chhodo to koi reminder nahi.")
          .build();

        nb.setDataValidation(rule3);

        sh.setColumnWidth(L.NEXT_COL, 140);
      }
    }

  } catch (e) {}
}


/** ⚡ Asli agli khaali row — sirf getLastRow() tak padhta hai. */
function nextLogRow_(sh) {

  const L = CFG.CALL_LOG;
  const last = sh.getLastRow();

  if (last < L.HEADER_ROW + 1) return L.HEADER_ROW + 1;

  const vals = sh.getRange(1, 1, last, logReadWidth_(sh)).getValues();

  for (let i = vals.length - 1; i >= L.HEADER_ROW; i--) {
    if (str_(vals[i][L.DATE_COL - 1]) ||
        str_(vals[i][L.PARTY_COL - 1]) ||
        str_(vals[i][L.SALESMAN_COL - 1])) {
      return i + 2;
    }
  }

  return L.HEADER_ROW + 1;
}


function getSalesmen_() {
  return dropdownList_(CFG.CALL_LOG.SALESMAN_COL, "PPA_SM", CFG.CALL_LOG.SALESMEN);
}


function getOutcomes_() {
  return dropdownList_(CFG.CALL_LOG.OUTCOME_COL, "PPA_OC", CFG.CALL_LOG.OUTCOMES);
}


/** CALL LOG sheet ka handle ek hi baar nikalo, dobara mat dhoondho */
function logSheet_() {
  if (MEMO.logSheet !== undefined) return MEMO.logSheet;
  try {
    MEMO.logSheet = SpreadsheetApp.getActiveSpreadsheet()
                      .getSheetByName(CFG.CALL_LOG.SHEET_NAME) || null;
  } catch (e) { MEMO.logSheet = null; }
  return MEMO.logSheet;
}


function dropdownList_(col, cacheKey, fallback) {

  const L = CFG.CALL_LOG;

  const hit = cacheGet_(cacheKey);
  if (hit && hit.length) return hit;

  let list = [];

  try {
    if (col) {
      const sh = logSheet_();

      if (sh) {
        const rule = sh.getRange(L.HEADER_ROW + 1, col).getDataValidation();

        if (rule) {
          const type = rule.getCriteriaType();
          const vals = rule.getCriteriaValues();

          if (type === SpreadsheetApp.DataValidationCriteria.VALUE_IN_LIST) {
            list = vals[0].map(function (s) { return String(s).trim(); })
                          .filter(function (s) { return s !== ""; });
          }

          if (!list.length &&
              type === SpreadsheetApp.DataValidationCriteria.VALUE_IN_RANGE) {
            list = vals[0].getValues()
                     .map(function (r) { return String(r[0]).trim(); })
                     .filter(function (s) { return s !== ""; });
          }
        }
      }
    }
  } catch (e) {}

  if (!list.length) list = fallback || [];

  cachePut_(cacheKey, list, CFG.LIST_CACHE_SEC);
  return list;
}


/**
 * ⚡ Call history — popup khulne ke BAAD background me chalta hai.
 *
 * Sirf aakhri call nahi, poori list laata hai: kis din, kisne call ki,
 * kya result nikla, kis se baat hui aur kya remark tha.
 * Contact person aur number bhi laata hai, taki form me pehle se bhar jaye.
 */
function getLastCall(party) {

  const L = CFG.CALL_LOG;
  const target = str_(party).toUpperCase();
  if (!target) return null;

  try {
    const sh = logSheet_();
    if (!sh) return null;

    const last = sh.getLastRow();
    if (last < L.HEADER_ROW + 1) return null;

    const vals = sh.getRange(L.HEADER_ROW + 1, 1, last - L.HEADER_ROW, logReadWidth_(sh))
                   .getValues();

    const list = [];
    let lastContact = "";
    let lastContactNo = "";

    vals.forEach(function (r) {

      if (str_(r[L.PARTY_COL - 1]).toUpperCase() !== target) return;

      const raw = r[L.DATE_COL - 1];
      const dateText = (raw instanceof Date)
        ? Utilities.formatDate(raw, Session.getScriptTimeZone(),
                               L.DATE_FORMAT || "dd/MM/yyyy")
        : str_(raw);

      const cp = L.CONTACT_COL ? str_(r[L.CONTACT_COL - 1]) : "";
      const cn = L.CONTACT_NO_COL ? onlyDigits_(r[L.CONTACT_NO_COL - 1]) : "";

      if (cp) lastContact = cp;
      if (cn) lastContactNo = cn;

      const nxr = L.NEXT_COL ? r[L.NEXT_COL - 1] : "";
      const nxTx = (nxr instanceof Date)
        ? Utilities.formatDate(nxr, Session.getScriptTimeZone(),
                               L.DATE_FORMAT || "dd/MM/yyyy")
        : str_(nxr);

      list.push({
        date: dateText,
        salesman: str_(r[L.SALESMAN_COL - 1]),
        remark: L.REMARK_COL ? str_(r[L.REMARK_COL - 1]) : "",
        outcome: L.OUTCOME_COL ? str_(r[L.OUTCOME_COL - 1]) : "",
        contact: cp,
        contactNo: cn,
        next: nxTx
      });
    });

    if (!list.length) return null;

    // nayi call sabse upar
    list.reverse();

    const cap = L.HISTORY_MAX || 8;

    return {
      count: list.length,
      contact: list[0].contact || lastContact,
      contactNo: list[0].contactNo || lastContactNo,
      // aakhri call me jo tarikh hai wahi zinda reminder hai
      next: list[0].next || "",
      list: list.slice(0, cap),
      more: Math.max(0, list.length - cap)
    };

  } catch (e) { return null; }
}


/** Header ke dropdown ke liye — popup khulne ke BAAD load hoti hai */
function getPartyList() {
  try {
    // Web app me "active sheet" hoti hi nahi — wo pehli sheet utha leta
    // hai. Isliye hamesha CFG.WEB.DATA_SHEET wali sheet hi lo.
    const sheet = webSheet_();
    return partyNames_(sheet);
  } catch (e) { return []; }
}


/** Popup ka submit button */
function submitCallLog(payload) {

  const L = CFG.CALL_LOG;
  const len = L.CONTACT_NO_LEN || 10;

  // Web par login kiya hua sales person apne hi naam se log kar sakta hai
  const u = webUser_();
  if (u.ok && !u.owner) payload.salesman = u.name;

  if (!payload || !str_(payload.salesman)) {
    throw new Error("Please select the sales co-ordinator first.");
  }

  // suraksha: doosre ki party me entry na kar sake
  try {
    const allow = allowedRows_(webSheet_());
    if (allow && payload.row && !allow[Number(payload.row)]) {
      throw new Error("This party is not assigned to you.");
    }
  } catch (e) {
    if (e && e.message === "This party is not assigned to you.") throw e;
  }

  if (L.OUTCOME_COL && !str_(payload.outcome)) {
    throw new Error("Please select the call outcome.");
  }

  // ---- contact number: 10 digit check ----

  let contactNo = onlyDigits_(payload.contactNo);

  if (contactNo && contactNo.length > len) {
    contactNo = contactNo.slice(-len);          // +91 laga ho to hata do
  }

  if (contactNo && contactNo.length !== len) {
    throw new Error("Contact number must be " + len + " digits. " +
                    "It has " + contactNo.length + ".");
  }

  // ---- agli call ki tarikh (marzi ki) ----

  let nextDate = null;
  const nxTxt = str_(payload.next);

  if (nxTxt) {
    const m = nxTxt.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);   // date input se
    if (!m) throw new Error("Next call date theek nahi hai.");
    nextDate = new Date(+m[1], +m[2] - 1, +m[3]);
    nextDate.setHours(0, 0, 0, 0);
  }

  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(L.SHEET_NAME);

  if (!sh) {
    throw new Error('Sheet "' + L.SHEET_NAME + '" not found.');
  }

  ensureCallLogSetup_(sh);

  const row = nextLogRow_(sh);

  if (row > sh.getMaxRows()) {
    sh.insertRowsAfter(sh.getMaxRows(), 50);
  }

  const d = new Date();
  d.setHours(0, 0, 0, 0);

  const dateCell = sh.getRange(row, L.DATE_COL);
  dateCell.setValue(d);
  if (L.DATE_FORMAT) dateCell.setNumberFormat(L.DATE_FORMAT);

  sh.getRange(row, L.PARTY_COL).setValue(payload.party || "");

  if (L.CODE_COL && str_(payload.code)) {
    sh.getRange(row, L.CODE_COL).setValue(payload.code);
  }

  sh.getRange(row, L.SALESMAN_COL).setValue(payload.salesman);

  if (L.REMARK_COL && str_(payload.remark)) {
    sh.getRange(row, L.REMARK_COL).setValue(payload.remark);
  }

  if (L.OUTCOME_COL && str_(payload.outcome)) {
    const cell = sh.getRange(row, L.OUTCOME_COL);
    cell.setValue(payload.outcome);
    const colour = (L.OUTCOME_COLORS || {})[payload.outcome];
    if (colour) cell.setBackground(colour);
  }

  if (L.CONTACT_COL && str_(payload.contact)) {
    sh.getRange(row, L.CONTACT_COL).setValue(str_(payload.contact));
  }

  if (L.CONTACT_NO_COL && contactNo) {
    const noCell = sh.getRange(row, L.CONTACT_NO_COL);
    noCell.setNumberFormat("@");
    noCell.setValue(contactNo);
  }

  /* Agli call ki tarikh. Khaali chhodi to kuch nahi likhta — aur yahi
     us party ka purana reminder khatam kar deta hai, kyunki reminder
     hamesha SABSE NAYI call row se padha jaata hai. */
  if (L.NEXT_COL && nextDate) {
    const nxCell = sh.getRange(row, L.NEXT_COL);
    nxCell.setValue(nextDate);
    nxCell.setNumberFormat(L.DATE_FORMAT || "dd/MM/yyyy");
  }

  try {
    PropertiesService.getUserProperties()
      .setProperty("PPA_SALESMAN", payload.salesman);
  } catch (e) {}

  SpreadsheetApp.flush();

  return {
    ok: true,
    row: row,
    date: Utilities.formatDate(d, Session.getScriptTimeZone(),
                               L.DATE_FORMAT || "dd/MM/yyyy"),
    salesman: payload.salesman,
    outcome: str_(payload.outcome),
    contact: str_(payload.contact),
    next: nxTxt ? nxTxt.slice(8, 10) + "/" + nxTxt.slice(5, 7) + "/" + nxTxt.slice(0, 4)
                : ""
  };
}


/* =========================================================
   MAIN
========================================================= */

/* =========================================================
   EK ROW KA POORA HISAB — dialog aur PDF dono yahi use karte hain
========================================================= */

function rowData_(sheet, row) {

  const width = Math.max(sheet.getLastColumn(), 13);
  const v = sheet.getRange(row, 1, 1, width).getDisplayValues()[0];

  const g = function (c) {
    return c && v[c - 1] != null ? String(v[c - 1]).trim() : "";
  };

  const partyName        = g(CFG.COL.PARTY);
  const partyCode        = g(CFG.COL.PARTY_CODE);
  const lastYearItems    = g(CFG.COL.LAST_ITEMS);
  const currentYearItems = g(CFG.COL.CUR_ITEMS);
  const missedItems      = g(CFG.COL.MISSED);

  if (!partyName && !lastYearItems && !currentYearItems && !missedItems) {
    // Web app me getUi() chalta hi nahi — yahan alert mat karo.
    // Bulane wala khud sambhal lega (buildDialog_ alert dikhata hai).
    return null;
  }

  // ---- prev / next / position (cache se) ----

  const rows = partyRows_(sheet);

  const idx = rows.indexOf(row);
  const prevRow = idx > 0 ? rows[idx - 1] : 0;
  const nextRow = (idx >= 0 && idx < rows.length - 1) ? rows[idx + 1] : 0;
  const position = idx >= 0 ? (idx + 1) : 0;

  // ---- numbers ----

  const lyQty = toNumber_(g(CFG.COL.LY_QTY));
  const lyAmt = toNumber_(g(CFG.COL.LY_AMT));
  const m1Qty = toNumber_(g(CFG.COL.M1_QTY));
  const m1Amt = toNumber_(g(CFG.COL.M1_AMT));
  const m2Qty = toNumber_(g(CFG.COL.M2_QTY));
  const m2Amt = toNumber_(g(CFG.COL.M2_AMT));
  const m3Qty = toNumber_(g(CFG.COL.M3_QTY));
  const m3Amt = toNumber_(g(CFG.COL.M3_AMT));

  const lab = labels_(sheet);
  const lyLabel = lab.ly, m1Label = lab.m1, m2Label = lab.m2, m3Label = lab.m3;

  const cur3Qty = m1Qty + m2Qty + m3Qty;
  const cur3Amt = m1Amt + m2Amt + m3Amt;
  const avgQty  = cur3Qty / 3;
  const avgAmt  = cur3Amt / 3;

  /* % QTY (KG) par nikalta hai, amount par nahi — bilkul waise hi
     jaise sheet ka STATUS column aur statusOf_() karte hain. Isse
     sheet aur page dono ek hi number dikhate hain. */
  let dropPct = null;
  if (lyQty > 0)       dropPct = Math.round(((avgQty - lyQty) / lyQty) * 100);
  else if (avgQty > 0) dropPct = 100;

  const gapAmt = Math.max(0, (lyAmt * 3) - cur3Amt);

  // ---- business position: 3 mahine ka actual vs pichle saal ka run rate ----

  // Har mahine ka farak: is saal ka monthly average  vs  pichle saal wahi mahina.
  // Koi anumaan nahi — dono taraf asli data.

  const diffAmt = avgAmt - lyAmt;
  const diffQty = avgQty - lyQty;

  let riskClass, riskCap, riskAmt;

  if (lyAmt === 0 && cur3Amt === 0) {
    riskClass = "dormant";
    riskCap   = "Party dormant";
    riskAmt   = "No business";
  } else if (diffAmt < 0) {
    riskClass = "down";
    riskCap   = "Monthly loss";
    riskAmt   = "▼ " + fmtAmt_(Math.abs(diffAmt));
  } else if (diffAmt > 0) {
    riskClass = "up";
    riskCap   = "Monthly growth";
    riskAmt   = "▲ " + fmtAmt_(diffAmt);
  } else {
    riskClass = "flat";
    riskCap   = "Same as last year";
    riskAmt   = fmtAmt_(0);
  }

  let riskQty = "";

  if (!(lyQty === 0 && cur3Qty === 0)) {
    riskQty = (diffQty < 0 ? "▼ " : diffQty > 0 ? "▲ " : "") +
              fmtQty_(Math.abs(diffQty));
  }

  // ---- khula hisab: kaise nikla, wo saamne dikhe ----

  const calcHtml = (lyAmt === 0 && cur3Amt === 0) ? "" :
    '<div class="calc ' + riskClass + '">' +
      '<div class="calc-head">' +
        '<span>Calculation</span><span>Qty</span><span>Amount</span>' +
      '</div>' +
      '<div class="calc-row">' +
        '<span class="calc-lbl">Avg / month <em>(' + escapeHtml_(lab.m1) + ' + ' +
          escapeHtml_(lab.m2) + ' + ' + escapeHtml_(lab.m3) + ' &divide; 3)</em></span>' +
        '<span class="calc-qty">' + fmtQty_(avgQty) + '</span>' +
        '<span class="calc-amt">' + fmtAmt_(avgAmt) + '</span>' +
      '</div>' +
      '<div class="calc-row">' +
        '<span class="calc-lbl">' + escapeHtml_(lab.ly) +
          ' <em>(Last Year, Current Month)</em></span>' +
        '<span class="calc-qty">' + fmtQty_(lyQty) + '</span>' +
        '<span class="calc-amt">' + fmtAmt_(lyAmt) + '</span>' +
      '</div>' +
      '<div class="calc-row calc-total">' +
        '<span class="calc-lbl">Per Month Order</span>' +
        '<span class="calc-qty">' + escapeHtml_(riskQty) + '</span>' +
        '<span class="calc-amt">' + escapeHtml_(riskAmt) + '</span>' +
      '</div>' +
    '</div>';

  const months = [
    { label: m1Label, qty: m1Qty, amt: m1Amt },
    { label: m2Label, qty: m2Qty, amt: m2Amt },
    { label: m3Label, qty: m3Qty, amt: m3Amt }
  ];

  const zeroMonths = months.filter(function (m) { return m.qty === 0; })
                           .map(function (m) { return m.label; });

  /* Average akela poori kahani nahi batata — jaise 17,051 / 1,578 / 35,254
     me June ka gaddha average me chhup jaata hai. Isliye har mahine ko party
     ke apne sabse achhe mahine se milakar dekhte hain. */

  /* Zero agar sirf shuru me hain (baad me nahi) aur pichle saal bhi kuch
     nahi tha, to party girr nahi rahi — abhi shuru hui hai. */
  const gapAfter = (m2Qty === 0 && m1Qty > 0) ||
                   (m3Qty === 0 && (m1Qty > 0 || m2Qty > 0));
  const isNew = (lyQty === 0 && lyAmt === 0 && cur3Qty > 0 && !gapAfter);

  const bestMon = Math.max(m1Qty, m2Qty, m3Qty);
  const lowCut  = bestMon * ((CFG.STATUS && CFG.STATUS.LOW_PCT ? CFG.STATUS.LOW_PCT : 20) / 100);

  const lowMonths = months.filter(function (m) {
    return m.qty > 0 && bestMon > 0 && m.qty < lowCut;
  }).map(function (m) { return m.label; });

  // ---- 🧹 naam saaf karke list banao ----

  const lastList = uniqItems_(splitItems_(lastYearItems));
  const curList  = uniqItems_(splitItems_(currentYearItems));

  const sheetMissed = uniqItems_(splitItems_(missedItems));
  const missedList  = missedFrom_(lastList, curList);   // yahi asli hai

  const mismatch = missedItems ? !sameSet_(sheetMissed, missedList) : false;

  const bigDrop = (dropPct !== null && dropPct <= -CFG.DROP_ALERT_PCT);

  // ---- priority ----

  let priority, priClass, priReason;

  if (cur3Qty === 0 && lyQty === 0 && lyAmt === 0) {
    priority = "DORMANT"; priClass = "p-dormant";
    priReason = "No business last year or this year";

  } else if (cur3Qty === 0) {
    priority = "CRITICAL"; priClass = "p-critical";
    priReason = "No KG billed in 3 months";

  } else if (isNew) {
    priority = "NEW"; priClass = "p-new";
    priReason = "Recently started buying from us";

  } else if (missedList.length && bigDrop) {
    priority = "HIGH"; priClass = "p-high";
    priReason = missedList.length + " items stopped + average down " +
                (Math.abs(dropPct) > 999 ? "999%+" : Math.abs(dropPct) + "%") +
                " (KG)";

  } else if (missedList.length || bigDrop) {
    priority = "MEDIUM"; priClass = "p-medium";
    priReason = missedList.length
      ? missedList.length + " items stopped this year"
      : "Monthly average down " +
        (Math.abs(dropPct) > 999 ? "999%+" : Math.abs(dropPct) + "%") + " (KG)";

  } else if (lowMonths.length) {
    priority = "MEDIUM"; priClass = "p-medium";
    priReason = lowMonths.join(", ") + " order was unusually low";

  } else {
    priority = "HEALTHY"; priClass = "p-healthy";
    priReason = "Items active, average steady";
  }

  // ---- follow-up kyu ----

  const reasons = [];

  if (priority === "DORMANT") {
    reasons.push("No business at all \u2014 neither in " + lyLabel + " nor in " +
      m1Label + "\u2013" + m3Label + ". Check whether the party is still trading, " +
      "and which supplier they are buying from.");
  }

  if (cur3Qty === 0 && priority !== "DORMANT") {
    reasons.push("No billing at all in " + m1Label + ", " + m2Label + " and " +
      m3Label + ". Check whether the party has moved to another supplier.");
  } else if (zeroMonths.length) {
    reasons.push("No billing at all in " + zeroMonths.join(" and ") + ".");
  }

  if (isNew) {
    reasons.push("This is a newly started account \u2014 nothing was purchased in " +
      lyLabel + " last year. Now is the right time to build the relationship: keep " +
      "rate, quality and delivery tight so the next order is secured.");
  }

  if (lowMonths.length) {
    reasons.push("Order in " + lowMonths.join(" and ") + " was far below the " +
      "other months (" +
      months.filter(function (m) { return lowMonths.indexOf(m.label) >= 0; })
            .map(function (m) { return m.label + " " + fmtQty_(m.qty); }).join(", ") +
      " against a best of " + fmtQty_(bestMon) + "). Ask what happened that month " +
      "\u2014 did they buy elsewhere, or was there no requirement?");
  }

  if (missedList.length) {
    reasons.push(missedList.length +
      " item(s) bought last year have not been repeated this year.");
  }

  if (lyQty > 0 && cur3Qty === 0) {
    reasons.push("Same month last year the party lifted " + fmtQty_(lyQty) +
      " (" + fmtAmt_(lyAmt) + "). That entire volume is at risk.");
  }

  if (cur3Qty > 0 && bigDrop) {
    reasons.push("Monthly average is down " + Math.abs(dropPct) + "% in KG against " +
      lyLabel + " (" + fmtQty_(avgQty) + " vs " + fmtQty_(lyQty) +
      "). Look for a rate, quality or credit reason.");
  }

  if (diffAmt < 0 && cur3Qty > 0) {
    reasons.push(fmtAmt_(Math.abs(diffAmt)) + " (" + fmtQty_(Math.abs(diffQty)) +
      ") less business every month compared to last year.");
  }

  if (!reasons.length) {
    reasons.push("Buying pattern looks steady. Keep the relationship warm and " +
      "push the grades they have not taken yet.");
  }

  // ---- kya puchna hai ----

  const asks = [
    "Is our rate competitive against what they get elsewhere?",
    "Any complaint on GSM, BF, quality or delivery time?",
    "Is outstanding or credit period holding back new orders?",
    "What is their requirement for the coming month?"
  ];

  if (missedList.length) {
    asks.push("Can we push " + missedList[0] + " with a trial order?");
  }

  // ---- month bars ----

  const maxQty = Math.max(m1Qty, m2Qty, m3Qty, 1);

  const monthRows = months.map(function (m) {
    const pct = m.qty === 0 ? 2 : Math.max(4, Math.round((m.qty / maxQty) * 100));
    return '<div class="m-row' + (m.qty === 0 ? ' m-zero' : '') + '">' +
             '<div class="m-name">' + escapeHtml_(m.label) + '</div>' +
             '<div class="m-track"><div class="m-bar" style="width:' + pct + '%"></div></div>' +
             '<div class="m-qty">' + fmtQty_(m.qty) + '</div>' +
             '<div class="m-amt">' + fmtAmt_(m.amt) + '</div>' +
           '</div>';
  }).join("");

  // ---- trend ----

  /* Chip par hi likh dete hain ki % kis cheez ka hai. Pehle sirf
     "\u25BC 34% vs Sep-25" likha tha — dekhne wale ko pata hi nahi
     chalta tha ki ye KG ka hai ya rupaye ka. */

  const trendTip = ' title="Avg / month ' + fmtQty_(avgQty) + '  vs  ' +
    lyLabel + ' (last year, same month) ' + fmtQty_(lyQty) +
    '.  Ye % KG par hai, rupaye par nahi \u2014 sheet ke STATUS column jaisa hi."';

  let trendVal, trendCls;

  if (dropPct === null) {
    trendCls = "flat";
    trendVal = "No base data";
  } else if (dropPct < 0) {
    trendCls = "down";
    trendVal = "\u25BC " +
      (Math.abs(dropPct) > 999 ? "999%+" : Math.abs(dropPct) + "%");
  } else if (dropPct > 0) {
    // base chhota ho to % phat jaata hai (jaise 808 KG par 2123%).
    // 999 se upar sirf "999%+" — asli farak neeche risk box me
    // KG aur \u20B9 dono me saaf likha hi hota hai.
    trendCls = "up";
    trendVal = "\u25B2 " + (dropPct > 999 ? "999%+" : dropPct + "%");
  } else {
    trendCls = "flat";
    trendVal = "0% \u00B7 same";
  }

  const trendChip =
    '<span class="trend ' + trendCls + '"' + trendTip + '>' +
      '<i>Avg KG / month  vs  ' + escapeHtml_(lyLabel) + '</i>' +
      trendVal +
    '</span>';

  // ---- legend ----

  const legend = [
    ["NEW",      "d-new",     "Nothing last year, purchasing has just begun"],
    ["DORMANT",  "d-dormant", "No business last year or this year"],
    ["CRITICAL", "d-crit",    "No KG billed in 3 months"],
    ["HIGH",     "d-high",    "Items stopped + average KG " + CFG.DROP_ALERT_PCT + "%+ down"],
    ["MEDIUM",   "d-med",     "Either items stopped, or average KG " + CFG.DROP_ALERT_PCT + "%+ down"],
    ["HEALTHY",  "d-healthy", "Items active, average steady"],
    ["UNEVEN",   "d-med",     "A month fell below " +
                              (CFG.STATUS && CFG.STATUS.LOW_PCT ? CFG.STATUS.LOW_PCT : 20) +
                              "% of their best month"]
  ];

  const legendRows = legend.map(function (l) {
    return '<div class="lg-row' + (l[0] === priority ? ' on' : '') + '">' +
             '<span class="lg-dot ' + l[1] + '"></span>' +
             '<span class="lg-key">' + l[0] + '</span>' +
             '<span class="lg-rule">' + escapeHtml_(l[2]) + '</span>' +
           '</div>';
  }).join("");

  // ---- internal note ----

  const note = [];
  note.push("FOLLOW-UP  |  " + (partyName || "Unknown Party") + "  (Row " + row + ")");
  note.push("Priority: " + priority + "  —  " + priReason);
  note.push("");
  note.push(lyLabel + " (last year) : " + fmtQty_(lyQty) + "  |  " + fmtAmt_(lyAmt));
  note.push(m1Label + " + " + m2Label + " + " + m3Label + " : " +
            fmtQty_(cur3Qty) + "  |  " + fmtAmt_(cur3Amt));
  note.push("Monthly average : " + fmtQty_(avgQty) +
            (dropPct === null ? "" : " (" + (dropPct > 0 ? "+" : "") + dropPct +
                                     "% vs " + lyLabel + ")") +
            "  |  " + fmtAmt_(avgAmt));

  months.forEach(function (m) {
    note.push("   " + m.label + " : " + fmtQty_(m.qty) + "  |  " + fmtAmt_(m.amt));
  });

  if (missedList.length) {
    note.push("");
    note.push("Stopped items (" + missedList.length + "):");
    missedList.forEach(function (i, n) { note.push("  " + (n + 1) + ". " + i); });
  }

  note.push("");
  note.push("Why follow up:");
  reasons.forEach(function (r) { note.push("  - " + r); });
  note.push("");
  note.push("Ask the party:");
  asks.forEach(function (a) { note.push("  - " + a); });

  const copyText = note.join("\n");

  // ---- whatsapp ----

  const mobile = CFG.MOBILE_COL ? cleanMobile_(g(CFG.MOBILE_COL)) : "";

  const monthsText = lab.m1 + ", " + lab.m2 + " aur " + lab.m3;

  const waList = CFG.COMPANIES.map(function (co) {
    return {
      name: co,
      msg: whatsappMessage_(co, missedList, cur3Qty, bigDrop, monthsText,
                            priority === "DORMANT")
    };
  });

  return {
    partyName: partyName, partyCode: partyCode,
    lastYearItems: lastYearItems, currentYearItems: currentYearItems,
    missedItems: missedItems,
    rows: rows, position: position, prevRow: prevRow, nextRow: nextRow,
    lyQty: lyQty, lyAmt: lyAmt,
    cur3Qty: cur3Qty, cur3Amt: cur3Amt, avgQty: avgQty, avgAmt: avgAmt,
    dropPct: dropPct, gapAmt: gapAmt, diffAmt: diffAmt, diffQty: diffQty,
    riskClass: riskClass, riskCap: riskCap, riskAmt: riskAmt,
    riskQty: riskQty, calcHtml: calcHtml,
    lab: lab, months: months, zeroMonths: zeroMonths,
    lastList: lastList, curList: curList,
    sheetMissed: sheetMissed, missedList: missedList, mismatch: mismatch,
    bigDrop: bigDrop,
    priority: priority, priClass: priClass, priReason: priReason,
    reasons: reasons, asks: asks,
    monthRows: monthRows, trendChip: trendChip, legendRows: legendRows,
    copyText: copyText, mobile: mobile, waList: waList
  };
}


function buildDialog_(sheet, row) {

  const page = pageFor_(sheet, row);

  if (!page) {
    SpreadsheetApp.getUi().alert("No data found in this row.");
    return;
  }

  SpreadsheetApp.getUi().showModalDialog(
    HtmlService.createHtmlOutput(page.html).setWidth(700).setHeight(775),
    "\uD83D\uDCCB Party Purchase Analysis"
  );
}


/**
 * ⚡ Popup khule bina sirf naye row ka content laata hai.
 *
 * Pehle ◀ ▶ dabane par poora dialog band hokar dobara banta tha — usme
 * Google ko iframe/sandbox naya khada karna padta hai, jo sabse dheemi
 * cheez hai. Ab dialog khula rehta hai aur andar ka hissa badal jaata hai.
 * Style aur script dobara bhejne ki zarurat nahi, isliye hata diye jaate hain.
 */
function getRow(row, mode) {

  try {

    const u = webUser_();
    if (!u.ok) return { ok: false, msg: "No access." };

    // suraksha: apni party ke bahar ki row maang li to mana kar do
    const allow = allowedRows_(webSheet_());
    if (allow && !allow[row]) return { ok: false, msg: "This party is not assigned to you." };

    const sheet = webSheet_();
    const page = pageFor_(sheet, row, mode || "web");

    if (!page) return { ok: false, msg: "No data found for this row." };

    return {
      ok: true,
      html: page.html
              .replace(/<style>[\s\S]*?<\/style>/, "")
              .replace(/<script>[\s\S]*?<\/script>/, ""),
      data: page.data
    };

  } catch (e) {
    return { ok: false, msg: e.message };
  }
}


/* =========================================================
   STATUS — sheet ke formula jaisa hi hisab, JS me
   (list page aur sheet dono ek jaisa jawab dein)
========================================================= */

function statusOf_(lyQty, q) {

  const S    = CFG.STATUS || {};
  const RED  = CFG.DROP_ALERT_PCT || 40;
  const WARN = S.WARN_PCT || 15;
  const LOWF = (S.LOW_PCT || 20) / 100;

  const cur   = q[0] + q[1] + q[2];
  const avg   = cur / 3;
  const zeros = q.filter(function (x) { return x === 0; }).length;
  const best  = Math.max(q[0], q[1], q[2]);

  const gapAfter = (q[1] === 0 && q[0] > 0) ||
                   (q[2] === 0 && (q[0] > 0 || q[1] > 0));
  const isNew = (lyQty === 0 && cur > 0 && !gapAfter);

  const low = q.filter(function (x) {
    return x > 0 && best > 0 && x < best * LOWF;
  }).length;

  const drop = lyQty > 0 ? Math.round(((avg - lyQty) / lyQty) * 100)
                         : (avg > 0 ? 100 : 0);

  const gap = Math.max(0, Math.round(lyQty - avg));

  let label, kind;

  if (cur === 0 && lyQty === 0) { label = "DORMANT \u00B7 NO BUSINESS"; kind = "dormant"; }
  else if (cur === 0)           { label = "NO ORDER \u00B7 3 MONTHS";   kind = "red"; }
  else if (isNew)               { label = "NEW \u00B7 RECENTLY STARTED"; kind = "fresh"; }
  else if (zeros >= 2)          { label = "DOWN \u00B7 " + zeros + " MONTHS NIL"; kind = "red"; }
  else if (drop <= -RED)        { label = "DOWN " + Math.abs(drop) + "%"; kind = "red"; }
  else if (zeros === 1)         { label = "WATCH \u00B7 1 MONTH NIL"; kind = "amber"; }
  else if (drop <= -WARN)       { label = "WATCH \u00B7 DOWN " + Math.abs(drop) + "%"; kind = "amber"; }
  else if (low >= 1)            { label = "UNEVEN \u00B7 " + low + " MONTH LOW"; kind = "amber"; }
  else if (drop >= 15)          { label = "UP " + formatIndian_(avg - lyQty) + " KG"; kind = "green"; }
  else                          { label = "STEADY"; kind = "green"; }

  return { label: label, kind: kind, gap: gap, cur3: cur, avg: avg };
}


/* =========================================================
   LIST — sales person ko apni saari party ek saath
========================================================= */

const KIND_RANK = { red: 0, amber: 1, fresh: 2, dormant: 3, green: 4 };


function listData_(sheet) {

  // 45 second ki cache — page baar-baar khole to turant khule, par data
  // itna purana bhi na ho ki galat lage.
  const u = webUser_();
  const ck = "PPA_LIST_" + (u.name || "X") + "_" + sheet.getLastRow();

  const hit = cacheGet_(ck);
  if (hit) return hit;

  const C = CFG.COL;
  const allow = allowedRows_(sheet);
  const lastRow = sheet.getLastRow();

  if (lastRow <= CFG.HEADER_ROW) return [];

  const n = lastRow - CFG.HEADER_ROW;
  const vals = sheet.getRange(CFG.HEADER_ROW + 1, 1, n, 13).getDisplayValues();

  const out = [];

  vals.forEach(function (r, i) {

    const row = CFG.HEADER_ROW + 1 + i;
    if (allow && !allow[row]) return;

    const name = str_(r[C.PARTY - 1]);
    if (!name) return;

    const lyQty = toNumber_(r[C.LY_QTY - 1]);
    const lyAmt = toNumber_(r[C.LY_AMT - 1]);

    const q = [toNumber_(r[C.M1_QTY - 1]),
               toNumber_(r[C.M2_QTY - 1]),
               toNumber_(r[C.M3_QTY - 1])];

    const a = [toNumber_(r[C.M1_AMT - 1]),
               toNumber_(r[C.M2_AMT - 1]),
               toNumber_(r[C.M3_AMT - 1])];

    const st = statusOf_(lyQty, q);

    out.push({
      r: row, n: name,
      lq: lyQty, la: lyAmt,
      q: q, a: a,                       // teeno mahine alag-alag
      cq: st.cur3, ca: a[0] + a[1] + a[2],
      s: st.label, k: st.kind, g: st.gap
    });
  });

  // sabse zaruri upar : pehle rang, phir sabse bada nuksan
  out.sort(function (x, y) {
    const d = (KIND_RANK[x.k] || 9) - (KIND_RANK[y.k] || 9);
    return d !== 0 ? d : (y.g - x.g);
  });

  cachePut_(ck, out, 45);
  return out;
}


/* =========================================================
   WEB APP  —  har sales person ko sirf apni party
========================================================= */

/** Badge par kya likha jaye — team ho to saare naam */
function whoText_(u) {
  if (!u || u.owner) return "All parties";
  const sc = (u.scope && u.scope.length) ? u.scope : [u.name];
  return sc.join(" + ");
}


function webSheet_() {
  if (MEMO.sheet) return MEMO.sheet;
  const nm = (CFG.WEB && CFG.WEB.DATA_SHEET) || "";
  MEMO.sheet = (nm && ss_().getSheetByName(nm)) || ss_().getActiveSheet();
  return MEMO.sheet;
}


function denyPage_(u) {

  const mail = u.email ? escapeHtml_(u.email) : "(no email found)";

  return HtmlService.createHtmlOutput(
    '<div style="font-family:Segoe UI,Arial,sans-serif;max-width:520px;' +
    'margin:60px auto;padding:28px 30px;border:1px solid #e2e8f0;' +
    'border-radius:14px;box-shadow:0 12px 30px -18px rgba(16,40,74,.5)">' +
      '<div style="font-size:11px;letter-spacing:1.4px;color:#93a5b8;">' +
        'PARTY INSIGHTS</div>' +
      '<h2 style="margin:6px 0 14px;color:#0d2a50;font-size:20px;">' +
        'No access</h2>' +
      '<p style="font-size:13px;color:#42607f;line-height:1.65;">' +
        'You are signed in as <b>' + mail + '</b>, which is not on the list.' +
      '</p>' +
      '<p style="font-size:13px;color:#42607f;line-height:1.65;">' +
        'Please sign in with your company account. If you are the owner, add ' +
        'your email to <b>WEB.OWNERS</b> in the script CFG.' +
      '</p>' +
    '</div>'
  ).setTitle((CFG.WEB && CFG.WEB.TITLE) || "Party Insights");
}


/**
 * COMP sheet ka poora view — jaisa sheet me hai waisa hi, par sirf
 * apni party. Sirf dekhne ke liye; bharna dashboard se hota hai.
 */
function sheetPage_(user) {

  const sheet = webSheet_();
  const url   = webUrl_();
  const allow = allowedRows_(sheet);

  /* Bana hua page 45 second cache — dobara kholne par turant khule */
  const hck = "PPA_SHEETHTML_" + (user.name || "X") + "_" + sheet.getLastRow();
  const hot = cacheGet_(hck);

  if (hot) {
    return HtmlService.createHtmlOutput(hot)
      .setTitle((CFG.WEB && CFG.WEB.TITLE) || "Party Insights")
      .addMetaTag("viewport", "width=device-width, initial-scale=1");
  }

  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();

  const all = sheet.getRange(1, 1, lastRow, lastCol).getDisplayValues();
  const head = all[CFG.HEADER_ROW - 1] || [];

  // sirf apni row
  const body = [];
  for (let i = CFG.HEADER_ROW; i < all.length; i++) {
    const rowNo = i + 1;
    if (allow && !allow[rowNo]) continue;
    if (!str_(all[i][CFG.COL.PARTY - 1])) continue;
    body.push({ r: rowNo, v: all[i] });
  }

  // jo column bilkul nahi dikhane (N wale helper waghairah)
  const drop = {};
  ((CFG.WEB && CFG.WEB.DROP_COLS) || []).forEach(function (c) { drop[c - 1] = true; });

  // jo column poori tarah khaali hain unhe bhi chhod do
  const keep = [];
  for (let c = 0; c < lastCol; c++) {
    if (drop[c]) continue;
    if (c === CFG.COL.PARTY - 1) { keep.push(c); continue; }
    if (str_(head[c]) === "" ) {
      let any = false;
      for (let j = 0; j < body.length && !any; j++) if (str_(body[j].v[c])) any = true;
      if (!any) continue;
    }
    let any2 = str_(head[c]) !== "";
    for (let j = 0; j < body.length && !any2; j++) if (str_(body[j].v[c])) any2 = true;
    if (any2) keep.push(c);
  }

  const KC = {
    "NO ORDER":  { bg: "#fde3e0", fc: "#8c1109" },
    "DOWN":      { bg: "#fde3e0", fc: "#8c1109" },
    "WATCH":     { bg: "#fdeed3", fc: "#7a4600" },
    "UNEVEN":    { bg: "#fdeed3", fc: "#7a4600" },
    "NEW":       { bg: "#dbe9fb", fc: "#123f7a" },
    "DORMANT":   { bg: "#e3e8ee", fc: "#3b4757" },
    "UP":        { bg: "#d8f2e4", fc: "#08512f" },
    "STEADY":    { bg: "#d8f2e4", fc: "#08512f" }
  };

  const stCol = (CFG.STATUS && CFG.STATUS.COL) ? CFG.STATUS.COL - 1 : -1;

  const paint = function (txt) {
    const t = str_(txt).replace(/[^A-Z ]/g, "").trim();
    const k = Object.keys(KC).filter(function (x) { return t.indexOf(x) >= 0; })[0];
    return k ? KC[k] : null;
  };

  // laal / narangi wale nishan dhadkenge, baaki shaant
  const kindOf = function (txt) {
    const t = str_(txt).toUpperCase();
    // WATCH pehle dekho — "WATCH \u00B7 DOWN 23%" me DOWN hai par wo narangi hai
    if (t.indexOf("WATCH") >= 0 || t.indexOf("UNEVEN") >= 0) return "amber";
    if (t.indexOf("NO ORDER") >= 0 || t.indexOf("DOWN") >= 0) return "red";
    return "";
  };

  const hideSet = {};
  ((CFG.WEB && CFG.WEB.HIDE_COLS) || []).forEach(function (c) { hideSet[c - 1] = true; });

  let hidden = 0;
  keep.forEach(function (c) { if (hideSet[c]) hidden++; });

  const cls = function (c, base) {
    const k = [];
    if (base) k.push(base);
    if (c === CFG.COL.PARTY - 1) k.push("stick");
    if (hideSet[c]) k.push("itm");
    return k.length ? ' class="' + k.join(" ") + '"' : "";
  };

  /* Sorting ke liye: jo khaana asli me number hai usme chhupa hua asli
     number bhi rakh dete hain. "63,884 KG" / "₹ 19,08,977" ko browser
     dobara padhne ki koshish nahi karega. */
  const dv = function (v) {
    const t = str_(v).replace(/kg/ig, "");
    return (t && !/[A-Za-z]/.test(t) && /[0-9]/.test(t))
      ? ' data-v="' + toNumber_(v) + '"' : "";
  };

  const ths = keep.map(function (c, i) {
    return '<th' + cls(c, "sortable") + ' data-i="' + i + '" ' +
           'title="Click to sort">' +
           escapeHtml_(str_(head[c]) || "\u00A0") +
           '<span class="ar">\u25BE</span></th>';
  }).join("");

  const trs = body.map(function (b, bi) {
    const tds = keep.map(function (c) {
      const v = str_(b.v[c]);
      if (c === CFG.COL.PARTY - 1) return '<td' + cls(c, "nm") + '>' + escapeHtml_(v) + '</td>';
      if (c === stCol) {
        const s = paint(v);
        const k = kindOf(v);
        const dot = k === "red" ? "#e8453c" : (k === "amber" ? "#f0921f" : "");
        return '<td' + cls(c) + '>' + (v ? '<span class="st' +
               (k ? " k-" + k : "") + '" style="background:' +
               (s ? s.bg : "#eef2f7") + ';color:' + (s ? s.fc : "#5b6f86") + '">' +
               (dot ? '<i class="pd" style="background:' + dot + '"></i>' : "") +
               escapeHtml_(v) + '</span>' : "") + '</td>';
      }
      if (hideSet[c]) return '<td' + cls(c, "long") + ' title="' + escapeHtml_(v) + '">' +
                             escapeHtml_(v) + '</td>';

      // Tarikh wale khaane me "Y" ka matlab us din call hui thi
      if (v.toUpperCase() === "Y") {
        return '<td' + cls(c, "yes") + ' title="Call done">\u2713</td>';
      }

      return '<td' + cls(c, "num") + dv(v) + '>' + escapeHtml_(v) + '</td>';
    }).join("");
    return '<tr data-r="' + b.r + '" data-i="' + bi + '">' + tds + '</tr>';
  }).join("");

  const html = slimHtml_(`
<!DOCTYPE html><html><head><base target="_top">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="preload" as="style"
  href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap"
  onload="this.rel='stylesheet'">
<style>
 *{box-sizing:border-box}
 body{margin:0;background:#eef2f9;color:#1f3350;letter-spacing:-.01em;
  font-family:"Inter","Segoe UI",Roboto,Arial,sans-serif;-webkit-font-smoothing:antialiased}
 .top{position:sticky;top:0;z-index:20;padding:13px 18px;background:rgba(250,252,255,.96);
  backdrop-filter:blur(14px);border-bottom:1px solid rgba(31,55,80,.12);
  display:flex;align-items:center;gap:13px;flex-wrap:wrap}
 .top::before{content:"";position:absolute;top:0;left:0;right:0;height:3px;
  background:linear-gradient(90deg,#ef4444,#f59e0b,#3b82f6,#22c55e)}
 .brand{font-size:14px;font-weight:800;color:#0d2a50;white-space:nowrap}
 .who{font-size:10px;font-weight:800;letter-spacing:.8px;text-transform:uppercase;
  color:#1d4ed8;background:linear-gradient(180deg,#e8f0fe,#dbe7fd);
  border:1px solid rgba(37,99,235,.28);padding:5px 11px;border-radius:999px}
 .tab{padding:8px 14px;border-radius:10px;cursor:pointer;font-family:inherit;font-size:11.5px;
  font-weight:700;color:#3f6285;border:1px solid rgba(31,55,80,.16);
  background:linear-gradient(180deg,#fff,#f1f6fd);text-decoration:none}
 .tab.on{background:linear-gradient(150deg,#5090f8,#2350c6);color:#fff;border-color:transparent}
 .find{flex:1;min-width:180px;padding:9px 12px;border-radius:10px;font-family:inherit;
  font-size:12px;border:1px solid rgba(31,55,80,.18);background:#fff}
 .find:focus{outline:none;border-color:#2563eb;box-shadow:0 0 0 3px rgba(37,99,235,.16)}
 .scroll{overflow:auto;max-height:calc(100vh - 64px)}
 table{border-collapse:separate;border-spacing:0;white-space:nowrap}
 th{position:sticky;top:0;z-index:10;background:#bf9000;font-size:12px;font-weight:800;
  letter-spacing:.2px;color:#1f1500;padding:11px;text-align:center;white-space:nowrap;
  vertical-align:middle;
  border-bottom:2px solid rgba(0,0,0,.20);border-right:1px solid rgba(0,0,0,.10)}
 td{padding:10px 11px;font-size:12px;vertical-align:middle;
  border-bottom:1px solid rgba(31,55,80,.10);
  border-right:1px solid rgba(31,55,80,.05);font-variant-numeric:tabular-nums}
 td.num{text-align:right;color:#0d2a50;font-weight:700}
 tbody tr:nth-child(even) td{background:#f7fafe}
 .stick{position:sticky;left:0;z-index:11;background:#fff;text-align:left;
  box-shadow:2px 0 6px -3px rgba(16,40,74,.35)}
 tbody tr:nth-child(even) .stick{background:#f7fafe}
 th.stick{z-index:12;background:#bf9000;text-align:left}
 .nm{font-weight:800;color:#1155cc;cursor:pointer;font-size:12.5px}
 tbody tr:hover td{background:#e8f1ff}
 tbody tr:hover .stick{background:#e8f1ff}
 /* jis din call hui ---- hara khaana */
 td.yes{background:#2fae63 !important;color:#fff;text-align:center;font-weight:800;
  font-size:13px;text-shadow:0 1px 2px rgba(0,0,0,.25)}
 tbody tr:nth-child(even) td.yes{background:#2aa15c !important}
 tbody tr:hover td.yes{background:#259252 !important}

 .st{display:inline-flex;align-items:center;padding:4px 10px;border-radius:999px;
  font-size:10.5px;font-weight:800}
 .pd{display:inline-block;width:8px;height:8px;border-radius:50%;
  margin-right:7px;flex-shrink:0}
 .st.k-red .pd{animation:pulseR 1.5s ease-out infinite}
 @keyframes pulseR{
   0%  {box-shadow:0 0 0 0 rgba(232,69,60,.85); transform:scale(1)}
   55% {box-shadow:0 0 0 8px rgba(232,69,60,0); transform:scale(1.25)}
   100%{box-shadow:0 0 0 0 rgba(232,69,60,0);   transform:scale(1)}
 }
 .st.k-amber .pd{animation:pulseA 2.4s ease-out infinite}
 @keyframes pulseA{
   0%  {box-shadow:0 0 0 0 rgba(240,146,31,.7)}
   60% {box-shadow:0 0 0 7px rgba(240,146,31,0)}
   100%{box-shadow:0 0 0 0 rgba(240,146,31,0)}
 }
 /* animation band ho tab bhi nishan jhilmilata rahe */
 @media (prefers-reduced-motion: reduce){
   .st.k-red .pd{animation:fadeR 1.6s ease-in-out infinite;box-shadow:none}
   .st.k-amber .pd{animation:fadeR 2.6s ease-in-out infinite;box-shadow:none}
   @keyframes fadeR{ 0%,100%{opacity:1} 50%{opacity:.25} }
 }
 .itm{display:none}
 body.show-itm .itm{display:table-cell}
 td.long{max-width:340px;white-space:normal;font-size:10.5px;color:#42607f;line-height:1.45}

 /* ---- column par click karke sorting ---- */
 th.sortable{cursor:pointer;user-select:none;-webkit-user-select:none}
 th.sortable:hover{background:#a87e00;color:#fff}
 th .ar{margin-left:5px;font-size:9px;opacity:.30}
 th.on{background:#8a6a00;color:#fff}
 th.on .ar{opacity:1}
</style></head><body>

<div class="top">
  <div class="brand">◆ ${escapeHtml_(CFG.WEB.TITLE || "Party Insights")}</div>
  <div class="who">${escapeHtml_(whoText_(user))}</div>
  <a class="tab" href="${url}">Priority list</a>
  <a class="tab on" href="${url}?view=sheet">Sheet view</a>
  <a class="tab" href="${url}?view=dash">📊 Calls</a>
  ${hidden ? '<button class="tab" id="itmBtn" type="button">Show item names</button>' : ''}
  <button class="tab" id="rfBtn" type="button" title="Reload the latest data">&#8635; Refresh</button>
  <input class="find" id="find" type="text" placeholder="Search party name…">
</div>

<div class="scroll">
  <table><thead><tr>${ths}</tr></thead><tbody id="tb">${trs}</tbody></table>
</div>

<script>
 var URL = ${JSON.stringify(url)};
 var SELF = URL + "?view=sheet";
 var rows = [].slice.call(document.querySelectorAll("#tb tr"));

 document.getElementById("rfBtn").addEventListener("click", function () {
   this.textContent = "Loading\u2026";
   window.open(SELF + "&fresh=1", "_top");
 });

 var leftAt = 0;
 document.addEventListener("visibilitychange", function () {
   if (document.hidden) { leftAt = Date.now(); return; }
   if (leftAt && Date.now() - leftAt > 120000) window.open(SELF, "_top");
 });

 document.getElementById("find").addEventListener("input", function () {
   var q = this.value.toUpperCase().trim();
   rows.forEach(function (t) {
     var nm = t.querySelector(".nm");
     var n = nm ? nm.textContent.toUpperCase() : "";
     t.style.display = (!q || n.indexOf(q) >= 0) ? "" : "none";
   });
 });

 rows.forEach(function (t) {
   var nm = t.querySelector(".nm");
   if (nm) nm.addEventListener("click", function () {
     window.open(URL + "?row=" + t.getAttribute("data-r"), "_top");
   });
 });

 var ib = document.getElementById("itmBtn");
 if (ib) ib.addEventListener("click", function () {
   var on = document.body.classList.toggle("show-itm");
   ib.textContent = on ? "Hide item names" : "Show item names";
   ib.classList.toggle("on", on);
 });

 /* =======================================================
    SORTING — Qty / Amount ya kisi bhi column par click
      1st click : bada se chhota (descending)
      2nd click : chhota se bada
      3rd click : wapas sheet wala order
    ======================================================= */

 var tb = document.getElementById("tb");
 var ths = [].slice.call(document.querySelectorAll("th.sortable"));
 var sCol = -1, sDir = -1;

 function cellVal(tr, i) {
   var td = tr.children[i];
   if (!td) return null;
   var v = td.getAttribute("data-v");
   if (v === null) {
     var t = (td.textContent || "").trim().toUpperCase();
     return t === "" ? null : t;
   }
   var n = parseFloat(v);
   return isNaN(n) ? null : n;
 }

 function isNumCol(i) {
   for (var j = 0; j < rows.length; j++) {
     var td = rows[j].children[i];
     if (td && td.getAttribute("data-v") !== null) return true;
   }
   return false;
 }

 function cmpAsc(a, b) {
   if (typeof a === "number" && typeof b === "number") return a - b;
   a = String(a); b = String(b);
   return a < b ? -1 : (a > b ? 1 : 0);
 }

 function paintTh() {
   ths.forEach(function (h) {
     var on = (Number(h.getAttribute("data-i")) === sCol);
     h.classList.toggle("on", on);
     var ar = h.querySelector(".ar");
     if (ar) ar.textContent = on ? (sDir === -1 ? "\u25BC" : "\u25B2") : "\u25BE";
   });
 }

 function sortBy(i) {

   if (sCol !== i) { sCol = i; sDir = isNumCol(i) ? -1 : 1; }
   else if (sDir === -1) { sDir = 1; }
   else if (isNumCol(i)) { sCol = -1; sDir = -1; }
   else { sDir = -1; }

   var list = rows.slice();

   list.sort(function (A, B) {
     var d0 = Number(A.getAttribute("data-i")) - Number(B.getAttribute("data-i"));
     if (sCol < 0) return d0;
     var a = cellVal(A, sCol), b = cellVal(B, sCol);
     if (a === null && b === null) return d0;
     if (a === null) return 1;
     if (b === null) return -1;
     return (cmpAsc(a, b) * sDir) || d0;
   });

   var frag = document.createDocumentFragment();
   list.forEach(function (t) { frag.appendChild(t); });
   tb.appendChild(frag);
   paintTh();
 }

 ths.forEach(function (h) {
   h.addEventListener("click", function () {
     sortBy(Number(h.getAttribute("data-i")));
   });
 });
</script>
</body></html>
  `);

  cachePut_(hck, html, 45);

  return HtmlService.createHtmlOutput(html)
    .setTitle((CFG.WEB && CFG.WEB.TITLE) || "Party Insights")
    .addMetaTag("viewport", "width=device-width, initial-scale=1");
}


/** Sales person ki poori list — yahi web app ka pehla page hai.
    Rang aur dhaancha COMP sheet jaisa hi rakha hai. */
function listPage_(user) {

  const sheet = webSheet_();

  /* Poora bana hua HTML 45 second cache. Dobara kholne par server ko
     na sheet padhni padti hai, na page banana padta hai. */
  const hck = "PPA_LISTHTML_" + (user.name || "X") + "_" + sheet.getLastRow();
  const hot = cacheGet_(hck);

  if (hot) {
    return HtmlService.createHtmlOutput(hot)
      .setTitle((CFG.WEB && CFG.WEB.TITLE) || "Party Insights")
      .addMetaTag("viewport", "width=device-width, initial-scale=1");
  }

  const rows  = listData_(sheet);
  const lab   = labels_(sheet);
  const url   = webUrl_();
  const rmBox = remindBox_(remindList_(user), url, "");   // 🔔 due call ka popup

  const KC = {
    red:     { bg: "#f9c9c5", fc: "#7d0f08", dot: "#e8453c" },
    amber:   { bg: "#fde1b8", fc: "#7a4600", dot: "#f0921f" },
    fresh:   { bg: "#d8e8fb", fc: "#123f7a", dot: "#3b82f6" },
    dormant: { bg: "#dde3ea", fc: "#3b4757", dot: "#7d8ea3" },
    green:   { bg: "#cdf0dc", fc: "#08512f", dot: "#22c55e" }
  };

  const tally = { red: 0, amber: 0, fresh: 0, dormant: 0, green: 0 };
  rows.forEach(function (x) { tally[x.k] = (tally[x.k] || 0) + 1; });

  const body = rows.map(function (x, i) {

    const c = KC[x.k] || KC.green;
    // har row ki dhadkan thodi der se shuru — sab ek saath blink karein to
    // aankh chubhne lagti hai. Alag-alag delay se lehar jaisa dikhta hai.
    const dly = ((i % 9) * 0.16).toFixed(2);

    /* Har number wale khaane me asli number bhi rakh dete hain (data-v).
       Sorting isi se hoti hai — "63,884 KG" jaisa text dobara padhne ki
       zarurat nahi padti. */
    const cell = function (klass, num, txt) {
      return '<td class="' + klass + '" data-v="' + num + '">' + txt + '</td>';
    };

    return '<tr data-k="' + x.k + '" data-r="' + x.r + '" data-i="' + i +
             '" data-n="' + escapeHtml_(x.n.toUpperCase()) + '">' +
      '<td class="nm"><i class="d" style="background:' + c.dot + '"></i>' +
        escapeHtml_(x.n) + '</td>' +
      cell("q gA sep",  x.lq,   fmtQty_(x.lq)) +
      cell("a gA hide", x.la,   fmtAmt_(x.la)) +
      cell("q gB sep",  x.q[0], fmtQty_(x.q[0])) +
      cell("a gB hide", x.a[0], fmtAmt_(x.a[0])) +
      cell("q gB",      x.q[1], fmtQty_(x.q[1])) +
      cell("a gB hide", x.a[1], fmtAmt_(x.a[1])) +
      cell("q gB",      x.q[2], fmtQty_(x.q[2])) +
      cell("a gB hide", x.a[2], fmtAmt_(x.a[2])) +
      '<td class="stc" data-v="' + (9 - (KIND_RANK[x.k] || 9)) + '">' +
        '<span class="st k-' + x.k + '" style="background:' + c.bg +
        ';color:' + c.fc + '"><i class="pd" style="background:' + c.dot +
        ';animation-delay:' + dly + 's"></i>' + escapeHtml_(x.s) + '</span></td>' +
      cell("gap", x.g, (x.g ? fmtQty_(x.g) : "")) +
    '</tr>';
  }).join("");

  const stat = function (k, txt, col) {
    const n = (k === "all") ? rows.length : (tally[k] || 0);
    return '<button class="stat" data-f="' + k + '" type="button" ' +
           'style="--c:' + (col || "#64748b") + '">' +
             '<span class="sn">' + formatIndian_(n) + '</span>' +
             '<span class="sl">' + txt + '</span>' +
           '</button>';
  };

  const chips =
    stat("all", "All parties", "#5090f8") +
    stat("red", "Urgent", KC.red.dot) +
    stat("amber", "Watch", KC.amber.dot) +
    stat("fresh", "New", KC.fresh.dot) +
    stat("dormant", "Dormant", KC.dormant.dot) +
    stat("green", "Healthy", KC.green.dot);

  const html = slimHtml_(`
<!DOCTYPE html><html><head><base target="_top">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="preload" as="style"
  href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap"
  onload="this.rel='stylesheet'">
<style>
 *{box-sizing:border-box}
 body{margin:0;background:#eef2f9;color:#1f3350;letter-spacing:-.01em;
  font-family:"Inter","Segoe UI",Roboto,Arial,sans-serif;-webkit-font-smoothing:antialiased}
 body::before{content:"";position:fixed;inset:0;z-index:0;pointer-events:none;
  background:radial-gradient(900px 380px at 50% -12%,rgba(59,130,246,.14),transparent 62%),
  linear-gradient(180deg,#fbfcfe 0%,#e8edf6 100%)}
 .top{position:sticky;top:0;z-index:20;padding:16px 22px 18px;
  background:rgba(250,252,255,.96);backdrop-filter:blur(16px) saturate(1.6);
  border-bottom:1px solid rgba(31,55,80,.13);box-shadow:0 14px 32px -22px rgba(16,40,74,.9)}
 .top::before{content:"";position:absolute;top:0;left:0;right:0;height:4px;
  background:linear-gradient(90deg,#e8453c,#f0921f,#3b82f6,#22c55e)}
 .tin{max-width:1560px;margin:0 auto;display:flex;align-items:center;gap:14px;flex-wrap:wrap}
 .brand{font-size:19px;font-weight:800;color:#0d2a50;white-space:nowrap;letter-spacing:-.5px}
 .who{font-size:11px;font-weight:800;letter-spacing:1px;text-transform:uppercase;
  color:#fff;background:linear-gradient(150deg,#5090f8,#2350c6);
  border:1px solid rgba(255,255,255,.3);padding:7px 14px;border-radius:999px;
  white-space:nowrap;box-shadow:0 8px 18px -8px rgba(35,80,198,.85)}
 .tab{padding:10px 16px;border-radius:11px;font-family:inherit;font-size:12.5px;
  font-weight:700;color:#3f6285;border:1px solid rgba(31,55,80,.16);text-decoration:none;
  background:linear-gradient(180deg,#fff,#f1f6fd);white-space:nowrap;cursor:pointer;
  box-shadow:0 3px 8px -4px rgba(16,40,74,.28);transition:transform .13s ease}
 .tab:hover{transform:translateY(-1px)}
 .tab.on{background:linear-gradient(150deg,#0d2a50,#1e3a5f);color:#fff;border-color:transparent;
  box-shadow:0 10px 20px -8px rgba(13,42,80,.9)}
 .find{flex:1;min-width:220px;padding:12px 15px;border-radius:12px;font-family:inherit;
  font-size:13.5px;color:#16324a;border:1px solid rgba(31,55,80,.18);
  background:linear-gradient(180deg,#fff,#f4f8fd);
  box-shadow:0 4px 10px -4px rgba(16,40,74,.3),inset 0 1px 0 #fff}
 .find::placeholder{color:#a3b4c7}
 .find:focus{outline:none;border-color:#2563eb;box-shadow:0 0 0 4px rgba(37,99,235,.16)}
 /* ---- stat cards : ginti bhi, filter bhi ---- */
 .chips{max-width:1560px;margin:14px auto 0;display:flex;gap:11px;flex-wrap:wrap}
 .stat{position:relative;flex:1 1 132px;min-width:132px;text-align:left;
  padding:13px 15px 12px;border-radius:14px;cursor:pointer;font-family:inherit;
  border:1px solid rgba(31,55,80,.13);overflow:hidden;
  background:linear-gradient(180deg,#ffffff,#f5f9ff);
  box-shadow:0 1px 2px rgba(16,40,74,.05),0 12px 26px -18px rgba(16,40,74,.55);
  transition:transform .14s ease,box-shadow .2s ease,background .2s ease}
 .stat::before{content:"";position:absolute;top:0;left:0;right:0;height:4px;
  background:var(--c);box-shadow:0 0 14px var(--c)}
 .stat:hover{transform:translateY(-3px);
  box-shadow:0 1px 2px rgba(16,40,74,.05),0 20px 34px -18px rgba(16,40,74,.7)}
 .sn{display:block;font-size:26px;font-weight:800;color:#0d2a50;letter-spacing:-1px;
  line-height:1.05;font-variant-numeric:tabular-nums}
 .sn em{font-style:normal;font-size:12px;font-weight:800;color:#7089a3;margin-left:5px;
  letter-spacing:0}
 .sl{display:block;margin-top:5px;font-size:9.5px;font-weight:800;letter-spacing:1.2px;
  text-transform:uppercase;color:#7f95ae}
 .stat.on{background:linear-gradient(160deg,var(--c),rgba(0,0,0,.22));border-color:transparent}
 .stat.on::before{background:rgba(255,255,255,.6);box-shadow:none}
 .stat.on .sn{color:#fff;text-shadow:0 2px 6px rgba(0,0,0,.28)}
 .stat.on .sl{color:rgba(255,255,255,.9)}
 .d{display:inline-block;width:9px;height:9px;border-radius:50%;flex-shrink:0}
 .wrap{position:relative;z-index:1;max-width:1560px;margin:0 auto;padding:16px 20px 44px}
 .card{background:#fff;border:1px solid rgba(31,55,80,.14);border-radius:16px;
  overflow-x:auto;overflow-y:visible;
  box-shadow:0 1px 2px rgba(16,40,74,.06),0 26px 50px -28px rgba(16,40,74,.65)}
 table{width:100%;min-width:1240px;border-collapse:separate;border-spacing:0}
 .g1,.g2{background:#4a86e8;color:#fff;font-size:13px;font-weight:800;text-align:center;
  padding:10px;letter-spacing:.2px;border-right:1px solid rgba(255,255,255,.3)}
 .g2{background:#3d78dd}
 .gx{background:#eef2f9;border-right:1px solid rgba(31,55,80,.10)}
 thead th.hd{background:#bf9000;color:#1f1500;font-size:12px;font-weight:800;letter-spacing:.2px;
  padding:11px;text-align:center;white-space:nowrap;vertical-align:middle;
  border-top:1px solid rgba(0,0,0,.12);
  border-right:1px solid rgba(0,0,0,.10);border-bottom:2px solid rgba(0,0,0,.20)}
 thead th.hd.l{text-align:left;font-size:12.5px}
 thead th.hd.r{text-align:right}
 tbody td{padding:9px 10px;font-size:12px;vertical-align:middle;
  border-bottom:1px solid rgba(31,55,80,.10);
  border-right:1px solid rgba(31,55,80,.05);font-variant-numeric:tabular-nums}
 tbody tr:nth-child(even) td{background:#f7fafe}
 tbody tr:hover td{background:#e8f1ff;cursor:pointer}
 /* party ka naam bayen chipka rahe, daayen scroll karo tab bhi dikhta rahe */
 .nm,th.l{position:sticky;left:0;z-index:5;background:#fff;
  box-shadow:2px 0 6px -4px rgba(16,40,74,.4)}
 th.l{z-index:15;background:#bf9000}
 tbody tr:nth-child(even) .nm{background:#f7fafe}
 tbody tr:hover .nm{background:#e8f1ff}
 .nm{font-weight:800;color:#1155cc;font-size:12.5px;line-height:1.35;
  min-width:200px;max-width:250px;text-align:left}
 .nm .d{margin-right:8px;vertical-align:middle}
 .q{text-align:right;font-weight:800;color:#0d2a50;white-space:nowrap}
 .a{text-align:right;font-weight:700;color:#2f5580;white-space:nowrap}
 .gA{background:#fffdf3}
 tbody tr:nth-child(even) td.gA{background:#fdf9ea}
 .gB{background:#f6faff}
 tbody tr:nth-child(even) td.gB{background:#eff6fe}
 tbody tr:hover td.gA,tbody tr:hover td.gB{background:#e8f1ff}
 .gap{text-align:right;font-weight:800;color:#a91d13;white-space:nowrap;font-size:12.5px;
  min-width:112px;padding-right:14px}
 thead th.hd:last-child{padding-right:14px}
 .sep{border-left:2px solid rgba(31,55,80,.16)}
 .stc{text-align:center}
 .st{display:inline-flex;align-items:center;padding:5px 12px;border-radius:999px;
  font-size:10.5px;font-weight:800;letter-spacing:.3px;white-space:nowrap;
  box-shadow:0 2px 6px -3px rgba(16,40,74,.5)}

 /* ---- dhadakta hua nishan ---- */
 .pd{display:inline-block;width:8px;height:8px;border-radius:50%;
  margin-right:8px;flex-shrink:0}

 .st.k-red .pd{animation:pulseR 1.5s ease-out infinite}
 @keyframes pulseR{
   0%  {box-shadow:0 0 0 0 rgba(232,69,60,.85); transform:scale(1)}
   55% {box-shadow:0 0 0 8px rgba(232,69,60,0); transform:scale(1.25)}
   100%{box-shadow:0 0 0 0 rgba(232,69,60,0);   transform:scale(1)}
 }

 .st.k-amber .pd{animation:pulseA 2.4s ease-out infinite}
 @keyframes pulseA{
   0%  {box-shadow:0 0 0 0 rgba(240,146,31,.7)}
   60% {box-shadow:0 0 0 7px rgba(240,146,31,0)}
   100%{box-shadow:0 0 0 0 rgba(240,146,31,0)}
 }

 /* Kuch computer par Windows me "animation effects" band hota hai, tab
    browser animation rok deta hai. Aise me bhi nishan dikhna chahiye —
    isliye tab halki si jhilmil chalti hai, ghera nahi failta. */
 @media (prefers-reduced-motion: reduce){
   .st.k-red .pd{animation:fadeR 1.6s ease-in-out infinite;box-shadow:none}
   .st.k-amber .pd{animation:fadeR 2.6s ease-in-out infinite;box-shadow:none}
   @keyframes fadeR{ 0%,100%{opacity:1} 50%{opacity:.25} }
 }
 .none{padding:28px;text-align:center;font-size:12px;color:#93a5b8}
 @media(max-width:1240px){ .hide{display:none} table{min-width:0} }

 /* ---- column par click karke sorting ---- */
 thead th.sortable{cursor:pointer;user-select:none;-webkit-user-select:none}
 thead th.sortable:hover{background:#a87e00;color:#fff}
 thead th .ar{margin-left:5px;font-size:9px;opacity:.30}
 thead th.hd.on{background:#8a6a00;color:#fff}
 thead th.hd.on .ar{opacity:1}
</style></head><body>

<div class="top">
  <div class="tin">
    <div class="brand">&#9670; ${escapeHtml_(CFG.WEB.TITLE || "Party Insights")}</div>
    <div class="who">${escapeHtml_(whoText_(user))}</div>
    <a class="tab on" href="${url}">Priority list</a>
    <a class="tab" href="${url}?view=sheet">Sheet view</a>
    <a class="tab" href="${url}?view=dash">📊 Calls</a>
    <button class="tab" id="rfBtn" type="button" title="Reload the latest data">&#8635; Refresh</button>
    <input class="find" id="find" type="text" placeholder="Search party name\u2026">
  </div>
  <div class="chips">${chips}</div>
</div>

<div class="wrap">
  <div class="card">
    <table>
      <thead>
        <tr>
          <th class="gx"></th>
          <th class="g1" colspan="2">Last Year Current Month</th>
          <th class="g2" colspan="6">Current Year Last 3 Month Sale</th>
          <th class="gx"></th><th class="gx"></th>
        </tr>
        <tr>
          <th class="hd l sortable" data-i="0" title="Click to sort">PRTY NAME<span class="ar">\u25BE</span></th>
          <th class="hd r sep sortable" data-i="1" title="Click to sort">${escapeHtml_(lab.ly)} Qty<span class="ar">\u25BE</span></th>
          <th class="hd r hide sortable" data-i="2" title="Click to sort">${escapeHtml_(lab.ly)} Amt<span class="ar">\u25BE</span></th>
          <th class="hd r sep sortable" data-i="3" title="Click to sort">${escapeHtml_(lab.m1)} Qty<span class="ar">\u25BE</span></th>
          <th class="hd r hide sortable" data-i="4" title="Click to sort">${escapeHtml_(lab.m1)} Amt<span class="ar">\u25BE</span></th>
          <th class="hd r sortable" data-i="5" title="Click to sort">${escapeHtml_(lab.m2)} Qty<span class="ar">\u25BE</span></th>
          <th class="hd r hide sortable" data-i="6" title="Click to sort">${escapeHtml_(lab.m2)} Amt<span class="ar">\u25BE</span></th>
          <th class="hd r sortable" data-i="7" title="Click to sort">${escapeHtml_(lab.m3)} Qty<span class="ar">\u25BE</span></th>
          <th class="hd r hide sortable" data-i="8" title="Click to sort">${escapeHtml_(lab.m3)} Amt<span class="ar">\u25BE</span></th>
          <th class="hd sortable" data-i="9" title="Click to sort">Status<span class="ar">\u25BE</span></th>
          <th class="hd r sortable" data-i="10" title="Click to sort">Monthly Gap<span class="ar">\u25BE</span></th>
        </tr>
      </thead>
      <tbody id="tb">${body}</tbody>
    </table>
    <div class="none" id="none" style="display:none">No party found.</div>
  </div>
</div>

<script>
 var URL = ${JSON.stringify(url)};
 var rows = [].slice.call(document.querySelectorAll("#tb tr"));
 var filt = "all", q = "";

 /* ---- data hamesha taaza rahe ---- */
 document.getElementById("rfBtn").addEventListener("click", function () {
   this.textContent = "Loading\u2026";
   window.open(URL + "?fresh=1", "_top");
 });

 // tab par wapas aao aur 2 minute se zyada ho gaye ho to khud naya data
 var leftAt = 0;
 document.addEventListener("visibilitychange", function () {
   if (document.hidden) { leftAt = Date.now(); return; }
   if (leftAt && Date.now() - leftAt > 120000) window.open(URL, "_top");
 });
 function apply(){
   var shown = 0;
   rows.forEach(function(t){
     var ok = (filt === "all" || t.getAttribute("data-k") === filt) &&
              (!q || t.getAttribute("data-n").indexOf(q) >= 0);
     t.style.display = ok ? "" : "none";
     if (ok) shown++;
   });
   document.getElementById("none").style.display = shown ? "none" : "block";
 }
 document.getElementById("find").addEventListener("input", function(){
   q = this.value.toUpperCase().trim(); apply();
 });
 var chips = [].slice.call(document.querySelectorAll(".stat[data-f]"));
 chips.forEach(function(c){
   c.addEventListener("click", function(){
     chips.forEach(function(o){ o.classList.remove("on"); });
     c.classList.add("on");
     filt = c.getAttribute("data-f"); apply();
   });
 });
 chips[0].classList.add("on");

 /* =======================================================
    SORTING — Qty / Amount ya kisi bhi column par click
      1st click : bada se chhota (descending)
      2nd click : chhota se bada
      3rd click : wapas priority wala default order
    Search aur filter saath me chalte rehte hain.
    ======================================================= */

 var tb = document.getElementById("tb");
 var ths = [].slice.call(document.querySelectorAll("th.sortable"));
 var sCol = -1, sDir = -1;

 function cellVal(tr, i) {
   var td = tr.children[i];
   if (!td) return null;
   var v = td.getAttribute("data-v");
   if (v === null) {
     var t = (td.textContent || "").trim().toUpperCase();
     return t === "" ? null : t;
   }
   var n = parseFloat(v);
   return isNaN(n) ? null : n;
 }

 function isNumCol(i) {
   for (var j = 0; j < rows.length; j++) {
     var td = rows[j].children[i];
     if (td && td.getAttribute("data-v") !== null) return true;
   }
   return false;
 }

 function cmpAsc(a, b) {
   if (typeof a === "number" && typeof b === "number") return a - b;
   a = String(a); b = String(b);
   return a < b ? -1 : (a > b ? 1 : 0);
 }

 function paintTh() {
   ths.forEach(function (h) {
     var on = (Number(h.getAttribute("data-i")) === sCol);
     h.classList.toggle("on", on);
     var ar = h.querySelector(".ar");
     if (ar) ar.textContent = on ? (sDir === -1 ? "\u25BC" : "\u25B2") : "\u25BE";
   });
 }

 function sortBy(i) {

   // number wala column pehle descending, naam wala column pehle A-Z
   if (sCol !== i) { sCol = i; sDir = isNumCol(i) ? -1 : 1; }
   else if (sDir === -1) { sDir = 1; }
   else if (isNumCol(i)) { sCol = -1; sDir = -1; }
   else { sDir = -1; }

   var list = rows.slice();

   list.sort(function (A, B) {
     var d0 = Number(A.getAttribute("data-i")) - Number(B.getAttribute("data-i"));
     if (sCol < 0) return d0;
     var a = cellVal(A, sCol), b = cellVal(B, sCol);
     if (a === null && b === null) return d0;
     if (a === null) return 1;          // khaali khaana hamesha neeche
     if (b === null) return -1;
     return (cmpAsc(a, b) * sDir) || d0;
   });

   var frag = document.createDocumentFragment();
   list.forEach(function (t) { frag.appendChild(t); });
   tb.appendChild(frag);
   paintTh();
 }

 ths.forEach(function (h) {
   h.addEventListener("click", function () {
     sortBy(Number(h.getAttribute("data-i")));
   });
 });

 rows.forEach(function(t){
   t.addEventListener("click", function(){
     window.open(URL + "?row=" + t.getAttribute("data-r"), "_top");
   });
 });
</script>
${rmBox}
</body></html>
  `);

  cachePut_(hck, html, 45);

  return HtmlService.createHtmlOutput(html)
    .setTitle((CFG.WEB && CFG.WEB.TITLE) || "Party Insights")
    .addMetaTag("viewport", "width=device-width, initial-scale=1");
}


/** Poora page + us row ka data — dialog aur getRow dono yahi use karte hain */
function pageFor_(sheet, row, mode) {

  // Saari cache key ek hi round trip me — alag-alag lene se har baar deri hoti hai
  const nm = sheet.getName();
  cachePrefetch_(["PPA_NAMES_" + nm, "PPA_LBL_" + nm, "PPA_SM", "PPA_OC"]);

  const d = rowData_(sheet, row);
  if (!d) return null;

  const WEB  = (mode === "web");
  const user = webUser_();

  const partyName = d.partyName, partyCode = d.partyCode,
        lastList = d.lastList, curList = d.curList,
        sheetMissed = d.sheetMissed, missedList = d.missedList,
        mismatch = d.mismatch,
        rows = d.rows, position = d.position,
        prevRow = d.prevRow, nextRow = d.nextRow,
        lyQty = d.lyQty, lyAmt = d.lyAmt,
        cur3Qty = d.cur3Qty, cur3Amt = d.cur3Amt,
        avgQty = d.avgQty, avgAmt = d.avgAmt,
        riskClass = d.riskClass, riskCap = d.riskCap,
        riskAmt = d.riskAmt, riskQty = d.riskQty, calcHtml = d.calcHtml,
        lab = d.lab,
        priority = d.priority, priClass = d.priClass, priReason = d.priReason,
        reasons = d.reasons, asks = d.asks,
        monthRows = d.monthRows, trendChip = d.trendChip,
        legendRows = d.legendRows, copyText = d.copyText,
        mobile = d.mobile, waList = d.waList;

  const lyLabel = lab.ly;


  const savedCo = getSavedCompany_();

  const coOptions = CFG.COMPANIES.map(function (co, i) {
    return '<option value="' + i + '"' + (i === savedCo ? ' selected' : '') + '>' +
           escapeHtml_(co) + '</option>';
  }).join("");

  // ---- call log form ----

  const savedSm = getSavedSalesman_();

  // Web par sales person apna naam badal nahi sakta — jo login hai wahi jayega
  const lockSm = WEB && user.ok && !user.owner;

  const smOptions = lockSm
    ? '<option value="' + escapeHtml_(user.name) + '" selected>' +
      escapeHtml_(user.name) + '</option>'
    : '<option value="">— Select name —</option>' +
      getSalesmen_().map(function (s) {
        return '<option value="' + escapeHtml_(s) + '"' +
               (s === savedSm ? ' selected' : '') + '>' + escapeHtml_(s) + '</option>';
      }).join("");

  const ocOptions = '<option value="">— Select outcome —</option>' +
    getOutcomes_().map(function (s) {
      return '<option value="' + escapeHtml_(s) + '">' + escapeHtml_(s) + '</option>';
    }).join("");

  const todayText = Utilities.formatDate(new Date(), Session.getScriptTimeZone(),
                                         CFG.CALL_LOG.DATE_FORMAT || "dd/MM/yyyy");

  const noLen = CFG.CALL_LOG.CONTACT_NO_LEN || 10;

  // ---- header ka party dropdown ----

  // Sirf abhi wali party bhejo. Poori 221 party ki list popup dikhne ke BAAD
  // aati hai (getPartyList) — isse HTML chhota rehta hai aur popup jaldi khulta hai.
  const pickOptions =
    '<option value="' + row + '" selected>' +
    escapeHtml_(partyName || "Party") + '</option>';

  // ---- HTML ----

  const rowInfo = {
    note: copyText, wa: waList, party: partyName, code: partyCode,
    prev: prevRow, next: nextRow, row: row, mobile: mobile,
    priority: priority,
    url: WEB ? webUrl_() : ""
  };

  const raw = (`

<!DOCTYPE html>
<html>
<head>
<base target="_top">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="preload" as="style"
      href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap"
      onload="this.rel='stylesheet'">
<noscript><link rel="stylesheet"
      href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap"></noscript>
<style>

  * { box-sizing:border-box; }

  /* ===== priority ke hisab se poore page ka rang ===== */

  body.pri-critical { --glow:rgba(239,68,68,.26); --accent:#dc2626;
                      --accent-soft:rgba(220,38,38,.16); }
  body.pri-high     { --glow:rgba(249,115,22,.26); --accent:#ea580c;
                      --accent-soft:rgba(234,88,12,.16); }
  body.pri-medium   { --glow:rgba(234,179,8,.26);  --accent:#ca8a04;
                      --accent-soft:rgba(202,138,4,.16); }
  body.pri-healthy  { --glow:rgba(34,197,94,.22);  --accent:#16a34a;
                      --accent-soft:rgba(22,163,74,.16); }
  body.pri-dormant  { --glow:rgba(100,116,139,.24); --accent:#64748b;
                      --accent-soft:rgba(71,85,105,.18); }
  body.pri-new      { --glow:rgba(59,130,246,.24);  --accent:#2563eb;
                      --accent-soft:rgba(37,99,235,.18); }

  body {
    margin:0; padding:0;
    font-family:"Inter","Segoe UI Variable Display","Segoe UI",Roboto,
                "Helvetica Neue",Arial,sans-serif;
    color:#1f3350; background:#eef2f9;
    letter-spacing:-.01em;
    -webkit-font-smoothing:antialiased;
  }

  body::before {
    content:""; position:fixed; inset:0; z-index:0; pointer-events:none;
    background:
      radial-gradient(1000px 460px at 50% -14%, var(--glow), transparent 62%),
      radial-gradient(700px 340px at 106% 10%, rgba(99,102,241,.10), transparent 62%),
      linear-gradient(180deg,#fbfcfe 0%, #e8edf6 100%);
  }

  .wrap {
    position:relative; z-index:1; padding:13px 16px 20px;
    animation:fadeUp .32s ease both;
  }

  @keyframes fadeUp {
    from { opacity:0; transform:translateY(7px); }
    to   { opacity:1; transform:none; }
  }

  ::-webkit-scrollbar { width:11px; }
  ::-webkit-scrollbar-thumb {
    background:rgba(31,55,80,.22); border-radius:99px;
    border:3px solid transparent; background-clip:content-box;
  }
  ::-webkit-scrollbar-track { background:transparent; }

  /* ---------- NAV ---------- */

  .bar {
    position:sticky; top:0; z-index:9;
    display:block;
    padding:12px 16px 14px;
    background:
      radial-gradient(440px 100px at 50% 0%, var(--glow), transparent 72%),
      linear-gradient(180deg, rgba(255,255,255,.97), rgba(245,249,255,.92));
    backdrop-filter:blur(16px) saturate(1.6);
    -webkit-backdrop-filter:blur(16px) saturate(1.6);
    border-bottom:1px solid rgba(31,55,80,.11);
    box-shadow:0 10px 26px -20px rgba(16,40,74,.75);
  }

  .bar::before {
    content:""; position:absolute; top:0; left:0; right:0; height:3px;
    background:var(--accent);
    box-shadow:0 0 14px var(--accent);
  }

  .nav {
    width:38px; height:38px; flex-shrink:0; border-radius:50%;
    display:flex; align-items:center; justify-content:center;
    border:1px solid rgba(31,55,80,.14);
    background:linear-gradient(180deg,#ffffff,#eff5fd);
    color:#41618a; font-size:22px; font-weight:700; line-height:1;
    padding:0 0 3px; cursor:pointer; font-family:inherit;
    box-shadow:0 5px 12px -5px rgba(16,40,74,.32),
               inset 0 1px 0 #ffffff;
    transition:transform .13s ease, background .18s ease,
               box-shadow .18s ease, color .18s ease;
  }

  .nav:hover:not(:disabled) {
    color:#fff; border-color:rgba(37,99,235,.55);
    background:linear-gradient(180deg,#5b96f9,#2563eb);
    box-shadow:0 12px 22px -8px rgba(37,99,235,.75),
               inset 0 1px 0 rgba(255,255,255,.5);
    transform:translateY(-2px);
  }
  .nav:active:not(:disabled) { transform:translateY(0) scale(.96); }
  .nav:disabled { opacity:.30; cursor:default; box-shadow:none; }

  .bar-row { display:flex; align-items:center; gap:12px; }

  .back {
    flex-shrink:0; padding:8px 13px; border-radius:10px; cursor:pointer;
    font-family:inherit; font-size:11.5px; font-weight:700; color:#3f6285;
    border:1px solid rgba(31,55,80,.16);
    background:linear-gradient(180deg,#fff,#f1f6fd);
    box-shadow:0 3px 8px -4px rgba(16,40,74,.3);
    transition:transform .13s ease, background .18s ease, color .18s ease;
  }
  .back:hover {
    transform:translateY(-1px); color:#fff; border-color:transparent;
    background:linear-gradient(150deg,#5090f8,#2350c6);
  }

  .who {
    flex-shrink:0; font-size:10px; font-weight:800; letter-spacing:.8px;
    text-transform:uppercase; color:#1d4ed8; white-space:nowrap;
    background:linear-gradient(180deg,#e8f0fe,#dbe7fd);
    border:1px solid rgba(37,99,235,.28);
    padding:5px 11px; border-radius:999px;
  }

  body.web .wrap { max-width:900px; margin:0 auto; }
  body.web .bar-row, body.web .bar-pick { max-width:900px; margin-left:auto;
                                          margin-right:auto; }
  body.web .bar-pick { margin-top:10px; }

  .bar-pick { margin-top:10px; }

  /* list aane se pehle wala select bhi bilkul face jaisa dikhe */
  .bar-pick > select.fld-sel {
    width:100%; padding:9px 12px; border-radius:10px;
    border:1px solid rgba(31,55,80,.20);
    background:linear-gradient(180deg,#ffffff,#f2f7fd);
    font-family:inherit; font-size:12px; font-weight:700; color:#16324a;
    box-shadow:0 3px 8px -4px rgba(16,40,74,.30), inset 0 1px 0 #fff;
  }

  .bar-pick .xsel-face {
    padding:9px 12px; font-size:12px;
    border-color:rgba(31,55,80,.20);
    background:linear-gradient(180deg,#ffffff,#f2f7fd);
    box-shadow:0 3px 8px -4px rgba(16,40,74,.30), inset 0 1px 0 #fff;
  }
  .bar-pick .xsel.open .xsel-face {
    border-color:#2563eb; box-shadow:0 0 0 3px rgba(37,99,235,.18);
  }
  .bar-pick .xsel-car { color:#7690ad; }
  .bar-pick .xsel-list { max-height:300px; }

  /* lambi list me dhoondhne ka box */
  .xsel-find { position:sticky; top:-6px; padding:2px 2px 7px; background:#fff; }
  .xsel-find input {
    width:100%; padding:9px 11px; border-radius:9px;
    border:1px solid rgba(31,55,80,.18); background:#f7fafe;
    font-family:inherit; font-size:12px; color:#22364d;
  }
  .xsel-find input:focus {
    outline:none; border-color:#2563eb; box-shadow:0 0 0 3px rgba(37,99,235,.15);
  }

  .bar-mid { flex:1; text-align:center; min-width:0; }

  .bar-count {
    color:#0d2a50; font-weight:700; letter-spacing:-.4px;
    font-variant-numeric:tabular-nums; line-height:1.1;
  }
  .bar-count b { font-size:20px; font-weight:800; }
  .bar-count span {
    color:#93a5b8; font-weight:600; font-size:12.5px; margin-left:4px;
  }

  .bar-sub {
    margin-top:3px; font-size:8.5px; font-weight:700; letter-spacing:1.5px;
    text-transform:uppercase; color:#93a5b8;
  }

  .bar-prog {
    position:absolute; left:0; right:0; bottom:0; height:2px;
    background:rgba(31,55,80,.10);
  }
  .bar-prog i {
    display:block; height:100%; background:var(--accent);
    box-shadow:0 0 10px var(--accent);
    transition:width .35s ease;
  }

  /* ---------- CARD BASE ---------- */

  .party, .card, .log {
    background:linear-gradient(180deg,#ffffff 0%,#fbfdff 100%);
    border:1px solid rgba(31,55,80,.09);
    border-radius:14px;
    box-shadow:0 1px 2px rgba(16,40,74,.05), 0 14px 30px -18px rgba(16,40,74,.34);
  }

  /* ---------- PARTY ---------- */

  .party {
    padding:14px 16px; margin-bottom:12px;
    display:flex; align-items:center; justify-content:space-between; gap:12px;
    border-left:5px solid var(--accent);
    box-shadow:0 1px 2px rgba(16,40,74,.05), 0 16px 34px -18px var(--accent-soft);
  }

  .party-label {
    font-size:9.5px; font-weight:700; color:#4a6a8a;
    text-transform:uppercase; letter-spacing:1.1px; margin-bottom:5px;
  }

  .party-name {
    font-size:21px; font-weight:700; color:#0d2a50;
    letter-spacing:-.5px; line-height:1.15;
  }

  .party-main { flex:1; min-width:0; }

  .pri-box { text-align:right; flex-shrink:0; max-width:236px; }

  /* ---- khula hisab ---- */

  .calc {
    margin-top:13px; border-radius:13px; overflow:hidden;
    background:linear-gradient(165deg,#4a7099,#2e4d71);
    border:1px solid rgba(255,255,255,.16);
    box-shadow:0 1px 2px rgba(16,40,74,.12),
               0 14px 28px -14px rgba(20,45,75,.85),
               inset 0 1px 0 rgba(255,255,255,.18);
  }

  .calc-head, .calc-row {
    display:grid; grid-template-columns:1fr 82px 104px; gap:10px;
  }

  .calc-head {
    padding:8px 14px 7px;
    background:rgba(255,255,255,.18);
    border-bottom:1px solid rgba(255,255,255,.26);
    font-size:8.5px; font-weight:700; letter-spacing:1.4px;
    text-transform:uppercase; color:#ffffff;
    text-shadow:0 1px 2px rgba(0,0,0,.30);
  }
  .calc-head span + span { text-align:right; }

  .calc-row {
    align-items:baseline; padding:10px 14px;
    font-variant-numeric:tabular-nums;
    border-bottom:1px solid rgba(255,255,255,.14);
  }

  .calc-lbl {
    font-size:11px; font-weight:700; color:#ffffff; line-height:1.4;
  }
  .calc-lbl em {
    font-style:normal; font-weight:600; color:#e2eef9; font-size:10px;
    text-shadow:0 1px 2px rgba(0,0,0,.25);
  }

  .calc-qty, .calc-amt {
    font-size:12px; font-weight:700; color:#ffffff; text-align:right;
    white-space:nowrap; text-shadow:0 1px 2px rgba(0,0,0,.20);
  }

  .calc-total {
    border-bottom:none; padding:11px 14px 12px;
  }

  .calc.down .calc-total { background:linear-gradient(135deg,#e5393a,#a51616); }
  .calc.up   .calc-total { background:linear-gradient(135deg,#25c265,#0d7a3c); }
  .calc.flat .calc-total { background:linear-gradient(135deg,#6b8199,#465a72); }
  .calc.dormant .calc-total { background:linear-gradient(135deg,#7d8ea3,#3f4c5f); }

  .calc-total .calc-lbl {
    font-size:10px; font-weight:700; color:#fff;
    text-transform:uppercase; letter-spacing:1.1px;
  }

  .calc-total .calc-qty, .calc-total .calc-amt {
    font-size:13.5px; letter-spacing:-.2px; color:#fff;
    text-shadow:0 1px 2px rgba(0,0,0,.22);
  }

  .risk {
    margin-top:10px; padding:13px 15px 14px; border-radius:14px;
    border:1px solid rgba(255,255,255,.18); text-align:right;
    position:relative; overflow:hidden; color:#fff;
  }

  .risk::after {
    content:""; position:absolute; top:0; left:0; right:0; height:1px;
    background:rgba(255,255,255,.35);
  }

  .risk-cap {
    display:block; font-size:9.5px; font-weight:700; letter-spacing:1.3px;
    text-transform:uppercase; margin-bottom:6px; color:#ffffff;
    text-shadow:0 1px 2px rgba(0,0,0,.32);
  }

  .risk-amt {
    display:block; font-size:21px; font-weight:700; letter-spacing:-.8px;
    font-variant-numeric:tabular-nums; line-height:1.1; color:#fff;
    text-shadow:0 1px 3px rgba(0,0,0,.22);
  }

  .risk-qty {
    display:inline-block; margin-top:9px; padding:4px 12px;
    border-radius:999px; background:rgba(255,255,255,.24);
    border:1px solid rgba(255,255,255,.30);
    font-size:12px; font-weight:700; color:#fff;
    font-variant-numeric:tabular-nums;
  }

  .risk.down {
    background:linear-gradient(140deg,#ee4b45,#a01212);
    box-shadow:0 14px 30px -12px rgba(190,25,25,.95);
  }
  .risk.down .risk-cap { color:#ffffff; }

  .risk.up {
    background:linear-gradient(140deg,#2bc96b,#0d7a3c);
    box-shadow:0 14px 30px -12px rgba(13,122,60,.90);
  }
  .risk.up .risk-cap { color:#ffffff; }

  .risk.flat {
    background:linear-gradient(140deg,#6b8199,#465a72);
    box-shadow:0 14px 30px -12px rgba(70,90,114,.80);
  }
  .risk.flat .risk-cap { color:#ffffff; }

  .risk.dormant {
    background:linear-gradient(140deg,#7d8ea3,#3f4c5f);
    box-shadow:0 14px 30px -12px rgba(63,76,95,.85);
  }
  .risk.dormant .risk-cap { color:#ffffff; }

  .pill {
    display:inline-block; padding:6px 15px; border-radius:999px;
    font-size:11px; font-weight:700; letter-spacing:1px;
    text-transform:uppercase; color:#fff;
    text-shadow:0 1px 2px rgba(0,0,0,.22);
  }

  .p-critical { background:linear-gradient(135deg,#f05252,#c81e1e);
                box-shadow:0 6px 16px -4px rgba(220,38,38,.65); }
  .p-high { background:linear-gradient(135deg,#fb923c,#dd5a09);
            box-shadow:0 6px 16px -4px rgba(234,88,12,.60); }
  .p-medium { background:linear-gradient(135deg,#f0bc26,#b57d04);
              box-shadow:0 6px 16px -4px rgba(202,138,4,.55); }
  .p-healthy { background:linear-gradient(135deg,#2fce6b,#12833d);
               box-shadow:0 6px 16px -4px rgba(22,163,74,.55); }
  .p-dormant { background:linear-gradient(135deg,#7d8ea3,#455266);
               box-shadow:0 6px 16px -4px rgba(69,82,102,.55); }
  .p-new { background:linear-gradient(135deg,#5b9bf8,#1d4ed8);
           box-shadow:0 6px 16px -4px rgba(29,78,216,.55); }

  .pri-why {
    margin-top:7px; font-size:10.5px; line-height:1.45;
    color:#5d7794; font-weight:600;
  }

  /* ---------- TREND CHIP ---------- */

  /* Pehle ye KPI card ke andar tha. Ab priority box me sabse upar
     baithta hai. */
  .pri-trend { margin-bottom:8px; }

  .trend {
    display:inline-block; padding:6px 13px 7px;
    border-radius:12px; text-align:right; line-height:1.15;
    font-size:15px; font-weight:800; letter-spacing:-.3px;
    font-variant-numeric:tabular-nums;
  }

  /* upar wali chhoti line — % kis cheez ka hai */
  .trend i {
    display:block; font-style:normal;
    font-size:8.5px; font-weight:800; letter-spacing:.9px;
    text-transform:uppercase; line-height:1.3;
    margin-bottom:3px; opacity:.72;
  }
  .trend.down { background:#fff; color:#a91d13;
                border:1px solid rgba(220,38,38,.45);
                box-shadow:0 2px 6px -2px rgba(220,38,38,.35); }
  .trend.up   { background:#fff; color:#0f6b43;
                border:1px solid rgba(22,163,74,.45);
                box-shadow:0 2px 6px -2px rgba(22,163,74,.30); }
  .trend.flat { background:#fff; color:#5b6f86;
                border:1px solid rgba(31,55,80,.18); }

  /* ---------- CARDS ---------- */

  .card { margin-bottom:11px; overflow:hidden; }

  .card-head {
    display:flex; align-items:center; justify-content:space-between;
    padding:10px 12px; font-size:10.5px; font-weight:700; letter-spacing:.8px;
  }

  .count {
    font-size:10px; font-weight:700; padding:2px 9px; border-radius:999px;
    background:rgba(255,255,255,.85); box-shadow:0 1px 2px rgba(16,40,74,.10);
  }

  .h-month { background:linear-gradient(180deg,#e6eefe,#dbe7fd); color:#1a44c4;
             border-bottom:1px solid rgba(37,99,235,.18); }
  .h-last { background:linear-gradient(180deg,#fbeab3,#f8dc93); color:#6d4500;
            border-bottom:1px solid rgba(180,130,10,.32); }
  .h-cur { background:linear-gradient(180deg,#cdf1de,#b8e9cd); color:#0b5c39;
           border-bottom:1px solid rgba(16,120,66,.32); }
  .h-missed { background:linear-gradient(180deg,#ffd6d3,#ffc4c0); color:#8c1109;
              border-bottom:1px solid rgba(190,35,28,.32); }

  .card-body { padding:10px 12px; }

  .m-row {
    display:grid; grid-template-columns:52px 1fr 80px 92px;
    align-items:center; gap:10px; padding:7px 0;
    border-bottom:1px solid #f1f5fa;
  }
  .m-row:last-child { border-bottom:none; }

  .m-name { font-size:11px; font-weight:700; color:#3f6285; }

  .m-track {
    height:9px; background:#e7edf5; border-radius:99px; overflow:hidden;
    box-shadow:inset 0 1px 2px rgba(16,40,74,.10);
  }
  .m-bar {
    height:100%; border-radius:99px;
    background:linear-gradient(90deg,#16a34a,#4ade80);
    box-shadow:0 0 10px rgba(22,163,74,.40);
  }

  .m-qty { font-size:11px; font-weight:700; color:#0d2a50; text-align:right;
           font-variant-numeric:tabular-nums; }
  .m-amt { font-size:11.5px; color:#31597f; font-weight:600; text-align:right;
           font-variant-numeric:tabular-nums; }

  .m-zero .m-bar { background:linear-gradient(90deg,#ef4444,#f87171);
                   box-shadow:0 0 10px rgba(239,68,68,.5); }
  .m-zero .m-name, .m-zero .m-qty { color:#b42318; }


  .split { display:flex; gap:11px; }
  .split > .card { flex:1; }

  .items { margin:0; padding:0; list-style:none; }

  .items li {
    font-size:11px; line-height:1.5; color:#20456d; font-weight:600;
    padding:6px 0 6px 17px; position:relative;
    border-bottom:1px solid rgba(31,55,80,.09);
  }
  .items li:last-child { border-bottom:none; }

  .items li::before {
    content:""; position:absolute; left:2px; top:10px;
    width:6px; height:6px; border-radius:50%; background:#bccfe3;
  }

  /* har card ki apni pehchaan */

  .c-last {
    background:linear-gradient(180deg,#fffdf4,#fcf4e0);
    border-color:rgba(234,179,8,.34);
  }
  .c-last .items li::before {
    background:#e0a006; box-shadow:0 0 6px rgba(224,160,6,.55);
  }
  .c-last .items li { border-bottom-color:rgba(140,100,10,.13); }

  .c-cur {
    background:linear-gradient(180deg,#f5fef9,#e6f7ee);
    border-color:rgba(22,163,74,.32);
  }
  .c-cur .items li::before {
    background:#15a34a; box-shadow:0 0 6px rgba(21,163,74,.50);
  }
  .c-cur .items li { border-bottom-color:rgba(16,110,60,.13); }

  .c-miss {
    background:linear-gradient(180deg,#fffbfa,#fdece9);
    border-color:rgba(220,38,38,.30);
  }
  .c-miss .items li { border-bottom-color:rgba(160,30,25,.14); }

  .items.miss li { color:#a91d13; font-weight:700; }
  .items.miss li::before { background:#ef4444; box-shadow:0 0 6px rgba(239,68,68,.6); }

  .empty { font-size:10.5px; color:#7d92a8; font-style:italic; }

  /* ---- yahi wo chhota note tha jo dikh nahi raha tha ---- */

  .miss-note {
    margin-top:12px; display:flex; align-items:center; gap:13px;
    padding:13px 15px; border-radius:13px;
    background:linear-gradient(135deg,#e5393a,#a01212);
    border:1px solid rgba(255,255,255,.16);
    box-shadow:0 14px 30px -12px rgba(190,25,25,.95),
               inset 0 1px 0 rgba(255,255,255,.18);
    color:#fff;
  }

  .mn-badge {
    flex-shrink:0; width:42px; height:42px; border-radius:50%;
    background:rgba(255,255,255,.20);
    border:1px solid rgba(255,255,255,.45);
    display:flex; align-items:center; justify-content:center;
    font-size:18px; font-weight:700; color:#fff;
    font-variant-numeric:tabular-nums;
    animation:badgePulse 2.4s ease-in-out infinite;
  }

  @keyframes badgePulse {
    0%,100% { box-shadow:0 0 0 0 rgba(255,255,255,.50); }
    55%     { box-shadow:0 0 0 10px rgba(255,255,255,0); }
  }

  .mn-txt { font-size:12px; line-height:1.55; font-weight:600; color:#ffdcd9; }
  .mn-txt b { color:#fff; font-weight:700; letter-spacing:.2px; }

  .mn-cap {
    display:block; font-size:9.5px; font-weight:700; letter-spacing:1.3px;
    text-transform:uppercase; color:#ffffff; margin-bottom:5px;
    text-shadow:0 1px 2px rgba(0,0,0,.28);
  }

  .fix-note {
    margin-top:10px; padding:10px 12px; border-radius:11px;
    background:linear-gradient(180deg,#fff8e3,#fdf0cd);
    border:1px solid rgba(234,179,8,.40);
    border-left:4px solid #eab308;
    font-size:10.5px; line-height:1.6; color:#7a5600; font-weight:600;
  }
  .fix-note b { color:#5e4200; }
  .fix-note a { color:#a06a00; font-weight:700; }

  /* ---------- FOLLOW UP ---------- */

  .fu {
    margin-top:14px; border-radius:16px; overflow:hidden;
    background:
      radial-gradient(620px 250px at 8% -16%, rgba(120,180,255,.26), transparent 58%),
      radial-gradient(460px 220px at 104% -6%, rgba(180,150,255,.18), transparent 56%),
      linear-gradient(168deg,#2a5a8c,#1c406a 54%,#152f4e);
    border:1px solid rgba(255,255,255,.14);
    box-shadow:0 2px 6px rgba(15,40,70,.30),
               0 28px 52px -26px rgba(15,40,70,.85);
  }

  .fu-head {
    display:flex; align-items:center; justify-content:space-between; gap:10px;
    padding:14px 16px; border-bottom:1px solid rgba(255,255,255,.16);
    background:rgba(255,255,255,.07);
  }

  .fu-title {
    color:#fff; font-size:12.5px; font-weight:700;
    letter-spacing:.9px; text-transform:uppercase;
  }

  .fu-gap { font-size:10px; color:#bcd8f2; text-align:right; letter-spacing:.4px; }
  .fu-gap b {
    display:block; font-size:16px; letter-spacing:-.4px;
    margin-top:2px; font-variant-numeric:tabular-nums;
  }
  .fu-gap.down b { color:#ffa79e; text-shadow:0 0 18px rgba(255,120,110,.4); }
  .fu-gap.up   b { color:#8ff0b9; text-shadow:0 0 18px rgba(110,240,170,.4); }
  .fu-gap.flat b { color:#dbe9f8; }
  .fu-gap.dormant b { color:#dbe9f8; }

  .fu-gap i {
    display:block; font-style:normal; margin-top:2px;
    font-size:11px; font-weight:700; color:#bcd8f2;
    font-variant-numeric:tabular-nums;
  }

  .fu-body { padding:14px 16px 16px; }

  .fu-panel {
    background:rgba(255,255,255,.09);
    border:1px solid rgba(255,255,255,.16);
    border-radius:12px; padding:13px 15px 6px;
    margin-bottom:12px;
  }
  .fu-panel.why {
    border-left:3px solid #ffd166;
    box-shadow:inset 12px 0 26px -18px rgba(255,209,102,.7);
  }
  .fu-panel.ask {
    border-left:3px solid #7ab6f0;
    box-shadow:inset 12px 0 26px -18px rgba(122,182,240,.7);
  }

  .fu-sub {
    font-size:9.5px; font-weight:700; letter-spacing:1.5px;
    text-transform:uppercase; margin:0 0 11px; color:#b3d2ef;
  }
  .fu-panel.why .fu-sub { color:#ffdc8c; }
  .fu-panel.ask .fu-sub { color:#b8d9f8; }
  .fu-sub.second { margin-top:16px; }

  .fu-list { margin:0; padding:0; list-style:none; }

  .fu-list li {
    color:#f6faff; font-size:12px; line-height:1.65; font-weight:500;
    padding:0 0 11px 18px; position:relative;
  }

  .fu-list li::before {
    content:""; position:absolute; left:2px; top:7px;
    width:6px; height:6px; border-radius:50%; background:#ffd166;
    box-shadow:0 0 9px rgba(255,209,102,.85);
  }

  .fu-list.ask li { color:#e3eefa; }
  .fu-list.ask li::before {
    background:#7ab6f0; box-shadow:0 0 9px rgba(122,182,240,.8);
  }

  .fu-legend {
    margin-top:2px; padding:13px 15px;
    background:rgba(0,0,0,.16);
    border:1px solid rgba(255,255,255,.14);
    border-radius:12px;
  }

  .lg-row {
    display:flex; align-items:baseline; gap:9px;
    padding:7px 9px; border-radius:8px; font-size:11px; color:#cfe2f4;
    margin-bottom:2px;
  }

  .lg-row.on {
    background:linear-gradient(90deg, rgba(255,209,102,.30), rgba(255,209,102,.06));
    box-shadow:inset 0 0 0 1px rgba(255,209,102,.60),
               0 4px 14px -6px rgba(255,209,102,.45);
    color:#fff;
  }
  .lg-row.on .lg-key { color:#ffd166; }

  .lg-dot { width:8px; height:8px; border-radius:50%; flex-shrink:0; }
  .d-crit { background:#ef4444; box-shadow:0 0 9px rgba(239,68,68,.8); }
  .d-high { background:#f97316; box-shadow:0 0 9px rgba(249,115,22,.7); }
  .d-med { background:#eab308; box-shadow:0 0 9px rgba(234,179,8,.7); }
  .d-healthy { background:#22c55e; box-shadow:0 0 9px rgba(34,197,94,.7); }
  .d-dormant { background:#7d8ea3; box-shadow:0 0 9px rgba(125,142,163,.7); }
  .d-new { background:#3b82f6; box-shadow:0 0 9px rgba(59,130,246,.7); }

  .lg-key { font-weight:700; letter-spacing:.6px; width:64px; flex-shrink:0;
            color:#eaf3fc; }
  .lg-rule { flex:1; line-height:1.45; }

  .co-box {
    margin-top:13px; padding:13px 15px; border-radius:12px;
    background:rgba(0,0,0,.16);
    border:1px solid rgba(255,255,255,.14);
  }

  .co-hint {
    margin-top:11px; padding:11px 13px; border-radius:11px;
    display:flex; align-items:flex-start; gap:11px;
    font-size:11px; line-height:1.5; font-weight:600;
    border:1px solid rgba(255,255,255,.18); color:#cfe2f4;
    background:rgba(255,255,255,.07);
  }

  .ch-ico {
    flex-shrink:0; width:22px; height:22px; border-radius:50%;
    display:flex; align-items:center; justify-content:center;
    font-size:12px; line-height:1;
  }

  .ch-txt { flex:1; min-width:0; }
  .ch-txt b {
    display:block; font-size:11.5px; font-weight:700;
    letter-spacing:.2px; margin-bottom:3px;
  }
  .ch-txt span { display:block; opacity:.9; }

  .co-hint.warn {
    background:linear-gradient(180deg,#ffeab4,#ffd884);
    border-color:#eeb52c;
    color:#6d4600;
    box-shadow:0 10px 22px -12px rgba(238,181,44,.95);
  }
  .co-hint.warn .ch-ico { background:rgba(109,70,0,.16); color:#5a3a00; }
  .co-hint.warn b { color:#3f2800; }

  .co-hint.ok {
    background:linear-gradient(180deg,#d7f8e5,#b6efd0);
    border-color:#2fb469;
    color:#0a4e30;
    box-shadow:0 10px 22px -12px rgba(47,180,105,.9);
  }
  .co-hint.ok .ch-ico { background:rgba(10,78,48,.16); color:#07472b; }
  .co-hint.ok b { color:#053420; letter-spacing:.5px; }

  /* ---------- BUTTONS ---------- */

  .btns { display:flex; gap:10px; margin-top:13px; }

  .btn {
    flex:1; display:flex; align-items:center; justify-content:center; gap:7px;
    text-align:center; text-decoration:none;
    padding:12px 10px; border-radius:11px; cursor:pointer;
    font-size:11.5px; font-weight:700; font-family:inherit; letter-spacing:.3px;
    white-space:nowrap; color:#fff;
    border:1px solid rgba(255,255,255,.26);
    transition:transform .13s ease, box-shadow .18s ease, background .18s ease;
  }

  .btn:active { transform:translateY(1px) scale(.99); }
  .btn:focus-visible { outline:3px solid #ffd166; outline-offset:2px; }

  /* --- WhatsApp : sabse chamkeela --- */
  .btn-wa {
    flex:1.25; color:#03260f;
    background:linear-gradient(150deg,#3ceb80,#0f9d4f);
    box-shadow:0 12px 26px -10px rgba(24,200,100,.95),
               inset 0 1px 0 rgba(255,255,255,.60);
  }
  .btn-wa:hover {
    background:linear-gradient(150deg,#63f79f,#14bc60);
    box-shadow:0 18px 34px -10px rgba(24,200,100,1),
               inset 0 1px 0 rgba(255,255,255,.75);
    transform:translateY(-2px);
  }

  /* --- Message copy : hara --- */
  .btn-msg {
    background:linear-gradient(150deg,#2ec46e,#137f3f);
    box-shadow:0 10px 22px -10px rgba(19,127,63,.95),
               inset 0 1px 0 rgba(255,255,255,.32);
  }
  .btn-msg:hover {
    background:linear-gradient(150deg,#45dd85,#18994c);
    box-shadow:0 16px 30px -10px rgba(19,127,63,1),
               inset 0 1px 0 rgba(255,255,255,.45);
    transform:translateY(-2px);
  }

  /* --- Internal note : neela --- */
  .btn-copy {
    background:linear-gradient(150deg,#5090f8,#2350c6);
    box-shadow:0 10px 22px -10px rgba(35,80,198,.95),
               inset 0 1px 0 rgba(255,255,255,.32);
  }
  .btn-copy:hover {
    background:linear-gradient(150deg,#74a8ff,#2f63e0);
    box-shadow:0 16px 30px -10px rgba(35,80,198,1),
               inset 0 1px 0 rgba(255,255,255,.45);
    transform:translateY(-2px);
  }

  /* ---------- CALL LOG ---------- */

  .log {
    margin-top:14px; padding:15px 16px 16px;
    border:1px solid rgba(22,163,74,.28);
    border-left:5px solid #16a34a;
    background:linear-gradient(180deg,#f7fefb,#e8f7ef);
    box-shadow:0 1px 2px rgba(16,40,74,.05),
               0 14px 30px -18px rgba(16,110,66,.60);
  }

  .log-head {
    display:flex; align-items:baseline; justify-content:space-between;
    gap:8px; margin-bottom:12px;
  }

  .log-title {
    font-size:12px; font-weight:700; letter-spacing:1px;
    text-transform:uppercase; color:#0b5c39;
  }

  .log-date {
    font-size:11.5px; font-weight:700; color:#0d2a50;
    background:linear-gradient(180deg,#ddf6e8,#cff0dd);
    border:1px solid rgba(22,163,74,.30);
    padding:5px 12px; border-radius:999px;
    font-variant-numeric:tabular-nums;
  }

  .sec-line { display:flex; align-items:center; gap:9px; margin:16px 0 10px; }
  .sec-line span {
    font-size:9.5px; font-weight:700; letter-spacing:1.2px;
    text-transform:uppercase; color:#3f7a5c; white-space:nowrap;
  }
  .sec-line::after {
    content:""; flex:1; height:1px;
    background:linear-gradient(90deg,rgba(22,163,74,.38),rgba(22,163,74,0));
  }

  .log-grid { display:flex; gap:10px; margin-bottom:10px; }
  .fld { flex:1; min-width:0; margin-bottom:10px; }
  .log-grid .fld { margin-bottom:0; }

  .fld-label {
    font-size:9px; font-weight:700; letter-spacing:1px;
    text-transform:uppercase; color:#4d7963; margin-bottom:5px;
    display:flex; align-items:center; gap:6px;
  }
  .fld-label .req { color:#dc2626; }

  .pf {
    font-size:8px; font-weight:700; letter-spacing:.3px; text-transform:none;
    color:#0f6b43; background:linear-gradient(180deg,#ddf6e8,#cff0dd);
    border:1px solid rgba(22,163,74,.28);
    padding:1px 7px; border-radius:999px;
  }

  .fld-static {
    padding:11px 12px; border-radius:10px;
    background:linear-gradient(180deg,#eaf7f0,#ddf0e6);
    border:1px solid rgba(22,163,74,.26);
    font-size:12.5px; font-weight:700; color:#0d3b26;
    overflow:hidden; text-overflow:ellipsis; white-space:nowrap;
  }

  .fld-sel, .fld-txt, .fld-in {
    width:100%; padding:11px 12px; border-radius:10px;
    border:1px solid rgba(22,163,74,.28);
    font-family:inherit; font-size:12.5px; color:#16324a; background:#fff;
    box-shadow:0 1px 2px rgba(16,110,66,.08),
               inset 0 1px 2px rgba(16,40,74,.05);
    transition:border-color .15s ease, box-shadow .15s ease;
  }

  .fld-sel { font-weight:700; cursor:pointer; }
  .fld-in::placeholder, .fld-txt::placeholder { color:#b3c3d5; }

  .fld-sel:focus, .fld-txt:focus, .fld-in:focus {
    outline:none; border-color:#16a34a; box-shadow:0 0 0 3px rgba(22,163,74,.18);
    animation:none;
  }
  .fld-sel.warn, .fld-in.warn {
    border-color:#dc2626; box-shadow:0 0 0 3px rgba(220,38,38,.16); animation:none;
  }
  .fld-in.good { border-color:#16a34a; box-shadow:0 0 0 3px rgba(22,163,74,.14); }

  /* number nahi hai to ye field halka sa dhadakta hai */
  .fld-in.need {
    border-color:#f59e0b;
    background:linear-gradient(180deg,#fffcf3,#fff);
    animation:needPulse 2.2s ease-in-out infinite;
  }
  @keyframes needPulse {
    0%,100% { box-shadow:0 0 0 3px rgba(245,158,11,.20); }
    50%     { box-shadow:0 0 0 7px rgba(245,158,11,.05); }
  }

  /* ---------- apna dropdown ---------- */

  .xsel { position:relative; }

  .xsel-face {
    width:100%; display:flex; align-items:center; justify-content:space-between;
    gap:10px; padding:11px 12px; border-radius:10px; cursor:pointer;
    border:1px solid rgba(22,163,74,.28); background:#fff;
    font-family:inherit; font-size:12.5px; font-weight:700; color:#16324a;
    text-align:left;
    box-shadow:0 1px 2px rgba(16,110,66,.08),
               inset 0 1px 2px rgba(16,40,74,.05);
    transition:border-color .15s ease, box-shadow .15s ease;
  }

  .xsel-txt { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .xsel.is-ph .xsel-face { color:#9fb2c6; font-weight:600; }

  .xsel-car {
    flex-shrink:0; font-size:10px; color:#6fa78d;
    transition:transform .18s ease;
  }
  .xsel.open .xsel-car { transform:rotate(180deg); }

  .xsel.open .xsel-face {
    border-color:#16a34a; box-shadow:0 0 0 3px rgba(22,163,74,.18);
  }
  .xsel.warn .xsel-face {
    border-color:#dc2626; box-shadow:0 0 0 3px rgba(220,38,38,.16);
  }

  .xsel-list {
    display:none; position:absolute; z-index:40; left:0; right:0;
    top:calc(100% + 6px); padding:6px;
    background:linear-gradient(180deg,#ffffff,#f6fbf8);
    border:1px solid rgba(22,163,74,.30); border-radius:13px;
    box-shadow:0 20px 42px -14px rgba(13,42,80,.55),
               0 2px 6px rgba(13,42,80,.12);
    max-height:262px; overflow:auto;
  }

  .xsel.open .xsel-list { display:block; animation:selIn .15s ease both; }

  @keyframes selIn {
    from { opacity:0; transform:translateY(-5px); }
    to   { opacity:1; transform:none; }
  }

  .xsel-opt {
    padding:10px 12px; border-radius:9px; font-size:12px; font-weight:600;
    color:#22496f; cursor:pointer; line-height:1.35;
    transition:background .12s ease, color .12s ease;
  }
  .xsel-opt + .xsel-opt { margin-top:2px; }

  .xsel-opt:hover {
    background:linear-gradient(180deg,#e9f7f0,#dcf0e5); color:#0b5c39;
  }
  .xsel-opt.on {
    background:linear-gradient(135deg,#22c55e,#0d7a3c); color:#fff;
    font-weight:700; box-shadow:0 4px 12px -4px rgba(13,122,60,.7);
  }
  .xsel-opt.ph { color:#9fb2c6; font-weight:600; }

  /* dark card wala dropdown */

  .co-box .xsel-face {
    background:linear-gradient(180deg,#2d6094,#20456f); color:#fff;
    border:1px solid rgba(255,255,255,.32);
    box-shadow:inset 0 1px 0 rgba(255,255,255,.22),
               0 4px 12px -6px rgba(0,0,0,.45);
  }
  .co-box .xsel-car { color:#bcd8f2; }
  .co-box .xsel.open .xsel-face {
    border-color:#ffd166; box-shadow:0 0 0 3px rgba(255,209,102,.25);
  }
  .co-box .xsel-list {
    background:linear-gradient(180deg,#2a5a8c,#1c406a);
    border-color:rgba(255,255,255,.24);
    box-shadow:0 22px 44px -14px rgba(0,0,0,.65);
  }
  .co-box .xsel-opt { color:#e3eefa; }
  .co-box .xsel-opt:hover { background:rgba(255,255,255,.14); color:#fff; }
  .co-box .xsel-opt.on {
    background:linear-gradient(135deg,#ffd166,#dfa300); color:#3a2b00;
    box-shadow:0 4px 12px -4px rgba(255,209,102,.6);
  }

  #cpNo { letter-spacing:1.6px; font-weight:700; font-variant-numeric:tabular-nums; }

  .fld-hint { margin-top:5px; font-size:9.5px; color:#a0b1c4; }
  .fld-hint.set { color:#0f6b43; font-weight:700; }

  /* 🔔 agli call : jaldi se tarikh bharne wale button */
  .quick { display:flex; gap:6px; flex-wrap:wrap; margin-top:7px; }
  .quick button {
    padding:6px 11px; border-radius:9px; cursor:pointer; font-family:inherit;
    font-size:10.5px; font-weight:800; color:#0b5c39;
    border:1px solid rgba(22,163,74,.30);
    background:linear-gradient(180deg,#f2fbf6,#e4f5ec);
  }
  .quick button:hover { background:linear-gradient(180deg,#e2f7ec,#d2efe0); }
  .quick button.on { background:linear-gradient(135deg,#22c55e,#0d7a3c); color:#fff;
                     border-color:transparent; }
  .quick button.off { color:#8a5f6a; border-color:rgba(190,60,60,.26);
                      background:linear-gradient(180deg,#fdf5f5,#f8e9e9); }
  .fld-hint.bad { color:#dc2626; font-weight:700; }
  .fld-hint.ok { color:#0f6b43; font-weight:700; }

  .fld-txt { resize:vertical; min-height:54px; line-height:1.5; }

  .log-btn {
    width:100%; margin-top:8px; padding:13px; border:none; border-radius:11px;
    background:linear-gradient(135deg,#2fce6b,#12833d); color:#fff;
    font-size:12.5px; font-weight:700; font-family:inherit;
    letter-spacing:.5px; cursor:pointer;
    box-shadow:0 12px 26px -10px rgba(18,131,61,1);
    transition:transform .12s ease, filter .15s ease;
  }
  .log-btn:hover:not(:disabled) { filter:brightness(1.07); transform:translateY(-1px); }
  .log-btn:disabled { opacity:.55; cursor:default; box-shadow:none; }

  .log-prev {
    margin-top:15px; padding:13px 14px; border-radius:13px;
    display:flex; align-items:flex-start; gap:13px;
    background:linear-gradient(180deg,#ffffff,#f3f8fe);
    border:1px solid rgba(31,55,80,.14);
    box-shadow:0 8px 18px -14px rgba(16,40,74,.8);
    font-size:11px; color:#4a6a86; line-height:1.6; font-weight:500;
  }

  .lp-badge { flex-shrink:0; text-align:center; width:52px; }

  .lp-num {
    display:flex; align-items:center; justify-content:center;
    width:44px; height:44px; margin:0 auto; border-radius:13px;
    background:linear-gradient(150deg,#5b96f9,#2350c6);
    color:#fff; font-size:18px; font-weight:800;
    font-variant-numeric:tabular-nums;
    box-shadow:0 10px 18px -8px rgba(35,80,198,.9),
               inset 0 1px 0 rgba(255,255,255,.35);
  }
  .lp-num.zero {
    background:linear-gradient(150deg,#b3c2d2,#8397ac);
    box-shadow:0 8px 16px -8px rgba(131,151,172,.7);
  }

  .lp-cap {
    display:block; margin-top:6px; font-size:8px; font-weight:700;
    letter-spacing:.9px; line-height:1.35; text-transform:uppercase;
    color:#4a6a8a;
  }

  .lp-body { flex:1; min-width:0; }

  .lp-head {
    font-size:9px; font-weight:700; letter-spacing:1.4px;
    text-transform:uppercase; color:#4a6a8a; margin-bottom:5px;
  }

  .lp-main { font-size:12px; font-weight:600; color:#3f6285; line-height:1.7; }
  .lp-main b { color:#0d2a50; font-weight:700; }

  .lp-rem {
    margin-top:7px; padding-left:10px; font-size:11px;
    color:#42607f; font-style:italic;
    border-left:2px solid rgba(31,55,80,.28);
  }

  /* ---- call history : har call ek line par ---- */

  .hist { position:relative; padding-left:14px; }
  .hist::before {
    content:""; position:absolute; left:3px; top:6px; bottom:8px; width:2px;
    background:linear-gradient(180deg,rgba(37,99,235,.45),rgba(31,55,80,.10));
  }

  .hs { position:relative; padding:0 0 11px; }
  .hs:last-child { padding-bottom:0; }

  .hs-dot {
    position:absolute; left:-14px; top:5px;
    width:8px; height:8px; border-radius:50%;
    background:#b3c2d2; border:2px solid #fff;
  }
  .hs.now .hs-dot {
    background:#2563eb;
    box-shadow:0 0 0 3px rgba(37,99,235,.18);
  }

  .hs-body { min-width:0; }

  .hs-top {
    display:flex; align-items:baseline; gap:8px; flex-wrap:wrap;
    font-size:11.5px; color:#3f6285;
  }
  .hs-top b { color:#0d2a50; font-weight:700; font-variant-numeric:tabular-nums; }
  .hs.now .hs-top b { color:#1a44c4; }

  .hs-by {
    font-size:10px; font-weight:800; letter-spacing:.6px; text-transform:uppercase;
    color:#5d7794;
  }

  .hs-tags { margin-top:5px; display:flex; gap:6px; flex-wrap:wrap; }

  .hs-rem {
    margin-top:5px; padding-left:9px; font-size:10.5px;
    color:#5d7794; font-style:italic; line-height:1.5;
    border-left:2px solid rgba(31,55,80,.20);
  }

  .hs-more {
    margin-top:9px; font-size:9.5px; color:#93a5b8; font-weight:600;
  }

  .log-oc {
    display:inline-block; background:#fff; color:#3f6285;
    border:1px solid rgba(31,55,80,.14);
    padding:2px 9px; border-radius:999px; font-weight:700; font-size:9.5px;
  }
  .log-cp {
    display:inline-block; background:linear-gradient(180deg,#e6eefe,#dbe7fd);
    color:#1a44c4; border:1px solid rgba(37,99,235,.24);
    padding:2px 9px; border-radius:999px; font-weight:700; font-size:9.5px;
  }
  .log-count { color:#9db0c4; }

  .log-done { text-align:center; padding:10px 0 4px; }
  .log-done-tick { font-size:30px; }
  .log-done-txt { margin-top:6px; font-size:13px; font-weight:700; color:#0f6b43; }
  .log-done-sub { margin-top:5px; font-size:10.5px; color:#5d7794; line-height:1.6; }

  .log-again {
    margin-top:12px; background:none; border:none; cursor:pointer;
    font-family:inherit; font-size:11px; font-weight:700;
    color:#2563eb; text-decoration:underline;
  }

  .foot {
    margin-top:12px; font-size:9px; color:#9db0c4;
    display:flex; justify-content:space-between;
  }

  /* ---------- PRINT / PDF BAR ---------- */

  .doc-bar {
    margin-top:14px; display:flex; gap:10px;
    padding:12px 13px; border-radius:13px;
    background:linear-gradient(180deg,#f7f9ff,#eaf0fb);
    border:1px solid rgba(31,55,80,.14);
    box-shadow:0 1px 2px rgba(16,40,74,.05),
               0 12px 26px -18px rgba(16,40,74,.6);
  }

  .doc-btn {
    flex:1; display:flex; align-items:center; justify-content:center; gap:8px;
    padding:12px 10px; border-radius:11px; cursor:pointer;
    font-family:inherit; font-size:11.5px; font-weight:700; letter-spacing:.3px;
    color:#fff; border:1px solid rgba(255,255,255,.26);
    transition:transform .13s ease, box-shadow .18s ease, background .18s ease;
  }

  /* Print — violet */
  .doc-btn {
    background:linear-gradient(150deg,#9b7bf7,#6532cf);
    box-shadow:0 10px 22px -10px rgba(101,50,207,.95),
               inset 0 1px 0 rgba(255,255,255,.32);
  }
  .doc-btn:hover:not(:disabled) {
    background:linear-gradient(150deg,#b498ff,#7a45e0);
    box-shadow:0 16px 30px -10px rgba(101,50,207,1),
               inset 0 1px 0 rgba(255,255,255,.45);
    transform:translateY(-2px);
  }

  /* PDF — blue */
  .doc-btn.primary {
    background:linear-gradient(150deg,#3fa2f0,#1163c4);
    box-shadow:0 10px 22px -10px rgba(17,99,196,.95),
               inset 0 1px 0 rgba(255,255,255,.32);
  }
  .doc-btn.primary:hover:not(:disabled) {
    background:linear-gradient(150deg,#63b8fb,#1a79dd);
    box-shadow:0 16px 30px -10px rgba(17,99,196,1),
               inset 0 1px 0 rgba(255,255,255,.45);
    transform:translateY(-2px);
  }

  .doc-btn:active:not(:disabled) { transform:translateY(1px) scale(.99); }
  .doc-btn:disabled { opacity:.55; cursor:default; box-shadow:none; }

  .doc-out { display:none; }
  .doc-out.on {
    display:flex; align-items:center; gap:12px;
    margin-top:10px; padding:12px 13px; border-radius:13px;
    background:linear-gradient(180deg,#eef8f2,#dff2e8);
    border:1px solid rgba(22,163,74,.32);
    box-shadow:0 10px 22px -16px rgba(16,110,66,.9);
  }
  .do-ico { font-size:22px; flex-shrink:0; }
  .do-body { flex:1; min-width:0; }
  .do-body b {
    display:block; font-size:11.5px; color:#0b4f31; font-weight:700;
    overflow:hidden; text-overflow:ellipsis; white-space:nowrap;
  }
  .do-body span { display:block; font-size:9.5px; color:#4a7a62; margin-top:2px; }

  .do-open, .do-copy {
    flex-shrink:0; padding:8px 13px; border-radius:9px; cursor:pointer;
    font-family:inherit; font-size:11px; font-weight:700; text-decoration:none;
    border:1px solid rgba(22,163,74,.45); background:#fff; color:#0b5c39;
    transition:background .15s ease, transform .13s ease;
  }
  .do-open { background:linear-gradient(150deg,#2ec46e,#137f3f); color:#fff;
             border-color:rgba(255,255,255,.3); }
  .do-open:hover, .do-copy:hover { transform:translateY(-1px); }

  /* ---------- PRINT : khud naap kar ek page me ---------- */

  @page { size: A4 portrait; margin: 9mm; }

  /* jo print me nahi chahiye — naapne ke waqt bhi hata dete hain */
  .printing .bar, .printing .fu, .printing .btns, .printing .co-box,
  .printing .bar-pick, .printing .doc-bar, .printing .doc-out, .printing .toast,
  .printing .veil, .printing .foot, .printing .fix-note,
  .printing .log-head, .printing #logForm { display:none !important; }

  /* naap bilkul print jaisi ho, warna zoom galat baithta hai */
  .printing .wrap { padding:0; }
  .printing .party { margin-bottom:10px; }
  .printing .card { margin-bottom:9px; }
  .printing .items li { padding:5px 0 5px 17px; }
  .printing .m-row { padding:6px 0; }
  .printing .log { display:block; margin-top:11px; padding:12px 14px; }
  .printing .log-prev { margin-top:0; }

  @media print {

    body { background:#fff; }
    body::before { display:none; }

    .bar, .bar-pick, .fu, .btns, .co-box, .doc-bar, .doc-out,
    .toast, .veil, .foot, .fix-note { display:none !important; }

    /* JS na chale to bhi kaam chal jaye */
    .wrap { padding:0; animation:none; zoom:.88; }

    .party, .card, .calc, .risk, .log {
      box-shadow:none !important; break-inside:avoid; page-break-inside:avoid;
    }

    .party { margin-bottom:10px; }
    .card { margin-bottom:9px; }
    .items li { padding:5px 0 5px 17px; }
    .m-row { padding:6px 0; }

    /* call log card se sirf "Last call" wali patti */
    .log {
      display:block !important; margin-top:11px; padding:12px 14px;
      background:#fff; border:1px solid #dde7f2; border-left:4px solid #2563eb;
    }
    .log-head, #logForm { display:none !important; }
    .log-prev { margin-top:0; border-color:#dde7f2; }
    .hist .hs:nth-child(n+4) { display:none; }

    * { -webkit-print-color-adjust:exact; print-color-adjust:exact; }
  }

  /* ---------- MISC ---------- */

  .toast {
    position:fixed; left:50%; bottom:18px; transform:translateX(-50%);
    background:linear-gradient(180deg,#16345a,#0b1d34); color:#fff;
    font-size:11.5px; font-weight:700; padding:10px 20px; border-radius:999px;
    border:1px solid rgba(255,255,255,.12);
    box-shadow:0 14px 30px -10px rgba(0,0,0,.7);
    opacity:0; pointer-events:none; transition:opacity .2s ease;
    max-width:90%; z-index:30;
  }
  .toast.show { opacity:1; }

  .veil {
    position:fixed; inset:0; background:rgba(240,245,252,.74);
    backdrop-filter:blur(3px); -webkit-backdrop-filter:blur(3px);
    display:none; align-items:center; justify-content:center; z-index:20;
  }
  .veil.on { display:flex; }

  .spin {
    width:28px; height:28px; border:3px solid rgba(31,55,80,.12);
    border-top-color:#2563eb; border-radius:50%;
    animation:sp .7s linear infinite;
  }
  @keyframes sp { to { transform:rotate(360deg); } }

</style>
</head>

<body class="pri-${priority.toLowerCase()}${WEB ? " web" : ""}">

  <div class="bar">

    <div class="bar-row">

      ${WEB ? '<button class="back" id="backBtn" type="button" ' +
              'title="Back to list">\u2190 List</button>' +
              '<div class="who">' +
              escapeHtml_(whoText_(user)) + '</div>' : ''}

      <button class="nav" id="prev" type="button" title="Previous party"
              ${prevRow ? "" : "disabled"}>&#8249;</button>

      <div class="bar-mid">
        <div class="bar-count"><b>${position}</b><span>/ ${rows.length}</span></div>
        <div class="bar-sub">Row ${row} &nbsp;&middot;&nbsp; ${priority}</div>
      </div>

      <button class="nav" id="next" type="button" title="Next party"
              ${nextRow ? "" : "disabled"}>&#8250;</button>

    </div>

    <div class="bar-pick">
      <select class="fld-sel" id="pickSel">${pickOptions}</select>
    </div>

    <div class="bar-prog"><i style="width:${
      rows.length ? Math.max(1, Math.round((position / rows.length) * 100)) : 0
    }%"></i></div>

  </div>

  <div class="wrap">

    <div class="party">
      <div class="party-main">
        <div class="party-label">Party Name</div>
        <div class="party-name">${escapeHtml_(partyName || "Unknown Party")}</div>
        ${calcHtml}
      </div>
      <div class="pri-box">
        <div class="pri-trend">${trendChip}</div>
        <span class="pill ${priClass}">${priority}</span>
        <div class="risk ${riskClass}">
          <span class="risk-cap">${escapeHtml_(riskCap)}</span>
          <span class="risk-amt">${escapeHtml_(riskAmt)}</span>
          ${riskQty ? '<span class="risk-qty">' + escapeHtml_(riskQty) + '</span>' : ''}
        </div>
        <div class="pri-why">${escapeHtml_(priReason)}</div>
      </div>
    </div>

    <div class="card">
      <div class="card-head h-month"><span>📊 MONTH-WISE SALE</span></div>
      <div class="card-body">${monthRows}</div>
    </div>

    <div class="split">
      <div class="card c-last">
        <div class="card-head h-last">
          <span>🟡 LAST YEAR</span><span class="count">${lastList.length}</span>
        </div>
        <div class="card-body">${listHtml_(lastList, "", "Nothing purchased.")}</div>
      </div>
      <div class="card c-cur">
        <div class="card-head h-cur">
          <span>🟢 CURRENT YEAR</span><span class="count">${curList.length}</span>
        </div>
        <div class="card-body">${listHtml_(curList, "", "Nothing purchased.")}</div>
      </div>
    </div>

    <div class="card c-miss">
      <div class="card-head h-missed">
        <span>🔴 STOPPED ITEMS</span><span class="count">${missedList.length}</span>
      </div>
      <div class="card-body">
        ${listHtml_(missedList, "miss", "No item stopped.")}
        ${
          missedList.length
            ? '<div class="miss-note">' +
                '<div class="mn-badge">' + missedList.length + '</div>' +
                '<div class="mn-txt">' +
                  '<span class="mn-cap">⚠ Business risk</span>' +
                  '<b>' + escapeHtml_(partyName || "Party") + '</b> bought these ' +
                  missedList.length + ' item(s) last year, ' +
                  'but none of them this year.' +
                '</div>' +
              '</div>'
            : ''
        }
        ${
          mismatch
            ? '<div class="fix-note">⚠ The Missed Item column shows <b>' +
              sheetMissed.length + '</b> item(s), but after cleaning the names ' +
              'only <b>' + missedList.length + '</b> match. The correct ones are ' +
              'shown here. <a href="#" id="chkLink">Check item names</a></div>'
            : ''
        }
      </div>
    </div>

    <div class="fu">

      <div class="fu-head">
        <div class="fu-title">📞 Follow-up Action</div>
        <div class="fu-gap ${riskClass}">${escapeHtml_(riskCap)}<b>${escapeHtml_(riskAmt)}</b>${riskQty ? "<i>" + escapeHtml_(riskQty) + "</i>" : ""}</div>
      </div>

      <div class="fu-body">

        <div class="fu-panel why">
          <p class="fu-sub">Why follow up</p>
          <ul class="fu-list">
            ${reasons.map(function (r) { return "<li>" + escapeHtml_(r) + "</li>"; }).join("")}
          </ul>
        </div>

        <div class="fu-panel ask">
          <p class="fu-sub">Ask the party</p>
          <ul class="fu-list ask">
            ${asks.map(function (a) { return "<li>" + escapeHtml_(a) + "</li>"; }).join("")}
          </ul>
        </div>

        <div class="fu-legend">
          <p class="fu-sub" style="margin-bottom:8px;">How priority is decided</p>
          ${legendRows}
        </div>

        <div class="co-box">
          <p class="fu-sub" style="margin-bottom:4px;">Send message from</p>
          <select class="co-sel" id="coSel">${coOptions}</select>
          <div class="co-hint" id="waHint"><span class="ch-txt">Looking for a number…</span></div>
        </div>

        <div class="btns">
          <a class="btn btn-wa" id="waOpen" href="#" target="_blank"
             rel="noopener" style="display:none;">💬 Open WhatsApp</a>
          <button class="btn btn-msg" id="msgBtn" type="button">📱 Message copy</button>
          <button class="btn btn-copy" id="copyBtn" type="button">📋 Internal note</button>
        </div>

      </div>
    </div>

    <div class="log">

      <div class="log-head">
        <div class="log-title">📝 Call log entry</div>
        <div class="log-date">${escapeHtml_(todayText)}</div>
      </div>

      <div id="logForm">

        <div class="log-grid">
          <div class="fld">
            <div class="fld-label">Party</div>
            <div class="fld-static" title="${escapeHtml_(partyName)}">${escapeHtml_(partyName)}</div>
          </div>
          <div class="fld">
            <div class="fld-label">Sales Co-ordinator <span class="req">*</span></div>
            <select class="fld-sel" id="smSel">${smOptions}</select>
          </div>
        </div>

        <div class="sec-line"><span>👤 Who you spoke to</span></div>

        <div class="log-grid">
          <div class="fld">
            <div class="fld-label">Contact person
              <span class="pf" id="pfName" style="display:none;">from last call</span></div>
            <input class="fld-in" id="cpName" type="text" autocomplete="off"
                   placeholder="e.g. Ramesh bhai">
          </div>
          <div class="fld">
            <div class="fld-label">Contact number
              <span class="pf" id="pfNo" style="display:none;">from last call</span></div>
            <input class="fld-in" id="cpNo" type="tel" inputmode="numeric"
                   maxlength="${noLen}" autocomplete="off" placeholder="9876543210">
            <div class="fld-hint" id="noHint">${noLen}-digit mobile number</div>
          </div>
        </div>

        <div class="sec-line"><span>📞 Call outcome</span></div>

        <div class="fld">
          <div class="fld-label">Outcome <span class="req">*</span></div>
          <select class="fld-sel" id="ocSel">${ocOptions}</select>
        </div>

        <div class="fld">
          <div class="fld-label">Remark (optional)</div>
          <textarea class="fld-txt" id="remark"
            placeholder="Anything else — rate quoted, when to call again..."></textarea>
        </div>

        <div class="sec-line"><span>🔔 Agli call kab</span></div>

        <div class="fld">
          <div class="fld-label">Next call on (optional)</div>
          <input class="fld-in" id="nxDate" type="date">
          <div class="quick" id="nxQuick">
            <button type="button" data-d="3">+3 din</button>
            <button type="button" data-d="7">+7 din</button>
            <button type="button" data-d="15">+15 din</button>
            <button type="button" data-d="30">+1 mahina</button>
            <button type="button" data-d="" class="off">Hatao</button>
          </div>
          <div class="fld-hint" id="nxHint">Is tarikh se ${remindCfg_().AHEAD} din pehle se popup aane lagega</div>
        </div>

        <button class="log-btn" id="logBtn" type="button">✓ Submit To Call Log</button>

      </div>

      <div class="log-prev" id="logPrev"><div class="lp-body">Loading last call…</div></div>

    </div>

    <div class="doc-bar">
      <button class="doc-btn" id="printBtn" type="button">🖨 Print</button>
      <button class="doc-btn primary" id="pdfBtn" type="button">📄 Create &amp; share PDF</button>
    </div>

    <div class="doc-out" id="pdfOut"></div>

    <div class="foot">
      <span>Row ${row}</span>
      <span>← → arrow keys also work</span>
      <span>${escapeHtml_(CODE_VER)}</span>
    </div>

  </div>

  <div class="toast" id="toast"></div>
  <div class="veil" id="veil"><div class="spin"></div></div>

<script>

  /* ------------------------------------------------------------------
     D  =  is row ka saara data.
     ◀ ▶ dabane par sirf D badalta hai aur boot() dobara chal jaata hai.
     Poora dialog dobara nahi banta — isliye navigation lagbhag turant.
     ------------------------------------------------------------------ */

  var D     = ${JSON.stringify(rowInfo)};
  var CC    = ${JSON.stringify(CFG.COUNTRY_CODE)};
  var NOLEN = ${noLen};

  var PARTYLIST = null;   // party ki poori list — ek hi baar laayi jaati hai


  function boot() {

  var NOTE    = D.note;
  var WA      = D.wa;
  var PARTY   = D.party;
  var CODE    = D.code;
  var PREV    = D.prev;
  var NEXT    = D.next;
  var ROW     = D.row;
  var SHEETNO = D.mobile;

  var WA_NUM = SHEETNO;
  var NUM_FROM = SHEETNO ? "sheet" : "";

  function esc(t) {
    return String(t == null ? "" : t)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function toast(t) {
    var el = document.getElementById("toast");
    el.textContent = t;
    el.classList.add("show");
    setTimeout(function () { el.classList.remove("show"); }, 2100);
  }

  function veilOff() {
    var v = document.getElementById("veil");
    if (v) v.classList.remove("on");
  }

  function copyToClip(text, btn, doneLabel, backLabel) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.top = "-1000px";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    btn.textContent = ok ? doneLabel : "⚠ Copy failed";
    setTimeout(function () { btn.textContent = backLabel; }, 1700);
  }

  /* ---- apna dropdown (native list bhaddi lagti hai) ---- */

  function closeAllSel() {
    var open = document.querySelectorAll(".xsel.open");
    for (var i = 0; i < open.length; i++) open[i].classList.remove("open");
  }

  function enhanceSelect(id) {

    var sel = document.getElementById(id);
    if (!sel) return;

    var wrap = document.createElement("div");
    wrap.className = "xsel";
    sel.parentNode.insertBefore(wrap, sel);
    wrap.appendChild(sel);
    sel.style.display = "none";

    var face = document.createElement("button");
    face.type = "button";
    face.className = "xsel-face";
    face.innerHTML = '<span class="xsel-txt"></span><span class="xsel-car">\u25BC</span>';
    wrap.appendChild(face);

    var list = document.createElement("div");
    list.className = "xsel-list";
    wrap.appendChild(list);

    function sync() {
      var o = sel.options[sel.selectedIndex];
      wrap.querySelector(".xsel-txt").textContent = o ? o.text : "";
      if (sel.value) wrap.classList.remove("is-ph");
      else wrap.classList.add("is-ph");
      for (var i = 0; i < list.children.length; i++) {
        var c = list.children[i];
        if (c.getAttribute("data-v") === sel.value) c.classList.add("on");
        else c.classList.remove("on");
      }
    }

    for (var i = 0; i < sel.options.length; i++) {
      (function (o) {
        var it = document.createElement("div");
        it.className = "xsel-opt" + (o.value === "" ? " ph" : "");
        it.textContent = o.text;
        it.setAttribute("data-v", o.value);
        it.addEventListener("click", function (e) {
          e.stopPropagation();
          sel.value = o.value;
          sync();
          wrap.classList.remove("open");
          sel.dispatchEvent(new Event("change"));
        });
        list.appendChild(it);
      })(sel.options[i]);
    }

    var finder = null;

    if (sel.options.length > 12) {

      var box = document.createElement("div");
      box.className = "xsel-find";
      finder = document.createElement("input");
      finder.type = "text";
      finder.placeholder = "Search name…";
      box.appendChild(finder);
      list.insertBefore(box, list.firstChild);

      box.addEventListener("click", function (e) { e.stopPropagation(); });

      finder.addEventListener("input", function () {
        var q = finder.value.toLowerCase();
        for (var j = 0; j < list.children.length; j++) {
          var c = list.children[j];
          if (c === box) continue;
          c.style.display =
            (c.textContent.toLowerCase().indexOf(q) >= 0) ? "" : "none";
        }
      });
    }

    face.addEventListener("click", function (e) {
      e.stopPropagation();
      var was = wrap.classList.contains("open");
      closeAllSel();
      if (!was) {
        wrap.classList.add("open");
        if (finder) {
          finder.value = "";
          finder.dispatchEvent(new Event("input"));
          setTimeout(function () { finder.focus(); }, 30);
        }
      }
    });

    list.addEventListener("click", function (e) { e.stopPropagation(); });

    sync();
  }

  enhanceSelect("coSel");
  enhanceSelect("smSel");
  enhanceSelect("ocSel");

  /* ---- header ka party dropdown ----
     Isme sirf abhi wali party hoti hai. Poori list popup dikhne ke baad
     aati hai, isliye popup turant khulta hai. */

  var backEl = document.getElementById("backBtn");
  if (backEl) {
    backEl.addEventListener("click", function () {
      document.getElementById("veil").classList.add("on");
      window.open(D.url || "", "_top");
    });
  }

  var pickEl = document.getElementById("pickSel");

  if (pickEl) {

    pickEl.addEventListener("change", function () {
      var v = Number(pickEl.value);
      if (!v || v === ROW) return;
      go(v, "");          // ◀ ▶ jaisa hi — dialog dobara nahi khulta
    });

    var fillPick = function (list) {
      if (list && list.length) {
        var h = "";
        for (var i = 0; i < list.length; i++) {
          h += '<option value="' + list[i].r + '"' +
               (list[i].r === ROW ? ' selected' : '') + '>' +
               esc(list[i].n) + '</option>';
        }
        pickEl.innerHTML = h;
      }
      enhanceSelect("pickSel");
    };

    // list ek hi baar server se aati hai, phir yaad rakh li jaati hai
    if (PARTYLIST) {
      fillPick(PARTYLIST);
    } else {
      google.script.run
        .withSuccessHandler(function (list) {
          PARTYLIST = list || [];
          fillPick(PARTYLIST);
        })
        .withFailureHandler(function () { enhanceSelect("pickSel"); })
        .getPartyList();
    }
  }

  function fieldWrap(el) {
    return (el && el.closest) ? (el.closest(".xsel") || el) : el;
  }

  function setWarn(el, on) {
    var w = fieldWrap(el);
    if (on) w.classList.add("warn"); else w.classList.remove("warn");
  }

  function focusField(el) {
    var w = fieldWrap(el);
    if (w !== el) {
      var f = w.querySelector(".xsel-face");
      if (f) { w.scrollIntoView({ block: "center", behavior: "smooth" }); f.focus(); }
    } else if (el.focus) {
      el.focus();
    }
  }

  var noEl   = document.getElementById("cpNo");
  var noHint = document.getElementById("noHint");

  /* ---- 10 digit check ---- */

  function checkNo() {

    var d = noEl.value.replace(/[^0-9]/g, "").slice(0, NOLEN);
    if (noEl.value !== d) noEl.value = d;

    noEl.classList.remove("warn", "good");
    noHint.classList.remove("bad", "ok");

    if (!d) {
      noHint.textContent = NOLEN + "-digit mobile number";
      return true;
    }

    if (d.length === NOLEN) {
      noEl.classList.add("good");
      noHint.classList.add("ok");
      noHint.textContent = "✓ Looks good";
      return true;
    }

    noHint.classList.add("bad");
    noHint.textContent = d.length + " digits — " + NOLEN + " needed";
    return false;
  }

  noEl.addEventListener("input", function () {
    checkNo();
    if (SHEETNO) return;
    var d = noEl.value;
    if (d.length === NOLEN) { WA_NUM = CC + d; NUM_FROM = "typed"; }
    else if (NUM_FROM === "typed") { WA_NUM = ""; NUM_FROM = ""; }
    syncWa();
  });

  noEl.addEventListener("blur", checkNo);

  /* ---- 🔔 agli call ki tarikh ---- */

  var nxEl    = document.getElementById("nxDate");
  var nxHint  = document.getElementById("nxHint");
  var NX_BASE = nxHint ? nxHint.textContent : "";
  var NX_OLD  = "";                      // abhi jo reminder laga hua hai

  function pad2(n) { return (n < 10 ? "0" : "") + n; }

  function nxPaint() {
    if (!nxEl) return;
    [].slice.call(document.querySelectorAll("#nxQuick button")).forEach(function (b) {
      b.classList.remove("on");
    });
    nxHint.classList.remove("set");
    if (nxEl.value) {
      var p = nxEl.value.split("-");
      nxHint.textContent = "Reminder lagega: " + p[2] + "/" + p[1] + "/" + p[0];
      nxHint.classList.add("set");
    } else if (NX_OLD) {
      nxHint.textContent = "Abhi laga hai: " + NX_OLD +
                           " — khaali chhoda to ye reminder hat jayega";
    } else {
      nxHint.textContent = NX_BASE;
    }
  }

  if (nxEl) {
    nxEl.addEventListener("change", nxPaint);
    [].slice.call(document.querySelectorAll("#nxQuick button")).forEach(function (b) {
      b.addEventListener("click", function () {
        var d = b.getAttribute("data-d");
        if (!d) { nxEl.value = ""; nxPaint(); return; }
        var t = new Date();
        t.setDate(t.getDate() + Number(d));
        nxEl.value = t.getFullYear() + "-" + pad2(t.getMonth() + 1) + "-" + pad2(t.getDate());
        nxPaint();
        b.classList.add("on");
      });
    });
  }

  /* ---- company + whatsapp ---- */

  var sel = document.getElementById("coSel");

  function syncWa() {

    var a = document.getElementById("waOpen");
    var hint = document.getElementById("waHint");

    hint.classList.remove("warn", "ok");

    if (!WA_NUM) {
      a.style.display = "none";
      hint.classList.add("warn");
      hint.innerHTML =
        '<span class="ch-ico">\u26A0</span>' +
        '<span class="ch-txt"><b>No number found</b>' +
        '<span>Enter a Contact number below and the WhatsApp button turns on</span>' +
        '</span>';
      if (noEl) noEl.classList.add("need");
      return;
    }

    a.style.display = "block";
    a.href = "https://wa.me/" + WA_NUM + "?text=" +
             encodeURIComponent(WA[Number(sel.value)].msg);

    hint.classList.add("ok");
    hint.innerHTML =
      '<span class="ch-ico">\u2713</span>' +
      '<span class="ch-txt"><b>' + WA_NUM + '</b>' +
      '<span>' + (NUM_FROM === "last"  ? "From the last call log" :
                  NUM_FROM === "typed" ? "Just typed in" :
                                          "Taken from the sheet") + '</span>' +
      '</span>';

    if (noEl) noEl.classList.remove("need");
  }

  sel.addEventListener("change", function () {
    syncWa();
    google.script.run.saveCompany(Number(sel.value));
    toast(WA[Number(sel.value)].name + " selected");
  });

  syncWa();

  document.getElementById("msgBtn").addEventListener("click", function () {
    copyToClip(WA[Number(sel.value)].msg, this, "✓ Message copied", "📱 Message copy");
  });

  document.getElementById("copyBtn").addEventListener("click", function () {
    copyToClip(NOTE, this, "✓ Note copied", "📋 Internal note");
  });

  /* ---- item naam check link ---- */

  var chk = document.getElementById("chkLink");

  if (chk) {
    chk.addEventListener("click", function (e) {

      e.preventDefault();
      document.getElementById("veil").classList.add("on");

      google.script.run
        .withSuccessHandler(function (res) {
          veilOff();
          if (res && res.shown) return;
          if (res && res.empty) {
            toast("No item data found in this sheet.");
          } else if (res) {
            toast("👍 All item names are consistent — " + res.total + " distinct items");
          }
        })
        .withFailureHandler(function (err) {
          veilOff();
          toast("Error: " + err.message);
        })
        .itemNameCheck();
    });
  }

  /* ---- Last call: popup ke BAAD load hota hai ---- */

  function loadPrevCall() {
    google.script.run
      .withSuccessHandler(function (p) {

        var el = document.getElementById("logPrev");

        if (!p || !p.list || !p.list.length) {
          if (el) {
            el.innerHTML =
              '<div class="lp-badge">' +
                '<div class="lp-num zero">0</div>' +
                '<span class="lp-cap">Total calls</span>' +
              '</div>' +
              '<div class="lp-body">' +
                '<div class="lp-head">Call history</div>' +
                '<div class="lp-main">No calls logged for this party yet.</div>' +
              '</div>';
          }
          syncWa();
          return;
        }

        if (el) {

          var rowsHtml = p.list.map(function (c, i) {
            return '<div class="hs' + (i === 0 ? " now" : "") + '">' +
              '<div class="hs-dot"></div>' +
              '<div class="hs-body">' +
                '<div class="hs-top"><b>' + esc(c.date) + '</b>' +
                  '<span class="hs-by">' + esc(c.salesman || "\u2014") + '</span>' +
                '</div>' +
                (c.outcome || c.contact
                  ? '<div class="hs-tags">' +
                      (c.outcome ? '<span class="log-oc">' + esc(c.outcome) + '</span>' : '') +
                      (c.contact ? '<span class="log-cp">\uD83D\uDC64 ' + esc(c.contact) +
                                   (c.contactNo ? " \u00B7 " + esc(c.contactNo) : "") +
                                   '</span>' : '') +
                    '</div>'
                  : '') +
                (c.remark ? '<div class="hs-rem">' + esc(c.remark) + '</div>' : '') +
              '</div>' +
            '</div>';
          }).join("");

          el.innerHTML =
            '<div class="lp-badge">' +
              '<div class="lp-num">' + p.count + '</div>' +
              '<span class="lp-cap">Total calls</span>' +
            '</div>' +
            '<div class="lp-body">' +
              '<div class="lp-head">Call history</div>' +
              '<div class="hist">' + rowsHtml + '</div>' +
              (p.more ? '<div class="hs-more">+ ' + p.more +
                        ' older call(s) in the CALL LOG sheet</div>' : '') +
            '</div>';
        }

        if (nxEl && p.next) { NX_OLD = p.next; nxPaint(); }

        var n1 = document.getElementById("cpName");

        if (n1 && p.contact && !n1.value) {
          n1.value = p.contact;
          document.getElementById("pfName").style.display = "inline-block";
        }

        if (noEl && p.contactNo && !noEl.value) {
          var d = String(p.contactNo).replace(/[^0-9]/g, "").slice(-NOLEN);
          if (d.length === NOLEN) {
            noEl.value = d;
            document.getElementById("pfNo").style.display = "inline-block";
            checkNo();
            if (!SHEETNO) { WA_NUM = CC + d; NUM_FROM = "last"; }
          }
        }

        syncWa();
      })
      .withFailureHandler(function () {
        var el = document.getElementById("logPrev");
        if (el) el.innerHTML = '<div class="lp-body">Could not load call history.</div>';
        syncWa();
      })
      .getLastCall(PARTY);
  }

  loadPrevCall();

  /* ---- call log submit ---- */

  document.getElementById("logBtn").addEventListener("click", function () {

    var btn = this;
    var smEl = document.getElementById("smSel");
    var ocEl = document.getElementById("ocSel");

    setWarn(smEl, false);
    setWarn(ocEl, false);

    if (!smEl.value) {
      setWarn(smEl, true);
      toast("Select the sales co-ordinator first.");
      focusField(smEl);
      return;
    }

    if (!ocEl.value) {
      setWarn(ocEl, true);
      toast("Select the call outcome.");
      focusField(ocEl);
      return;
    }

    if (!checkNo()) {
      noEl.classList.add("warn");
      toast("Contact number must be " + NOLEN + " digits.");
      noEl.focus();
      return;
    }

    btn.disabled = true;
    btn.textContent = "Submitting…";

    google.script.run
      .withSuccessHandler(function (res) {
        document.getElementById("logForm").innerHTML =
          '<div class="log-done">' +
            '<div class="log-done-tick">✅</div>' +
            '<div class="log-done-txt">Call logged</div>' +
            '<div class="log-done-sub">' + esc(res.date) + ' · ' + esc(res.salesman) +
              (res.outcome ? ' · ' + esc(res.outcome) : '') +
              (res.contact ? '<br>👤 ' + esc(res.contact) : '') +
              (res.next ? '<br>🔔 Agli call: ' + esc(res.next) : '') +
              '<br>CALL LOG sheet row ' + res.row + '</div>' +
            '<button class="log-again" id="againBtn" type="button">' +
              'Log another call</button>' +
          '</div>';
        document.getElementById("againBtn")
          .addEventListener("click", function () { location.reload(); });
        loadPrevCall();
      })
      .withFailureHandler(function (e) {
        btn.disabled = false;
        btn.textContent = "✓ Submit to Call Log";
        toast("Error: " + e.message);
      })
      .submitCallLog({
        party: PARTY,
        code: CODE,
        row: ROW,
        salesman: smEl.value,
        outcome: ocEl.value,
        contact: document.getElementById("cpName").value,
        contactNo: noEl.value,
        remark: document.getElementById("remark").value,
        next: nxEl ? nxEl.value : ""
      });
  });

  /* ---- print / pdf ---- */

  /* ROW upar D se aa chuka hai */

  /* A4 par jitni jagah milti hai (9mm margin + Chrome ka header/footer) */
  var PAGE_W = 726, PAGE_H = 1000;

  function fitForPrint() {
    var w = document.querySelector(".wrap");
    document.body.classList.add("printing");
    w.style.zoom = "";
    var z = Math.min(PAGE_H / w.scrollHeight, PAGE_W / w.scrollWidth, 1);
    w.style.zoom = Math.max(0.5, Math.floor(z * 100) / 100);
  }

  function resetAfterPrint() {
    document.body.classList.remove("printing");
    document.querySelector(".wrap").style.zoom = "";
  }


  document.getElementById("printBtn").addEventListener("click", function () {
    fitForPrint();
    setTimeout(function () { window.print(); }, 60);
  });

  document.getElementById("pdfBtn").addEventListener("click", function () {

    var b = this;
    b.disabled = true;
    b.textContent = "Creating PDF…";

    google.script.run
      .withSuccessHandler(function (res) {

        b.disabled = false;
        b.innerHTML = "📄 Create &amp; share PDF";

        if (!res || !res.ok) {
          toast(res && res.msg ? res.msg : "Could not create the PDF.");
          return;
        }

        var out = document.getElementById("pdfOut");
        out.className = "doc-out on";
        out.innerHTML =
          '<div class="do-ico">📄</div>' +
          '<div class="do-body"><b>' + esc(res.name) + '</b>' +
            '<span>' + (res.shared
              ? "Saved to Drive · anyone with the link can view"
              : "Saved to Drive") + '</span></div>' +
          '<a class="do-open" href="' + esc(res.url) +
            '" target="_blank" rel="noopener">Open</a>' +
          '<button class="do-copy" type="button">Copy link</button>';

        out.querySelector(".do-copy").addEventListener("click", function () {
          copyToClip(res.url, this, "✓ Copied", "Copy link");
        });

        out.scrollIntoView({ block: "nearest", behavior: "smooth" });
      })
      .withFailureHandler(function (e) {
        b.disabled = false;
        b.innerHTML = "📄 Create &amp; share PDF";
        toast("Error: " + e.message);
      })
      .exportPdf(ROW);
  });

  /* ---- navigation ---- */

  /* Naya row laakar dialog ke andar hi badal deta hai.
     Kuch bhi gadbad ho to purane tareeke (poora dialog) par chala jaata hai. */
  function go(targetRow, edgeMsg) {

    if (!targetRow) { toast(edgeMsg); return; }
    document.getElementById("veil").classList.add("on");

    var fallback = function () {
      google.script.run
        .withFailureHandler(function (e) { veilOff(); toast("Error: " + e.message); })
        .showRow(targetRow);
    };

    google.script.run
      .withSuccessHandler(function (res) {

        if (!res || !res.ok || !res.html) { fallback(); return; }

        try {

          var doc = new DOMParser().parseFromString(res.html, "text/html");
          var newBar  = doc.querySelector(".bar");
          var newWrap = doc.querySelector(".wrap");

          if (!newBar || !newWrap) { fallback(); return; }

          D = res.data;

          document.body.className = doc.body.className;
          document.querySelector(".bar").innerHTML  = newBar.innerHTML;
          document.querySelector(".wrap").innerHTML = newWrap.innerHTML;

          window.scrollTo(0, 0);

          boot();          // naye elements par sab kuch dobara jod do
          veilOff();

        } catch (err) {
          fallback();
        }
      })
      .withFailureHandler(function () { fallback(); })
      .getRow(targetRow);
  }

  // document par lage listener inhi ke zariye chalte hain
  window.__go    = go;
  window.__fit   = fitForPrint;
  window.__unfit = resetAfterPrint;

  document.getElementById("prev").addEventListener("click", function () {
    go(PREV, "This is the first party.");
  });

  document.getElementById("next").addEventListener("click", function () {
    go(NEXT, "This is the last party.");
  });

  }   /* ---- boot() khatam ---- */


  /* Ye listener document/window par lagte hain. boot() har navigation par
     chalta hai, isliye inhe sirf pehli baar lagana zaruri hai — warna har
     baar ek aur jud jaata aur ek click par kai baar chal jaata. */

  if (!window.__bound) {

    window.__bound = true;

    document.addEventListener("click", function () {
      var open = document.querySelectorAll(".xsel.open");
      for (var i = 0; i < open.length; i++) open[i].classList.remove("open");
    });

    document.addEventListener("keydown", function (e) {
      var t = e.target ? e.target.tagName : "";
      if (t === "SELECT" || t === "TEXTAREA" || t === "INPUT") return;
      if (!window.__go) return;
      if (e.key === "ArrowLeft")  window.__go(D.prev, "This is the first party.");
      if (e.key === "ArrowRight") window.__go(D.next, "This is the last party.");
    });

    window.addEventListener("beforeprint", function () {
      if (window.__fit) window.__fit();
    });

    window.addEventListener("afterprint", function () {
      if (window.__unfit) window.__unfit();
    });
  }

  boot();

</script>

</body>
</html>

  `);

  return { html: slimHtml_(raw), data: rowInfo };
}


/* =========================================================
   NAYI PARTY JODO  ("Code" sheet me)

   CURRENT YEAR SALE / LAST YEAR SALE me jo party aa gayi hai par
   Code sheet ki list me nahi hai, use dhoondh kar sabse NEECHE jod
   deta hai.

   Sort bilkul nahi karta. Isliye purani rows apni jagah rehti hain
   aur unke saamne bhara hua SalesP kabhi khiskta nahi.
========================================================= */

/** Naam milane ke liye — aage-peeche ki jagah aur double space hata do */
function nameKey_(s) {
  return String(s == null ? "" : s).trim().replace(/\s+/g, " ").toUpperCase();
}


function addNewParties() {

  const ui = SpreadsheetApp.getUi();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const N = CFG.NEW_PARTY || {};

  const hdr  = N.HEADER_ROW || 1;
  const nCol = N.NAME_COL || 2;
  const sCol = N.SALE_NAME_COL || 4;

  const sheet = N.SHEET ? ss.getSheetByName(N.SHEET) : ss.getActiveSheet();

  if (!sheet) {
    ui.alert('Sheet "' + N.SHEET + '" nahi mili.\n\n' +
             "CFG me NEW_PARTY.SHEET ka naam check karo.");
    return;
  }

  // ---- list me abhi kaunse naam hain ----

  const maxRow = sheet.getMaxRows();
  const colVals = sheet.getRange(1, nCol, maxRow, 1).getDisplayValues();

  const have = {};
  let lastFilled = hdr;

  for (let i = hdr; i < colVals.length; i++) {
    const v = str_(colVals[i][0]);
    if (v) {
      have[nameKey_(v)] = true;
      lastFilled = i + 1;
    }
  }

  // ---- sale sheets se saare naam ----

  const seen = {};
  const order = [];
  const missing = [];

  (N.SALE_SHEETS || []).forEach(function (nm) {

    const sh = ss.getSheetByName(nm);
    if (!sh) { missing.push(nm); return; }

    const last = sh.getLastRow();
    if (last < 2) return;

    const vals = sh.getRange(2, sCol, last - 1, 1).getDisplayValues();

    vals.forEach(function (r) {
      const n = str_(r[0]);
      if (!n) return;
      const key = nameKey_(n);
      if (seen[key]) return;
      seen[key] = true;
      order.push({ key: key, name: n, from: nm });
    });
  });

  if (missing.length) {
    ui.alert("Sheet nahi mili",
      "Ye sheet nahi mili:\n   " + missing.join("\n   ") +
      "\n\nCFG me NEW_PARTY.SALE_SHEETS ke naam check karo.",
      ui.ButtonSet.OK);
    return;
  }

  // ---- jo list me nahi hain ----

  const fresh = order.filter(function (x) { return !have[x.key]; });

  if (!fresh.length) {
    ui.alert("Sab party pehle se hain",
      "Sale sheets me " + order.length + " party mili, aur sabhi \"" +
      sheet.getName() + "\" sheet me pehle se maujood hain.\n\n" +
      "Kuch jodne ki zarurat nahi.",
      ui.ButtonSet.OK);
    return;
  }

  const preview = fresh.slice(0, 12).map(function (x) {
    return "   " + x.name;
  }).join("\n");

  const ok = ui.alert("Nayi party mili",
    'Sheet: "' + sheet.getName() + '"   (column ' + colLetter_(nCol) + ')\n\n' +
    fresh.length + " nayi party mili hai:\n\n" + preview +
    (fresh.length > 12 ? "\n   ...aur " + (fresh.length - 12) + " aur" : "") +
    "\n\nYe row " + (lastFilled + 1) + " se neeche judengi.\n" +
    "Purani rows apni jagah par hi rahengi \u2014 kuch khiskega nahi,\n" +
    "SalesP ka data bhi jahan hai wahin rahega.\n\n" +
    "Aage badhein?",
    ui.ButtonSet.YES_NO);

  if (ok !== ui.Button.YES) return;

  // ---- neeche jod do ----

  const need = lastFilled + fresh.length;
  if (need > sheet.getMaxRows()) {
    sheet.insertRowsAfter(sheet.getMaxRows(), need - sheet.getMaxRows() + 20);
  }

  sheet.getRange(lastFilled + 1, nCol, fresh.length, 1)
       .setValues(fresh.map(function (x) { return [x.name]; }));

  SpreadsheetApp.flush();

  ui.alert("Ho gaya",
    fresh.length + " nayi party jud gayi \u2014 row " + (lastFilled + 1) +
    " se " + (lastFilled + fresh.length) + " tak.\n\n" +
    "Column " + colLetter_(nCol - 1) + " me code apne aap aa jayega " +
    "(formula se).\n\n" +
    "Ab in party ka SalesP haath se bhar dena \u2014 wo column khaali hai.",
    ui.ButtonSet.OK);
}


/* =========================================================
   NUMBER FORMAT THEEK KARO
   Kabhi copy-paste ya fill drag se kisi row ka format udd jaata
   hai — tab "808 KG" ki jagah "807.576" dikhne lagta hai. Ye us
   sabko ek saath wapas laga deta hai.

   Dhyan do: ye sirf dikhne ka tareeka theek karta hai. Andar ki
   value pehle bhi sahi thi, isliye dashboard aur STATUS ke aankde
   kabhi galat nahi the.
========================================================= */

function fixNumberFormats() {

  const ui = SpreadsheetApp.getUi();
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  const C = CFG.COL;
  const F = CFG.FMT || {};

  const lastRow = sheet.getLastRow();

  if (lastRow <= CFG.HEADER_ROW) {
    ui.alert("Is sheet me koi data nahi mila.");
    return;
  }

  const qtyCols = [C.LY_QTY, C.M1_QTY, C.M2_QTY, C.M3_QTY];
  const amtCols = [C.LY_AMT, C.M1_AMT, C.M2_AMT, C.M3_AMT];

  const letters = function (arr) {
    return arr.map(function (c) { return colLetter_(c); }).join(", ");
  };

  const ok = ui.alert("Fix number formats",
    'Sheet: "' + sheet.getName() + '"\n\n' +
    "Qty column (" + letters(qtyCols) + ")  \u2192  " + (F.QTY || "") + "\n" +
    "Amt column (" + letters(amtCols) + ")  \u2192  " + (F.AMT || "") +
    (F.CALLS_COL ? "\nCalls column (" + colLetter_(F.CALLS_COL) + ")  \u2192  ginti"
                 : "") +
    "\n\nSirf dikhne ka tareeka badlega, koi value nahi badlegi.\n\n" +
    "Aage badhein?",
    ui.ButtonSet.YES_NO);

  if (ok !== ui.Button.YES) return;

  const n = lastRow - CFG.HEADER_ROW;

  qtyCols.forEach(function (c) {
    if (c) sheet.getRange(CFG.HEADER_ROW + 1, c, n, 1)
                .setNumberFormat(F.QTY || '#,##,##0" KG"');
  });

  amtCols.forEach(function (c) {
    if (c) sheet.getRange(CFG.HEADER_ROW + 1, c, n, 1)
                .setNumberFormat(F.AMT || "\u20B9 #,##,##0");
  });

  if (F.CALLS_COL) {
    sheet.getRange(CFG.HEADER_ROW + 1, F.CALLS_COL, n, 1)
         .setNumberFormat(F.PLAIN || "0");
  }

  SpreadsheetApp.flush();

  ui.alert("Ho gaya",
    (lastRow - CFG.HEADER_ROW) + " row ka format theek kar diya gaya.\n\n" +
    "Ab har qty me KG aur har amount me \u20B9 dikhega.",
    ui.ButtonSet.OK);
}


/* =========================================================
   COMP SHEET KA LIVE STATUS
   Ek baar setup karo — uske baad rang khud badalte rahenge,
   bilkul conditional formatting ki tarah. Menu chalane ki
   zarurat nahi.
========================================================= */

const STATUS_STYLE = {
  red:   { bg: "#f9c9c5", fc: "#7d0f08" },
  amber: { bg: "#fde1b8", fc: "#7a4600" },
  green: { bg: "#cdf0dc", fc: "#08512f" },
  fresh:   { bg: "#d8e8fb", fc: "#123f7a" },
  dormant: { bg: "#dde3ea", fc: "#3b4757" }
};


function setupStatus() {

  const ui = SpreadsheetApp.getUi();
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  const S = CFG.STATUS || {};
  const C = CFG.COL;

  if (!S.COL) { ui.alert("CFG me STATUS.COL set nahi hai."); return; }

  // ---- data columns ke beech me insert mat hone do ----

  const lastData = Math.max(
    C.PARTY, C.LAST_ITEMS, C.CUR_ITEMS, C.MISSED || 0,
    C.LY_QTY, C.LY_AMT, C.M1_QTY, C.M1_AMT,
    C.M2_QTY, C.M2_AMT, C.M3_QTY, C.M3_AMT
  );

  if (S.COL <= lastData) {
    ui.alert("Rok di gayi",
      "STATUS.COL abhi " + colLetter_(S.COL) + " par set hai, jo dashboard ke " +
      "data columns (B se " + colLetter_(lastData) + ") ke andar aata hai.\n\n" +
      "Yahan column daalne se saara mapping khisak jayega aur dashboard galat " +
      "aankde padhne lagega.\n\n" +
      "CFG me STATUS.COL ko " + colLetter_(lastData + 1) + " ya uske aage rakho.",
      ui.ButtonSet.OK);
    return;
  }

  // ---- galat sheet par likhne se bachao ----

  const sc = colLetter_(S.COL);
  const gc = S.GAP_COL ? colLetter_(S.GAP_COL) : "";
  const usedV = str_(sheet.getRange(CFG.HEADER_ROW, S.COL).getDisplayValue());
  const usedW = S.GAP_COL
    ? str_(sheet.getRange(CFG.HEADER_ROW, S.GAP_COL).getDisplayValue()) : "";

  const alreadySet = (usedV === "STATUS");

  const busy = [];
  if (usedV && usedV !== "STATUS") busy.push(sc + " me: " + usedV);
  if (usedW && usedW.indexOf("MONTHLY GAP") !== 0) busy.push(gc + " me: " + usedW);

  const willInsert = (!alreadySet && busy.length && S.INSERT);
  const nNew = S.GAP_COL ? 2 : 1;

  const ok = ui.alert("Setup live status",
    'Sheet: "' + sheet.getName() + '"\n\n' +
    (alreadySet
      ? "Status pehle se " + sc + " par laga hua hai \u2014 sirf refresh hoga.\n\n"
      : willInsert
        ? "Column " + sc + (gc ? " aur " + gc : "") + " khaali nahi hain:\n   " +
          busy.join("\n   ") + "\n\n" +
          "\u2192 " + nNew + " nayi column ghusayi jayengi. Purana data mitega " +
          "nahi, bas " + nNew + " jagah daayin taraf khisak jayega.\n\n"
        : busy.length
          ? "\u26A0 " + sc + (gc ? "/" + gc : "") + " me pehle se data hai, " +
            "wo mit jayega:\n   " + busy.join("\n   ") + "\n\n"
          : "Column " + sc + " = STATUS" +
            (gc ? ",  " + gc + " = MONTHLY GAP (KG)" : "") + "\n\n") +
    "Aage badhein?",
    ui.ButtonSet.YES_NO);

  if (ok !== ui.Button.YES) return;

  if (willInsert) sheet.insertColumnsBefore(S.COL, nNew);

  const r0 = CFG.HEADER_ROW + 1;
  const maxRow = sheet.getMaxRows();

  if (sheet.getMaxColumns() < Math.max(S.COL, S.GAP_COL || 0)) {
    sheet.insertColumnsAfter(sheet.getMaxColumns(),
      Math.max(S.COL, S.GAP_COL || 0) - sheet.getMaxColumns());
  }

  const col = function (n) { return "$" + colLetter_(n) + r0 + ":$" + colLetter_(n); };

  const RED  = CFG.DROP_ALERT_PCT || 40;
  const WARN = S.WARN_PCT || 15;
  const LOWF = String((S.LOW_PCT || 20) / 100);   // 20 -> "0.2"

  // ---------- STATUS ka formula ----------

  // NOTE: Sheets LAMBDA/LET me aise naam nahi chalte jo cell address
  // jaise dikhein (q1, a1, d, n, _a1 sab galat). Column ka naam zyada se
  // zyada 3 akshar ka hota hai, isliye yahan har naam 4+ akshar ka aur
  // bina number ka rakha hai.
  //
  // Hisab QTY (KG) par hota hai, amount par nahi.

  const qtyCols =
    col(C.PARTY) + ',' + col(C.LY_QTY) + ',' +
    col(C.M1_QTY) + ',' + col(C.M2_QTY) + ',' + col(C.M3_QTY);

  const numFn =
    'numof,LAMBDA(inval,IFERROR(VALUE(REGEXREPLACE(TO_TEXT(inval),' +
    '"[^0-9.-]","")),0)),';

  const fStatus =
    '=MAP(' + qtyCols + ',' +
    'LAMBDA(party,lyqty,qtyone,qtytwo,qtythree,IF(party="","",LET(' +
      numFn +
      'cursum,numof(qtyone)+numof(qtytwo)+numof(qtythree),' +
      'avgqty,cursum/3,' +
      'zeromon,(numof(qtyone)=0)+(numof(qtytwo)=0)+(numof(qtythree)=0),' +
      // Average akela poori kahani nahi batata. Jaise 17,051 / 1,578 / 35,254
      // me June ka gaddha average me chhup jaata hai. Isliye har mahine ko
      // party ke apne sabse achhe mahine se milakar dekhte hain.
      'best,MAX(numof(qtyone),numof(qtytwo),numof(qtythree)),' +
      // Zero agar sirf SHURU me hain (baad me nahi), aur pichle saal bhi
      // kuch nahi tha, to party girr nahi rahi \u2014 abhi shuru hui hai.
      'gapafter,OR(AND(numof(qtytwo)=0,numof(qtyone)>0),' +
                 'AND(numof(qtythree)=0,OR(numof(qtyone)>0,numof(qtytwo)>0))),' +
      'isnew,AND(numof(lyqty)=0,cursum>0,NOT(gapafter)),' +
      'lowmon,IF(best=0,0,' +
        'AND(numof(qtyone)>0,numof(qtyone)<best*' + LOWF + ')+' +
        'AND(numof(qtytwo)>0,numof(qtytwo)<best*' + LOWF + ')+' +
        'AND(numof(qtythree)>0,numof(qtythree)<best*' + LOWF + ')),' +
      'pctdrop,IF(numof(lyqty)>0,' +
              'ROUND((avgqty-numof(lyqty))/numof(lyqty)*100),' +
              'IF(avgqty>0,100,0)),' +
      'IFS(' +
        'AND(cursum=0,numof(lyqty)=0),"\u26AB  DORMANT \u00B7 NO BUSINESS",' +
        'cursum=0,"\uD83D\uDD34  NO ORDER \u00B7 3 MONTHS",' +
        'isnew,"\uD83D\uDD35  NEW \u00B7 RECENTLY STARTED",' +
        'zeromon>=2,"\uD83D\uDD34  DOWN \u00B7 "&zeromon&" MONTHS NIL",' +
        'pctdrop<=-' + RED + ',"\uD83D\uDD34  DOWN "&ABS(pctdrop)&"%",' +
        'zeromon=1,"\uD83D\uDFE0  WATCH \u00B7 1 MONTH NIL",' +
        'pctdrop<=-' + WARN + ',"\uD83D\uDFE0  WATCH \u00B7 DOWN "&' +
                        'ABS(pctdrop)&"%",' +
        'lowmon>=1,"\uD83D\uDFE0  UNEVEN \u00B7 "&lowmon&" MONTH LOW",' +
        'pctdrop>=15,"\uD83D\uDFE2  UP "&' +
                 'TEXT(ROUND(avgqty-numof(lyqty)),"#,##,##0")&" KG",' +
        'TRUE,"\uD83D\uDFE2  STEADY")' +
    '))))';

  // ---------- MONTHLY GAP (KG) ka formula ----------

  const fGap =
    '=MAP(' + qtyCols + ',' +
    'LAMBDA(party,lyqty,qtyone,qtytwo,qtythree,IF(party="","",LET(' +
      numFn +
      'gapqty,numof(lyqty)-' +
             '(numof(qtyone)+numof(qtytwo)+numof(qtythree))/3,' +
      'IF(gapqty>0,ROUND(gapqty),"")))))';

  // ---------- likho ----------

  sheet.getRange(r0, S.COL, maxRow - CFG.HEADER_ROW, 1).clearContent();
  sheet.getRange(CFG.HEADER_ROW, S.COL).setValue("STATUS");
  sheet.getRange(r0, S.COL).setFormula(fStatus);

  const sBody = sheet.getRange(r0, S.COL, maxRow - CFG.HEADER_ROW, 1);
  sBody.setFontWeight("bold").setHorizontalAlignment("left");
  sheet.setColumnWidth(S.COL, 195);

  if (S.GAP_COL) {
    sheet.getRange(r0, S.GAP_COL, maxRow - CFG.HEADER_ROW, 1).clearContent();
    sheet.getRange(CFG.HEADER_ROW, S.GAP_COL).setValue("MONTHLY GAP (KG)");
    sheet.getRange(r0, S.GAP_COL).setFormula(fGap);
    sheet.getRange(r0, S.GAP_COL, maxRow - CFG.HEADER_ROW, 1)
         .setNumberFormat("#,##,##0\" KG\"").setHorizontalAlignment("right");
    sheet.setColumnWidth(S.GAP_COL, 135);
  }

  try {
    sheet.getRange(CFG.HEADER_ROW, C.PARTY)
         .copyFormatToRange(sheet, S.COL, S.GAP_COL || S.COL,
                            CFG.HEADER_ROW, CFG.HEADER_ROW);
  } catch (e) {}

  // ---------- conditional formatting : yahi live rang deta hai ----------

  const range = sheet.getRange(r0, S.COL, maxRow - CFG.HEADER_ROW, 1);
  const a1 = range.getA1Notation();

  const keep = sheet.getConditionalFormatRules().filter(function (rule) {
    return rule.getRanges().every(function (rg) {
      return rg.getA1Notation() !== a1;
    });
  });

  const mk = function (has, style) {
    return SpreadsheetApp.newConditionalFormatRule()
      .whenTextContains(has)
      .setBackground(style.bg)
      .setFontColor(style.fc)
      .setRanges([range])
      .build();
  };

  // rang ka faisla circle se — koi confusion nahi
  keep.push(mk(String.fromCodePoint(0x1F535), STATUS_STYLE.fresh));
  keep.push(mk(String.fromCodePoint(0x1F534), STATUS_STYLE.red));
  keep.push(mk(String.fromCodePoint(0x1F7E0), STATUS_STYLE.amber));
  keep.push(mk(String.fromCodePoint(0x1F7E2), STATUS_STYLE.green));
  keep.push(mk(String.fromCodePoint(0x26AB),  STATUS_STYLE.dormant));

  sheet.setConditionalFormatRules(keep);

  SpreadsheetApp.flush();

  ui.alert("Live status ready",
    "Column " + colLetter_(S.COL) + " me STATUS aa gaya" +
    (S.GAP_COL ? " aur " + colLetter_(S.GAP_COL) + " me MONTHLY GAP (KG)" : "") + ".\n\n" +
    "Ab ye khud-ba-khud update hoga \u2014 jaise hi sale ka data badlega, rang " +
    "turant badal jayega. Menu dobara chalane ki zarurat nahi.\n\n" +
    "\ud83d\udd34 RED     : 3 mahine me order nahi / 2 mahine khaali / " + RED + "%+ giravat\n" +
    "\ud83d\udfe0 ORANGE  : 1 mahina khaali / " + WARN + "%+ giravat\n" +
    "\ud83d\udfe2 GREEN   : barabar ya badh raha hai\n\n" +
    "Column " + colLetter_(S.COL) + " par filter lagao, ya MONTHLY GAP par sort " +
    "karo \u2014 sabse bada nuksan upar aa jayega.",
    ui.ButtonSet.OK);
}


/* =========================================================
   PDF  —  saaf report banata hai, Drive me rakhta hai
========================================================= */

function reportFolder_() {
  const name = CFG.PDF_FOLDER || "Party Purchase Reports";
  const it = DriveApp.getFoldersByName(name);
  return it.hasNext() ? it.next() : DriveApp.createFolder(name);
}


/** Popup ke PDF button se chalta hai */
function exportPdf(row) {

  const sheet = webSheet_();
  const d = rowData_(sheet, row);

  if (!d) return { ok: false, msg: "No data found for this row." };

  const stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(),
                                     "dd-MM-yyyy");

  const safe = String(d.partyName || "Party").replace(/[^A-Za-z0-9 .&-]/g, "").trim();
  const name = safe + " - " + stamp + ".pdf";

  const blob = Utilities
    .newBlob(reportHtml_(d, stamp), MimeType.HTML, name)
    .getAs(MimeType.PDF)
    .setName(name);

  const file = reportFolder_().createFile(blob);

  let shared = false;
  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    shared = true;
  } catch (e) {}

  return { ok: true, url: file.getUrl(), name: name, shared: shared };
}


/** PDF ke andar ka HTML — simple tables, taki converter theek se bana sake */
function reportHtml_(d, stamp) {

  const PC = { CRITICAL: "#c81e1e", HIGH: "#d9631a",
               MEDIUM: "#b07d04", HEALTHY: "#12833d",
               DORMANT: "#4a5768", NEW: "#1d4ed8" };

  const accent = PC[d.priority] || "#334e6b";
  const riskCol = d.riskClass === "down"    ? "#b3261e"
                : d.riskClass === "up"      ? "#0f6b43"
                : d.riskClass === "dormant" ? "#4a5768" : "#4a5c70";

  const li = function (arr) {
    return arr.map(function (x) {
      return '<tr><td style="padding:3px 0 3px 12px;font-size:11px;' +
             'color:#33475f;line-height:1.55;">&bull;&nbsp; ' +
             escapeHtml_(x) + '</td></tr>';
    }).join("");
  };

  const itemCell = function (list, empty) {
    if (!list.length) {
      return '<span style="font-size:10.5px;color:#9aa9ba;">' + empty + '</span>';
    }
    return list.map(function (x) {
      return '<div style="font-size:10.5px;color:#33475f;padding:2px 0;">' +
             escapeHtml_(x) + '</div>';
    }).join("");
  };

  const mRows = d.months.map(function (m) {
    const zero = m.qty === 0;
    return '<tr>' +
      '<td style="padding:6px 8px;font-size:11px;font-weight:bold;border-bottom:1px solid #eef2f7;' +
        (zero ? 'color:#b42318;' : 'color:#33475f;') + '">' + escapeHtml_(m.label) + '</td>' +
      '<td align="right" style="padding:6px 8px;font-size:11px;font-weight:bold;' +
        'border-bottom:1px solid #eef2f7;' + (zero ? 'color:#b42318;' : 'color:#0d2a50;') +
        '">' + fmtQty_(m.qty) + '</td>' +
      '<td align="right" style="padding:6px 8px;font-size:11px;color:#5d7794;' +
        'border-bottom:1px solid #eef2f7;">' + fmtAmt_(m.amt) + '</td>' +
    '</tr>';
  }).join("");

  return '' +
'<html><head><meta charset="utf-8"></head>' +
'<body style="margin:0;padding:26px 30px;font-family:Arial,Helvetica,sans-serif;color:#1f3350;">' +

  // ---- header ----
  '<table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">' +
    '<tr>' +
      '<td style="border-left:5px solid ' + accent + ';padding-left:12px;">' +
        '<div style="font-size:9px;letter-spacing:1.5px;color:#93a5b8;">PARTY PURCHASE ANALYSIS</div>' +
        '<div style="font-size:22px;font-weight:bold;color:#0d2a50;padding-top:3px;">' +
          escapeHtml_(d.partyName || "Unknown Party") + '</div>' +
      '</td>' +
      '<td align="right">' +
        '<span style="background:' + accent + ';color:#fff;font-size:11px;font-weight:bold;' +
          'padding:5px 14px;border-radius:20px;letter-spacing:1px;">' + d.priority + '</span>' +
        '<div style="font-size:10px;color:#7089a3;padding-top:6px;">' +
          escapeHtml_(d.priReason) + '</div>' +
      '</td>' +
    '</tr>' +
  '</table>' +

  '<div style="height:1px;background:#dde7f2;margin:16px 0;"></div>' +

  // ---- business position ----
  '<table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;' +
         'border:1px solid #dde7f2;">' +
    '<tr style="background:#eef4fb;">' +
      '<td style="padding:7px 10px;font-size:9px;letter-spacing:1.2px;color:#6b8098;">CALCULATION</td>' +
      '<td align="right" style="padding:7px 10px;font-size:9px;letter-spacing:1.2px;color:#6b8098;">QTY</td>' +
      '<td align="right" style="padding:7px 10px;font-size:9px;letter-spacing:1.2px;color:#6b8098;">AMOUNT</td>' +
    '</tr>' +
    '<tr>' +
      '<td style="padding:8px 10px;font-size:11px;font-weight:bold;color:#1c3d63;border-bottom:1px solid #eef2f7;">' +
        'Avg / month (' + escapeHtml_(d.lab.m1) + ' + ' + escapeHtml_(d.lab.m2) + ' + ' +
        escapeHtml_(d.lab.m3) + ' &divide; 3)</td>' +
      '<td align="right" style="padding:8px 10px;font-size:11px;font-weight:bold;color:#0d2a50;border-bottom:1px solid #eef2f7;">' +
        fmtQty_(d.avgQty) + '</td>' +
      '<td align="right" style="padding:8px 10px;font-size:11px;font-weight:bold;color:#0d2a50;border-bottom:1px solid #eef2f7;">' +
        fmtAmt_(d.avgAmt) + '</td>' +
    '</tr>' +
    '<tr>' +
      '<td style="padding:8px 10px;font-size:11px;font-weight:bold;color:#1c3d63;">' +
        escapeHtml_(d.lab.ly) + ' (Last Year, Current Month)</td>' +
      '<td align="right" style="padding:8px 10px;font-size:11px;font-weight:bold;color:#0d2a50;">' +
        fmtQty_(d.lyQty) + '</td>' +
      '<td align="right" style="padding:8px 10px;font-size:11px;font-weight:bold;color:#0d2a50;">' +
        fmtAmt_(d.lyAmt) + '</td>' +
    '</tr>' +
    '<tr style="background:' + riskCol + ';">' +
      '<td style="padding:10px;font-size:10px;font-weight:bold;color:#fff;letter-spacing:1px;">' +
        escapeHtml_(d.riskCap.toUpperCase()) + '</td>' +
      '<td align="right" style="padding:10px;font-size:13px;font-weight:bold;color:#fff;">' +
        escapeHtml_(d.riskQty || "-") + '</td>' +
      '<td align="right" style="padding:10px;font-size:13px;font-weight:bold;color:#fff;">' +
        escapeHtml_(d.riskAmt) + '</td>' +
    '</tr>' +
  '</table>' +

  // ---- month wise ----
  '<div style="font-size:10px;font-weight:bold;letter-spacing:1.2px;color:#6b8098;' +
       'padding:18px 0 6px;">MONTH-WISE SALE</div>' +
  '<table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;' +
         'border:1px solid #dde7f2;">' + mRows + '</table>' +

  // ---- items ----
  '<table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin-top:18px;">' +
    '<tr valign="top">' +
      '<td width="33%" style="padding-right:8px;">' +
        '<div style="background:#fbeab3;padding:6px 9px;font-size:9.5px;font-weight:bold;color:#6d4500;">' +
          'LAST YEAR (' + d.lastList.length + ')</div>' +
        '<div style="border:1px solid #f0e3c0;border-top:none;padding:8px 9px;">' +
          itemCell(d.lastList, "Nothing purchased.") + '</div>' +
      '</td>' +
      '<td width="33%" style="padding-right:8px;">' +
        '<div style="background:#cdf1de;padding:6px 9px;font-size:9.5px;font-weight:bold;color:#0b5c39;">' +
          'CURRENT YEAR (' + d.curList.length + ')</div>' +
        '<div style="border:1px solid #c6e8d5;border-top:none;padding:8px 9px;">' +
          itemCell(d.curList, "Nothing purchased.") + '</div>' +
      '</td>' +
      '<td width="34%">' +
        '<div style="background:#ffd6d3;padding:6px 9px;font-size:9.5px;font-weight:bold;color:#8c1109;">' +
          'STOPPED ITEMS (' + d.missedList.length + ')</div>' +
        '<div style="border:1px solid #f3ccc8;border-top:none;padding:8px 9px;">' +
          itemCell(d.missedList, "No item stopped.") + '</div>' +
      '</td>' +
    '</tr>' +
  '</table>' +

  // ---- follow up ----
  '<div style="font-size:10px;font-weight:bold;letter-spacing:1.2px;color:#6b8098;' +
       'padding:20px 0 6px;">WHY FOLLOW UP</div>' +
  '<table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;' +
         'border-left:3px solid #e0a006;background:#fffdf4;">' + li(d.reasons) + '</table>' +

  '<div style="font-size:10px;font-weight:bold;letter-spacing:1.2px;color:#6b8098;' +
       'padding:16px 0 6px;">ASK THE PARTY</div>' +
  '<table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;' +
         'border-left:3px solid #3b82f6;background:#f7fbff;">' + li(d.asks) + '</table>' +

  // ---- footer ----
  '<div style="height:1px;background:#dde7f2;margin:22px 0 8px;"></div>' +
  '<table width="100%"><tr>' +
    '<td style="font-size:9px;color:#9aa9ba;">Report date: ' + stamp + '</td>' +
    '<td align="right" style="font-size:9px;color:#9aa9ba;">Sheet row ' + d.rows[d.position - 1] + '</td>' +
  '</tr></table>' +

'</body></html>';
}


/* =========================================================
   WHATSAPP
========================================================= */

function whatsappMessage_(companyName, missedList, cur3Qty, bigDrop,
                          monthsText, dormant) {

  const L = CFG.COMPANY_LINE || "";
  const W = CFG.ITEM_WORD || "grade";
  const M = monthsText || "";
  const t = [];

  // ---- header ----
  t.push("*" + companyName.toUpperCase() + "*");
  if (CFG.COMPANY_TAGLINE) t.push("_" + CFG.COMPANY_TAGLINE + "_");
  if (L) t.push(L);
  t.push("");

  t.push("\u0928\u092e\u0938\u094d\u0924\u0947");
  t.push("");

  const bullets = function () {
    missedList.slice(0, 6).forEach(function (i) { t.push("\u2022  " + i); });
    if (missedList.length > 6) {
      t.push("\u2022  ... \u090f\u0935\u0902 " + (missedList.length - 6) + " \u0905\u0928\u094d\u092f " + W);
    }
  };

  // ---- beech ka hissa ----

  if (missedList.length && cur3Qty > 0) {

    t.push("\u0906\u092a\u0915\u0947 \u0928\u093f\u0930\u0902\u0924\u0930 \u0935\u094d\u092f\u093e\u092a\u093e\u0930 \u0915\u0947 \u0932\u093f\u090f \u0939\u092e \u0906\u092d\u093e\u0930\u0940 \u0939\u0948\u0902\u0964");
    t.push("");
    t.push("\u0939\u092e\u093e\u0930\u0947 \u0930\u093f\u0915\u0949\u0930\u094d\u0921 \u0915\u0947 \u0905\u0928\u0941\u0938\u093e\u0930 \u092f\u0947 " + W + " \u092a\u0939\u0932\u0947 \u0906\u092a\u0915\u0940 \u0928\u093f\u092f\u092e\u093f\u0924 \u0938\u092a\u094d\u0932\u093e\u0908 \u092e\u0947\u0902 \u0936\u093e\u092e\u093f\u0932 \u0925\u0947, \u091c\u094b " + "\u092b\u093c\u093f\u0932\u0939\u093e\u0932 \u092c\u0902\u0926 \u0939\u0948\u0902:");
    t.push("");
    bullets();
    t.push("");
    t.push(M + " \u092e\u0947\u0902 \u092d\u0940 \u0907\u0928 \u092a\u0930 \u0915\u094b\u0908 \u0911\u0930\u094d\u0921\u0930 \u0926\u0930\u094d\u091c \u0928\u0939\u0940\u0902 \u0939\u0941\u0906 \u0939\u0948\u0964");
    t.push("");
    t.push("\u092f\u0926\u093f *\u0930\u0947\u091f*, *\u0915\u094d\u0935\u093e\u0932\u093f\u091f\u0940* \u092f\u093e *\u0921\u093f\u0932\u0940\u0935\u0930\u0940* \u0938\u0947 \u091c\u0941\u0921\u093c\u0940 \u0915\u094b\u0908 \u092c\u093e\u0924 \u0939\u094b \u0924\u094b \u0915\u0943\u092a\u092f\u093e \u0939\u092e\u0947\u0902 \u0905\u0935\u0936\u094d\u092f \u092c\u0924\u093e\u0907\u090f " + "\u2014 \u0939\u092e \u0906\u092a\u0915\u0947 \u0932\u093f\u090f \u0938\u0930\u094d\u0935\u094b\u0924\u094d\u0924\u092e \u0930\u0947\u091f \u0909\u092a\u0932\u092c\u094d\u0927 \u0915\u0930\u093e\u090f\u0902\u0917\u0947\u0964");

  } else if (missedList.length) {

    t.push("\u0906\u092a \u0939\u092e\u093e\u0930\u0947 \u092a\u0941\u0930\u093e\u0928\u0947 \u090f\u0935\u0902 \u092e\u0942\u0932\u094d\u092f\u0935\u093e\u0928 \u0917\u094d\u0930\u093e\u0939\u0915 \u0939\u0948\u0902\u0964");
    t.push("");
    t.push("\u0939\u092e\u093e\u0930\u0947 \u0930\u093f\u0915\u0949\u0930\u094d\u0921 \u0915\u0947 \u0905\u0928\u0941\u0938\u093e\u0930 \u092f\u0947 " + W + " \u092a\u0939\u0932\u0947 \u0906\u092a\u0915\u0940 \u0938\u092a\u094d\u0932\u093e\u0908 \u092e\u0947\u0902 \u0936\u093e\u092e\u093f\u0932 \u0925\u0947:");
    t.push("");
    bullets();
    t.push("");
    t.push(M + " \u092e\u0947\u0902 \u0906\u092a\u0915\u093e \u0915\u094b\u0908 \u0911\u0930\u094d\u0921\u0930 \u0926\u0930\u094d\u091c \u0928\u0939\u0940\u0902 \u0939\u0941\u0906 \u0939\u0948\u0964");
    t.push("");
    t.push("\u092f\u0926\u093f \u0915\u094b\u0908 \u0905\u0938\u0941\u0935\u093f\u0927\u093e \u0930\u0939\u0940 \u0939\u094b \u2014 *\u0930\u0947\u091f*, *\u0915\u094d\u0935\u093e\u0932\u093f\u091f\u0940* \u092f\u093e *\u0921\u093f\u0932\u0940\u0935\u0930\u0940* \u2014 \u0924\u094b \u0915\u0943\u092a\u092f\u093e " + "\u0939\u092e\u0947\u0902 \u092c\u0924\u093e\u0907\u090f, \u0939\u092e \u0924\u0941\u0930\u0902\u0924 \u0938\u092e\u093e\u0927\u093e\u0928 \u0915\u0930\u0947\u0902\u0917\u0947\u0964");

  } else if (dormant) {

    t.push("\u0906\u092a \u0939\u092e\u093e\u0930\u0947 \u092a\u0941\u0930\u093e\u0928\u0947 \u0917\u094d\u0930\u093e\u0939\u0915 \u0939\u0948\u0902, \u092a\u0930\u0902\u0924\u0941 \u0915\u093e\u092b\u093c\u0940 \u0938\u092e\u092f \u0938\u0947 \u0939\u092e\u093e\u0930\u093e \u0935\u094d\u092f\u093e\u092a\u093e\u0930 \u0928\u0939\u0940\u0902 \u0939\u0941\u0906 \u0939\u0948\u0964");
    t.push("");
    t.push("\u0939\u092e \u0906\u092a\u0938\u0947 \u0926\u094b\u092c\u093e\u0930\u093e \u091c\u0941\u0921\u093c\u0928\u093e \u091a\u093e\u0939\u0947\u0902\u0917\u0947\u0964 \u0915\u0943\u092a\u092f\u093e \u0905\u092a\u0928\u0940 \u0906\u0935\u0936\u094d\u092f\u0915\u0924\u093e \u092c\u0924\u093e\u0907\u090f \u2014 \u0939\u092e \u0906\u092a\u0915\u0947 \u0932\u093f\u090f \u0938\u0930\u094d\u0935\u094b\u0924\u094d\u0924\u092e \u0930\u0947\u091f \u090f\u0935\u0902 \u0938\u092e\u092f \u092a\u0930 \u0921\u093f\u0932\u0940\u0935\u0930\u0940 \u0915\u0940 \u0935\u094d\u092f\u0935\u0938\u094d\u0925\u093e \u0915\u0930\u0947\u0902\u0917\u0947\u0964");

  } else if (cur3Qty === 0) {

    t.push("\u0906\u092a \u0939\u092e\u093e\u0930\u0947 \u092e\u0942\u0932\u094d\u092f\u0935\u093e\u0928 \u0917\u094d\u0930\u093e\u0939\u0915 \u0939\u0948\u0902, \u092a\u0930\u0902\u0924\u0941 " + M + " \u092e\u0947\u0902 \u0906\u092a\u0915\u093e \u0915\u094b\u0908 \u0911\u0930\u094d\u0921\u0930 \u0926\u0930\u094d\u091c \u0928\u0939\u0940\u0902 \u0939\u0941\u0906 \u0939\u0948\u0964");
    t.push("");
    t.push("\u092f\u0926\u093f \u0915\u094b\u0908 \u0905\u0938\u0941\u0935\u093f\u0927\u093e \u0930\u0939\u0940 \u0939\u094b \u2014 *\u0930\u0947\u091f*, *\u0915\u094d\u0935\u093e\u0932\u093f\u091f\u0940* \u092f\u093e *\u0921\u093f\u0932\u0940\u0935\u0930\u0940* \u2014 \u0924\u094b \u0915\u0943\u092a\u092f\u093e " + "\u0939\u092e\u0947\u0902 \u092c\u0924\u093e\u0907\u090f, \u0939\u092e \u0924\u0941\u0930\u0902\u0924 \u0938\u092e\u093e\u0927\u093e\u0928 \u0915\u0930\u0947\u0902\u0917\u0947\u0964");

  } else if (bigDrop) {

    t.push(M + " \u092e\u0947\u0902 \u0906\u092a\u0915\u093e \u0911\u0930\u094d\u0921\u0930 \u092a\u0939\u0932\u0947 \u0915\u0940 \u0924\u0941\u0932\u0928\u093e \u092e\u0947\u0902 \u0915\u092e \u0930\u0939\u093e \u0939\u0948\u0964");
    t.push("");
    t.push("\u092f\u0926\u093f *\u0930\u0947\u091f* \u092f\u093e *\u0915\u094d\u0935\u093e\u0932\u093f\u091f\u0940* \u0938\u0947 \u091c\u0941\u0921\u093c\u0940 \u0915\u094b\u0908 \u092c\u093e\u0924 \u0939\u094b \u0924\u094b \u0915\u0943\u092a\u092f\u093e \u092c\u0924\u093e\u0907\u090f \u2014 \u0939\u092e \u0906\u092a\u0915\u0947 " + "\u0932\u093f\u090f \u092c\u0947\u0939\u0924\u0930 \u0935\u094d\u092f\u0935\u0938\u094d\u0925\u093e \u0915\u0930\u0947\u0902\u0917\u0947\u0964");

  } else {

    t.push("\u0906\u092a\u0915\u0947 \u0928\u093f\u0930\u0902\u0924\u0930 \u0938\u0939\u092f\u094b\u0917 \u090f\u0935\u0902 \u0935\u093f\u0936\u094d\u0935\u093e\u0938 \u0915\u0947 \u0932\u093f\u090f \u0939\u092e \u0906\u092d\u093e\u0930\u0940 \u0939\u0948\u0902\u0964");
    t.push("");
    t.push("\u0906\u092a\u0915\u0940 \u0938\u092a\u094d\u0932\u093e\u0908 \u0938\u092e\u092f \u092a\u0930 \u090f\u0935\u0902 \u0917\u0941\u0923\u0935\u0924\u094d\u0924\u093e \u0915\u0947 \u0938\u093e\u0925 \u091c\u093e\u0930\u0940 \u0930\u0939\u0947, \u092f\u0939\u0940 \u0939\u092e\u093e\u0930\u093e \u092a\u094d\u0930\u092f\u093e\u0938 \u0939\u0948\u0964");
  }

  // ---- closing ----
  t.push("");
  t.push("\u0915\u0943\u092a\u092f\u093e *\u0905\u0917\u0932\u0947 \u092e\u0939\u0940\u0928\u0947 \u0915\u0940 \u0906\u0935\u0936\u094d\u092f\u0915\u0924\u093e* \u092c\u0924\u093e\u0907\u090f, \u0939\u092e \u0924\u0941\u0930\u0902\u0924 \u0915\u094b\u091f\u0947\u0936\u0928 \u092d\u0947\u091c \u0926\u0947\u0902\u0917\u0947\u0964");
  t.push("");
  if (L) t.push(L);
  t.push("\u0927\u0928\u094d\u092f\u0935\u093e\u0926");
  t.push("*" + companyName + "*");
  if (CFG.COMPANY_PHONE) t.push(CFG.COMPANY_PHONE);

  return t.join("\n");
}


function cleanMobile_(raw) {

  let d = onlyDigits_(raw);
  if (!d) return "";

  if (d.length > 10 && d.indexOf("00") === 0) d = d.slice(2);
  if (d.length === 11 && d.charAt(0) === "0") d = d.slice(1);
  if (d.length === 10) d = CFG.COUNTRY_CODE + d;

  return (d.length >= 11 && d.length <= 15) ? d : "";
}


/* =========================================================
   HELPERS
========================================================= */

function str_(x) {
  return String(x == null ? "" : x).trim();
}


function onlyDigits_(x) {
  return String(x == null ? "" : x).replace(/[^0-9]/g, "");
}


function colLetter_(n) {
  let s = "";
  let num = Number(n) || 0;
  while (num > 0) {
    const r = (num - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    num = Math.floor((num - 1) / 26);
  }
  return s || "A";
}


function splitItems_(text) {
  const s = str_(text);
  if (!s) return [];
  return s.split(/[\n,]+/)
          .map(function (i) { return i.trim(); })
          .filter(function (i) { return i !== ""; });
}


function listHtml_(list, extraClass, emptyText) {
  if (!list.length) return '<div class="empty">' + escapeHtml_(emptyText) + '</div>';
  return '<ul class="items ' + extraClass + '">' +
         list.map(function (i) { return "<li>" + escapeHtml_(i) + "</li>"; }).join("") +
         '</ul>';
}


function toNumber_(value) {
  const n = parseFloat(String(value == null ? "" : value).replace(/[^0-9.\-]/g, ""));
  return isNaN(n) ? 0 : n;
}


function cleanLabel_(value, fallback) {
  const s = String(value == null ? "" : value).replace(/\s*qty\s*$/i, "").trim();
  return s || fallback;
}


function formatIndian_(num) {

  const rounded = Math.round(Number(num) || 0);
  const sign = rounded < 0 ? "-" : "";
  const s = String(Math.abs(rounded));

  if (s.length <= 3) return sign + s;

  const last3 = s.slice(-3);
  const rest  = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");

  return sign + rest + "," + last3;
}


function fmtQty_(num) { return formatIndian_(num) + " KG"; }

function fmtAmt_(num) { return "₹ " + formatIndian_(num); }


function escapeHtml_(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}


/* =========================================================
   MENU
========================================================= */

/* Jab bhi poora code replace karo, ye badal dena. Party page aur
   Call Dashboard ke footer me chhota sa dikhta hai — isse ek nazar
   me pata chal jaata hai ki jo /exec khula hai wo naya code chala
   raha hai ya purana deployment. */
const CODE_VER = "SJAE v8 \u00B7 04-Dec-2026 \u00B7 call reminder";


function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("📋 Party Analysis")
    .addItem("Open Party Dashboard", "openSelectedCellText")
    .addItem("📊 Call Dashboard", "openCallDashboard")
    .addSeparator()
    .addItem("⚙ Setup live status", "setupStatus")
    .addItem("➕ Add new parties", "addNewParties")
    .addItem("🔢 Fix number formats", "fixNumberFormats")
    .addSeparator()
    .addItem("🔄 Sale sync now (HNS → sale tabs)", "saleSyncFromMenu")
    .addItem("⏱ Auto sale sync ON (every 30 min)", "saleSyncInstallTrigger")
    .addItem("⏹ Auto sale sync OFF", "saleSyncRemoveTrigger")
    .addToUi();
}


/* =========================================================
   WEB APP KA DARWAZA
   ---------------------------------------------------------
   Purane doGet se sirf do cheezein badli hain:
     • ?view=dash  ab dashboard kholta hai (party assign na bhi
       ho tab bhi — warna naya sales person atak jaata)
     • ?fresh=1 dashboard ki cache bhi saaf karta hai
========================================================= */

function doGet(e) {

  const u = webUser_();
  if (!u.ok) return denyPage_(u);

  const view  = (e && e.parameter && e.parameter.view) ? str_(e.parameter.view) : "";
  const asked = (e && e.parameter && e.parameter.row) ? Number(e.parameter.row) : 0;

  // ?fresh=1 sabse pehle — warna purani cache pehle hi padh li jayegi
  if (e && e.parameter && e.parameter.fresh) {
    try {
      const c = CacheService.getScriptCache();
      const n = u.name || "X";
      const sh0 = webSheet_();
      const lr = sh0.getLastRow();
      const keys = ["PPA_LISTHTML_" + n + "_" + lr, "PPA_SHEETHTML_" + n + "_" + lr,
                    "PPA_LIST_" + n + "_" + lr, "PPA_NAMES_" + sh0.getName(),
                    "PPA_LBL_" + sh0.getName(), "PPA_SALESMAP"];
      const cs = ss_().getSheetByName((CFG.WEB && CFG.WEB.CODE_SHEET) || "Code");
      if (cs) keys.push("PPA_SALESMAP_" + cs.getLastRow());
      // 📊 call dashboard ka data bhi
      try {
        const ls = logSheet_();
        if (ls) {
          const dk = dashKeys_(ls.getLastRow(),
                     Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd"));
          keys.push(dk.stats, dk.calls);
        }
      } catch (e2) {}
      c.removeAll(keys);
      MEMO.cache = {};
      MEMO.allow = undefined;
    } catch (er) {}
  }

  // 📊 Call dashboard — party assign na bhi ho, tab bhi khulna chahiye
  if (view === "dash" && !asked) return dashPage_(u, "web");

  const sheet = webSheet_();
  const rows = partyRows_(sheet);          // pehle se filtered

  if (!rows.length) {
    return HtmlService.createHtmlOutput(
      '<div style="font-family:Segoe UI,Arial,sans-serif;max-width:520px;' +
      'margin:60px auto;padding:28px 30px;">' +
      '<h2 style="color:#0d2a50;">No parties assigned</h2>' +
      '<p style="color:#42607f;font-size:13px;line-height:1.6;">' +
      'No party is assigned to <b>' + escapeHtml_(u.name) + '</b> in the Code ' +
      'sheet. Ask the owner to fill in the SalesP column.</p></div>'
    ).setTitle((CFG.WEB && CFG.WEB.TITLE) || "Party Insights");
  }

  // Bina ?row= ke — list ya poora sheet view
  if (!asked) return (view === "sheet") ? sheetPage_(u) : listPage_(u);

  let row = asked;
  if (rows.indexOf(row) < 0) row = rows[0];

  const page = pageFor_(sheet, row, "web");

  return HtmlService.createHtmlOutput(page ? page.html : "Data nahi mila.")
    .setTitle((CFG.WEB && CFG.WEB.TITLE) || "Party Insights")
    .addMetaTag("viewport", "width=device-width, initial-scale=1");
}



/* =========================================================
   📊 CALL DASHBOARD  —  sales person wise call activity
   ---------------------------------------------------------
   CALL LOG sheet se poori ginti:
     • aaj / is hafte (Mon–Sun) / is mahine / pichhle mahine
     • 8 hafte aur 6 mahine ka bar graph
     • is mahine ka din-ba-din calendar (jitni zyada call, utna gehra rang)
     • outcome ka breakdown (Order milega, Rate zyada hai ...)
     • assigned party me se kitni is mahine chhui gayi (coverage)
     • kaunsi party 30+ din se kisi ne nahi chhui — follow-up due,
       har party ke saath uski qty (COMP se, amount nahi) aur status,
       sabse badi party upar; "never called" alag chhaant sakte ho
     • call list: pichhle 56 din ki har call, din ke hisab se group
       — calendar ke kisi din par click karo to us din ki call,
         hafte ke bar par click karo to us hafte ki call

   Sales person  → sirf apna, saath me team me apna rank.
                   Jiske CFG.WEB.USERS me list hai (jaise
                   ["LOKESH","RAMESH"]) use dono ke chip dikhte
                   hain — jaise party list me dono ki party dikhti hai.
   OWNERS        → poori team + leaderboard; kisi bhi naam par
                   click karo to uska poora dashboard.

   Web app :  <exec url>?view=dash      (upar "Calls" tab)
   Sheet   :  📋 Party Analysis → 📊 Call Dashboard

   Data 2 minute cache me rehta hai. Nayi call log hote hi
   (CALL LOG ki row badhte hi) cache khud purani ho jaati hai.
   Call list alag key me rakhi jaati hai — badi ho jaye to bas
   cache chhut jaata hai, dashboard phir bhi chalta hai.
========================================================= */

const DASH_MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
                  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/* Cache ka version. Jab bhi dashboard ke data ka dhaancha badle (naye
   khaane judein), ye number badha do — warna purane deploy ka cache
   naye code ko galat data de deta hai aur page beech me ruk jaata hai. */
const DASH_VER = "3";


/** Dashboard ki dono cache key — stats aur call list */
function dashKeys_(lastRow, ts) {
  const tail = DASH_VER + "_" + lastRow + "_" + ts;
  return { stats: "PPA_DASH_" + tail, calls: "PPA_DASHC_" + tail };
}


function dashCfg_() {
  const D = CFG.DASH || {};
  const winTxt = str_(D.WIN_OUTCOME || (CFG.CALL_LOG.OUTCOMES || [])[0] || "Order milega");
  return {
    WEEKS:  D.WEEKS || 8,
    MONTHS: D.MONTHS || 6,
    STALE:  D.STALE_DAYS || 30,
    WIN:    winTxt,
    WINU:   winTxt.toUpperCase(),
    RECENT: D.RECENT || 30,
    DUE:    D.DUE_LIST || 50,
    CDAYS:  D.CALL_DAYS || 56,
    CMAX:   D.CALL_MAX || 1000,
    SEC:    D.CACHE_SEC || 120
  };
}


/** 1 Jan 1970 se kitne din — timezone ki jhanjhat ke bina, seedhi ginti */
function dayNum_(y, m, d) {
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
}


/** dayNum_ ka ulta: {y, m, d} */
function dayParts_(n) {
  const d = new Date(n * 86400000);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
}


/** Monday se kitna aage hai — 0 = Monday ... 6 = Sunday */
function monOffset_(n) {
  return (n + 3) % 7;
}


/**
 * CALL LOG ki tarikh ko {y, m, d} me badlo.
 * Date object, "18/09/2026", "18-09-2026", "2026-09-18" — sab chalte hain.
 */
function ymd_(raw, tz) {

  if (raw instanceof Date) {
    if (isNaN(raw.getTime())) return null;
    const s = Utilities.formatDate(raw, tz, "yyyy-MM-dd");
    return { y: +s.slice(0, 4), m: +s.slice(5, 7), d: +s.slice(8, 10) };
  }

  const t = str_(raw);
  if (!t) return null;

  let k = t.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/);
  if (k) {
    let y = +k[3];
    if (y < 100) y += 2000;
    return { y: y, m: +k[2], d: +k[1] };
  }

  k = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (k) return { y: +k[1], m: +k[2], d: +k[3] };

  return null;
}


/**
 * Poori team ka hisab ek baar me. Har person ka khaata alag, aur
 * "TEAM" me sab jod kar. Browser ko sirf utna hi jaata hai jitna
 * dikhana hai (dashPage_ chhaant leta hai).
 */
function dashData_() {

  const C  = dashCfg_();
  const L  = CFG.CALL_LOG;
  const tz = Session.getScriptTimeZone();

  const ts = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd");
  const TY = +ts.slice(0, 4), TM = +ts.slice(5, 7), TD = +ts.slice(8, 10);
  const today = dayNum_(TY, TM, TD);

  const sh = logSheet_();
  const lastRow = sh ? sh.getLastRow() : 0;

  // Nayi call aate hi lastRow badlega, tarikh badalte hi din —
  // dono me key badal jaati hai, isliye purana data kabhi nahi dikhta.
  // Call list alag key me (badi ho sakti hai), dono ek hi round trip me.
  const K   = dashKeys_(lastRow, ts);
  const ck  = K.stats;
  const ckc = K.calls;
  cachePrefetch_([ck, ckc]);
  const hit  = cacheGet_(ck);
  const hitC = cacheGet_(ckc);
  if (hit && hit.persons && hit.qLabels && hit.ver === DASH_VER && hitC && hitC.list) {
    hit.calls = hitC.list;
    return hit;
  }

  const weekStart = today - monOffset_(today);              // is hafte ka Monday
  const dim       = new Date(TY, TM, 0).getDate();           // is mahine me kitne din
  const firstMo   = monOffset_(dayNum_(TY, TM, 1));          // 1 tarikh Monday se kitna aage

  // ---- graph ke label ----

  const weekLabels = [];                                     // 0 = is hafta
  for (let w = 0; w < C.WEEKS; w++) {
    const a = dayParts_(weekStart - 7 * w);
    const b = dayParts_(weekStart - 7 * w + 6);
    weekLabels.push(a.m === b.m
      ? a.d + "\u2013" + b.d + " " + DASH_MON[a.m - 1]
      : a.d + " " + DASH_MON[a.m - 1] + " \u2013 " + b.d + " " + DASH_MON[b.m - 1]);
  }

  const monthLabels = [];                                    // 0 = ye mahina
  for (let i = 0; i < C.MONTHS; i++) {
    let m = TM - i, y = TY;
    while (m <= 0) { m += 12; y -= 1; }
    monthLabels.push(DASH_MON[m - 1] + " " + String(y).slice(2));
  }

  // ---- har person ka khaata ----

  const zeros = function (n) { const a = []; for (let i = 0; i < n; i++) a.push(0); return a; };

  const mk = function (name) {
    return { name: name, today: 0, week: 0, month: 0, last: 0, total: 0,
             win: 0, winAll: 0,
             weeks: zeros(C.WEEKS), months: zeros(C.MONTHS), days: zeros(dim + 1),
             oc: {}, pm: {}, pAll: {}, lastCall: {} };
  };

  // Browser ko jaane wali call list — pichhle CDAYS din, sabse nayi pehle
  const calls = [];

  const per  = {};
  const team = mk("TEAM");
  const getP = function (nm) { if (!per[nm]) per[nm] = mk(nm); return per[nm]; };

  // Jo naam pehle se pata hain unka khaata khol do — jisne is mahine
  // ek bhi call nahi ki, wo bhi leaderboard me 0 ke saath dikhe.
  (L.SALESMEN || []).forEach(function (s) {
    const n = str_(s).toUpperCase(); if (n) getP(n);
  });
  // USERS me value ek naam bhi ho sakti hai aur list bhi (["LOKESH","RAMESH"]) —
  // list ko seedha str_ karne se "LOKESH,RAMESH" naam ka nakli banda ban jaata hai.
  Object.keys((CFG.WEB && CFG.WEB.USERS) || {}).forEach(function (k) {
    const v = CFG.WEB.USERS[k];
    const arr = (Object.prototype.toString.call(v) === "[object Array]") ? v : [v];
    arr.forEach(function (x) {
      const n = str_(x).toUpperCase(); if (n) getP(n);
    });
  });

  // ---- CALL LOG padho — neeche se upar, taki sabse nayi call pehle mile ----

  if (sh && lastRow > L.HEADER_ROW) {

    const vals = sh.getRange(L.HEADER_ROW + 1, 1, lastRow - L.HEADER_ROW, logReadWidth_(sh))
                   .getValues();

    for (let i = vals.length - 1; i >= 0; i--) {

      const r     = vals[i];
      const sm    = str_(r[L.SALESMAN_COL - 1]).toUpperCase();
      const party = str_(r[L.PARTY_COL - 1]);
      if (!sm && !party) continue;

      const dt = ymd_(r[L.DATE_COL - 1], tz);
      if (!dt) continue;

      const dn = dayNum_(dt.y, dt.m, dt.d);
      if (dn > today) continue;                       // aage ki tarikh — galti se dali

      const oc  = L.OUTCOME_COL ? str_(r[L.OUTCOME_COL - 1]) : "";
      const rm  = L.REMARK_COL  ? str_(r[L.REMARK_COL - 1])  : "";
      const key = nameKey_(party);

      const isWin = !!oc && oc.toUpperCase() === C.WINU;
      const wAgo  = Math.round((weekStart - (dn - monOffset_(dn))) / 7);
      const mAgo  = (TY - dt.y) * 12 + (TM - dt.m);

      const add = function (p) {
        p.total++;
        if (isWin) p.winAll++;
        if (dn === today)    p.today++;
        if (dn >= weekStart) p.week++;
        if (mAgo === 0) {
          p.month++;
          p.days[dt.d]++;
          if (isWin) p.win++;
          if (oc)  p.oc[oc] = (p.oc[oc] || 0) + 1;
          if (key) p.pm[key] = 1;
        }
        if (mAgo === 1) p.last++;
        if (wAgo >= 0 && wAgo < C.WEEKS)  p.weeks[wAgo]++;
        if (mAgo >= 0 && mAgo < C.MONTHS) p.months[mAgo]++;
        if (key) {
          p.pAll[key] = 1;
          if (!(key in p.lastCall) || p.lastCall[key] < dn) p.lastCall[key] = dn;
        }
      };

      add(team);
      if (sm) add(getP(sm));

      if (today - dn < C.CDAYS && calls.length < C.CMAX) {
        calls.push({ n: dn, p: party, s: sm, o: oc, r: rm.slice(0, 80), k: key });
      }
    }
  }

  // ---- kis person ko kaunsi party assign hai (Code sheet se) ----

  const map    = salesMap_();
  const rowsOf = {};
  partyNamesRaw_(webSheet_()).forEach(function (x) {
    rowsOf[nameKey_(x.n)] = { n: x.n, r: x.r };
  });

  const assigned = {};
  Object.keys(map).forEach(function (k) {
    const sp = map[k];
    if (!assigned[sp]) assigned[sp] = [];
    const info = rowsOf[k];
    assigned[sp].push({ k: k, n: info ? info.n : k, r: info ? info.r : 0 });
    getP(sp);
  });

  const allParties = Object.keys(rowsOf).map(function (k) {
    return { k: k, n: rowsOf[k].n, r: rowsOf[k].r };
  });

  // ---- COMP se sirf qty (amount nahi) — due list me party ka size dikhane ke liye ----

  const compSheet = webSheet_();
  const lab   = labels_(compSheet);
  const qtyOf = {};

  try {
    const lr = compSheet.getLastRow();
    if (lr > CFG.HEADER_ROW) {
      const CC = CFG.COL;
      const cv = compSheet.getRange(CFG.HEADER_ROW + 1, 1, lr - CFG.HEADER_ROW, 13)
                          .getDisplayValues();
      cv.forEach(function (r) {
        const nm = str_(r[CC.PARTY - 1]);
        if (!nm) return;
        const ly = toNumber_(r[CC.LY_QTY - 1]);
        const q  = [toNumber_(r[CC.M1_QTY - 1]),
                    toNumber_(r[CC.M2_QTY - 1]),
                    toNumber_(r[CC.M3_QTY - 1])];
        const st = statusOf_(ly, q);
        qtyOf[nameKey_(nm)] = { ly: ly, q: q, s: st.label, k: st.kind, mg: st.gap };
      });
    }
  } catch (e) {}

  // har call ke saath COMP ka row number — naam par click karke party khule
  calls.sort(function (a, b) { return b.n - a.n; });
  calls.forEach(function (c) {
    c.w = rowsOf[c.k] ? rowsOf[c.k].r : 0;
    delete c.k;
  });

  // ---- khaata band karo: jo browser ko bhejna hai bas wahi ----

  const finish = function (p, list) {

    let covered = 0;
    const due = [];

    list.forEach(function (a) {
      if (p.pm[a.k]) covered++;
      // "kab chhui gayi" team ke hisab se — kisi ne bhi call ki ho to chhui gayi
      const lc  = team.lastCall[a.k];
      const gap = (lc === undefined) ? -1 : (today - lc);
      if (gap < 0 || gap >= C.STALE) {
        const qi = qtyOf[a.k] || { ly: 0, q: [0, 0, 0], s: "", k: "", mg: 0 };
        due.push({ n: a.n, r: a.r, g: gap,
                   ly: qi.ly, q: qi.q, s: qi.s, k: qi.k, mg: qi.mg,
                   // size = pichhle saal ka mahina ya is saal ka average, jo bada ho
                   z: Math.max(qi.ly, (qi.q[0] + qi.q[1] + qi.q[2]) / 3) });
      }
    });

    // Sabse badi party upar — jo kabhi call nahi hui aur volume bada hai,
    // wahi sabse pehle dikhni chahiye. Browser me "By gap" bhi hai.
    due.sort(function (x, y) {
      if (y.z !== x.z) return y.z - x.z;
      if (x.g < 0 && y.g >= 0) return -1;
      if (y.g < 0 && x.g >= 0) return 1;
      return y.g - x.g;
    });

    let bestD = 0, bestN = 0;
    for (let d = 1; d <= dim; d++) {
      if (p.days[d] > bestN) { bestN = p.days[d]; bestD = d; }
    }

    const ocArr = Object.keys(p.oc)
      .map(function (k) { return { o: k, n: p.oc[k] }; })
      .sort(function (a, b) { return b.n - a.n; });

    return {
      name: p.name,
      today: p.today, week: p.week, month: p.month, last: p.last, total: p.total,
      win: p.win, winAll: p.winAll,
      weeks: p.weeks, months: p.months, days: p.days.slice(1),
      oc: ocArr,
      uniqM: Object.keys(p.pm).length, uniqAll: Object.keys(p.pAll).length,
      assigned: list.length, covered: covered,
      dueTotal: due.length, due: due.slice(0, C.DUE),
      best: bestN ? { d: bestD, n: bestN } : null
    };
  };

  const out = {
    ver: DASH_VER,
    ts: ts,
    todayLabel: TD + " " + DASH_MON[TM - 1] + " " + TY,
    monthLabel: DASH_MON[TM - 1] + " " + TY,
    weekLabel:  weekLabels[0],
    weekLabels: weekLabels, monthLabels: monthLabels,
    dim: dim, td: TD, firstMo: firstMo,
    todayNum: today, weekStart: weekStart, firstDayNum: dayNum_(TY, TM, 1),
    stale: C.STALE, win: C.WIN, winU: C.WINU,
    callDays: C.CDAYS, recentN: C.RECENT,
    qLabels: { ly: lab.ly, m1: lab.m1, m2: lab.m2, m3: lab.m3 },
    colors: L.OUTCOME_COLORS || {},
    persons: {},
    team: finish(team, allParties)
  };

  Object.keys(per).forEach(function (nm) {
    out.persons[nm] = finish(per[nm], assigned[nm] || []);
  });

  // Leaderboard ka order: is mahine sabse zyada call upar
  out.order = Object.keys(per).sort(function (a, b) {
    const A = out.persons[a], B = out.persons[b];
    return (B.month - A.month) || (B.week - A.week) || (B.total - A.total) ||
           (a < b ? -1 : a > b ? 1 : 0);
  });

  cachePut_(ck, out, C.SEC);                 // hisab (bina call list)
  cachePut_(ckc, { list: calls }, C.SEC);    // call list alag se
  out.calls = calls;
  return out;
}


/** Jiska CALL LOG me kuch nahi, use khaali khaata */
function dashEmpty_(name, all) {
  const z = function (n) { const a = []; for (let i = 0; i < n; i++) a.push(0); return a; };
  return { name: name, today: 0, week: 0, month: 0, last: 0, total: 0, win: 0, winAll: 0,
           weeks: z(all.weekLabels.length), months: z(all.monthLabels.length),
           days: z(all.dim), oc: [], uniqM: 0, uniqAll: 0, assigned: 0, covered: 0,
           dueTotal: 0, due: [], best: null };
}


/** Sheet ke menu se — usi page ko popup me kholta hai */
function openCallDashboard() {

  const ui = SpreadsheetApp.getUi();
  const u  = webUser_();

  if (!u.ok) {
    ui.alert("No access",
      "Aapka email (" + (u.email || "pata nahi chala") + ") CFG me OWNERS ya USERS " +
      "list me nahi hai. Wahan jod kar dobara try karo.",
      ui.ButtonSet.OK);
    return;
  }

  const out = dashPage_(u, "dialog").setWidth(1040).setHeight(720);
  ui.showModalDialog(out, "\uD83D\uDCCA Call Dashboard");
}


/**
 * Dashboard page. mode = "web" (doGet) ya "dialog" (sheet ka popup).
 * Sales person ko sirf apna data jaata hai — baaki team ka number
 * browser tak pahunchta hi nahi.
 */
function dashPage_(user, mode) {

  const DLG = (mode === "dialog");
  const url = webUrl_();
  const all = dashData_();
  const C   = dashCfg_();

  const D = {
    admin: !!user.owner,
    me: user.owner ? "" : user.name,
    ts: all.ts, todayLabel: all.todayLabel, monthLabel: all.monthLabel,
    weekLabel: all.weekLabel, weekLabels: all.weekLabels, monthLabels: all.monthLabels,
    dim: all.dim, td: all.td, firstMo: all.firstMo,
    todayNum: all.todayNum, weekStart: all.weekStart, firstDayNum: all.firstDayNum,
    stale: all.stale, win: all.win, winU: all.winU, colors: all.colors,
    callDays: all.callDays, recentN: all.recentN, qLabels: all.qLabels,
    persons: {}, team: null, order: [], calls: [],
    rank: 0, of: all.order.length, teamMonth: all.team.month
  };

  if (user.owner) {
    D.persons = all.persons;
    D.team    = all.team;
    D.order   = all.order;
    D.calls   = all.calls;
  } else {

    /* Sales person ko sirf apne scope ki call — baaki team ka
       naam-daam browser tak jaata hi nahi.
       Scope ek naam bhi ho sakta hai aur list bhi (LOKESH + RAMESH). */

    const scope = (user.scope && user.scope.length) ? user.scope : [user.name];

    scope.forEach(function (nm) {
      D.persons[nm] = all.persons[nm] || dashEmpty_(nm, all);
    });

    D.order = scope;
    D.rank  = all.order.indexOf(user.name) + 1;
    D.calls = all.calls.filter(function (c) {
      return scope.indexOf(c.s) >= 0;
    });
  }

  const tgt = DLG ? ' target="_blank" rel="noopener"' : '';

  const rmBox = remindBox_(remindList_(user), url, tgt);   // 🔔 due call ka popup

  const tabs = url
    ? '<a class="tab"' + tgt + ' href="' + url + '">Priority list</a>' +
      '<a class="tab"' + tgt + ' href="' + url + '?view=sheet">Sheet view</a>' +
      '<a class="tab on"' + tgt + ' href="' + url + '?view=dash">\uD83D\uDCCA Calls</a>'
    : '';

  const lbHtml = user.owner
    ? '<div class="card lbc">' +
        '<div class="ch"><span class="ct">Leaderboard \u00B7 ' + escapeHtml_(all.monthLabel) +
          '</span><span class="cs">click a name to open their dashboard</span></div>' +
        '<div class="tw"><table>' +
          '<thead><tr><th>#</th><th>Sales co-ordinator</th><th>Today</th><th>This week</th>' +
          '<th>This month</th><th>Last month</th><th>Parties</th><th>Coverage</th>' +
          '<th>' + escapeHtml_(C.WIN) + '</th><th>Due</th></tr></thead>' +
          '<tbody id="lb"></tbody><tfoot id="lbf"></tfoot>' +
        '</table></div>' +
      '</div>'
    : '';

  const html = slimHtml_(`
<!DOCTYPE html><html><head><base target="_top">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="preload" as="style"
  href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap"
  onload="this.rel='stylesheet'">
<style>
 *{box-sizing:border-box}
 body{margin:0;background:#eef2f9;color:#1f3350;letter-spacing:-.01em;
  font-family:"Inter","Segoe UI",Roboto,Arial,sans-serif;-webkit-font-smoothing:antialiased}
 body::before{content:"";position:fixed;inset:0;z-index:0;pointer-events:none;
  background:radial-gradient(900px 380px at 50% -12%,rgba(59,130,246,.14),transparent 62%),
  linear-gradient(180deg,#fbfcfe 0%,#e8edf6 100%)}
 .top{position:sticky;top:0;z-index:20;padding:14px 22px;
  background:rgba(250,252,255,.96);backdrop-filter:blur(16px) saturate(1.6);
  border-bottom:1px solid rgba(31,55,80,.13);box-shadow:0 14px 32px -22px rgba(16,40,74,.9)}
 .top::before{content:"";position:absolute;top:0;left:0;right:0;height:4px;
  background:linear-gradient(90deg,#e8453c,#f0921f,#3b82f6,#22c55e)}
 .tin{max-width:1560px;margin:0 auto;display:flex;align-items:center;gap:12px;flex-wrap:wrap}
 .brand{font-size:18px;font-weight:800;color:#0d2a50;white-space:nowrap;letter-spacing:-.5px}
 .who{font-size:11px;font-weight:800;letter-spacing:1px;text-transform:uppercase;
  color:#fff;background:linear-gradient(150deg,#5090f8,#2350c6);
  border:1px solid rgba(255,255,255,.3);padding:7px 14px;border-radius:999px;
  white-space:nowrap;box-shadow:0 8px 18px -8px rgba(35,80,198,.85)}
 .tab{padding:9px 15px;border-radius:11px;font-family:inherit;font-size:12px;
  font-weight:700;color:#3f6285;border:1px solid rgba(31,55,80,.16);text-decoration:none;
  background:linear-gradient(180deg,#fff,#f1f6fd);white-space:nowrap;cursor:pointer;
  box-shadow:0 3px 8px -4px rgba(16,40,74,.28);transition:transform .13s ease}
 .tab:hover{transform:translateY(-1px)}
 .tab.on{background:linear-gradient(150deg,#0d2a50,#1e3a5f);color:#fff;border-color:transparent;
  box-shadow:0 10px 20px -8px rgba(13,42,80,.9)}
 .asof{margin-left:auto;font-size:10.5px;font-weight:700;color:#7f95ae;white-space:nowrap}
 /* ---- admin: person chips ---- */
 .people{max-width:1560px;margin:12px auto 0;display:flex;gap:9px;flex-wrap:wrap}
 .pc{display:inline-flex;align-items:center;gap:8px;padding:8px 13px;border-radius:999px;
  cursor:pointer;font-family:inherit;font-size:12px;font-weight:800;color:#3f6285;
  border:1px solid rgba(31,55,80,.16);background:linear-gradient(180deg,#fff,#f1f6fd);
  box-shadow:0 3px 8px -4px rgba(16,40,74,.28);transition:transform .13s ease}
 .pc:hover{transform:translateY(-1px)}
 .pc b{font-size:10.5px;font-weight:800;padding:2px 8px;border-radius:999px;
  background:rgba(31,55,80,.08);color:#0d2a50;font-variant-numeric:tabular-nums}
 .pc.on{background:linear-gradient(150deg,#0d2a50,#1e3a5f);color:#fff;border-color:transparent;
  box-shadow:0 10px 20px -8px rgba(13,42,80,.9)}
 .pc.on b{background:rgba(255,255,255,.18);color:#fff}
 .wrap{position:relative;z-index:1;max-width:1560px;margin:0 auto;padding:16px 20px 44px}
 .head{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;flex-wrap:wrap}
 .hl{font-size:10px;font-weight:800;letter-spacing:1.4px;text-transform:uppercase;color:#7f95ae}
 .ht{font-size:24px;font-weight:800;color:#0d2a50;letter-spacing:-.6px;line-height:1.1;margin-top:3px}
 .rank{font-size:12px;font-weight:600;color:#3f6285;background:#fff;
  border:1px solid rgba(31,55,80,.14);padding:8px 14px;border-radius:999px;
  box-shadow:0 3px 8px -4px rgba(16,40,74,.28)}
 .rank b{color:#0d2a50;font-weight:800}
 .rank:empty{display:none}
 /* ---- KPI tiles ---- */
 .kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(168px,1fr));gap:11px;margin-top:14px}
 .kpi{position:relative;overflow:hidden;padding:14px 16px 13px;border-radius:14px;
  border:1px solid rgba(31,55,80,.13);background:linear-gradient(180deg,#fff,#f5f9ff);
  box-shadow:0 1px 2px rgba(16,40,74,.05),0 12px 26px -18px rgba(16,40,74,.55)}
 .kpi::before{content:"";position:absolute;top:0;left:0;right:0;height:4px;
  background:var(--c);box-shadow:0 0 14px var(--c)}
 .kl{font-size:9.5px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;color:#7f95ae}
 .kn{margin-top:6px;font-size:28px;font-weight:800;color:#0d2a50;letter-spacing:-1px;
  line-height:1.05;font-variant-numeric:tabular-nums}
 .kn small{font-size:12px;font-weight:800;letter-spacing:0;margin-left:4px;color:#7089a3}
 .ks{margin-top:7px;font-size:10.5px;font-weight:600;color:#5d7794;line-height:1.45}
 .up{color:#0f6b43}.dn{color:#a91d13}.mute{color:#93a5b8}
 /* ---- cards ---- */
 .grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px}
 @media(max-width:900px){.grid{grid-template-columns:1fr}}
 .card{background:#fff;border:1px solid rgba(31,55,80,.14);border-radius:16px;overflow:hidden;
  min-width:0;box-shadow:0 1px 2px rgba(16,40,74,.06),0 26px 50px -28px rgba(16,40,74,.65)}
 .lbc{margin-top:12px}
 .ch{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 15px;
  border-bottom:1px solid rgba(31,55,80,.10);background:linear-gradient(180deg,#f7fafe,#eef3fa)}
 .ct{font-size:11px;font-weight:800;letter-spacing:.9px;text-transform:uppercase;color:#12325a}
 .cs{font-size:10.5px;font-weight:700;color:#7f95ae;text-align:right}
 .cb{padding:14px 15px}
 /* ---- bar graph ---- */
 .bars{display:flex;align-items:flex-end;gap:8px;height:170px}
 .bar{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;
  height:100%;min-width:0}
 .bv{font-size:11px;font-weight:800;color:#0d2a50;margin-bottom:4px;font-variant-numeric:tabular-nums}
 .bi{width:100%;max-width:48px;border-radius:7px 7px 3px 3px;
  background:linear-gradient(180deg,#5b96f9,#2350c6);box-shadow:0 6px 14px -8px rgba(35,80,198,.9)}
 .bar.now .bi{background:linear-gradient(180deg,#34d399,#0d9668);box-shadow:0 6px 14px -8px rgba(13,150,104,.9)}
 .bar.zero .bi{background:#e3e9f1;box-shadow:none}
 .bar.zero .bv{color:#b3c2d2}
 .bl{margin-top:7px;font-size:9px;font-weight:700;color:#7f95ae;text-align:center;line-height:1.25;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
 .bar.now .bl{color:#0f6b43}
 .bar.clk{cursor:pointer;border-radius:8px}
 .bar.clk:hover .bi{filter:brightness(1.12)}
 .bar.sel .bi{outline:3px solid #f0921f;outline-offset:2px}
 .hint{margin-top:9px;font-size:10px;font-weight:700;color:#9db0c4;text-align:center}
 /* ---- calendar ---- */
 .cal{display:grid;grid-template-columns:repeat(7,1fr);gap:5px}
 .cd{font-size:9px;font-weight:800;color:#7f95ae;text-align:center;letter-spacing:.5px;padding-bottom:3px}
 .dc{min-height:44px;border-radius:9px;display:flex;flex-direction:column;align-items:center;
  justify-content:center;background:#f1f5fa;border:1px solid rgba(31,55,80,.06);
  font-variant-numeric:tabular-nums;padding:4px 0}
 .dd{font-size:9px;font-weight:700;color:#93a5b8}
 .dv{font-size:14px;font-weight:800;color:#0d2a50;line-height:1.15}
 .dc.l1{background:#dcebfd}.dc.l2{background:#b8d5fb}.dc.l3{background:#7fb2f5}.dc.l4{background:#2f6fe3}
 .dc.l3 .dv,.dc.l4 .dv,.dc.l3 .dd,.dc.l4 .dd{color:#fff}
 .dc.sun .dd{color:#c9776a}
 .dc.today{outline:2px solid #f0921f;outline-offset:1px}
 .dc.fut{opacity:.35}
 .dc.blank{background:transparent;border:none}
 .dc.clk{cursor:pointer;transition:transform .12s ease}
 .dc.clk:hover{transform:translateY(-2px);box-shadow:0 6px 14px -8px rgba(16,40,74,.6)}
 .dc.sel{outline:3px solid #2563eb;outline-offset:1px}
 /* ---- outcome bars ---- */
 .orow{display:grid;grid-template-columns:minmax(120px,160px) 1fr 64px;gap:10px;align-items:center;
  padding:7px 0;border-bottom:1px solid #f1f5fa}
 .orow:last-child{border-bottom:none}
 .on_{font-size:11.5px;font-weight:700;color:#22496f;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
 .ot{height:10px;background:#e7edf5;border-radius:99px;overflow:hidden}
 .ob{height:100%;border-radius:99px;background:linear-gradient(90deg,#2563eb,#60a5fa)}
 .ob.win{background:linear-gradient(90deg,#16a34a,#4ade80)}
 .oc_{font-size:11.5px;font-weight:800;color:#0d2a50;text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
 .oc_ small{color:#7f95ae;font-weight:700;margin-left:4px}
 /* ---- leaderboard ---- */
 .tw{overflow-x:auto}
 table{width:100%;border-collapse:separate;border-spacing:0;min-width:760px}
 th{background:#bf9000;color:#1f1500;font-size:11px;font-weight:800;padding:10px 11px;
  text-align:right;white-space:nowrap;border-bottom:2px solid rgba(0,0,0,.2)}
 th:first-child,th:nth-child(2){text-align:left}
 td{padding:10px 11px;font-size:12px;text-align:right;border-bottom:1px solid rgba(31,55,80,.09);
  font-variant-numeric:tabular-nums;font-weight:700;color:#0d2a50;white-space:nowrap}
 td:first-child,td:nth-child(2){text-align:left}
 tbody tr{cursor:pointer}
 tbody tr:hover td{background:#e8f1ff}
 tbody tr.me td{background:#fff8e3}
 tfoot td{background:#f3f6fb;font-weight:800;border-top:2px solid rgba(31,55,80,.16);cursor:default}
 .rk{display:inline-flex;width:24px;height:24px;border-radius:50%;align-items:center;justify-content:center;
  font-size:11px;font-weight:800;background:#e8eef6;color:#3f6285}
 .rk.g{background:linear-gradient(135deg,#ffd166,#dfa300);color:#3a2b00}
 .rk.s{background:linear-gradient(135deg,#e6ebf2,#b9c3cf);color:#2b3a4b}
 .rk.b{background:linear-gradient(135deg,#f3cfa6,#d08a4d);color:#4a2a10}
 .nm{font-weight:800;color:#1155cc}
 .tiny{font-size:10px;color:#7f95ae;font-weight:700}
 /* ---- lists ---- */
 .li{display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid #f1f5fa;font-size:11.5px}
 .li:last-child{border-bottom:none}
 .li a,.li .pn{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
  font-weight:800;color:#1155cc;text-decoration:none}
 .li .pn{color:#0d2a50}
 .li a:hover{text-decoration:underline}
 .badge{flex-shrink:0;font-size:10px;font-weight:800;padding:3px 9px;border-radius:999px;white-space:nowrap}
 .b-never{background:#fde3e0;color:#8c1109}.b-old{background:#fdeed3;color:#7a4600}
 /* ---- follow-up due : qty ke saath ---- */
 .ctl{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px}
 .seg{display:inline-flex;border:1px solid rgba(31,55,80,.18);border-radius:9px;overflow:hidden;background:#fff}
 .seg button{padding:6px 11px;border:none;background:transparent;font-family:inherit;font-size:10.5px;
  font-weight:800;color:#5d7794;cursor:pointer;white-space:nowrap}
 .seg button+button{border-left:1px solid rgba(31,55,80,.14)}
 .seg button.on{background:linear-gradient(150deg,#0d2a50,#1e3a5f);color:#fff}
 .st{display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;
  font-size:9px;font-weight:800;letter-spacing:.2px;white-space:nowrap;background:#eef2f7;color:#5b6f86}
 .st.k-red{background:#f9c9c5;color:#7d0f08}.st.k-amber{background:#fde1b8;color:#7a4600}
 .st.k-fresh{background:#d8e8fb;color:#123f7a}.st.k-dormant{background:#dde3ea;color:#3b4757}
 .st.k-green{background:#cdf0dc;color:#08512f}
 /* due table — leaderboard jaisa hi, bas chhota */
 table.due{min-width:640px}
 table.due th{padding:8px 9px;font-size:10.5px}
 table.due th.c{text-align:center}
 table.due td{padding:7px 9px;font-size:11px;white-space:nowrap}
 table.due tbody tr{cursor:default}
 table.due td.pn{max-width:230px;overflow:hidden;text-overflow:ellipsis}
 table.due td.pn a{color:#1155cc;text-decoration:none;font-weight:800}
 table.due td.pn a:hover{text-decoration:underline}
 table.due td.lc{text-align:center}
 table.due td.ly{background:#fffbea}
 tbody tr:nth-child(even) td.ly{background:#fff6d6}
 table.due td.gp{color:#a91d13}
 table.due td.z{color:#b3c2d2;font-weight:600}
 table.due td.sep{border-left:2px solid rgba(31,55,80,.14)}
 .chr{display:flex;align-items:center;gap:8px;flex-shrink:0}
 .mini{padding:5px 10px;border-radius:8px;border:1px solid rgba(37,99,235,.35);background:#fff;
  font-family:inherit;font-size:10.5px;font-weight:800;color:#2563eb;cursor:pointer;white-space:nowrap}
 .mini:hover{background:#e8f1ff}
 .osum{display:flex;flex-wrap:wrap;gap:6px;padding-bottom:9px;margin-bottom:2px;
  border-bottom:1px dashed rgba(31,55,80,.16)}
 .osum .pill b{margin-left:4px;color:#0d2a50}
 .dh{display:flex;justify-content:space-between;gap:8px;font-size:9.5px;font-weight:800;letter-spacing:1px;
  text-transform:uppercase;color:#7f95ae;padding:10px 0 4px;border-bottom:1px solid rgba(31,55,80,.10)}
 .dh.today{color:#0f6b43}
 .rc{padding:8px 0;border-bottom:1px solid #f1f5fa}
 .rc:last-child{border-bottom:none}
 .r1{display:flex;align-items:center;gap:8px;font-size:11.5px}
 .rp{font-weight:800;color:#0d2a50;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
 a.rp{color:#1155cc;text-decoration:none}
 a.rp:hover{text-decoration:underline}
 .pill{flex-shrink:0;font-size:9.5px;font-weight:800;padding:2px 8px;border-radius:999px;
  background:#eef2f7;color:#3f6285;white-space:nowrap}
 .pill.win{color:#08512f}
 .rr{margin-top:3px;font-size:10.5px;color:#6d84a0;padding-left:12px;font-style:italic;line-height:1.4}
 .more{width:100%;margin-top:10px;padding:10px;border-radius:10px;border:1px dashed rgba(31,55,80,.28);
  background:#f7fafe;font-family:inherit;font-size:11.5px;font-weight:800;color:#2563eb;cursor:pointer}
 .more:hover{background:#e8f1ff}
 .none{padding:18px;text-align:center;font-size:11.5px;color:#93a5b8;line-height:1.5}
 .foot{margin-top:14px;font-size:10px;color:#9db0c4;text-align:center;line-height:1.6}
</style></head><body>

<div class="top">
  <div class="tin">
    <div class="brand">&#9670; ${escapeHtml_(CFG.WEB.TITLE || "Party Insights")}</div>
    <div class="who">${escapeHtml_(user.owner ? "Admin" : whoText_(user))}</div>
    ${tabs}
    ${DLG ? '' : '<button class="tab" id="rfBtn" type="button" title="Reload the latest data">&#8635; Refresh</button>'}
    <div class="asof">${escapeHtml_(all.todayLabel)}</div>
  </div>
  <div class="people" id="people"></div>
</div>

<div class="wrap">

  <div class="head">
    <div>
      <div class="hl">Call activity</div>
      <div class="ht" id="ttl"></div>
    </div>
    <div class="rank" id="rank"></div>
  </div>

  <div class="kpis" id="kpis"></div>

  <div class="grid">
    <div class="card">
      <div class="ch"><span class="ct">Last ${C.WEEKS} weeks</span><span class="cs">Mon \u2013 Sun \u00B7 calls per week</span></div>
      <div class="cb"><div class="bars" id="wk"></div>
        <div class="hint">Click a week to see its calls</div></div>
    </div>
    <div class="card">
      <div class="ch"><span class="ct">Last ${C.MONTHS} months</span><span class="cs">calls per month</span></div>
      <div class="cb"><div class="bars" id="mo"></div></div>
    </div>
  </div>

  <div class="grid">
    <div class="card">
      <div class="ch"><span class="ct">${escapeHtml_(all.monthLabel)} \u00B7 day by day</span><span class="cs" id="calSub"></span></div>
      <div class="cb"><div class="cal" id="cal"></div>
        <div class="hint">Click a day to see who was called that day</div></div>
    </div>
    <div class="card">
      <div class="ch"><span class="ct">Call outcomes \u00B7 this month</span><span class="cs" id="ocSub"></span></div>
      <div class="cb" id="oc"></div>
    </div>
  </div>

  ${lbHtml}

  <div class="grid">
    <div class="card">
      <div class="ch"><span class="ct">Follow-up due \u00B7 ${C.STALE}+ days</span><span class="cs" id="dueSub"></span></div>
      <div class="cb">
        <div class="ctl" id="dueCtl">
          <div class="seg"><button type="button" data-s="size" class="on">By size</button><button type="button" data-s="gap">By gap</button></div>
          <div class="seg"><button type="button" data-f="all" class="on">All</button><button type="button" data-f="never">Never called</button></div>
        </div>
        <div id="due"></div>
      </div>
    </div>
    <div class="card" id="rcCard">
      <div class="ch"><span class="ct" id="rcT">Recent calls</span>
        <span class="chr"><span class="cs" id="rcSub"></span>
          <button class="mini" id="rcBack" type="button" style="display:none">\u2715 All recent</button></span></div>
      <div class="cb" id="rc"></div>
    </div>
  </div>

  <div class="foot">Week runs Monday to Sunday \u00B7 counts come from the CALL LOG sheet \u00B7
    "Follow-up due" = assigned party that nobody has called in ${C.STALE}+ days \u00B7
    call list covers the last ${C.CDAYS} days
    <br>${escapeHtml_(CODE_VER)}</div>

</div>

<script>
 var DATA = ${JSON.stringify(D)};
 var URL  = ${JSON.stringify(url)};
 var DLG  = ${DLG ? "true" : "false"};
 var TGT  = DLG ? ' target="_blank" rel="noopener"' : '';
 var cur  = DATA.admin ? "TEAM" : DATA.me;

 // Call list ka view: recent (din ke hisab se), ya ek din, ya ek hafta
 var VIEW = { mode: "recent", day: 0, week: -1, shown: DATA.recentN };
 var DUE  = { sort: "size", never: false, shown: 20 };
 var MON  = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
 var DOW  = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];

 function $(id) { return document.getElementById(id); }
 function dLabel(n) { var d = new Date(n * 86400000); return d.getUTCDate() + " " + MON[d.getUTCMonth()]; }
 function dName(n) { return DOW[(n + 3) % 7]; }

 // 132120 -> "1,32,120"  (Indian grouping)
 function fmtIn(n) {
   n = Math.round(n || 0);
   var s = String(Math.abs(n));
   if (s.length <= 3) return (n < 0 ? "-" : "") + s;
   var last3 = s.slice(-3), rest = s.slice(0, -3), out = "";
   while (rest.length > 2) { out = "," + rest.slice(-2) + out; rest = rest.slice(0, -2); }
   return (n < 0 ? "-" : "") + rest + out + "," + last3;
 }
 function esc(t) {
   return String(t == null ? "" : t).replace(/&/g, "&amp;").replace(/</g, "&lt;")
                                     .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
 }
 function get(n) { return n === "TEAM" ? DATA.team : DATA.persons[n]; }
 function pct(a, b) { return b ? Math.round(a * 100 / b) : 0; }

 function delta(a, b) {
   if (!b) return a ? '<span class="up">\u25B2 new</span>' : '<span class="mute">\u2014</span>';
   var d = Math.round((a - b) * 100 / b);
   if (d > 0) return '<span class="up">\u25B2 ' + d + '%</span>';
   if (d < 0) return '<span class="dn">\u25BC ' + Math.abs(d) + '%</span>';
   return '<span class="mute">same</span>';
 }

 function tile(c, label, num, extra, sub) {
   return '<div class="kpi" style="--c:' + c + '"><div class="kl">' + label + '</div>' +
          '<div class="kn">' + num + (extra ? ' <small>' + extra + '</small>' : '') + '</div>' +
          '<div class="ks">' + sub + '</div></div>';
 }

 function kpis(p) {
   var perDay = DATA.td ? (p.month / DATA.td) : 0;
   $("kpis").innerHTML =
     tile("#3b82f6", "Today", p.today, "", esc(DATA.todayLabel)) +
     tile("#22c55e", "This week", p.week, "", esc(DATA.weekLabel)) +
     tile("#0d2a50", "This month", p.month, delta(p.month, p.last),
          "\u2248 " + perDay.toFixed(1) + " per day \u00B7 vs last month") +
     tile("#7d8ea3", "Last month", p.last, "",
          esc(DATA.monthLabels[1] || "") + " \u00B7 " + p.total + " calls all time") +
     tile("#f0921f", "Parties covered",
          (p.assigned ? p.covered + '<small>/ ' + p.assigned + '</small>' : p.uniqM), "",
          p.assigned ? pct(p.covered, p.assigned) + "% of assigned parties called this month"
                     : "unique parties called this month") +
     tile("#16a34a", esc(DATA.win), p.win, pct(p.win, p.month) + "%",
          "of this month\u2019s calls \u00B7 " + p.winAll + " all time");
 }

 function bars(id, vals, labels) {
   var mx = 1, i;
   for (i = 0; i < vals.length; i++) if (vals[i] > mx) mx = vals[i];
   var h = '';
   for (i = vals.length - 1; i >= 0; i--) {           // purana bayen, naya daayen
     var v = vals[i];
     var hp = v ? Math.max(4, Math.round(v / mx * 70)) : 2;
     var wk  = (id === "wk");
     var sel = wk && VIEW.mode === "week" && VIEW.week === i;
     h += '<div class="bar' + (i === 0 ? ' now' : '') + (v ? '' : ' zero') + (wk ? ' clk' : '') +
          (sel ? ' sel' : '') + '" data-w="' + i + '" title="' + esc(labels[i]) + ': ' + v +
          (wk ? ' \u00B7 click to see calls' : '') + '">' +
          '<div class="bv">' + v + '</div>' +
          '<div class="bi" style="height:' + hp + '%"></div>' +
          '<div class="bl">' + esc(labels[i]) + '</div></div>';
   }
   $(id).innerHTML = h;
   if (id === "wk") {
     [].slice.call(document.querySelectorAll("#wk .bar")).forEach(function (b) {
       b.addEventListener("click", function () {
         var w = Number(b.getAttribute("data-w"));
         if (VIEW.mode === "week" && VIEW.week === w) { VIEW.mode = "recent"; }
         else { VIEW.mode = "week"; VIEW.week = w; }
         render(); goCalls();
       });
     });
   }
 }

 function calendar(p) {
   var names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], h = '', i, d;
   for (i = 0; i < 7; i++) h += '<div class="cd">' + names[i] + '</div>';
   for (i = 0; i < DATA.firstMo; i++) h += '<div class="dc blank"></div>';
   var mx = 1;
   for (d = 0; d < p.days.length; d++) if (p.days[d] > mx) mx = p.days[d];
   for (d = 1; d <= DATA.dim; d++) {
     var v = p.days[d - 1];
     var lvl = !v ? '' : v >= mx * 0.75 ? ' l4' : v >= mx * 0.5 ? ' l3' : v >= mx * 0.25 ? ' l2' : ' l1';
     var dow = (DATA.firstMo + d - 1) % 7;
     var dn  = DATA.firstDayNum + d - 1;
     var clk = d <= DATA.td;
     var sel = VIEW.mode === "day" && VIEW.day === dn;
     h += '<div class="dc' + lvl + (d === DATA.td ? ' today' : '') + (d > DATA.td ? ' fut' : '') +
          (dow === 6 ? ' sun' : '') + (clk ? ' clk' : '') + (sel ? ' sel' : '') +
          '" data-n="' + dn + '" title="' + d + ' ' + esc(DATA.monthLabel) + ': ' + v +
          (clk ? ' \u00B7 click to see calls' : '') + '">' +
          '<div class="dd">' + d + '</div><div class="dv">' + (v || '\u00B7') + '</div></div>';
   }
   $("cal").innerHTML = h;
   [].slice.call(document.querySelectorAll("#cal .dc.clk")).forEach(function (c) {
     c.addEventListener("click", function () {
       var n = Number(c.getAttribute("data-n"));
       if (VIEW.mode === "day" && VIEW.day === n) { VIEW.mode = "recent"; }
       else { VIEW.mode = "day"; VIEW.day = n; }
       render(); goCalls();
     });
   });
   $("calSub").textContent = p.best
     ? "Best day: " + p.best.d + " " + DATA.monthLabel.split(" ")[0] + " \u00B7 " + p.best.n + " calls"
     : "No calls yet this month";
 }

 function outcomes(p) {
   $("ocSub").textContent = p.month ? p.month + " calls" : "";
   if (!p.oc.length) { $("oc").innerHTML = '<div class="none">No outcomes recorded this month.</div>'; return; }
   var mx = p.oc[0].n, h = '';
   p.oc.forEach(function (x) {
     var win = x.o.toUpperCase() === DATA.winU;
     h += '<div class="orow"><div class="on_" title="' + esc(x.o) + '">' + esc(x.o) + '</div>' +
          '<div class="ot"><div class="ob' + (win ? ' win' : '') + '" style="width:' +
            Math.max(2, Math.round(x.n / mx * 100)) + '%"></div></div>' +
          '<div class="oc_">' + x.n + '<small>' + pct(x.n, p.month) + '%</small></div></div>';
   });
   $("oc").innerHTML = h;
 }

 function board() {
   if (!DATA.admin) return;
   var h = '';
   DATA.order.forEach(function (n, i) {
     var p  = DATA.persons[n];
     var rk = i === 0 ? ' g' : i === 1 ? ' s' : i === 2 ? ' b' : '';
     h += '<tr data-n="' + esc(n) + '"' + (cur === n ? ' class="me"' : '') + '>' +
          '<td><span class="rk' + rk + '">' + (i + 1) + '</span></td>' +
          '<td class="nm">' + esc(n) + '</td>' +
          '<td>' + p.today + '</td><td>' + p.week + '</td><td>' + p.month + '</td>' +
          '<td>' + p.last + ' <span class="tiny">' + delta(p.month, p.last) + '</span></td>' +
          '<td>' + p.uniqM + '</td>' +
          '<td>' + (p.assigned ? pct(p.covered, p.assigned) + '% <span class="tiny">' +
                    p.covered + '/' + p.assigned + '</span>' : '\u2014') + '</td>' +
          '<td>' + p.win + '</td><td>' + p.dueTotal + '</td></tr>';
   });
   $("lb").innerHTML = h;
   var t = DATA.team;
   $("lbf").innerHTML =
     '<tr><td></td><td>Team total</td><td>' + t.today + '</td><td>' + t.week + '</td><td>' + t.month + '</td>' +
     '<td>' + t.last + ' <span class="tiny">' + delta(t.month, t.last) + '</span></td><td>' + t.uniqM + '</td>' +
     '<td>' + (t.assigned ? pct(t.covered, t.assigned) + '%' : '\u2014') + '</td>' +
     '<td>' + t.win + '</td><td>' + t.dueTotal + '</td></tr>';
   [].slice.call(document.querySelectorAll("#lb tr")).forEach(function (tr) {
     tr.addEventListener("click", function () {
       cur = tr.getAttribute("data-n");
       render();
       window.scrollTo({ top: 0, behavior: "smooth" });
     });
   });
 }

 function due(p) {

   if (!p.assigned) {
     $("dueSub").textContent = "";
     $("dueCtl").style.display = "none";
     $("due").innerHTML = '<div class="none">No parties assigned in the Code sheet.</div>';
     return;
   }
   $("dueCtl").style.display = "";

   var items = p.due.slice();
   if (DUE.never) items = items.filter(function (x) { return x.g < 0; });

   if (DUE.sort === "gap") {
     // pehle jo kabhi nahi chhui gayi, phir sabse purani, phir badi
     items.sort(function (x, y) {
       if (x.g < 0 && y.g >= 0) return -1;
       if (y.g < 0 && x.g >= 0) return 1;
       return (y.g - x.g) || ((y.z || 0) - (x.z || 0));
     });
   }

   var never = 0;
   for (var i = 0; i < p.due.length; i++) if (p.due[i].g < 0) never++;

   $("dueSub").textContent = p.dueTotal + " of " + p.assigned + " due" +
     (never ? " \u00B7 " + never + " never called" : "") +
     (p.dueTotal > p.due.length ? " \u00B7 top " + p.due.length + " by size" : "");

   if (!p.due.length) {
     $("due").innerHTML = '<div class="none">\uD83D\uDC4D Every assigned party was contacted in the last ' +
                          DATA.stale + ' days.</div>';
     return;
   }
   if (!items.length) {
     $("due").innerHTML = '<div class="none">No never-called party in this list.</div>';
     return;
   }

   var L = DATA.qLabels || { ly: "LY", m1: "M1", m2: "M2", m3: "M3" };
   var num = function (v, cls) {
     return '<td class="' + cls + (v ? '' : ' z') + '">' + fmtIn(v) + ' KG</td>';
   };

   var h = '<div class="tw"><table class="due"><thead><tr>' +
           '<th>Party</th><th>Status</th><th class="c">Last call</th>' +
           '<th>' + esc(L.ly) + '</th><th>' + esc(L.m1) + '</th><th>' + esc(L.m2) + '</th>' +
           '<th>' + esc(L.m3) + '</th><th>Gap</th></tr></thead><tbody>';

   items.slice(0, DUE.shown).forEach(function (x) {
     var badge = x.g < 0 ? '<span class="badge b-never">never called</span>'
                         : '<span class="badge b-old">' + x.g + ' days ago</span>';
     var nm = (x.r && URL)
       ? '<a href="' + URL + '?row=' + x.r + '"' + TGT + '>' + esc(x.n) + '</a>'
       : esc(x.n);
     var st = x.s ? '<span class="st k-' + esc(x.k) + '">' + esc(x.s) + '</span>' : '';
     var q  = x.q || [0, 0, 0];
     h += '<tr><td class="pn" title="' + esc(x.n) + '">' + nm + '</td><td>' + st + '</td>' +
          '<td class="lc">' + badge + '</td>' +
          num(x.ly || 0, 'ly sep') + num(q[0], 'sep') + num(q[1], '') + num(q[2], '') +
          num(x.mg || 0, 'gp sep') + '</tr>';
   });

   h += '</tbody></table></div>';

   if (items.length > DUE.shown) {
     var left = items.length - DUE.shown;
     h += '<button class="more" id="dueMore" type="button">Show ' + Math.min(20, left) +
          ' more \u00B7 ' + left + ' left</button>';
   }

   $("due").innerHTML = h;
   var mb = $("dueMore");
   if (mb) mb.addEventListener("click", function () { DUE.shown += 20; due(get(cur)); });
 }

 function myCalls() {
   var out = [], i, c;
   for (i = 0; i < DATA.calls.length; i++) {
     c = DATA.calls[i];
     if (cur === "TEAM" || c.s === cur) out.push(c);
   }
   return out;                                   // sabse nayi pehle
 }

 function goCalls() {
   var el = $("rcCard");
   if (el && el.scrollIntoView) el.scrollIntoView({ behavior: "smooth", block: "center" });
 }

 function callsPanel() {

   var all = myCalls(), items, title, s;

   if (VIEW.mode === "day") {
     items = all.filter(function (c) { return c.n === VIEW.day; });
     title = dLabel(VIEW.day) + " \u00B7 " + dName(VIEW.day) +
             (VIEW.day === DATA.todayNum ? " \u00B7 today" : "");
   } else if (VIEW.mode === "week") {
     s = DATA.weekStart - 7 * VIEW.week;
     items = all.filter(function (c) { return c.n >= s && c.n <= s + 6; });
     title = "Week " + DATA.weekLabels[VIEW.week];
   } else {
     items = all;
     title = "Recent calls";
   }

   $("rcT").textContent = title;
   $("rcBack").style.display = (VIEW.mode === "recent") ? "none" : "";
   $("rcSub").textContent = items.length + " call" + (items.length === 1 ? "" : "s") +
     (VIEW.mode === "recent" ? " \u00B7 last " + DATA.callDays + " days" : "");

   if (!items.length) {
     $("rc").innerHTML = '<div class="none">' +
       (VIEW.mode === "recent" ? "No calls logged in the last " + DATA.callDays + " days."
                               : "No calls on this " + (VIEW.mode === "day" ? "day" : "week") + ".") +
       '</div>';
     return;
   }

   // upar outcome ka nichod
   var oc = {}, keys = [], h = '';
   items.forEach(function (c) { if (c.o) oc[c.o] = (oc[c.o] || 0) + 1; });
   keys = Object.keys(oc).sort(function (a, b) { return oc[b] - oc[a]; });
   if (keys.length) {
     h += '<div class="osum">';
     keys.forEach(function (k) {
       h += '<span class="pill' + (k.toUpperCase() === DATA.winU ? ' win' : '') +
            '" style="background:' + (DATA.colors[k] || '#eef2f7') + '">' + esc(k) +
            '<b>' + oc[k] + '</b></span>';
     });
     h += '</div>';
   }

   var shown = (VIEW.mode === "recent") ? items.slice(0, VIEW.shown) : items;
   var lastN = null;

   shown.forEach(function (c) {
     if (c.n !== lastN && VIEW.mode !== "day") {
       lastN = c.n;
       var cnt = 0;
       for (var i = 0; i < items.length; i++) if (items[i].n === c.n) cnt++;
       h += '<div class="dh' + (c.n === DATA.todayNum ? ' today' : '') + '"><span>' +
            esc(dLabel(c.n)) + ' \u00B7 ' + dName(c.n) +
            (c.n === DATA.todayNum ? ' \u00B7 today' : c.n === DATA.todayNum - 1 ? ' \u00B7 yesterday' : '') +
            '</span><span>' + cnt + ' call' + (cnt === 1 ? '' : 's') + '</span></div>';
     }
     var col = DATA.colors[c.o] || "#eef2f7";
     var win = c.o && c.o.toUpperCase() === DATA.winU;
     var nm  = (c.w && URL)
       ? '<a class="rp" href="' + URL + '?row=' + c.w + '"' + TGT + '>' + esc(c.p) + '</a>'
       : '<span class="rp">' + esc(c.p) + '</span>';
     h += '<div class="rc"><div class="r1">' + nm +
          (cur === "TEAM" && c.s ? '<span class="tiny">' + esc(c.s) + '</span>' : '') +
          (c.o ? '<span class="pill' + (win ? ' win' : '') + '" style="background:' + col + '">' +
                 esc(c.o) + '</span>' : '') +
          '</div>' + (c.r ? '<div class="rr">' + esc(c.r) + '</div>' : '') + '</div>';
   });

   if (VIEW.mode === "recent" && items.length > VIEW.shown) {
     var left = items.length - VIEW.shown;
     h += '<button class="more" id="moreBtn" type="button">Show ' +
          Math.min(DATA.recentN, left) + ' more \u00B7 ' + left + ' left</button>';
   }

   $("rc").innerHTML = h;

   var mb = $("moreBtn");
   if (mb) mb.addEventListener("click", function () { VIEW.shown += DATA.recentN; callsPanel(); });
 }

 function people() {
   // Admin ko poori team. Sales person ko sirf tab, jab uske paas ek se
   // zyada naam hain (jaise LOKESH + RAMESH) — warna chip ki zarurat nahi.
   if (!DATA.admin && DATA.order.length < 2) { $("people").style.display = "none"; return; }
   var h = DATA.admin
     ? '<button class="pc" data-n="TEAM" type="button">\uD83D\uDC65 Whole team <b>' +
       DATA.team.month + '</b></button>'
     : '';
   DATA.order.forEach(function (n) {
     h += '<button class="pc" data-n="' + esc(n) + '" type="button">' + esc(n) +
          ' <b>' + DATA.persons[n].month + '</b></button>';
   });
   $("people").innerHTML = h;
   [].slice.call(document.querySelectorAll(".pc")).forEach(function (c) {
     c.addEventListener("click", function () { cur = c.getAttribute("data-n"); render(); });
   });
 }

 function render() {
   var p = get(cur);
   if (!p) { cur = DATA.admin ? "TEAM" : DATA.me; p = get(cur); }
   $("ttl").textContent = cur === "TEAM" ? "Whole team" : cur;
   var rk = $("rank");
   if (DATA.admin) {
     rk.innerHTML = cur === "TEAM"
       ? DATA.of + ' sales co-ordinators'
       : 'Rank <b>#' + (DATA.order.indexOf(cur) + 1) + '</b> of ' + DATA.of + ' this month';
   } else if (cur === DATA.me) {
     rk.innerHTML = DATA.rank
       ? 'Your rank this month: <b>#' + DATA.rank + '</b> of ' + DATA.of +
         ' \u00B7 team total ' + DATA.teamMonth + ' calls'
       : '';
   } else {
     rk.innerHTML = 'Viewing <b>' + esc(cur) + '</b> \u00B7 team total ' +
                    DATA.teamMonth + ' calls this month';
   }
   // har hissa alag-alag — ek me gadbad ho to baaki phir bhi dikhein
   var parts = [
     function () { kpis(p); },
     function () { bars("wk", p.weeks, DATA.weekLabels); },
     function () { bars("mo", p.months, DATA.monthLabels); },
     function () { calendar(p); },
     function () { outcomes(p); },
     function () { board(); },
     function () { due(p); },
     function () { callsPanel(); }
   ];
   for (var i = 0; i < parts.length; i++) {
     try { parts[i](); } catch (e) { if (window.console) console.error("dashboard part " + i, e); }
   }
   [].slice.call(document.querySelectorAll(".pc")).forEach(function (c) {
     c.classList.toggle("on", c.getAttribute("data-n") === cur);
   });
 }

 $("rcBack").addEventListener("click", function () { VIEW.mode = "recent"; render(); });

 [].slice.call(document.querySelectorAll("#dueCtl button")).forEach(function (b) {
   b.addEventListener("click", function () {
     if (b.getAttribute("data-s")) DUE.sort = b.getAttribute("data-s");
     else DUE.never = (b.getAttribute("data-f") === "never");
     DUE.shown = 20;
     [].slice.call(b.parentNode.children).forEach(function (o) { o.classList.toggle("on", o === b); });
     due(get(cur));
   });
 });

 var rf = $("rfBtn");
 if (rf) rf.addEventListener("click", function () {
   this.textContent = "Loading\u2026";
   window.open(URL + "?view=dash&fresh=1", "_top");
 });

 people();
 render();
</script>
${rmBox}
</body></html>
  `);

  return HtmlService.createHtmlOutput(html)
    .setTitle(((CFG.WEB && CFG.WEB.TITLE) || "Party Insights") + " \u00B7 Calls")
    .addMetaTag("viewport", "width=device-width, initial-scale=1");
}


/* =========================================================
   🔔 AGLI CALL KA REMINDER
   ---------------------------------------------------------
   Call log karte waqt "Next call on" me tarikh daal do. Us tarikh se
   CFG.REMIND.AHEAD_DAYS din pehle se hi, page kholte hi, popup saamne
   aa jaata hai. Tarikh nikal gayi to wahi popup laal hokar "N din late"
   dikhata hai.

   Reminder kabhi haath se mitana nahi padta:
   har party ka reminder hamesha uski SABSE NAYI call row se padha jaata
   hai. Jaise hi dobara call log hoti hai, wahi row sabse nayi ban jaati
   hai — usme nayi tarikh daali to naya reminder, khaali chhodi to
   reminder khatam.
========================================================= */

function remindCfg_() {
  const R = CFG.REMIND || {};
  return {
    AHEAD: (R.AHEAD_DAYS === 0 || R.AHEAD_DAYS) ? R.AHEAD_DAYS : 2,
    MAX:   R.MAX || 40
  };
}


/**
 * Jis user ne page khola hai, uski kaunsi party ki call aaj ya aane
 * wale din due hai. Admin ko sabki, sales person ko sirf apni.
 */
function remindList_(user) {

  const L = CFG.CALL_LOG;
  if (!L.NEXT_COL) return [];

  try {

    const R  = remindCfg_();
    const tz = Session.getScriptTimeZone();

    const ts = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd");
    const today = dayNum_(+ts.slice(0, 4), +ts.slice(5, 7), +ts.slice(8, 10));

    const sh = logSheet_();
    if (!sh) return [];

    const last = sh.getLastRow();
    if (last < L.HEADER_ROW + 1) return [];

    const w = logReadWidth_(sh);
    if (w < L.NEXT_COL) return [];        // column abhi bana hi nahi hai

    const vals = sh.getRange(L.HEADER_ROW + 1, 1, last - L.HEADER_ROW, w).getValues();

    // Neeche se upar chalte hain, taki har party ki SABSE NAYI row hi mile
    const seen = {};
    const hits = [];

    for (let i = vals.length - 1; i >= 0; i--) {

      const r = vals[i];
      const party = str_(r[L.PARTY_COL - 1]);
      if (!party) continue;

      const key = nameKey_(party);
      if (seen[key]) continue;            // isse nayi row pehle hi mil chuki
      seen[key] = true;

      const nx = ymd_(r[L.NEXT_COL - 1], tz);
      if (!nx) continue;                  // aakhri call me koi tarikh nahi

      const dn = dayNum_(nx.y, nx.m, nx.d);
      if (dn - today > R.AHEAD) continue; // abhi door hai

      /* Dikhne wali tarikh seedha tukdon se banti hai. new Date(y,m,d) se
         gujaarne par timezone ek din aage-peeche khisak sakta hai. */
      const p2 = function (v) { return (v < 10 ? "0" : "") + v; };

      hits.push({
        key: key, n: party, d: dn, g: dn - today,
        t: p2(nx.d) + "/" + p2(nx.m) + "/" + nx.y,
        s: str_(r[L.SALESMAN_COL - 1]).toUpperCase(),
        rm: L.REMARK_COL ? str_(r[L.REMARK_COL - 1]).slice(0, 70) : ""
      });
    }

    if (!hits.length) return [];

    // ---- kiski party, ye Code sheet se ----

    const scope = (user && user.owner)
      ? null
      : ((user && user.scope && user.scope.length) ? user.scope
                                                   : [(user && user.name) || ""]);

    const map = salesMap_();

    const rowsOf = {};
    partyNamesRaw_(webSheet_()).forEach(function (x) {
      rowsOf[nameKey_(x.n)] = x.r;
    });

    const keep = hits.filter(function (x) {
      if (!scope) return true;
      const owner = map[x.key];
      return owner && scope.indexOf(owner) >= 0;
    });

    keep.forEach(function (x) { x.r = rowsOf[x.key] || 0; delete x.key; });

    // sabse purani (sabse zyada late) pehle
    keep.sort(function (a, b) { return a.d - b.d; });

    return keep.slice(0, R.MAX);

  } catch (e) { return []; }
}


/**
 * Popup ka poora hissa — CSS, HTML aur script, sab ek saath.
 * Priority list aur Call Dashboard dono isi ko body ke aakhir me chipka
 * lete hain. Kuch due nahi hai to khaali string lautati hai.
 */
function remindBox_(list, url, tgt) {

  if (!list || !list.length) return "";

  let late = 0, now = 0;
  list.forEach(function (x) { if (x.g < 0) late++; else if (x.g === 0) now++; });

  const title = late
    ? late + " party ki call pending hai"
    : now
      ? "Aaj " + now + " party ko call karna hai"
      : list.length + " party ki call aa rahi hai";

  const sub = late
    ? "Tarikh nikal chuki hai — pehle inhe nipta lo. Naam par click karo, page khul jayega."
    : "Jo tarikh aapne pichhli call me tay ki thi, wo aa gayi hai. Naam par click karo.";

  const rows = list.map(function (x) {

    const when = x.g < 0   ? Math.abs(x.g) + " din late"
               : x.g === 0 ? "AAJ"
               : x.g === 1 ? "kal"
               : x.g + " din me";

    const nm = (x.r && url)
      ? '<a href="' + url + '?row=' + x.r + '"' + tgt + '>' + escapeHtml_(x.n) + '</a>'
      : escapeHtml_(x.n);

    return '<div class="rm-row' + (x.g < 0 ? ' late' : x.g === 0 ? ' now' : '') + '">' +
             '<div class="rm-nm">' + nm +
               '<em>' + escapeHtml_(x.t) + (x.s ? '  ·  ' + escapeHtml_(x.s) : '') +
               (x.rm ? '  ·  ' + escapeHtml_(x.rm) : '') + '</em>' +
             '</div>' +
             '<span class="rm-when">' + when + '</span>' +
           '</div>';
  }).join("");

  const stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");

  return `
<style>
 .rm-veil{position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center;
  padding:18px;background:rgba(10,25,45,.58);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px)}
 .rm-veil.on{display:flex}
 .rm-box{width:100%;max-width:540px;max-height:84vh;display:flex;flex-direction:column;
  border-radius:18px;overflow:hidden;background:#fff;
  font-family:"Inter","Segoe UI",Roboto,Arial,sans-serif;
  box-shadow:0 34px 76px -22px rgba(0,0,0,.72);animation:rmUp .22s ease both}
 @keyframes rmUp{from{opacity:0;transform:translateY(16px) scale(.97)}to{opacity:1;transform:none}}
 .rm-head{padding:17px 19px;color:#fff;background:linear-gradient(140deg,#f3a93b,#d2600a)}
 .rm-head.red{background:linear-gradient(140deg,#ee4b45,#a01212)}
 .rm-cap{font-size:9.5px;font-weight:800;letter-spacing:1.5px;text-transform:uppercase;opacity:.88}
 .rm-ttl{margin-top:5px;font-size:19px;font-weight:800;letter-spacing:-.4px;line-height:1.2}
 .rm-sub{margin-top:6px;font-size:11.5px;line-height:1.55;opacity:.93}
 .rm-list{flex:1;overflow:auto;padding:4px 19px 8px}
 .rm-row{display:flex;align-items:center;gap:11px;padding:11px 0;border-bottom:1px solid #f1f5fa}
 .rm-row:last-child{border-bottom:none}
 .rm-nm{flex:1;min-width:0;font-size:12.5px;font-weight:800;color:#0d2a50;line-height:1.3}
 .rm-nm a{color:#1155cc;text-decoration:none}
 .rm-nm a:hover{text-decoration:underline}
 .rm-nm em{display:block;margin-top:4px;font-size:10px;font-weight:600;color:#7f95ae;font-style:normal}
 .rm-when{flex-shrink:0;font-size:10px;font-weight:800;padding:5px 11px;border-radius:999px;
  background:#eef2f7;color:#5b6f86;white-space:nowrap;letter-spacing:.3px}
 .rm-row.now .rm-when{background:#fde1b8;color:#7a4600}
 .rm-row.late .rm-when{background:#f9c9c5;color:#7d0f08}
 .rm-foot{display:flex;gap:9px;padding:13px 19px 16px;background:#f7fafe;
  border-top:1px solid rgba(31,55,80,.10)}
 .rm-btn{flex:1;padding:11px;border-radius:11px;cursor:pointer;font-family:inherit;
  font-size:11.5px;font-weight:800;border:1px solid rgba(31,55,80,.17);background:#fff;color:#3f6285}
 .rm-btn:hover{background:#eef4fc}
 .rm-btn.main{border-color:transparent;color:#fff;
  background:linear-gradient(150deg,#5090f8,#2350c6);box-shadow:0 10px 20px -9px rgba(35,80,198,.9)}
 .rm-btn.main:hover{filter:brightness(1.07)}
 .rm-bell{position:fixed;right:18px;bottom:18px;z-index:55;display:none;align-items:center;gap:8px;
  padding:12px 17px;border-radius:999px;cursor:pointer;border:none;color:#fff;
  font-family:"Inter","Segoe UI",Roboto,Arial,sans-serif;font-size:12px;font-weight:800;
  background:linear-gradient(150deg,#f3a93b,#d2600a);box-shadow:0 16px 30px -10px rgba(210,96,10,.95)}
 .rm-bell.red{background:linear-gradient(150deg,#ee4b45,#a01212);
  box-shadow:0 16px 30px -10px rgba(160,18,18,.95)}
 .rm-bell.on{display:flex}
 .rm-bell:hover{filter:brightness(1.08)}
</style>

<div class="rm-veil" id="rmVeil">
  <div class="rm-box">
    <div class="rm-head${late ? ' red' : ''}">
      <div class="rm-cap">🔔 Call reminder</div>
      <div class="rm-ttl">${escapeHtml_(title)}</div>
      <div class="rm-sub">${escapeHtml_(sub)}</div>
    </div>
    <div class="rm-list">${rows}</div>
    <div class="rm-foot">
      <button class="rm-btn" id="rmSnooze" type="button">Aaj ke liye band</button>
      <button class="rm-btn main" id="rmOk" type="button">Theek hai</button>
    </div>
  </div>
</div>

<button class="rm-bell${late ? ' red' : ''}" id="rmBell" type="button"
        title="Jin party ki call due hai">🔔 ${list.length} due</button>

<script>
(function () {
  var veil = document.getElementById("rmVeil");
  var bell = document.getElementById("rmBell");
  if (!veil || !bell) return;

  var key = "PPA_RM_${stamp}";          // har din ki apni key
  var hide = false;
  try { hide = localStorage.getItem(key) === "1"; } catch (e) {}

  function shut(forToday) {
    veil.classList.remove("on");
    bell.classList.add("on");
    if (forToday) { try { localStorage.setItem(key, "1"); } catch (e) {} }
  }

  document.getElementById("rmOk").addEventListener("click", function () { shut(false); });
  document.getElementById("rmSnooze").addEventListener("click", function () { shut(true); });
  bell.addEventListener("click", function () { veil.classList.add("on"); });

  veil.addEventListener("click", function (e) { if (e.target === veil) shut(false); });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && veil.classList.contains("on")) shut(false);
  });

  if (hide) bell.classList.add("on"); else veil.classList.add("on");
})();
</script>
`;
}