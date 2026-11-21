import type { Config } from '@netlify/functions';
import { cleanText, error, json, readJson } from './_lib/http';
import { requireAuth } from './_lib/session';
import { a1, appendRow, ensureTab, getSheetList, getValues, updateRange } from './_lib/google';
import { norm } from './_lib/parse';
import { REQUEST_STATUSES, type ReviewRequest } from '../../shared/types';

const HEADER = ['Timestamp', 'Username', 'Nama Hotel', 'Kota', 'Catatan', 'Status'];

async function tabName(): Promise<string> {
  const t = (await getSheetList()).find((s) => norm(s.title) === 'request');
  if (t) return t.title;
  await ensureTab('Request', HEADER);
  return 'Request';
}

async function readAll(tab: string): Promise<ReviewRequest[]> {
  const rows = await getValues(a1(tab, 'A2:F'));
  return rows
    .map((r, i) => ({
      row: i + 2,
      timestamp: r[0] || '',
      username: r[1] || '',
      hotelName: r[2] || '',
      city: r[3] || '',
      note: r[4] || '',
      status: r[5] || 'Baru',
    }))
    .filter((r) => r.hotelName)
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

// GET  /api/requests          -> request milik pengguna (developer: ?all=1 untuk semua)
// POST /api/requests          -> buat request baru
// PATCH /api/requests         -> ubah status (developer)
export default async (req: Request) => {
  const auth = requireAuth(req);
  if ('response' in auth) return auth.response;
  const { user, cookie } = auth;
  try {
    const tab = await tabName();

    if (req.method === 'GET') {
      const all = await readAll(tab);
      const wantAll = new URL(req.url).searchParams.get('all') === '1';
      if (wantAll && user.role !== 'developer') return error(403, 'Menu ini khusus developer.', cookie);
      const list = wantAll ? all : all.filter((r) => r.username.toLowerCase() === user.username.toLowerCase());
      return json({ requests: list }, { cookie });
    }

    if (req.method === 'POST') {
      const b = await readJson<{ hotelName?: string; city?: string; note?: string }>(req);
      const hotelName = cleanText(b.hotelName, 150);
      const city = cleanText(b.city, 60);
      if (!hotelName || !city) return error(400, 'Nama Hotel dan Kota wajib diisi.', cookie);
      await appendRow(tab, [new Date().toISOString(), user.username, hotelName, city, cleanText(b.note, 1000), 'Baru']);
      return json({ ok: true }, { cookie });
    }

    if (req.method === 'PATCH') {
      if (user.role !== 'developer') return error(403, 'Menu ini khusus developer.', cookie);
      const b = await readJson<{ row?: number; timestamp?: string; status?: string }>(req);
      const status = REQUEST_STATUSES.find((s) => s === b.status);
      const row = Number(b.row);
      if (!status || !Number.isInteger(row) || row < 2) return error(400, 'Status tidak valid.', cookie);
      // Pastikan baris belum bergeser (cocokkan timestamp).
      const cur = await getValues(a1(tab, `A${row}:A${row}`));
      if ((cur[0]?.[0] || '') !== (b.timestamp || '')) return error(409, 'Data berubah, muat ulang daftar request.', cookie);
      await updateRange(a1(tab, `F${row}`), [[status]]);
      return json({ ok: true }, { cookie });
    }

    return error(405, 'Method not allowed', cookie);
  } catch (e) {
    console.error(e);
    return error(502, 'Gagal mengakses tab Request. ' + (e as Error).message, cookie);
  }
};

export const config: Config = { path: '/api/requests' };
