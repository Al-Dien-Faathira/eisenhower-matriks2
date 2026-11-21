// Ambil koordinat dari kolom "Link Google Maps". Hasil di-cache di Netlify Blobs (kunci = URL link).
import { getStore } from '@netlify/blobs';

export interface CoordEntry {
  lat?: number;
  lng?: number;
  error?: string;
  /** true = gagal permanen (format link tidak didukung); false = gagal sementara (timeout, jaringan) */
  permanent?: boolean;
  at: number;
}
type Index = Record<string, CoordEntry>;

export const REASON_SEARCH =
  'Koordinat tidak terbaca - ganti dengan link Share dari kartu hotel di Google Maps (link saat ini adalah link pencarian)';
export const REASON_GENERIC =
  'Koordinat tidak terbaca - ganti dengan link Share dari kartu hotel di Google Maps';

const STORE = 'coords';
const KEY = 'index-v1';
const RETRY_TEMP_MS = 60 * 60 * 1000; // gagal sementara: coba lagi setelah 1 jam
const RETRY_PERM_MS = 7 * 24 * 60 * 60 * 1000; // gagal permanen: coba lagi seminggu sekali (atau saat Refresh data)

let memIndex: Index | null = null;

function store() {
  return getStore({ name: STORE, consistency: 'strong' });
}

export async function loadIndex(): Promise<Index> {
  try {
    const v = (await store().get(KEY, { type: 'json' })) as Index | null;
    memIndex = v || {};
  } catch (e) {
    console.warn('Netlify Blobs tidak tersedia, cache koordinat hanya di memori:', (e as Error).message);
    memIndex = memIndex || {};
  }
  return memIndex;
}

export async function saveIndex(index: Index): Promise<void> {
  memIndex = index;
  try {
    await store().setJSON(KEY, index);
  } catch (e) {
    console.warn('Gagal menyimpan cache koordinat:', (e as Error).message);
  }
}

export async function clearIndex(): Promise<void> {
  memIndex = {};
  try {
    await store().delete(KEY);
  } catch {
    /* abaikan */
  }
}

export function needsResolve(e: CoordEntry | undefined): boolean {
  if (!e) return true;
  if (e.lat != null) return false;
  return Date.now() - e.at > (e.permanent ? RETRY_PERM_MS : RETRY_TEMP_MS);
}

const inIndonesia = (lat: number, lng: number) => lat >= -11 && lat <= 6 && lng >= 95 && lng <= 141;

function pair(a: string, b: string): { lat: number; lng: number } | null {
  const lat = parseFloat(a);
  const lng = parseFloat(b);
  return isFinite(lat) && isFinite(lng) && inIndonesia(lat, lng) ? { lat, lng } : null;
}

/** Cari koordinat di dalam sebuah URL Google Maps, dengan urutan prioritas sesuai brief. */
export function extractCoords(rawUrl: string): { lat: number; lng: number } | null {
  let s = rawUrl;
  try {
    s = decodeURIComponent(rawUrl);
  } catch {
    /* biarkan apa adanya */
  }
  // 1) !3d<lat>!4d<lng> = titik tempat (ambil yang terakhir: biasanya milik tempat yang dibuka)
  const all = [...s.matchAll(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/g)];
  for (let i = all.length - 1; i >= 0; i--) {
    const p = pair(all[i][1], all[i][2]);
    if (p) return p;
  }
  // 2) @<lat>,<lng> = pusat peta
  const at = s.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (at) {
    const p = pair(at[1], at[2]);
    if (p) return p;
  }
  // 3) q= / ll= / query= / center= / destination=
  try {
    const u = new URL(rawUrl);
    for (const k of ['q', 'll', 'query', 'center', 'destination', 'sll']) {
      const v = u.searchParams.get(k);
      const m = v?.match(/^\s*(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)/);
      if (m) {
        const p = pair(m[1], m[2]);
        if (p) return p;
      }
    }
  } catch {
    /* URL tidak valid */
  }
  return null;
}

/** Link hasil pencarian Google Maps (bukan link Share tempat) — tidak punya titik tempat yang pasti. */
export function isSearchUrl(u: string): boolean {
  return /google\.[^/]+\/maps\/search\//.test(u) || (/google\.[^/]+\/maps/.test(u) && /[?&]api=1/.test(u) && /[?&]query=/.test(u) && !/query_place_id=/.test(u));
}

const UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36';

/** Resolve satu link: ikuti redirect (tanpa render) sampai ketemu koordinat. Batas waktu per link. */
export async function resolveOne(url: string, timeoutMs = 5000): Promise<CoordEntry> {
  const now = Date.now();
  const direct = extractCoords(url);
  if (direct) return { ...direct, at: now };
  if (isSearchUrl(url)) return { error: REASON_SEARCH, permanent: true, at: now };

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let current = url;
  try {
    for (let hop = 0; hop < 8; hop++) {
      const host = new URL(current).hostname;
      // Halaman persetujuan cookie Google: URL asli ada di parameter "continue".
      if (host.startsWith('consent.')) {
        const cont = new URL(current).searchParams.get('continue');
        if (cont) {
          current = cont;
          const p = extractCoords(current);
          if (p) return { ...p, at: now };
          continue;
        }
      }
      const res = await fetch(current, {
        method: 'GET',
        redirect: 'manual',
        signal: ctrl.signal,
        headers: { 'User-Agent': UA, 'Accept-Language': 'id,en;q=0.8' },
      });
      const loc = res.headers.get('location');
      if (res.status >= 300 && res.status < 400 && loc) {
        current = new URL(loc, current).toString();
        await res.body?.cancel().catch(() => {});
        const p = extractCoords(current);
        if (p) return { ...p, at: now };
        continue;
      }
      // Bukan redirect lagi. Link pencarian tidak punya titik tempat yang pasti.
      if (isSearchUrl(current)) {
        await res.body?.cancel().catch(() => {});
        return { error: REASON_SEARCH, permanent: true, at: now };
      }
      if (res.ok && /google\./.test(new URL(current).hostname)) {
        // Cadangan: cari pola koordinat di HTML (tanpa render JavaScript).
        const html = (await res.text()).slice(0, 600_000);
        const m3 = [...html.matchAll(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/g)].pop();
        if (m3) {
          const p = pair(m3[1], m3[2]);
          if (p) return { ...p, at: now };
        }
        const c = html.match(/center=(-?\d+\.\d+)(?:%2C|,)(-?\d+\.\d+)/);
        if (c) {
          const p = pair(c[1], c[2]);
          if (p) return { ...p, at: now };
        }
      } else {
        await res.body?.cancel().catch(() => {});
      }
      return { error: REASON_GENERIC, permanent: true, at: now };
    }
    return { error: REASON_GENERIC + ' (terlalu banyak redirect)', permanent: true, at: now };
  } catch (e) {
    const aborted = (e as Error).name === 'AbortError';
    return { error: aborted ? 'Timeout saat membuka link Google Maps (akan dicoba lagi)' : 'Gagal membuka link Google Maps (akan dicoba lagi)', permanent: false, at: now };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Resolve banyak link secara paralel terbatas, dengan anggaran waktu total.
 * Link yang belum sempat diproses dikembalikan sebagai "pending" dan diproses pada request berikutnya.
 */
export async function resolveMany(urls: string[], index: Index, opts = { concurrency: 4, budgetMs: 6000 }) {
  const start = Date.now();
  const queue = [...new Set(urls)].filter((u) => needsResolve(index[u]));
  let changed = false;
  let pending = 0;
  async function worker() {
    while (queue.length) {
      if (Date.now() - start > opts.budgetMs) {
        pending += queue.length;
        queue.length = 0;
        return;
      }
      const u = queue.shift()!;
      const remaining = Math.max(1500, Math.min(5000, opts.budgetMs - (Date.now() - start)));
      index[u] = await resolveOne(u, remaining);
      changed = true;
    }
  }
  await Promise.all(Array.from({ length: opts.concurrency }, worker));
  if (changed) await saveIndex(index);
  return { pending };
}
