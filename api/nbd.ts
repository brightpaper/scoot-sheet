import { HttpError, requireUser } from './_lib/auth.js';
import { companyById, INDENT } from './_lib/config.js';
import { handler, qs } from './_lib/http.js';
import { partyKey } from './_lib/indent.js';
import { loadCompany, personName } from './_lib/load.js';
import { readLeads } from './_lib/nbd.js';

/** Sheet spellings of Marketing Executives that differ from Company Master. */
const ALIAS: Record<string, string> = { NARENDAR: 'NARENDRA' };
const person = (s: string) => { const n = personName(s); return ALIAS[n] ?? n; };

/**
 * New-client leads (SURAT New Client Enquiry To Order FMS) of one company, read only.
 *   GET /api/nbd?company=bp[&fresh=1] -> { leads }
 * Firm Name blank counts as Bright Paper (the early rows had no firm). Owners see every lead,
 * others the leads of the Sales Persons in their scope. `code` = the Company Master party with
 * the same name, when the client has been added there.
 */
export default handler(async (req) => {
  if (req.method !== 'GET') throw new HttpError(405, 'Use GET.');
  const c = companyById(qs(req.query.company));
  if (!c) throw new HttpError(400, 'Unknown company.');
  const u = await requireUser(req.headers.authorization, c);
  const data = await loadCompany(c);
  const byKey = new Map(data.parties.map((p) => [partyKey(p.name), p]));
  const firm = partyKey(INDENT.firmOf[c.id] || '');
  const leads = (await readLeads(qs(req.query.fresh) === '1')).flatMap((l) => {
    const f = partyKey(l.firm);
    if (f ? f !== firm : c.id !== 'bp') return [];
    if (!u.owner && !u.scope.includes(person(l.salesPerson))) return [];
    const p = byKey.get(partyKey(l.company));
    return [{ ...l, salesPerson: l.salesPerson.trim() ? person(l.salesPerson).replace(/\B\w+/g, (w) => w.toLowerCase()) : '', code: p?.code || '', partyName: p?.name || '' }];
  });
  return { leads };
});
