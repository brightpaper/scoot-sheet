import { promises as fs } from 'node:fs';
import path from 'node:path';
import { FACTORY } from './config.js';
import { batchGet, batchUpdate, getTabs, rangeOf } from './google.js';
import { cached, dropCached } from './sheetCache.js';
import type { Enquiry } from './indent.js';

/**
 * FACTORY ENQUIRY TO ORDER FMS. Read straight from the sheet; the app writes only the YES / NO
 * step, through the Factory's own Inbox (answerFactoryStep2). New Factory enquiries are not made
 * here: their EQ number comes from the Factory script's own counter. Its FMS tab (header row 6) holds the enquiry
 * (Type Cutting / Godown, Party, Size, Quality, QTY, Sales Person) and STEP2 "Order Received
 * or Not": Order Status YES / NO and the final QTY. It has no Doer column per enquiry, so the
 * Doer is the one "Doer Emails" names for that step.
 *
 * Locally (DEV_DATA_DIR): devdata/factory-fms.json (FMS rows from row 6) and
 * factory-doers.json (Doer Emails); missing files mean no factory enquiries.
 */

const str = (v: unknown) => String(v ?? '').trim();
const devDir = () => (!process.env.VERCEL && process.env.DEV_DATA_DIR) || '';
const readJson = (f: string) => fs.readFile(path.join(devDir(), f), 'utf8').then((x) => JSON.parse(x) as unknown[][]).catch(() => [] as unknown[][]);

/** The Doer Name of the YES / NO step in "Doer Emails". */
export function stepDoer(rows: unknown[][]): string {
  if (!rows.length) return '';
  const h = rows[0].map((x) => str(x).toLowerCase());
  const step = h.indexOf('step name');
  const name = h.indexOf('doer name');
  if (step < 0 || name < 0) return '';
  return str(rows.slice(1).find((r) => str(r[step]).toLowerCase() === FACTORY.yesNoStep)?.[name]);
}

/** FMS rows (first = header row 6) -> enquiries. Columns are found by header name. */
export function factoryEnquiries(rows: unknown[][], doer: string): Enquiry[] {
  if (!rows.length) return [];
  const h = rows[0].map((x) => str(x).toLowerCase());
  const find = (name: string, from = 0) => h.findIndex((x, i) => i >= from && x === name);
  const status = find('order status');
  if (status < 0) throw new Error('Factory FMS: no "Order Status" column in row 6.');
  const c = {
    date: find('timestamp'), eq: find('enquiry no.'), type: find('type'), party: find('party name'),
    mode: find('mode of communication'), size: find('size / gsm'), quality: find('quality'), qty: find('qty (kg)'),
    salesPerson: find('sales person name'), location: find('location'),
    remark: find('remark', status), finalQty: find('qty', status), agreement: find('agreement no', status),
  };
  const at = (r: unknown[], i: number) => (i >= 0 ? str(r[i]) : '');
  const out: Enquiry[] = [];
  for (const r of rows.slice(1)) {
    const eq = at(r, c.eq);
    if (!eq || !at(r, c.date)) continue;
    const type = at(r, c.type);
    const st = at(r, status).toUpperCase();
    out.push({
      eq, date: at(r, c.date), firm: 'FACTORY', party: at(r, c.party),
      required: [type, at(r, c.quality), at(r, c.size)].filter(Boolean).join(' · '),
      salesPerson: at(r, c.salesPerson), mode: at(r, c.mode), location: at(r, c.location),
      status: st, remark: at(r, c.remark), supplier: `Factory${type ? ` · ${type}` : ''}`,
      // YES: the quantity confirmed in STEP2; otherwise the enquired one
      qty: (st === 'YES' && at(r, c.finalQty)) || at(r, c.qty), po: at(r, c.agreement), doer, source: 'factory',
    });
  }
  return out;
}

export function readFactoryEnquiries(fresh = false): Promise<Enquiry[]> {
  return cached('factory', readNow, fresh || !!devDir());
}

async function readNow(): Promise<Enquiry[]> {
  if (devDir()) return factoryEnquiries(await readJson('factory-fms.json'), stepDoer(await readJson('factory-doers.json')));
  const [fms, doers] = await batchGet(FACTORY.spreadsheetId, [
    rangeOf(FACTORY.fmsTab, `A${FACTORY.fmsHeaderRow}:AH`), rangeOf(FACTORY.doerTab, 'A1:C'),
  ]);
  return factoryEnquiries(fms, stepDoer(doers));
}

/* ---------- new enquiry: through the Factory script's own submitForm ---------- */

export interface FactoryEnquiry { type: string; party: string; mode: string; sizeGsm: string; quality: string; qty: number; salesPerson: string; location: string }

/**
 * New Factory enquiry; returns its EQ number (the Factory's own series, not Surat Indent's).
 * Posted to apps-script/factory/AppApi.gs, which runs the form's submitForm: same counter, same lock,
 * same Inbox. Nothing is written by the robot account.
 */
export async function addFactoryEnquiry(e: FactoryEnquiry): Promise<string> {
  if (devDir()) {
    const rows = await readJson('factory-fms.json');
    const h = rows[0].map((x) => str(x).toLowerCase());
    const top = Math.max(0, ...rows.slice(1).map((r) => Number(str(r[h.indexOf('enquiry no.')]).replace(/\D/g, '')) || 0));
    const eq = `EQ-${top + 1}`; // dev only: the real number comes from the Factory counter
    const d = new Date(Date.now() + 5.5 * 3600_000).toISOString();
    const row: string[] = Array(rows[0].length).fill('');
    const put = (name: string, v: string) => { const i = h.indexOf(name); if (i >= 0) row[i] = v; };
    put('timestamp', `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)} ${d.slice(11, 19)}`);
    put('enquiry no.', eq); put('type', e.type); put('party name', e.party); put('mode of communication', e.mode);
    put('size / gsm', e.sizeGsm); put('quality', e.quality); put('qty (kg)', String(e.qty)); put('sales person name', e.salesPerson); put('location', e.location);
    rows.push(row);
    await fs.writeFile(path.join(devDir(), 'factory-fms.json'), JSON.stringify(rows, null, 1));
    return eq;
  }
  if (!FACTORY.appUrl || !FACTORY.appToken) throw new Error('The Factory form is not linked to the app yet (FACTORY_APP_URL / FACTORY_APP_TOKEN).');
  // Apps Script answers a POST with a redirect to the result; fetch follows it
  const res = await fetch(FACTORY.appUrl, {
    method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow',
    body: JSON.stringify({ token: FACTORY.appToken, action: 'enquiry', data: e }),
  });
  const text = await res.text();
  let r: { ok?: boolean; eq?: string; error?: string };
  try { r = JSON.parse(text); } catch { throw new Error(`The Factory form did not answer (HTTP ${res.status}). Is its app deployment "Anyone"?`); }
  if (!r.ok || !r.eq) throw new Error(`Factory form: ${r.error || 'no EQ number came back'}`);
  dropCached('factory');
  return r.eq;
}

/* ---------- YES / NO: one row in the Factory Inbox, like its step form ---------- */

export interface FactoryAnswer { status: 'YES' | 'NO'; quality: string; size: string; gsm: number | ''; qty: number | ''; reason: string }

/** The JSON the Factory step form puts in the Inbox: Data tab header -> value (form.gs inboxWrite_). */
export function step2Pack(a: FactoryAnswer, email: string): Record<string, string | number> {
  const pack: Record<string, string | number> = { 'Order Status': a.status };
  if (a.status === 'YES') {
    pack.Quality = a.quality;
    pack.Size = a.size;
    pack.GSM = a.gsm;
    if (a.qty !== '') pack['Order QTY'] = a.qty;
  } else if (a.reason) pack.ORemark = a.reason;
  if (email) pack['Email address'] = email;
  return pack;
}

/**
 * STEP2 "Order Received or Not" of a Factory enquiry: appended to the Factory Inbox; the Factory
 * script's trigger moves it to the Data tab within a minute. Refused when the Inbox already holds
 * an answer for this EQ that has not been moved yet.
 */
export async function answerFactoryStep2(eq: string, a: FactoryAnswer, email: string): Promise<void> {
  if (devDir()) {
    const rows = await readJson('factory-fms.json');
    const h = rows[0].map((x) => str(x).toLowerCase());
    const st = h.indexOf('order status');
    const r = rows.find((x, i) => i > 0 && str(x[h.indexOf('enquiry no.')]).toUpperCase() === eq.toUpperCase());
    if (!r) throw new Error(`${eq} not found.`);
    const after = (name: string) => h.findIndex((x, i) => i > st && x === name);
    r[st] = a.status;
    if (a.status === 'YES') { r[after('qty')] = String(a.qty); r[after('quality')] = a.quality; r[after('size')] = a.size; r[after('gsm')] = String(a.gsm); }
    else r[after('remark')] = a.reason;
    await fs.writeFile(path.join(devDir(), 'factory-fms.json'), JSON.stringify(rows, null, 1));
    return;
  }
  if (!FACTORY.inboxId) throw new Error('The Factory Inbox is not linked yet (FACTORY_INBOX_ID).');
  const tab = (await getTabs(FACTORY.inboxId)).find((t) => t.title === FACTORY.inboxTab);
  if (!tab) throw new Error(`Factory Inbox: no "${FACTORY.inboxTab}" tab.`);
  const [waiting] = await batchGet(FACTORY.inboxId, [rangeOf(tab.title, 'B:C')]);
  if (waiting.slice(1).some((r) => str(r[0]).toUpperCase() === eq.toUpperCase() && str(r[1]).toUpperCase() === 'STEP2')) {
    throw new Error(`${eq} already has an answer on its way to the Factory sheet.`);
  }
  const serialIST = (Date.now() + 5.5 * 3600_000) / 86400000 + 25569;
  await batchUpdate(FACTORY.inboxId, [{
    appendCells: {
      sheetId: tab.sheetId,
      fields: 'userEnteredValue,userEnteredFormat.numberFormat',
      rows: [{ values: [
        { userEnteredValue: { numberValue: serialIST }, userEnteredFormat: { numberFormat: { type: 'DATE_TIME', pattern: 'dd/MM/yyyy HH:mm:ss' } } },
        { userEnteredValue: { stringValue: eq } },
        { userEnteredValue: { stringValue: 'STEP2' } },
        { userEnteredValue: { stringValue: JSON.stringify(step2Pack(a, email)) } },
      ] }],
    },
  }]);
  dropCached('factory');
}
