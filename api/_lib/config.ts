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
      },
    },
    salesmen: ['VISHAL', 'SUNNY', 'SURESH', 'LOKESH', 'NARENDRA', 'HARSH'],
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
      },
    },
    salesmen: ['SURESH', 'LOKESH', 'RAMESH', 'NARENDRA', 'HARSH'],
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
    'Order mil gaya', // order received on the call: nothing to follow up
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
    'Order mil gaya': '#a8e0bd',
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
