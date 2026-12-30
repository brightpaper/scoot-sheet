import { promises as fs } from 'node:fs';
import path from 'node:path';
import { FACTORY } from './config.js';
import { batchGet, rangeOf } from './google.js';
import { cached } from './sheetCache.js';
import type { Enquiry } from './indent.js';

/**
 * FACTORY ENQUIRY TO ORDER FMS, read only. Its FMS tab (header row 6) holds the enquiry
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
