import type { Config } from '@netlify/functions';
import { error, json } from './_lib/http';
import { requireAuth } from './_lib/session';
import { getData } from './_lib/data';

export default async (req: Request) => {
  const auth = requireAuth(req);
  if ('response' in auth) return auth.response;
  // ?refresh=1 hanya berlaku untuk developer (bypass cache 5 menit).
  const force = new URL(req.url).searchParams.get('refresh') === '1' && auth.user.role === 'developer';
  try {
    const { payload, cached } = await getData(force);
    return json(
      { ...payload, cached },
      { cookie: auth.cookie, cache: payload.coordPending > 0 ? 'private, no-cache' : 'private, max-age=300' },
    );
  } catch (e) {
    console.error(e);
    return error(502, 'Gagal mengambil data dari spreadsheet. ' + (e as Error).message, auth.cookie);
  }
};

export const config: Config = { path: '/api/data' };
