import type { Config } from '@netlify/functions';
import { error, json } from './_lib/http';
import { requireAuth } from './_lib/session';
import { invalidateData } from './_lib/data';
import { clearIndex } from './_lib/coords';
import { spreadsheetId } from './_lib/google';

// Developer: hapus cache data + cache koordinat. Data dimuat ulang pada request /api/data berikutnya.
export default async (req: Request) => {
  if (req.method === 'GET') {
    const auth = requireAuth(req, 'developer');
    if ('response' in auth) return auth.response;
    return json({ sheetUrl: `https://docs.google.com/spreadsheets/d/${spreadsheetId()}/edit` }, { cookie: auth.cookie });
  }
  if (req.method !== 'POST') return error(405, 'Method not allowed');
  const auth = requireAuth(req, 'developer');
  if ('response' in auth) return auth.response;
  const coords = new URL(req.url).searchParams.get('coords') !== '0';
  await invalidateData();
  if (coords) await clearIndex();
  return json({ ok: true }, { cookie: auth.cookie });
};

export const config: Config = { path: '/api/dev/refresh' };
