import { promises as fs } from 'node:fs';
import path from 'node:path';
import { NBD } from './config.js';
import { batchGet, rangeOf } from './google.js';
import { cached } from './sheetCache.js';

/**
 * SURAT New Client Enquiry To Order FMS, read only: one row per new-client lead, then five
 * steps (Introduction mail, Client visit, Sample courier, Price list, Order follow up), each
 * with Planned / Actual / Doer / Status / Remark. The last step's "Order Conformation Status"
 * is YES / NO, with Supplier, QTY and PO No.
 * Owner phone numbers and e-mails are NOT sent to the app.
 *
 * Locally (DEV_DATA_DIR): devdata/nbd-fms.json (FMS rows from row 6).
 */

const str = (v: unknown) => String(v ?? '').trim();

export interface LeadStep { name: string; planned: string; actual: string; doer: string; status: string; remark: string }
export interface Lead {
  eq: string;
  date: string; // dd/MM/yyyy HH:mm:ss as the sheet shows it
  firm: string;
  company: string;
  location: string;
  reference: string;
  requirement: string;
  remarks: string;
  salesPerson: string;
  source: string; // Meta / Website / Incoming / Manual / Reference / Self / Online / Not given
  steps: LeadStep[];
  status: string; // '' = open, YES / NO
  orderRemark: string;
  supplier: string;
  qty: string;
  po: string;
}

/** Where the lead came from: the "Instant Lead LD-123 · Meta" tag in Remarks, else the Reference column. */
export function leadSource(remarks: string, reference: string): string {
  const tag = /instant lead[^·]*·\s*([A-Za-z ]+)/i.exec(remarks);
  if (tag) return tag[1].trim().replace(/\b\w/g, (c) => c.toUpperCase());
  const r = reference.toLowerCase();
  if (!r || r === '-' || /^no\b/.test(r)) return 'Not given';
  if (/meta/.test(r)) return 'Meta';
  if (/online/.test(r)) return 'Online';
  if (/^self/.test(r)) return 'Self';
  if (/old party/.test(r)) return 'Old party';
  return 'Reference';
}

export function parseLeads(rows: unknown[][]): Lead[] {
  if (!rows.length) return [];
  const h = rows[0].map((x) => str(x).toLowerCase().replace(/\s+/g, ' '));
  const find = (pred: (x: string) => boolean, from = 0, to = h.length) => {
    for (let i = from; i < to; i++) if (pred(h[i])) return i;
    return -1;
  };
  const is = (name: string) => (x: string) => x === name;
  const planned = h.flatMap((x, i) => (x === 'planned' ? [i] : []));
  if (planned.length < NBD.steps.length) throw new Error(`NBD FMS: expected ${NBD.steps.length} "Planned" columns in row 6, found ${planned.length}.`);
  const steps = NBD.steps.map((name, k) => {
    const from = planned[k];
    const to = planned[k + 1] ?? h.length;
    return {
      name, planned: from, actual: from + 1, doer: find(is('doer name'), from, to),
      status: find((x) => x === 'status' || x.startsWith('order conformation') || x.startsWith('order confirmation'), from, to),
      remark: find(is('remark'), from, to),
    };
  });
  const last = planned[planned.length - 1];
  const c = {
    date: find(is('timestamp')), eq: find(is('enquiry no.')), firm: find(is('firm name')), company: find(is('company name')),
    location: find(is('location')), reference: find((x) => x.startsWith('ref')), requirement: find(is('requirement')),
    remarks: find(is('remarks')), salesPerson: find(is('sales person')),
    supplier: find(is('supplier name'), last), qty: find(is('qty'), last), po: find(is('po no'), last),
  };
  const at = (r: unknown[], i: number) => (i >= 0 ? str(r[i]) : '');
  const out: Lead[] = [];
  for (const r of rows.slice(1)) {
    const eq = at(r, c.eq);
    if (!eq || !at(r, c.date)) continue;
    const st = steps.map((s) => ({ name: s.name, planned: at(r, s.planned), actual: at(r, s.actual), doer: at(r, s.doer), status: at(r, s.status), remark: at(r, s.remark) }));
    const fin = st[st.length - 1];
    const remarks = at(r, c.remarks);
    const reference = at(r, c.reference);
    out.push({
      eq, date: at(r, c.date), firm: at(r, c.firm), company: at(r, c.company), location: at(r, c.location), reference,
      requirement: at(r, c.requirement), remarks, salesPerson: at(r, c.salesPerson), source: leadSource(remarks, reference),
      steps: st, status: fin.status.toUpperCase(), orderRemark: fin.remark,
      supplier: at(r, c.supplier), qty: at(r, c.qty), po: at(r, c.po),
    });
  }
  return out;
}

export function readLeads(fresh = false): Promise<Lead[]> {
  return cached('nbd', readNow, fresh || !!(!process.env.VERCEL && process.env.DEV_DATA_DIR));
}

async function readNow(): Promise<Lead[]> {
  const dev = (!process.env.VERCEL && process.env.DEV_DATA_DIR) || '';
  if (dev) {
    const rows = await fs.readFile(path.join(dev, 'nbd-fms.json'), 'utf8').then((x) => JSON.parse(x) as unknown[][]).catch(() => []);
    return parseLeads(rows);
  }
  const [rows] = await batchGet(NBD.spreadsheetId, [rangeOf(NBD.fmsTab, `A${NBD.fmsHeaderRow}:AZ`)]);
  return parseLeads(rows);
}
