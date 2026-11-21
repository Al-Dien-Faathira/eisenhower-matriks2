// Sesi login: akun dari env ACCOUNTS_JSON, JWT HS256 di cookie httpOnly, berlaku 4 jam dan diperpanjang tiap request (sliding).
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { Role, SessionUser } from '../../../shared/types';
import { error, parseCookies } from './http';

export const COOKIE = 'krh_session';
export const SESSION_SECONDS = 4 * 60 * 60;

export interface Account {
  username: string;
  passwordHash: string;
  role: Role;
  name: string;
}

export function accounts(): Account[] {
  try {
    const list = JSON.parse(process.env.ACCOUNTS_JSON || '[]');
    if (!Array.isArray(list)) return [];
    return list
      .filter((a) => a && typeof a.username === 'string' && typeof a.passwordHash === 'string')
      .map((a) => ({
        username: String(a.username).trim(),
        passwordHash: String(a.passwordHash),
        role: a.role === 'developer' ? 'developer' : 'pengguna',
        name: String(a.name || a.username),
      }));
  } catch {
    console.error('ACCOUNTS_JSON bukan JSON yang valid');
    return [];
  }
}

export function findAccount(username: string): Account | undefined {
  const u = username.trim().toLowerCase();
  return accounts().find((a) => a.username.toLowerCase() === u);
}

// Hash palsu agar waktu respons sama walau username tidak ada (cegah enumerasi akun).
const DUMMY_HASH = '$2a$10$3dMs2m0hyo/Z5gbMTOnnHen3YQUM0o9HxFgZzzDjkbtIih/HU1D2u';

export async function verifyLogin(username: string, password: string): Promise<Account | null> {
  const acc = findAccount(username);
  const ok = await bcrypt.compare(password, acc ? acc.passwordHash : DUMMY_HASH).catch(() => false);
  return acc && ok ? acc : null;
}

function secret(): string {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 16) throw new Error('JWT_SECRET belum diisi (minimal 16 karakter)');
  return s;
}

const b64u = (b: Buffer | string) => Buffer.from(b).toString('base64url');

export function signJwt(payload: Record<string, unknown>, seconds = SESSION_SECONDS): string {
  const now = Math.floor(Date.now() / 1000);
  const head = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = b64u(JSON.stringify({ ...payload, iat: now, exp: now + seconds }));
  const sig = crypto.createHmac('sha256', secret()).update(`${head}.${body}`).digest('base64url');
  return `${head}.${body}.${sig}`;
}

export function verifyJwt(token: string): Record<string, unknown> | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const expected = crypto.createHmac('sha256', secret()).update(`${parts[0]}.${parts[1]}`).digest();
  const given = Buffer.from(parts[2], 'base64url');
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;
  try {
    const p = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    if (typeof p.exp !== 'number' || p.exp < Date.now() / 1000) return null;
    return p;
  } catch {
    return null;
  }
}

function isLocal(req: Request) {
  const h = new URL(req.url).hostname;
  return h === 'localhost' || h === '127.0.0.1';
}

export function sessionCookie(req: Request, user: SessionUser): string {
  const token = signJwt({ sub: user.username, role: user.role, name: user.name, since: user.since });
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_SECONDS}${isLocal(req) ? '' : '; Secure'}`;
}

export function clearCookie(req: Request): string {
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${isLocal(req) ? '' : '; Secure'}`;
}

export type AuthResult = { user: SessionUser; cookie: string } | { response: Response };

/**
 * Cek sesi. Mengembalikan user + cookie baru (sliding 4 jam), atau response 401/403.
 * Role selalu diambil dari ACCOUNTS_JSON terbaru — akun yang dihapus langsung kehilangan akses.
 */
export function requireAuth(req: Request, role?: Role): AuthResult {
  const token = parseCookies(req)[COOKIE];
  const payload = token ? verifyJwt(token) : null;
  if (!payload) return { response: error(401, 'Sesi berakhir, silakan login lagi.', clearCookie(req)) };
  const acc = findAccount(String(payload.sub || ''));
  if (!acc) return { response: error(401, 'Akun tidak ditemukan.', clearCookie(req)) };
  const user: SessionUser = { username: acc.username, name: acc.name, role: acc.role, since: String(payload.since || '') };
  if (role && user.role !== role) return { response: error(403, 'Menu ini khusus developer.') };
  return { user, cookie: sessionCookie(req, user) };
}
