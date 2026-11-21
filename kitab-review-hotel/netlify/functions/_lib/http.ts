// Helper respons HTTP untuk Netlify Functions (format v2: Request -> Response).

export interface JsonOpts {
  status?: number;
  cookie?: string | string[];
  cache?: string;
}

export function json(data: unknown, opts: JsonOpts = {}): Response {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': opts.cache ?? 'no-store',
  });
  const cookies = opts.cookie ? (Array.isArray(opts.cookie) ? opts.cookie : [opts.cookie]) : [];
  for (const c of cookies) headers.append('Set-Cookie', c);
  return new Response(JSON.stringify(data), { status: opts.status ?? 200, headers });
}

export function error(status: number, message: string, cookie?: string | string[]): Response {
  return json({ error: message }, { status, cookie });
}

export function parseCookies(req: Request): Record<string, string> {
  const out: Record<string, string> = {};
  const raw = req.headers.get('cookie') || '';
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    const k = part.slice(0, i).trim();
    if (k) out[k] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

export async function readJson<T = Record<string, unknown>>(req: Request): Promise<T> {
  try {
    const text = await req.text();
    return (text ? JSON.parse(text) : {}) as T;
  } catch {
    return {} as T;
  }
}

/** Batasi panjang & bersihkan teks dari pengguna sebelum ditulis ke sheet (cegah formula injection). */
export function cleanText(v: unknown, max = 500): string {
  let s = String(v ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}
