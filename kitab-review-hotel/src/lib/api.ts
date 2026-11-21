// Pembungkus fetch ke Netlify Functions. 401 = sesi habis -> event global "krh:unauthorized".
export class ApiError extends Error {
  constructor(public status: number, message: string, public offline = false) {
    super(message);
  }
}

export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(path, {
      credentials: 'same-origin',
      cache: 'no-store',
      ...rest,
      headers: { ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(rest.headers || {}) },
      body: json !== undefined ? JSON.stringify(json) : rest.body,
    });
  } catch {
    throw new ApiError(0, 'Tidak ada koneksi internet.', true);
  }
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    /* bukan JSON */
  }
  if (!res.ok) {
    const msg = (body as { error?: string } | null)?.error || `Terjadi kesalahan (${res.status}).`;
    if (res.status === 401 && path !== '/api/login') window.dispatchEvent(new CustomEvent('krh:unauthorized'));
    throw new ApiError(res.status, msg);
  }
  return body as T;
}

/** Catat klik OTA tanpa menghambat pembukaan link. */
export function trackClick(data: { city: string; name: string; roomType: string; ota: string }) {
  const body = JSON.stringify(data);
  try {
    if (navigator.sendBeacon && navigator.sendBeacon('/api/click', new Blob([body], { type: 'text/plain' }))) return;
  } catch {
    /* lanjut ke fetch */
  }
  fetch('/api/click', { method: 'POST', body, keepalive: true, credentials: 'same-origin' }).catch(() => {});
}
