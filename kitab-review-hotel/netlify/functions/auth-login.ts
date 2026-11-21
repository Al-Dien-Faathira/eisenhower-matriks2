import type { Config } from '@netlify/functions';
import { error, json, readJson } from './_lib/http';
import { sessionCookie, verifyLogin } from './_lib/session';
import { a1, appendRow, ensureTab, getSheetList, getValues, updateRange } from './_lib/google';
import { norm } from './_lib/parse';

// Batas percobaan login sederhana per instance (mengurangi tebak password).
const attempts = new Map<string, { n: number; until: number }>();

export default async (req: Request) => {
  if (req.method !== 'POST') return error(405, 'Method not allowed');
  const body = await readJson<{ username?: string; password?: string }>(req);
  const username = String(body.username || '').trim().slice(0, 100);
  const password = String(body.password || '').slice(0, 200);
  if (!username || !password) return error(400, 'Username dan password wajib diisi.');

  const key = username.toLowerCase();
  const a = attempts.get(key);
  if (a && a.until > Date.now()) return error(429, 'Terlalu banyak percobaan. Coba lagi 5 menit lagi.');

  const acc = await verifyLogin(username, password);
  if (!acc) {
    const n = (a?.n || 0) + 1;
    attempts.set(key, { n: n >= 5 ? 0 : n, until: n >= 5 ? Date.now() + 5 * 60 * 1000 : 0 });
    return error(401, 'Username atau password salah.');
  }
  attempts.delete(key);

  // Login terakhir (tab "Login") -> dasar notifikasi update. Login pertama = 14 hari terakhir.
  let previous: string | null = null;
  try {
    previous = await recordLogin(acc.username, new Date().toISOString());
  } catch (e) {
    console.error('Gagal mencatat login:', (e as Error).message);
  }
  const since = previous || new Date(Date.now() - 14 * 86400000).toISOString();
  const user = { username: acc.username, name: acc.name, role: acc.role, since };
  return json({ user, firstLogin: !previous }, { cookie: sessionCookie(req, user) });
};

/** Tulis waktu login sekarang ke tab Login; kembalikan waktu login sebelumnya (ISO) atau null. */
async function recordLogin(username: string, now: string): Promise<string | null> {
  const tabs = await getSheetList();
  let tab = tabs.find((t) => norm(t.title) === 'login')?.title;
  if (!tab) {
    await ensureTab('Login', ['Username', 'Login Terakhir']);
    tab = 'Login';
  }
  const rows = await getValues(a1(tab, 'A2:B'));
  const idx = rows.findIndex((r) => (r[0] || '').trim().toLowerCase() === username.toLowerCase());
  if (idx < 0) {
    await appendRow(tab, [username, now]);
    return null;
  }
  const prev = rows[idx][1] || '';
  await updateRange(a1(tab, `A${idx + 2}:B${idx + 2}`), [[username, now]]);
  const t = Date.parse(prev);
  return isFinite(t) ? new Date(t).toISOString() : null;
}

export const config: Config = { path: '/api/login' };
