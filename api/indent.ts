import { HttpError, requireUser } from './_lib/auth.js';
import { companyById, FACTORY, INDENT } from './_lib/config.js';
import { handler, qs } from './_lib/http.js';
import { addEnquiry, answerStep3, enquiriesFor, indentCompany, partyKey, readEnquiries } from './_lib/indent.js';
import { addFactoryEnquiry, answerFactoryStep2, readFactoryEnquiries } from './_lib/factory.js';
import { loadCompany } from './_lib/load.js';
import { scopeFor } from './_lib/scope.js';

const str = (v: unknown) => String(v ?? '').trim();
const title = (s: string) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

/**
 * Surat Indent FMS for one party (only parties assigned to the user).
 *   GET  /api/indent?company=bp&code=CA0001         -> { enquiries, options }
 *   POST { action: 'enquiry', company, code, ... }  -> new enquiry, returns its EQ number
 *   POST { action: 'status', company, code, eq, status: YES|NO, supplier, qty, remark }
 *   POST { action: 'enquiry', target: 'factory', company: 'sjae', code, type, mode, sizeGsm, quality, qty, salesPerson, location }
 *        -> new Factory enquiry through the Factory script (its own EQ number)
 *   POST { action: 'status', source: 'factory', company: 'sjae', code, eq, status, quality, size, gsm, qty, reason }
 *        -> the Factory YES / NO, through the Factory Inbox (SJAE parties only)
 */
export default handler(async (req) => {
  const b = req.method === 'POST'
    ? ((typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}) as Record<string, unknown>)
    : { company: qs(req.query.company), code: qs(req.query.code) };
  const c = companyById(str(b.company));
  if (!c) throw new HttpError(400, 'Unknown company.');
  const u = await requireUser(req.headers.authorization, c);
  const s = scopeFor(u, await loadCompany(c));

  // GET ?all=1: every enquiry of the user's parties (owners also see ones no party matches),
  // Surat Indent, plus the Factory FMS for SJAE. A factory sheet that cannot be read does not hide Surat Indent.
  if (req.method === 'GET' && qs(req.query.all)) {
    const byKey = new Map(s.parties.map((p) => [partyKey(p.name), p]));
    const warnings: string[] = [];
    const fresh = qs(req.query.fresh) === '1';
    // the Factory FMS belongs to SJAE: its enquiries count only there, never under Bright Paper
    const [indent, factory] = await Promise.all([
      readEnquiries(fresh),
      c.id !== 'sjae' ? [] : readFactoryEnquiries(fresh).catch((e: Error) => {
        console.error('Factory FMS could not be read:', e);
        warnings.push(`Factory enquiries could not be read: ${e.message}`);
        return [];
      }),
    ]);
    // Surat Indent: Bright Paper, except firm Shri Jay Ambe (indentCompany)
    const enquiries = [...indent.filter((e) => indentCompany(e) === c.id), ...factory].reverse().flatMap((e) => {
      const p = byKey.get(partyKey(e.party));
      if (!p && !u.owner) return [];
      return [{ ...e, code: p?.code || '', partyName: p?.name || '' }];
    });
    return { enquiries, warnings };
  }

  const code = str(b.code);
  if (!s.codes.has(code)) throw new HttpError(403, 'This party is not assigned to you.');
  const party = s.parties.find((p) => p.code === code)!;

  // Sales Person Name = the party's Marketing Executive (Surat Indent lists only them), so an
  // enquiry filed by the Sales Co-ordinator still goes under the right person; owners pick it
  const match = (n: string) => INDENT.salesPeople.find((p) => p.toUpperCase() === n.toUpperCase());
  const own = match(party.coordinator || '') || match(u.name) || title(party.coordinator || u.name);

  // the Factory FMS belongs to SJAE: its enquiries of this party, newest first
  const factoryOf = async (fresh = false) => (c.id === 'sjae' ? enquiriesFor(await readFactoryEnquiries(fresh), party.name) : []);

  if (req.method === 'GET') {
    const [indent, factory] = await Promise.all([
      readEnquiries(),
      factoryOf().catch((e: Error) => { console.error('Factory FMS could not be read:', e); return []; }),
    ]);
    const stamp = (d: string) => { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})\s*(\d{1,2})?:?(\d{2})?:?(\d{2})?/.exec(d); return m ? `${m[3]}${m[2].padStart(2, '0')}${m[1].padStart(2, '0')}${(m[4] || '0').padStart(2, '0')}${m[5] || '00'}${m[6] || '00'}` : ''; };
    const enquiries = [...enquiriesFor(indent, party.name), ...factory].sort((x, y) => stamp(y.date).localeCompare(stamp(x.date)));
    return {
      enquiries,
      options: {
        firm: INDENT.firmOf[c.id], firms: INDENT.firms, salesPeople: INDENT.salesPeople, doers: INDENT.doers,
        modes: INDENT.modes, locations: INDENT.locations, suppliers: INDENT.suppliers, salesPerson: u.owner ? '' : own,
        ...(c.id === 'sjae' ? { factory: { qualities: FACTORY.qualities, noReasons: FACTORY.noReasons, types: FACTORY.types, modes: FACTORY.modes, salesPeople: FACTORY.salesPeople, locations: FACTORY.locations } } : {}),
      },
    };
  }
  if (req.method !== 'POST') throw new HttpError(405, 'Use GET or POST.');

  // SJAE: a new Factory enquiry for the party being called (Log call, Order milega)
  if (b.action === 'enquiry' && b.target === 'factory') {
    if (c.id !== 'sjae') throw new HttpError(400, 'Factory enquiries belong to SJAE.');
    const qty = Number(str(b.qty).replace(/,/g, ''));
    const e = {
      type: str(b.type), party: party.name, mode: str(b.mode), sizeGsm: str(b.sizeGsm).replace(/\s+/g, ' '),
      quality: str(b.quality), qty, salesPerson: str(b.salesPerson), location: str(b.location),
    };
    const missing = [
      !FACTORY.types.some((t) => t.value === e.type) && 'Type', !FACTORY.modes.includes(e.mode) && 'Mode of Communication',
      !FACTORY.qualities.includes(e.quality) && 'Quality', !(Number.isFinite(qty) && qty > 0) && 'Qty (kg)',
      !FACTORY.salesPeople.includes(e.salesPerson) && 'Sales Person Name', !FACTORY.locations.includes(e.location) && 'Location',
    ].filter(Boolean);
    if (missing.length) throw new HttpError(400, `Please fill: ${missing.join(', ')}.`);
    const eq = await addFactoryEnquiry(e);
    return { eq, msg: `Factory enquiry ${eq} sent.` };
  }

  if (b.action === 'enquiry') {
    const e = {
      firm: str(b.firm) || INDENT.firmOf[c.id],
      party: party.name,
      required: str(b.required).replace(/\s+/g, ' '),
      salesPerson: u.owner ? str(b.salesPerson) : own,
      mode: str(b.mode),
      location: str(b.location),
      doer: str(b.doer),
    };
    const missing = [
      !INDENT.firms.includes(e.firm) && 'Firm Name', !e.required && 'Required', !e.salesPerson && 'Sales Person Name',
      !INDENT.doers.includes(e.doer) && 'Doer Name', !INDENT.modes.includes(e.mode) && 'Mode of Communication',
      !INDENT.locations.includes(e.location) && 'Location',
    ].filter(Boolean);
    if (missing.length) throw new HttpError(400, `Please fill: ${missing.join(', ')}.`);
    const eq = await addEnquiry(e);
    return { eq, msg: `Enquiry ${eq} sent to Surat Indent.` };
  }

  if (b.action === 'status' && b.source === 'factory') {
    if (c.id !== 'sjae') throw new HttpError(400, 'Factory enquiries belong to SJAE.');
    const eq = str(b.eq).toUpperCase();
    const status = str(b.status).toUpperCase();
    if (status !== 'YES' && status !== 'NO') throw new HttpError(400, 'Choose YES or NO.');
    const mine = (await factoryOf(true)).find((x) => x.eq.toUpperCase() === eq);
    if (!mine) throw new HttpError(404, `${eq} is not a Factory enquiry of ${party.name}.`);
    if (mine.status) throw new HttpError(409, `${eq} is already marked ${mine.status}.`);
    const num = (v: unknown): number | '' => { const t = str(v).replace(/,/g, ''); return t === '' ? '' : Number(t); };
    const a = {
      status: status as 'YES' | 'NO', quality: str(b.quality), size: str(b.size), gsm: num(b.gsm), qty: num(b.qty), reason: str(b.reason),
    };
    if (status === 'YES') {
      // the Factory step form's own rules: Quality from its list, Size and GSM required, numbers above 0
      const missing = [!FACTORY.qualities.includes(a.quality) && 'Quality', !a.size && 'Size', a.gsm === '' && 'GSM'].filter(Boolean);
      if (missing.length) throw new HttpError(400, `Please fill: ${missing.join(', ')}.`);
      for (const [k, v] of [['GSM', a.gsm], ['Order QTY', a.qty]] as const) {
        if (v !== '' && !(Number.isFinite(v) && (v as number) > 0)) throw new HttpError(400, `${k}: write a number above 0.`);
      }
    } else if (!FACTORY.noReasons.includes(a.reason)) throw new HttpError(400, 'Please choose why there was no order.');
    await answerFactoryStep2(eq, a, u.email);
    return { msg: `${eq}: ${status === 'YES' ? 'order received' : 'marked as no order'}. The Factory sheet shows it within a minute or two.` };
  }

  if (b.action === 'status') {
    const eq = str(b.eq).toUpperCase();
    const status = str(b.status).toUpperCase();
    if (status !== 'YES' && status !== 'NO') throw new HttpError(400, 'Choose YES or NO.');
    // only an enquiry of this party, and only once
    const mine = enquiriesFor(await readEnquiries(), party.name).find((x) => x.eq.toUpperCase() === eq);
    if (!mine) throw new HttpError(404, `${eq} is not an enquiry of ${party.name}.`);
    if (mine.status) throw new HttpError(409, `${eq} is already marked ${mine.status}.`);
    const supplier = status === 'YES' ? str(b.supplier) : '';
    const rawQty = str(b.qty).replace(/,/g, '');
    const qty = status === 'YES' ? Number(rawQty) : '';
    if (status === 'YES') {
      if (!supplier) throw new HttpError(400, 'Please choose the supplier.');
      if (!rawQty || !Number.isFinite(qty as number) || (qty as number) <= 0) throw new HttpError(400, 'Please write the quantity as a number.');
    }
    await answerStep3({ eq, status, remark: str(b.remark), supplier, qty });
    return { msg: status === 'YES' ? `${eq}: order received. The PO number comes within 5 minutes.` : `${eq}: marked as no order.` };
  }

  throw new HttpError(400, 'Unknown action.');
});
