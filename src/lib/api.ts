/**
 * Browser side of the app <-> Vercel API.
 * The browser never touches the Google Sheet. It signs the user in with Google
 * (an ID token, which only proves who they are) and the server decides what they may see.
 */

/* ---------- Types returned by /api ---------- */

export interface ApiUser { ok: boolean; email: string; name: string; scope: string[]; owner: boolean; who: string }

export interface ApiParty {
  code: string;
  name: string;
  owner: string;
  coordinator: string; // Marketing Executive (Company Master "Sales Exe")
  salesCor?: string; // Sales Co-ordinator (Company Master "Sales Cor"): makes the calls
  city: string;
  area: string;
  state: string;
  gst: string;
  mobile: string;
  lastOrder: string | null; // yyyy-mm-dd
  m: Record<string, [number, number]>; // monthKey -> [qty KG, amount]
  g: Record<string, number[]>; // grade -> month keys bought
  sm: Record<string, Record<string, number>>; // bill "Sales Man Name" -> monthKey -> qty
  doNotDeal?: boolean; // Status "Do Not Deal" (Company Master / Do Not Deal tab)
  markedDormant?: boolean; // Status "Dormant", set by hand
  markedActive?: boolean; // Status "Active" written in the sheet
  nonActive?: boolean; // Status "Non Active" (approved, switched off by the CRM)
}

export interface ApiCall {
  row: number;
  date: string | null; // yyyy-mm-dd
  party: string;
  code: string;
  coordinator: string;
  remark: string;
  outcome: string;
  contact: string;
  contactNo: string;
  next: string | null;
}

export interface ApiBill {
  date: string; bill: string; code: string; party: string; item: string;
  reel: number; gsm: number; qty: number; amt: number; salesman: string; grade: string; division: string;
}

export interface ApiData {
  user: ApiUser;
  company: { id: string; name: string };
  companies: { id: string; name: string }[];
  salesmen: string[];
  outcomes: string[];
  outcomeColors: Record<string, string>;
  historyMax: number;
  parties: ApiParty[];
  calls: ApiCall[];
  minMonth: number | null;
  maxMonth: number | null;
  duplicatesRemoved: number;
  loadedAt: string;
}

/* ---------- Google sign-in (ID token) ---------- */

export const GOOGLE_CLIENT_ID: string = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
const KEY = 'scoot_idt';

interface GisId {
  initialize: (cfg: { client_id: string; callback: (r: { credential: string }) => void; auto_select?: boolean; hd?: string; use_fedcm_for_prompt?: boolean }) => void;
  renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void;
  prompt: () => void;
  disableAutoSelect: () => void;
}
declare global {
  interface Window { google?: { accounts: { id: GisId } } }
}

let gisReady: Promise<void> | null = null;
export function loadGis(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  gisReady ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Could not load Google sign-in.'));
    document.head.appendChild(s);
  });
  return gisReady;
}

function tokenExp(t: string): number {
  try {
    const p = JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return (p.exp || 0) * 1000;
  } catch {
    return 0;
  }
}

export function getToken(): string | null {
  const t = sessionStorage.getItem(KEY);
  if (t && tokenExp(t) > Date.now() + 30_000) return t;
  if (t) sessionStorage.removeItem(KEY);
  return null;
}
export const setToken = (t: string) => sessionStorage.setItem(KEY, t);

/** Minutes until the saved token runs out (0 if none). */
export function tokenMinutesLeft(): number {
  const t = sessionStorage.getItem(KEY);
  return t ? Math.max(0, (tokenExp(t) - Date.now()) / 60_000) : 0;
}

/**
 * Google ID tokens last 1 hour. Ask Google for a fresh one without a click
 * (auto sign-in with the account already chosen). Resolves null if Google needs the user.
 */
let refreshing: Promise<string | null> | null = null;
export function refreshToken(): Promise<string | null> {
  if (!GOOGLE_CLIENT_ID) return Promise.resolve(null);
  refreshing ??= loadGis()
    .then(() => new Promise<string | null>((resolve) => {
      const id = window.google!.accounts.id;
      const timer = setTimeout(() => resolve(null), 12_000);
      id.initialize({
        client_id: GOOGLE_CLIENT_ID, auto_select: true, hd: 'brightpaper.co.in', use_fedcm_for_prompt: true,
        callback: (r) => { clearTimeout(timer); setToken(r.credential); resolve(r.credential); },
      });
      id.prompt();
    }))
    .catch(() => null)
    .finally(() => { refreshing = null; });
  return refreshing;
}

/** Tells the app to show the sign-in page (fresh token could not be got silently). */
const askSignIn = () => window.dispatchEvent(new Event('scoot:signin'));
export function signOut() {
  sessionStorage.removeItem(KEY);
  window.google?.accounts?.id?.disableAutoSelect();
}

/* ---------- Calls ---------- */

export class ApiError extends Error {
  status: number;
  constructor(status: number, msg: string) { super(msg); this.status = status; }
}

async function call<T>(path: string, init?: RequestInit, retried = false): Promise<T> {
  const hadToken = !!sessionStorage.getItem(KEY); // signed in this session (token may have run out)
  let t = getToken();
  if (!t && hadToken && GOOGLE_CLIENT_ID) t = await refreshToken(); // expired: get a new one first
  const res = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: `Bearer ${t}` } : {}), ...(init?.headers || {}) },
  });
  if (res.status === 401 && GOOGLE_CLIENT_ID && (t || hadToken)) {
    sessionStorage.removeItem(KEY);
    if (!retried && (await refreshToken())) return call<T>(path, init, true); // once, with the new token
    askSignIn();
  }
  let body: { ok?: boolean; msg?: string } & Record<string, unknown>;
  try {
    body = await res.json();
  } catch {
    throw new ApiError(res.status, `Server error (HTTP ${res.status}).`);
  }
  if (!res.ok || !body.ok) {
    if (res.status === 401) sessionStorage.removeItem(KEY);
    throw new ApiError(res.status, body.msg || `HTTP ${res.status}`);
  }
  return body as T;
}

export const fetchData = (company: string, fresh = false) =>
  call<ApiData>(`/api/data?company=${encodeURIComponent(company)}${fresh ? '&fresh=1' : ''}`);

export const fetchBills = (company: string, code: string) =>
  call<{ bills: ApiBill[] }>(`/api/bills?company=${encodeURIComponent(company)}&code=${encodeURIComponent(code)}`).then((r) => r.bills);

export interface CallPayload {
  company: string; code: string; outcome: string; remark: string;
  contact: string; contactNo: string; next: string; salesman?: string;
}
export const postCall = (p: CallPayload) =>
  call<{ call: ApiCall; msg: string }>('/api/call', { method: 'POST', body: JSON.stringify(p) });

// ---- Surat Indent FMS (enquiry -> order received or not) ----
export interface IndentEnquiry {
  eq: string; date: string; firm: string; party: string; required: string; salesPerson: string;
  mode: string; location: string; status: string; remark: string; supplier: string; qty: string; po: string;
  doer?: string; // Doer Name of the YES / NO step (Sales Co-ordinator)
  source?: 'indent' | 'factory'; // Surat Indent or the Factory Enquiry FMS (SJAE)
}
export interface IndentOptions {
  firm: string; firms: string[]; salesPeople: string[]; doers: string[]; modes: string[];
  locations: string[]; suppliers: string[]; salesPerson: string;
  /** SJAE only: the Factory step form's lists, for the YES / NO of Factory enquiries */
  factory?: {
    qualities: string[]; noReasons: string[]; types: { value: string; label: string }[];
    modes: string[]; salesPeople: string[]; locations: string[];
  };
}
export const fetchIndent = (company: string, code: string) =>
  call<{ enquiries: IndentEnquiry[]; options: IndentOptions }>(`/api/indent?company=${encodeURIComponent(company)}&code=${encodeURIComponent(code)}`);

export interface EnquiryPayload { firm: string; required: string; salesPerson: string; mode: string; location: string; doer: string }
export const postEnquiry = (company: string, code: string, e: EnquiryPayload) =>
  call<{ eq: string; msg: string }>('/api/indent', { method: 'POST', body: JSON.stringify({ action: 'enquiry', company, code, ...e }) })
    .then((r) => { clearSheetCache(); return r; });

export const postIndentStatus = (company: string, code: string, a: { eq: string; status: 'YES' | 'NO'; supplier: string; qty: string; remark: string }) =>
  call<{ msg: string }>('/api/indent', { method: 'POST', body: JSON.stringify({ action: 'status', company, code, ...a }) })
    .then((r) => { clearSheetCache(); return r; });
/** New Factory enquiry (SJAE) for the party being called: the Factory script gives the EQ number. */
export interface FactoryEnquiryPayload { type: string; mode: string; sizeGsm: string; quality: string; qty: string; salesPerson: string; location: string }
export const postFactoryEnquiry = (company: string, code: string, e: FactoryEnquiryPayload) =>
  call<{ eq: string; msg: string }>('/api/indent', { method: 'POST', body: JSON.stringify({ action: 'enquiry', target: 'factory', company, code, ...e }) })
    .then((r) => { clearSheetCache(); return r; });

/** Factory enquiry YES / NO (SJAE): goes to the Factory Inbox, the Factory sheet shows it within a minute or two. */
export interface FactoryAnswer { eq: string; status: 'YES' | 'NO'; quality: string; size: string; gsm: string; qty: string; reason: string }
export const postFactoryStatus = (company: string, code: string, a: FactoryAnswer) =>
  call<{ msg: string }>('/api/indent', { method: 'POST', body: JSON.stringify({ action: 'status', source: 'factory', company, code, ...a }) })
    .then((r) => { clearSheetCache(); return r; });
export type IndentRow = IndentEnquiry & { code: string; partyName: string };
/*
 * Enquiry / lead lists are kept in the page for 2 minutes, so switching views or pages does not
 * read the sheets again. Writing an enquiry or a YES / NO, or the refresh button, clears them and
 * the next read also skips the server's own 1-minute cache.
 */
const SHEET_TTL = 120_000;
const sheetCache = new Map<string, { at: number; p: Promise<unknown> }>();
let skipServerCache = false;
function cachedCall<T>(key: string, url: string): Promise<T> {
  const hit = sheetCache.get(key);
  if (hit && Date.now() - hit.at < SHEET_TTL) return hit.p as Promise<T>;
  const p = call<T>(skipServerCache ? `${url}&fresh=1` : url);
  skipServerCache = false;
  sheetCache.set(key, { at: Date.now(), p });
  p.catch(() => { if (sheetCache.get(key)?.p === p) sheetCache.delete(key); });
  return p;
}
export function clearSheetCache() { sheetCache.clear(); skipServerCache = true; }

/** Every enquiry of the user's parties: Surat Indent and Factory; warnings = a sheet that could not be read. */
export const fetchAllEnquiries = (company: string) =>
  cachedCall<{ enquiries: IndentRow[]; warnings?: string[] }>(`enq:${company}`, `/api/indent?company=${encodeURIComponent(company)}&all=1`)
    .then((r) => ({ enquiries: r.enquiries, warnings: r.warnings ?? [] }));

/** New-client lead of the NBD FMS (read only). code = Company Master party of the same name, when added. */
export interface LeadStep { name: string; planned: string; actual: string; doer: string; status: string; remark: string }
export interface Lead {
  eq: string; date: string; firm: string; company: string; location: string; reference: string; requirement: string;
  remarks: string; salesPerson: string; source: string; steps: LeadStep[]; status: string; orderRemark: string;
  supplier: string; qty: string; po: string; code: string; partyName: string;
}
export const fetchLeads = (company: string) =>
  cachedCall<{ leads: Lead[] }>(`nbd:${company}`, `/api/nbd?company=${encodeURIComponent(company)}`).then((r) => r.leads);

/** Party Status written to the sheet (Do Not Deal tab, else Company Master). Owners only. */
export type PartyStatusWord = 'Active' | 'Non Active' | 'Dormant' | 'Do Not Deal';
export const postPartyStatus = (company: string, code: string, status: PartyStatusWord) =>
  call<{ msg: string }>('/api/status', { method: 'POST', body: JSON.stringify({ company, code, status }) });
