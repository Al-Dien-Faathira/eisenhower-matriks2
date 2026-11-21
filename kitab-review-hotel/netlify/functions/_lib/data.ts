// Menyusun seluruh data aplikasi dari spreadsheet, dengan cache 5 menit (memori + Netlify Blobs).
import { getStore } from '@netlify/blobs';
import type { ClickRow, ClickTop, DataPayload, Hotel } from '../../../shared/types';
import { a1, getGrid, getSheetList, getValues } from './google';
import { assignIds, hasHotelHeader, norm, parseAbout, parseCity, parseHighlights, SYSTEM_TABS } from './parse';
import { loadIndex, resolveMany } from './coords';

export const DATA_TTL_MS = 5 * 60 * 1000;
const PENDING_TTL_MS = 20 * 1000;

let mem: { at: number; ttl: number; payload: DataPayload } | null = null;

function cacheStore() {
  return getStore({ name: 'data-cache', consistency: 'strong' });
}

export async function invalidateData(): Promise<void> {
  mem = null;
  try {
    await cacheStore().delete('payload');
  } catch {
    /* abaikan */
  }
}

export async function getData(force = false): Promise<{ payload: DataPayload; cached: boolean }> {
  if (!force && mem && Date.now() - mem.at < mem.ttl) return { payload: mem.payload, cached: true };
  if (!force) {
    try {
      const b = (await cacheStore().get('payload', { type: 'json' })) as typeof mem;
      if (b && Date.now() - b.at < b.ttl) {
        mem = b;
        return { payload: b.payload, cached: true };
      }
    } catch {
      /* Blobs tidak tersedia: lanjut baca sheet */
    }
  }
  const payload = await build();
  mem = { at: Date.now(), ttl: payload.coordPending > 0 ? PENDING_TTL_MS : DATA_TTL_MS, payload };
  try {
    await cacheStore().setJSON('payload', mem);
  } catch {
    /* abaikan */
  }
  return { payload, cached: false };
}

async function build(): Promise<DataPayload> {
  const warnings: string[] = [];
  const tabs = await getSheetList();
  const titles = tabs.map((t) => t.title);
  const find = (name: string) => titles.find((t) => norm(t) === name);
  const candidates = titles.filter((t) => !SYSTEM_TABS.includes(norm(t)));
  const extra = [find('highlight'), find('tentang')].filter(Boolean) as string[];

  const [grids, clicks, coordIndex] = await Promise.all([
    getGrid([...candidates, ...extra]),
    readClicks().catch(() => [] as ClickRow[]),
    loadIndex(),
  ]);

  const cityGrids = grids.filter((g) => candidates.includes(g.title) && hasHotelHeader(g));
  const raw = cityGrids.flatMap((g) => parseCity(g, warnings));
  const withIds = assignIds(raw);

  const urls = withIds.map((h) => h.mapsUrl).filter(Boolean);
  await resolveMany(urls, coordIndex);

  const hotels: Hotel[] = withIds.map((h) => {
    if (!h.mapsUrl) return { ...h, lat: null, lng: null, coordStatus: 'missing', coordReason: 'Link Google Maps kosong' };
    const e = coordIndex[h.mapsUrl];
    if (e?.lat != null && e.lng != null) return { ...h, lat: e.lat, lng: e.lng, coordStatus: 'ok' };
    if (e?.error) return { ...h, lat: null, lng: null, coordStatus: 'failed', coordReason: e.error };
    return { ...h, lat: null, lng: null, coordStatus: 'pending', coordReason: 'Sedang diproses, muat ulang sebentar lagi' };
  });

  return {
    generatedAt: new Date().toISOString(),
    cities: cityGrids.map((g) => g.title),
    hotels,
    highlights: parseHighlights(grids.find((g) => g.title === find('highlight'))),
    about: parseAbout(grids.find((g) => g.title === find('tentang'))),
    topClicked: topClicked(clicks, 7),
    coordPending: hotels.filter((h) => h.coordStatus === 'pending').length,
    warnings,
  };
}

/** Baca tab Klik: Timestamp | Username | Kota | Nama Hotel | Tipe Kamar | OTA */
export async function readClicks(): Promise<ClickRow[]> {
  const tabs = await getSheetList();
  const tab = tabs.find((t) => norm(t.title) === 'klik');
  if (!tab) return [];
  const rows = await getValues(a1(tab.title, 'A2:F'));
  return rows
    .filter((r) => r[0] && r[3])
    .map((r) => ({ timestamp: r[0], username: r[1] || '', city: r[2] || '', name: r[3] || '', roomType: r[4] || '', ota: r[5] || '' }));
}

function topClicked(rows: ClickRow[], days: number): ClickTop[] {
  const since = Date.now() - days * 86400000;
  const map = new Map<string, ClickTop>();
  for (const r of rows) {
    const t = Date.parse(r.timestamp);
    if (!isFinite(t) || t < since) continue;
    const k = `${r.city}|${r.name}|${r.roomType}`;
    const cur = map.get(k) || { city: r.city, name: r.name, roomType: r.roomType, count: 0 };
    cur.count++;
    map.set(k, cur);
  }
  return [...map.values()].sort((a, b) => b.count - a.count).slice(0, 5);
}
