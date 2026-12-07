import { HttpError, requireUser } from './_lib/auth.js';
import { companyById } from './_lib/config.js';
import { handler, qs } from './_lib/http.js';
import { loadCompany } from './_lib/load.js';
import { scopeFor } from './_lib/scope.js';

/** GET /api/bills?company=bp&code=CA0001 — bill lines of one party (re-checks access). */
export default handler(async (req) => {
  const c = companyById(qs(req.query.company));
  if (!c) throw new HttpError(400, 'Unknown company.');
  const u = await requireUser(req.headers.authorization, c);
  const code = qs(req.query.code);
  const s = scopeFor(u, await loadCompany(c));
  if (!s.codes.has(code)) throw new HttpError(403, 'This party is not assigned to you.');
  const bills = s.sales.filter((x) => x.code === code).sort((a, b) => (a.date < b.date ? 1 : -1));
  return { bills };
});
