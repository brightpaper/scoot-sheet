import type { VercelRequest, VercelResponse } from '@vercel/node';
import { HttpError } from './auth.js';

/** Every endpoint answers {ok: true, ...} or {ok: false, msg} — one shape for the client. */
export function handler(fn: (req: VercelRequest) => Promise<Record<string, unknown>>) {
  return async (req: VercelRequest, res: VercelResponse) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const out = await fn(req);
      res.status(200).json({ ok: true, ...out });
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 500;
      if (status === 500) console.error(e);
      res.status(status).json({ ok: false, msg: (e as Error).message || 'Server error' });
    }
  };
}

export const qs = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || '';
