import { GoogleAuth, IdentityPoolClient, type AuthClient } from 'google-auth-library';
import { getVercelOidcToken } from '@vercel/oidc';

/**
 * Google Sheets access through the service account ("robot account").
 * The sheets are shared ONLY with this account — never with salespeople.
 *
 * Credentials, first match wins:
 *   1. Keyless (Workload Identity Federation). Vercel proves who it is with its OIDC token,
 *      and Google lets it act as the service account. No key file exists anywhere.
 *        GCP_PROJECT_NUMBER, GCP_SERVICE_ACCOUNT_EMAIL, [GCP_WIF_POOL=vercel], [GCP_WIF_PROVIDER=vercel]
 *      Locally: `vercel env pull .env.local` provides VERCEL_OIDC_TOKEN.
 *   2. GOOGLE_SERVICE_ACCOUNT_JSON = key file contents (only if the org allows keys)
 *   3. ./service-account.json or GOOGLE_APPLICATION_CREDENTIALS
 */

const SCOPES = ['https://www.googleapis.com/auth/spreadsheets'];
let clientP: Promise<AuthClient> | null = null;

function makeClient(): Promise<AuthClient> {
  // trim: values pasted or piped into Vercel can carry a stray newline
  const env = (k: string) => (process.env[k] || '').trim();
  // Not secrets: the Scoot Sheet GCP project and its robot account. Env values win only if well-formed.
  const pn = env('GCP_PROJECT_NUMBER');
  const sa = env('GCP_SERVICE_ACCOUNT_EMAIL');
  const projectNumber = /^\d+$/.test(pn) ? pn : process.env.VERCEL ? '986068636284' : '';
  const saEmail = /^[\w.-]+@[\w.-]+\.iam\.gserviceaccount\.com$/.test(sa) ? sa : process.env.VERCEL ? 'scoot-sheet-api@scoot-sheet.iam.gserviceaccount.com' : '';
  if (projectNumber && saEmail) {
    const pool = env('GCP_WIF_POOL') || 'vercel';
    const provider = env('GCP_WIF_PROVIDER') || 'vercel';
    return Promise.resolve(
      new IdentityPoolClient({
        audience: `//iam.googleapis.com/projects/${projectNumber}/locations/global/workloadIdentityPools/${pool}/providers/${provider}`,
        subject_token_type: 'urn:ietf:params:oauth:token-type:jwt',
        token_url: 'https://sts.googleapis.com/v1/token',
        service_account_impersonation_url: `https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${saEmail}:generateAccessToken`,
        subject_token_supplier: { getSubjectToken: () => getVercelOidcToken() },
        scopes: SCOPES,
      }),
    );
  }
  const json = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  const auth = json
    ? new GoogleAuth({ credentials: JSON.parse(json), scopes: SCOPES })
    : new GoogleAuth({ keyFile: process.env.GOOGLE_APPLICATION_CREDENTIALS || 'service-account.json', scopes: SCOPES });
  return auth.getClient();
}

const getClient = () => (clientP ??= makeClient().catch((e) => { clientP = null; throw e; }));

const BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function gfetch<T>(url: string, init?: { method?: string; body?: unknown }, attempt = 0): Promise<T> {
  const client = await getClient();
  try {
    const r = await client.request<T>({ url, method: (init?.method as 'GET' | 'POST') || 'GET', data: init?.body });
    return r.data;
  } catch (e) {
    const err = e as { response?: { status?: number; data?: { error?: { message?: string } } }; message?: string };
    const status = err.response?.status;
    const msg = err.response?.data?.error?.message || err.message || 'Google Sheets error';
    // Google allows the robot account 60 reads a minute for everyone together: wait a little and try again
    if (status === 429) {
      if (attempt < 2) { await sleep(attempt ? 8000 : 3000); return gfetch<T>(url, init, attempt + 1); }
      throw new Error('Google Sheets is busy right now (too many reads in one minute). Wait a minute and press refresh.');
    }
    if (status === 403 || status === 404) {
      throw new Error(`The robot account cannot open this sheet. Share the sheet with the service account email as Editor. (${msg})`);
    }
    throw new Error(msg);
  }
}

export interface TabInfo { sheetId: number; title: string; rowCount: number; columnCount: number }

const metaCache = new Map<string, { at: number; tabs: TabInfo[] }>();
const metaReading = new Map<string, Promise<TabInfo[]>>(); // one read when several ask at once

export async function getTabs(spreadsheetId: string): Promise<TabInfo[]> {
  const hit = metaCache.get(spreadsheetId);
  if (hit && Date.now() - hit.at < 5 * 60_000) return hit.tabs;
  let p = metaReading.get(spreadsheetId);
  if (!p) {
    p = readTabs(spreadsheetId).finally(() => metaReading.delete(spreadsheetId));
    metaReading.set(spreadsheetId, p);
  }
  return p;
}

async function readTabs(spreadsheetId: string): Promise<TabInfo[]> {
  const data = await gfetch<{ sheets: { properties: { sheetId: number; title: string; gridProperties: { rowCount: number; columnCount: number } } }[] }>(
    `${BASE}/${spreadsheetId}?fields=sheets.properties(sheetId,title,gridProperties(rowCount,columnCount))`,
  );
  const tabs = data.sheets.map((s) => ({
    sheetId: s.properties.sheetId,
    title: s.properties.title,
    rowCount: s.properties.gridProperties.rowCount,
    columnCount: s.properties.gridProperties.columnCount,
  }));
  metaCache.set(spreadsheetId, { at: Date.now(), tabs });
  return tabs;
}

export async function tabByGid(spreadsheetId: string, gid: string, fresh = false): Promise<TabInfo> {
  if (fresh) metaCache.delete(spreadsheetId);
  const t = (await getTabs(spreadsheetId)).find((x) => String(x.sheetId) === String(gid));
  if (!t) throw new Error(`Tab with gid ${gid} not found in the sheet.`);
  return t;
}

const q = (title: string) => `'${title.replace(/'/g, "''")}'`;

/**
 * Read several tabs at once. Numbers come raw (no "₹" / "KG" text), dates as the
 * sheet shows them (e.g. 31/03/2026).
 */
export async function batchGet(spreadsheetId: string, ranges: string[]): Promise<unknown[][][]> {
  const params = new URLSearchParams({ valueRenderOption: 'UNFORMATTED_VALUE', dateTimeRenderOption: 'FORMATTED_STRING' });
  for (const r of ranges) params.append('ranges', r);
  const data = await gfetch<{ valueRanges: { values?: unknown[][] }[] }>(`${BASE}/${spreadsheetId}/values:batchGet?${params}`);
  return data.valueRanges.map((v) => v.values ?? []);
}

export const rangeOf = (title: string, cols = 'A:Z') => `${q(title)}!${cols}`;

export async function batchUpdate(spreadsheetId: string, requests: unknown[]) {
  return gfetch(`${BASE}/${spreadsheetId}:batchUpdate`, { method: 'POST', body: { requests } });
}
