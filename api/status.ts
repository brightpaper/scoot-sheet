import { HttpError, requireUser } from './_lib/auth.js';
import { companyById } from './_lib/config.js';
import { handler } from './_lib/http.js';
import { loadCompany, setPartyStatus, STATUS_WORDS, type StatusWord } from './_lib/load.js';
import { scopeFor } from './_lib/scope.js';

const str = (v: unknown) => String(v ?? '').trim();

/**
 * POST { company, code, status: Active | Dormant | Do Not Deal }
 * Writes the party's "Status" cell (Do Not Deal tab, else Company Master). Owners only.
 */
export default handler(async (req) => {
  if (req.method !== 'POST') throw new HttpError(405, 'POST only.');
  const b = (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}) as Record<string, unknown>;
  const c = companyById(str(b.company));
  if (!c) throw new HttpError(400, 'Unknown company.');
  const u = await requireUser(req.headers.authorization, c);
  if (!u.owner) throw new HttpError(403, 'Only the owners can change a party status.');
  const status = STATUS_WORDS.find((w) => w.toLowerCase() === str(b.status).toLowerCase()) as StatusWord | undefined;
  if (!status) throw new HttpError(400, `Status must be ${STATUS_WORDS.join(' / ')}.`);
  const code = str(b.code);
  const s = scopeFor(u, await loadCompany(c));
  const party = s.parties.find((p) => p.code === code);
  if (!party) throw new HttpError(404, 'Party not found.');
  const tab = await setPartyStatus(code, status);
  return { ok: true, msg: `${party.name}: Status set to ${status} in the ${tab} tab.` };
});
