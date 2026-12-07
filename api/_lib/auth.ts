import { OAuth2Client } from 'google-auth-library';
import { ALLOWED_DOMAIN, GOOGLE_CLIENT_ID, type CompanyServerConfig } from './config.js';

export interface WebUser {
  ok: boolean;
  email: string;
  name: string; // own identity — call log always goes under this name (non-owners)
  scope: string[]; // all names whose parties are visible (team view)
  owner: boolean;
  who: string; // badge text — whoText_()
}

export class HttpError extends Error {
  status: number;
  constructor(status: number, msg: string) {
    super(msg);
    this.status = status;
  }
}

const client = new OAuth2Client();

/**
 * Verifies the Google ID token sent by the browser (Authorization: Bearer <token>)
 * and returns the signed-in company email.
 */
export async function emailFromRequest(authHeader: string | undefined): Promise<string> {
  // Local development only (never on Vercel): pretend to be this user.
  // "Authorization: Dev someone@brightpaper.co.in" switches the role for testing.
  if (!process.env.VERCEL && process.env.DEV_AUTH_EMAIL) {
    const m = /^Dev\s+(\S+@\S+)$/i.exec(authHeader || '');
    return (m ? m[1] : process.env.DEV_AUTH_EMAIL).toLowerCase();
  }

  const token = (authHeader || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) throw new HttpError(401, 'Please sign in.');
  if (!GOOGLE_CLIENT_ID) throw new HttpError(500, 'Server is missing GOOGLE_CLIENT_ID.');
  let payload;
  try {
    const ticket = await client.verifyIdToken({ idToken: token, audience: GOOGLE_CLIENT_ID });
    payload = ticket.getPayload();
  } catch {
    throw new HttpError(401, 'Your sign-in has expired. Please sign in again.');
  }
  if (!payload?.email || !payload.email_verified) throw new HttpError(401, 'Google account email is not verified.');
  const email = payload.email.toLowerCase();
  if (ALLOWED_DOMAIN && payload.hd !== ALLOWED_DOMAIN && !email.endsWith('@' + ALLOWED_DOMAIN)) {
    throw new HttpError(403, `Please sign in with your ${ALLOWED_DOMAIN} account.`);
  }
  return email;
}

/** webUser_() + whoText_() from Code.gs, for one company */
export function webUser(email: string, c: CompanyServerConfig): WebUser {
  const e = email.toLowerCase();
  if (c.access.OWNERS.some((o) => o.toLowerCase() === e)) {
    return { ok: true, email: e, name: 'OWNER', scope: [], owner: true, who: 'All parties' };
  }
  let match: string | string[] | null = null;
  for (const k of Object.keys(c.access.USERS)) if (k.toLowerCase() === e) match = c.access.USERS[k];
  if (!match) return { ok: false, email: e, name: '', scope: [], owner: false, who: '' };
  const arr = Array.isArray(match) ? match : [match];
  const scope = arr.map((x) => String(x).trim().toUpperCase()).filter(Boolean);
  return { ok: true, email: e, name: scope[0] || '', scope, owner: false, who: scope.join(' + ') };
}

export async function requireUser(authHeader: string | undefined, c: CompanyServerConfig): Promise<WebUser> {
  const email = await emailFromRequest(authHeader);
  const u = webUser(email, c);
  if (!u.ok) throw new HttpError(403, `No access: ${email} is not on the ${c.name} list. Ask the owner to add you.`);
  return u;
}
