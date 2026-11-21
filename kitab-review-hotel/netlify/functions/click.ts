import type { Config } from '@netlify/functions';
import { cleanText, error, json, readJson } from './_lib/http';
import { requireAuth } from './_lib/session';
import { appendRow, ensureTab, getSheetList } from './_lib/google';
import { norm } from './_lib/parse';
import { OTA_LIST } from '../../shared/types';

let klikTab: string | null = null;

// Dipanggil via navigator.sendBeacon saat pengguna menekan tombol OTA.
export default async (req: Request) => {
  if (req.method !== 'POST') return error(405, 'Method not allowed');
  const auth = requireAuth(req);
  if ('response' in auth) return auth.response;
  const b = await readJson<{ city?: string; name?: string; roomType?: string; ota?: string }>(req);
  const ota = OTA_LIST.find((o) => o === b.ota);
  if (!ota || !b.name) return error(400, 'Data klik tidak lengkap', auth.cookie);
  try {
    if (!klikTab) {
      const t = (await getSheetList()).find((s) => norm(s.title) === 'klik');
      if (!t) await ensureTab('Klik', ['Timestamp', 'Username', 'Kota', 'Nama Hotel', 'Tipe Kamar', 'OTA']);
      klikTab = t?.title || 'Klik';
    }
    await appendRow(klikTab, [
      new Date().toISOString(),
      auth.user.username,
      cleanText(b.city, 100),
      cleanText(b.name, 200),
      cleanText(b.roomType, 200),
      ota,
    ]);
  } catch (e) {
    klikTab = null;
    console.error('Gagal mencatat klik:', (e as Error).message);
    return error(502, 'Gagal mencatat klik', auth.cookie);
  }
  return json({ ok: true }, { cookie: auth.cookie });
};

export const config: Config = { path: '/api/click' };
