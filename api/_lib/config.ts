/**
 * Server-side config. Mirrors CFG in each company's Code.gs.
 * Access lists (OWNERS / USERS) are copied from CFG.WEB of that company's script.
 * When someone is added/removed there, change it here too (or set ACCESS_JSON env, see README).
 */

export interface Access {
  OWNERS: string[];
  // string = one person's parties; array = team view, first name = that person's own identity
  USERS: Record<string, string | string[]>;
}

export interface CompanyServerConfig {
  id: string;
  name: string;
  spreadsheetId: string;
  gids: { lastYearSale: string; currentYearSale: string; callLog: string; partyMaster: string };
  access: Access;
  salesmen: string[]; // CFG.CALL_LOG.SALESMEN — dropdown for owners
  /** Same people on every party of this company, whatever the Company Master says (SJAE: Lokesh / Ramesh). */
  fixedPeople?: { exec: string; salesCor: string };
}

const OWNERS = [
  'arunasawa@brightpaper.co.in',
  'pc@brightpaper.co.in',
  'admin@brightpaper.co.in',
  'ea@brightpaper.co.in',
  'mis@brightpaper.co.in',
  'mis1@brightpaper.co.in',
];

/**
 * Company Master: the list of active parties for BOTH companies, with the Marketing
 * Executive ("Sales Exe"). A party shows in a company when it has a bill there; with no
 * bill anywhere it goes to SJAE if its name has "(SJAE)", else to Bright Paper.
 * The robot account needs Viewer access to this sheet.
 */
export const MASTER = {
  spreadsheetId: process.env.MASTER_SHEET_ID || '1GYKEySqTUHxSF2b31kLr4L0YNYBlOJsFXQagnFYXx4U',
  gid: process.env.MASTER_GID || '1845261624',
  /** "Do Not Deal" tab: parties we no longer deal with; its "Firm" says which company (BRIGHT PAPER / SJAE / both). */
  doNotDealGid: process.env.DND_GID || '764343408',
};

export const COMPANIES: CompanyServerConfig[] = [
  {
    id: 'bp',
    name: 'Bright Paper',
    spreadsheetId: process.env.BP_SHEET_ID || '1qHccZTrgJBvBW86v0CWgXXrpJVj1P4w8vvCofS95U0U',
    gids: { lastYearSale: '0', currentYearSale: '831607698', callLog: '258504973', partyMaster: '1642642206' },
    access: {
      OWNERS,
      // from BP Code.gs CFG.WEB.USERS
      USERS: {
        'marketinghead1@brightpaper.co.in': 'SURESH',
        'marketinghead2@brightpaper.co.in': 'LOKESH',
        'marketing3@brightpaper.co.in': 'NARENDRA',
        'salesvapi@brightpaper.co.in': 'HARSH',
        // Sales Co-ordinators: names as the Company Master "Sales Cor" column writes them
        'salesco03@brightpaper.co.in': 'SALESCO01',
        'salesco04@brightpaper.co.in': 'SALESCO02',
        'salesco05@brightpaper.co.in': 'DEV',
      },
    },
    // owners' "who made this call" list: Sales Co-ordinators first, then Marketing Executives
    salesmen: ['SALESCO01', 'SALESCO02', 'DEV', 'SURESH', 'LOKESH', 'NARENDRA', 'HARSH'],
  },
  {
    id: 'sjae',
    name: 'SJAE',
    spreadsheetId: process.env.SJAE_SHEET_ID || '13un8IeQrGG-INrJOil93afeRT0ZfiyBEK17Uxt3uB0c',
    gids: { lastYearSale: '0', currentYearSale: '831607698', callLog: '258504973', partyMaster: '1642642206' },
    access: {
      OWNERS,
      // from SJAE Code.gs CFG.WEB.USERS
      USERS: {
        'marketinghead1@brightpaper.co.in': 'SURESH',
        'marketinghead2@brightpaper.co.in': ['LOKESH', 'RAMESH'],
        'salesco1@brightpaper.co.in': ['RAMESH', 'LOKESH'],
        'marketing3@brightpaper.co.in': 'NARENDRA',
        'salesvapi@brightpaper.co.in': 'HARSH',
        // Sales Co-ordinators: names as the Company Master "Sales Cor" column writes them
        'salesco03@brightpaper.co.in': 'SALESCO01',
        'salesco04@brightpaper.co.in': 'SALESCO02',
        'salesco05@brightpaper.co.in': 'DEV',
      },
    },
    salesmen: ['SALESCO01', 'SALESCO02', 'DEV', 'SURESH', 'LOKESH', 'RAMESH', 'NARENDRA', 'HARSH'],
    // owner's rule: in SJAE the Marketing Executive is always Lokesh and the Sales Co-ordinator always Ramesh
    fixedPeople: { exec: 'LOKESH', salesCor: 'RAMESH' },
  },
];

/** Optional override: ACCESS_JSON = {"bp": {"OWNERS": [...], "USERS": {...}}, "sjae": {...}} */
try {
  if (process.env.ACCESS_JSON) {
    const o = JSON.parse(process.env.ACCESS_JSON) as Record<string, Access>;
    for (const c of COMPANIES) if (o[c.id]) c.access = o[c.id];
  }
} catch {
  console.error('ACCESS_JSON is not valid JSON - using built-in access lists');
}

export const ALLOWED_DOMAIN = process.env.ALLOWED_DOMAIN || 'brightpaper.co.in';
export const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || '';

// CFG.CALL_LOG (same in both scripts)
export const CALL_LOG = {
  CONTACT_NO_LEN: 10,
  HISTORY_MAX: 8,
  OUTCOMES: [
    'Order milega', // order promised: the date box asks when it is expected
    'Rate zyada hai',
    'Quality / GSM issue',
    'Credit / outstanding',
    'Competitor se le rahe',
    'Abhi requirement nahi',
    'Baad me call karna',
    'Phone nahi utha',
    'Party band / shifted',
  ],
  OUTCOME_COLORS: {
    'Order mil gaya': '#a8e0bd', // no longer offered (an order goes through "Order milega" → Surat Indent YES); kept for old rows
    'Order milega': '#d6f2e0',
    'Rate zyada hai': '#fdeacf',
    'Quality / GSM issue': '#fdeacf',
    'Credit / outstanding': '#fdeacf',
    'Competitor se le rahe': '#fbd5d1',
    'Abhi requirement nahi': '#eef2f7',
    'Baad me call karna': '#e4edfb',
    'Phone nahi utha': '#eef2f7',
    'Party band / shifted': '#fbd5d1',
  } as Record<string, string>,
  // Fallback column positions (1-based) if a header cannot be found by name
  COLS: { date: 1, party: 2, code: 3, salesman: 4, remark: 5, outcome: 6, contact: 7, contactNo: 8, next: 9 },
};

export function companyById(id: string | undefined): CompanyServerConfig | undefined {
  return COMPANIES.find((c) => c.id === id);
}

/**
 * Surat Indent FMS (enquiry -> order received or not). Read and written by the robot account,
 * which needs Editor access on this sheet. Lists below are copied from the sheet's own web forms
 * (apps-script/surat-indent/index.html and indentform.html) so the same words land in the sheet.
 */
/** FACTORY ENQUIRY TO ORDER FMS: read only (Team Dashboard, Enquiries). Robot account needs Viewer. */
export const FACTORY = {
  spreadsheetId: process.env.FACTORY_SHEET_ID || '1EZrS5HzDXfp_560WACPhwaHe-QNmellVfC_PtAJ4rb4',
  fmsTab: 'FMS', // header row 6: Timestamp | Enquiry No. | Type | Party Name | ... | Order Status | Remark | QTY | ... | Agreement No
  fmsHeaderRow: 6,
  doerTab: 'Doer Emails', // Step Name | Doer Email | Doer Name
  yesNoStep: 'order received or not',
  // YES / NO is written the way the Factory's own step form writes it: one row in the light Inbox
  // spreadsheet (its script's INBOX_ID, tab "Inbox"); the script's trigger moves it to Data every minute.
  // The robot account needs Editor on the Inbox spreadsheet only (not on the Factory sheet).
  inboxId: process.env.FACTORY_INBOX_ID || '1r2BJ59DtJjGGiJVPCqRvT8D3_YfXegoSKvB7VhCeyKs', // "GODOWN INBOX — step form"
  // SJAE "Order milega" from Log call: posted to the Factory script's own submitForm through its
  // AppApi.gs doPost (a separate web app deployment, Execute as Me / Anyone), so the EQ number comes
  // from the Factory counter. The token is APP_TOKEN of its Script Properties; never in code.
  appUrl: process.env.FACTORY_APP_URL ||
    'https://script.google.com/macros/s/AKfycbw9DsGnnlT51Y5Ixvj-2gKcLFA-cfHC--lQXzm2Ek8lMbPbnt_RD1SAuE_ysY-Rr7fC/exec',
  appToken: process.env.FACTORY_APP_TOKEN || '',
  // the Factory enquiry form's lists (apps-script/factory/index.html)
  types: [{ value: 'Cutting', label: 'CO - Cutting' }, { value: 'Godown', label: 'SO - Godown' }],
  modes: ['Outbound Call', 'Inbound Call', 'Outbound Message', 'Inbound Message'],
  salesPeople: ['Ramesh', 'Suresh', 'Lokesh', 'Narendra'],
  locations: ['SURAT', 'VAPI'],
  inboxTab: 'Inbox', // KAB | UNIQUE KEY | STEP | DATA (JSON keyed by the Data tab headers)
  // the step form's lists (apps-script/factory/form.gs INDENT_QUALITY / INDENT_NO_REASONS)
  qualities: ['COMMERCIAL', 'CRAFT', 'HIGH BRIGHT', 'SUN PRIME', 'AURA BRILLIENT', 'AURA FOLD PLUS', 'AURA GRAFIK',
    'SJAE-1', 'SJAE-2', 'SJAE-4', 'SJAE-5', 'AURA PREMIUM'],
  noReasons: ['Size mismatch', 'Party not response', 'Material not available'],
};

/** SURAT New Client Enquiry To Order FMS (NBD leads): read only. Robot account needs Viewer. */
export const NBD = {
  spreadsheetId: process.env.NBD_SHEET_ID || '1rEcAJn874-9SHeT8HwpTIV_w-32YkF6XKHEr8x32eI8',
  fmsTab: 'FMS', // header row 6; five steps, each starting at a "Planned" column
  fmsHeaderRow: 6,
  steps: ['Introduction mail', 'Client visit', 'Sample courier', 'Price list', 'Order follow up'],
};

export const INDENT = {
  spreadsheetId: process.env.INDENT_SHEET_ID || '1C2biBh0XLkH3o0PnYUWwgXT7cMBO1433-cLa0RL587A',
  enquiryTab: 'Enquiry Sheet', // A Timestamp | B EQ no (ARRAYFORMULA, never written) | C..I form fields
  fmsTab: 'FMS', // header row 6; STEP3 = "Order Received or Not"
  fmsHeaderRow: 6,
  dataTab: 'Data', // A key | B step | C time | D RRemark | E Status | F ORemark | G Supplier | H QTY | I Edit link (their trigger)
  firmOf: { bp: 'BRIGHT PAPER', sjae: 'SHRI JAY AMBE ENTERPRISES' } as Record<string, string>,
  firms: ['BRIGHT PAPER', 'SHRI JAY AMBE ENTERPRISES', 'SHRI JAY AMBE GODOWN'],
  salesPeople: ['Suresh', 'Lokesh', 'Narendra', 'Harsh'],
  doers: ['SALESCO01', 'SALESCO02', 'Dev'], // Surat Indent Doer Name (Sunny -> SALESCO01, Vishal -> SALESCO02)
  modes: ['Through Message', 'Through Call', 'Through Visit', 'Sample courier'],
  locations: ['SURAT', 'VAPI', 'VADODARA', 'AHMEDABAD'],
  suppliers: [
    "DAMAN GANGA BOARD MILLS PRIVATE LIMITED",
    "PANARA CRAFT LLP",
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
    "GLOBAL PAPER INDUSTRIES PVT LTD.",
    "GARNETT PAPER",
    "GLOBAL COAL RESOURCES",
    "GLOBAL TRADELINK",
    "GANESH INFRAWORLD LIIMITED",
    "GANPATI ENERGY PVT LTD",
    "HIMALAYA PAPTECH PRIVATE LIMITED",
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
    "SADGURUKRUPA PAPER INDUSTRIES LLP",
    "STAR PAPER MILLS LIMITED",
    "SHREE GAJANAN PAPER & BOARDS PVT.LTD.UNIT II",
    "SAI TRANSPORT",
    "SAGAR TECHNOLOGIES",
    "SHREE VARUDI PAPERMILL LLP",
    "SARDAR SOLUTIONS PVT LTD",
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
    "SILVER TOAN PAPER MILL",
    "SUBHASHISH PAPER PRODUCTS PVT LTD",
    "SRI SHYAM PACKAGING INDUSTRIES",
    "TARANJOT ENERGY SOLUTIONS PRIVATE LIMITED",
    "TIRUPATI PAPERS",
    "TAMIL NADU NEWSPRINT AND PAPERS LIMITED- UNIT1",
    "VENKY GLOBAL FZ-LLC",
    "YAJUR COMTRADE PRIVATE LIMITED",
  ],
};
