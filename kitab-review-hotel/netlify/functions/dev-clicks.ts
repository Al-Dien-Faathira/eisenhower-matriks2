import type { Config } from '@netlify/functions';
import { error, json } from './_lib/http';
import { requireAuth } from './_lib/session';
import { readClicks } from './_lib/data';

// Data mentah klik untuk rekap developer. ?from=YYYY-MM-DD&to=YYYY-MM-DD (inklusif).
export default async (req: Request) => {
  const auth = requireAuth(req, 'developer');
  if ('response' in auth) return auth.response;
  const q = new URL(req.url).searchParams;
  const from = q.get('from') ? Date.parse(q.get('from') + 'T00:00:00+07:00') : 0;
  const to = q.get('to') ? Date.parse(q.get('to') + 'T23:59:59.999+07:00') : Infinity;
  try {
    const rows = (await readClicks()).filter((r) => {
      const t = Date.parse(r.timestamp);
      return isFinite(t) && t >= from && t <= to;
    });
    return json({ clicks: rows }, { cookie: auth.cookie });
  } catch (e) {
    return error(502, 'Gagal membaca tab Klik. ' + (e as Error).message, auth.cookie);
  }
};

export const config: Config = { path: '/api/dev/clicks' };
