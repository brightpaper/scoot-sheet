import { HttpError, requireUser, webUser, emailFromRequest } from './_lib/auth.js';
import { CALL_LOG, COMPANIES, companyById } from './_lib/config.js';
import { handler, qs } from './_lib/http.js';
import { loadCompany } from './_lib/load.js';
import { aggregate, scopeFor } from './_lib/scope.js';

/** GET /api/data?company=bp[&fresh=1] — everything the page needs, filtered to the signed-in user. */
export default handler(async (req) => {
  const c = companyById(qs(req.query.company));
  if (!c) throw new HttpError(400, 'Unknown company.');
  const auth = req.headers.authorization;
  const u = await requireUser(auth, c);
  const email = await emailFromRequest(auth);
  const d = await loadCompany(c, qs(req.query.fresh) === '1');
  const s = scopeFor(u, d);
  if (!u.owner && !s.codes.size) {
    throw new HttpError(403, `No parties assigned to ${u.who} in the Company Master (${c.name}). Ask the owner to fill in the Sales Exe or Sales Cor column.`);
  }
  const agg = aggregate(s);
  return {
    user: u,
    company: { id: c.id, name: c.name },
    companies: COMPANIES.filter((x) => webUser(email, x).ok).map((x) => ({ id: x.id, name: x.name })),
    salesmen: u.owner ? c.salesmen : u.scope,
    outcomes: CALL_LOG.OUTCOMES,
    outcomeColors: CALL_LOG.OUTCOME_COLORS,
    historyMax: CALL_LOG.HISTORY_MAX,
    parties: agg.parties,
    calls: s.calls,
    minMonth: agg.minMonth,
    maxMonth: agg.maxMonth,
    duplicatesRemoved: d.duplicatesRemoved,
    loadedAt: d.loadedAt,
  };
});
