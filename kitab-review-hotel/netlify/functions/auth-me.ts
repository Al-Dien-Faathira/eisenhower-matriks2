import type { Config } from '@netlify/functions';
import { json } from './_lib/http';
import { requireAuth } from './_lib/session';

// Cek sesi + perpanjang cookie (sliding 4 jam).
export default async (req: Request) => {
  const auth = requireAuth(req);
  if ('response' in auth) return auth.response;
  return json({ user: auth.user }, { cookie: auth.cookie });
};

export const config: Config = { path: '/api/me' };
