import type { Hotel } from '../../shared/types';
import { matches, norm } from './text';

export type SortKey = 'rating' | 'murah' | 'mahal' | 'terbaru';
export const SORTS: { key: SortKey; label: string }[] = [
  { key: 'rating', label: 'Rating tertinggi' },
  { key: 'murah', label: 'Harga termurah' },
  { key: 'mahal', label: 'Harga termahal' },
  { key: 'terbaru', label: 'Terbaru' },
];

export interface PricePreset {
  key: string;
  label: string;
  min?: number;
  max?: number;
}
export const PRICE_PRESETS: PricePreset[] = [
  { key: 'lt100', label: '< Rp100 rb', max: 99_999 },
  { key: '100-300', label: 'Rp100–300 rb', min: 100_000, max: 300_000 },
  { key: '300-500', label: 'Rp300–500 rb', min: 300_000, max: 500_000 },
  { key: 'gt500', label: '> Rp500 rb', min: 500_001 },
];
export const RATING_PRESETS = [6, 7, 8, 9];

export interface HotelFilter {
  q?: string;
  city?: string;
  price?: string; // key preset
  max?: number; // harga maksimal custom
  rating?: number;
  cats?: string[];
  sort?: SortKey;
}

export function applyFilter(list: Hotel[], f: HotelFilter): Hotel[] {
  const preset = PRICE_PRESETS.find((p) => p.key === f.price);
  const cats = (f.cats || []).map(norm);
  const out = list.filter((h) => {
    if (f.city && h.city !== f.city) return false;
    if (f.q && !matches(`${h.name} ${h.city} ${h.roomType}`, f.q)) return false;
    if (preset || f.max) {
      if (h.price == null) return false;
      if (preset?.min != null && h.price < preset.min) return false;
      if (preset?.max != null && h.price > preset.max) return false;
      if (f.max && h.price > f.max) return false;
    }
    if (f.rating && (h.rating == null || h.rating < f.rating)) return false;
    if (cats.length) {
      const own = h.categories.map(norm);
      if (!cats.every((c) => own.includes(c))) return false;
    }
    return true;
  });
  return sortHotels(out, f.sort || 'rating');
}

export function sortHotels(list: Hotel[], sort: SortKey): Hotel[] {
  const s = [...list];
  const num = (v: number | null, dflt: number) => (v == null ? dflt : v);
  if (sort === 'rating') s.sort((a, b) => num(b.rating, -1) - num(a.rating, -1) || num(a.price, 1e12) - num(b.price, 1e12));
  if (sort === 'murah') s.sort((a, b) => num(a.price, 1e12) - num(b.price, 1e12));
  if (sort === 'mahal') s.sort((a, b) => num(b.price, -1) - num(a.price, -1));
  if (sort === 'terbaru') s.sort((a, b) => (b.reviewDate || '').localeCompare(a.reviewDate || '') || b.row - a.row);
  return s;
}

/** Filter <-> URLSearchParams (agar bisa dibagikan). */
export function filterFromParams(p: URLSearchParams): HotelFilter {
  const n = (k: string) => {
    const v = parseFloat(p.get(k) || '');
    return isFinite(v) && v > 0 ? v : undefined;
  };
  const sort = p.get('sort') as SortKey | null;
  return {
    q: p.get('q') || undefined,
    city: p.get('kota') || undefined,
    price: p.get('harga') || undefined,
    max: n('max'),
    rating: n('rating'),
    cats: p.getAll('kat').filter(Boolean),
    sort: sort && SORTS.some((s) => s.key === sort) ? sort : undefined,
  };
}

export function filterToParams(f: HotelFilter, keepCity = true): URLSearchParams {
  const p = new URLSearchParams();
  if (f.q) p.set('q', f.q);
  if (keepCity && f.city) p.set('kota', f.city);
  if (f.price) p.set('harga', f.price);
  if (f.max) p.set('max', String(f.max));
  if (f.rating) p.set('rating', String(f.rating));
  for (const c of f.cats || []) p.append('kat', c);
  if (f.sort && f.sort !== 'rating') p.set('sort', f.sort);
  return p;
}

export function activeFilterCount(f: HotelFilter): number {
  return (f.price ? 1 : 0) + (f.max ? 1 : 0) + (f.rating ? 1 : 0) + (f.cats?.length || 0);
}

export function allCategories(list: Hotel[]): string[] {
  const seen = new Map<string, string>();
  for (const h of list) for (const c of h.categories) if (!seen.has(norm(c))) seen.set(norm(c), c);
  return [...seen.values()];
}

export interface UpdateGroup {
  city: string;
  added: Hotel[];
  updated: Hotel[];
}

/** Hotel baru (Tanggal Review) & diperbarui (Tanggal Update) sejak tanggal tertentu, per kota. */
export function updatesSince(list: Hotel[], sinceIso: string): { groups: UpdateGroup[]; total: number } {
  const since = (sinceIso || '').slice(0, 10);
  const map = new Map<string, UpdateGroup>();
  let total = 0;
  for (const h of list) {
    const isNew = !!h.reviewDate && h.reviewDate >= since;
    const isUpd = !isNew && !!h.updateDate && h.updateDate >= since;
    if (!isNew && !isUpd) continue;
    const g = map.get(h.city) || { city: h.city, added: [], updated: [] };
    (isNew ? g.added : g.updated).push(h);
    map.set(h.city, g);
    total++;
  }
  return { groups: [...map.values()].sort((a, b) => a.city.localeCompare(b.city)), total };
}

export const hotelTitle = (h: Hotel) => (h.roomType ? `${h.name} · ${h.roomType}` : h.name);
