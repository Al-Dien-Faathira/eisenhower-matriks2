// Mengubah isi tab spreadsheet menjadi data hotel. Kolom dibaca BERDASARKAN NAMA HEADER, bukan posisi.
import type { Cell, GridSheet } from './google';
import type { Highlight, Hotel, Ota } from '../../../shared/types';
import { OTA_LIST } from '../../../shared/types';

export const SYSTEM_TABS = ['panduan', 'highlight', 'klik', 'request', 'tentang', 'login'];

export const norm = (s: string) =>
  s.toLowerCase().replace(/[\s_]+/g, ' ').replace(/[^\p{L}\p{N} ]/gu, '').trim();

export function slug(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

const URL_RE = /https?:\/\/[^\s"'<>]+/i;

/** Teks tampilan sel. */
export function cellText(c?: Cell): string {
  if (!c) return '';
  if (c.formattedValue != null) return String(c.formattedValue).trim();
  const e = c.effectiveValue;
  if (e?.stringValue != null) return e.stringValue.trim();
  if (e?.numberValue != null) return String(e.numberValue);
  return '';
}

/** Ambil URL dari sel: hyperlink sel, rumus HYPERLINK("url","label"), link rich-text, atau URL polos. */
export function cellLink(c?: Cell): string {
  if (!c) return '';
  if (c.hyperlink && /^https?:/i.test(c.hyperlink)) return c.hyperlink.trim();
  const f = c.userEnteredValue?.formulaValue;
  if (f) {
    const m = f.match(/HYPERLINK\s*\(\s*"([^"]+)"/i);
    if (m && /^https?:/i.test(m[1])) return m[1].trim();
  }
  for (const run of c.textFormatRuns || []) {
    const u = run.format?.link?.uri;
    if (u && /^https?:/i.test(u)) return u.trim();
  }
  const m = cellText(c).match(URL_RE);
  return m ? m[0] : '';
}

/** Semua URL dalam sel (untuk kolom Foto: dipisah koma / baris baru). */
export function cellLinks(c?: Cell): string[] {
  const text = cellText(c);
  // Pisah di baris baru / titik koma / koma yang diikuti URL baru (koma di dalam URL Cloudinary tetap aman).
  const found = text
    .split(/[\n;]+|,\s*(?=https?:\/\/)|\s+(?=https?:\/\/)/)
    .map((s) => s.trim().replace(/,+$/, ''))
    .filter((s) => /^https?:\/\//i.test(s));
  if (!found.length) {
    const single = cellLink(c);
    if (single) found.push(single);
  }
  return found.map(toDirectImage);
}

/** Link Google Drive "file/d/<id>/view" -> link gambar langsung (tidak selalu berhasil, tapi lebih baik). */
function toDirectImage(u: string): string {
  const m = u.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]{20,})/);
  return m ? `https://lh3.googleusercontent.com/d/${m[1]}=w1200` : u;
}

export function parseNumber(c?: Cell): number | null {
  const n = c?.effectiveValue?.numberValue;
  if (typeof n === 'number' && isFinite(n)) return n;
  const t = cellText(c);
  if (!t) return null;
  const v = parseFloat(t.replace(',', '.').replace(/[^\d.-]/g, ''));
  return isFinite(v) ? v : null;
}

export function parseMoney(c?: Cell): number | null {
  const n = c?.effectiveValue?.numberValue;
  if (typeof n === 'number' && isFinite(n)) return Math.round(n);
  const t = cellText(c).toLowerCase();
  if (!t) return null;
  // "170 rb" / "1,2 jt"
  const m = t.match(/(\d+(?:[.,]\d+)?)\s*(rb|ribu|k|jt|juta)\b/);
  if (m) {
    const base = parseFloat(m[1].replace(',', '.'));
    return Math.round(base * (/(jt|juta)/.test(m[2]) ? 1_000_000 : 1_000));
  }
  const digits = t.replace(/[^\d]/g, '');
  return digits ? parseInt(digits, 10) : null;
}

const MONTHS: Record<string, number> = {
  jan: 1, januari: 1, january: 1, feb: 2, februari: 2, february: 2, mar: 3, maret: 3, march: 3,
  apr: 4, april: 4, mei: 5, may: 5, jun: 6, juni: 6, june: 6, jul: 7, juli: 7, july: 7,
  agu: 8, agt: 8, agustus: 8, aug: 8, august: 8, sep: 9, sept: 9, september: 9,
  okt: 10, oktober: 10, oct: 10, october: 10, nov: 11, november: 11, des: 12, desember: 12, dec: 12, december: 12,
};
const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (y: number, m: number, d: number) =>
  y > 1900 && m >= 1 && m <= 12 && d >= 1 && d <= 31 ? `${y}-${pad(m)}-${pad(d)}` : null;

/** Tanggal dari sel: nomor seri Google Sheets, ISO, dd/mm/yyyy, atau "21 Nov 2026". */
export function parseDate(c?: Cell): string | null {
  const n = c?.effectiveValue?.numberValue;
  if (typeof n === 'number' && n > 20000 && n < 80000) {
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(n) * 86400000);
    return d.toISOString().slice(0, 10);
  }
  return parseDateText(cellText(c));
}

export function parseDateText(t: string): string | null {
  t = t.trim();
  if (!t) return null;
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return ymd(+m[1], +m[2], +m[3]);
  m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/);
  if (m) return ymd(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2], +m[1]);
  m = t.toLowerCase().match(/^(\d{1,2})\s+([a-z]+)\.?\s+(\d{4})/);
  if (m && MONTHS[m[2]]) return ymd(+m[3], MONTHS[m[2]], +m[1]);
  return null;
}

/** Buang baris "Link Review" (dan sejenisnya) dari teks review. */
export function cleanReview(t: string): string {
  return t
    .split('\n')
    .filter((line) => !/^\s*link\s*review\b/i.test(line))
    .join('\n')
    .trim();
}

type Getter = (row: Cell[]) => Cell | undefined;

function headerIndex(header: Cell[]): (names: string[]) => Getter {
  const map = new Map<string, number>();
  header.forEach((c, i) => {
    const k = norm(cellText(c));
    if (k && !map.has(k)) map.set(k, i);
  });
  return (names) => {
    for (const n of names) {
      const i = map.get(norm(n));
      if (i != null) return (row) => row[i];
    }
    return () => undefined;
  };
}

export function hasHotelHeader(sheet: GridSheet): boolean {
  return (sheet.rows[0] || []).some((c) => norm(cellText(c)) === 'nama hotel');
}

export function parseCity(sheet: GridSheet, warnings: string[]): Omit<Hotel, 'id' | 'lat' | 'lng' | 'coordStatus'>[] {
  const col = headerIndex(sheet.rows[0] || []);
  const g = {
    rating: col(['Rating']),
    name: col(['Nama Hotel', 'Nama']),
    room: col(['Tipe Kamar', 'Kamar']),
    priceText: col(['Harga']),
    price: col(['Harga Angka']),
    review: col(['Review']),
    cats: col(['Kategori']),
    maps: col(['Link Google Maps', 'Google Maps', 'Maps', 'Link Maps']),
    address: col(['Alamat']),
    photos: col(['Foto', 'Gambar']),
    tiktok: col(['Link TikTok', 'TikTok']),
    instagram: col(['Link Instagram', 'Instagram']),
    youtube: col(['Link YouTube', 'YouTube']),
    reviewDate: col(['Tanggal Review']),
    updateDate: col(['Tanggal Update']),
    status: col(['Status']),
  };
  const ota = Object.fromEntries(OTA_LIST.map((o) => [o, col([o, o === 'Tiket' ? 'Tiket.com' : o === 'Trip' ? 'Trip.com' : o])])) as Record<Ota, Getter>;

  const out: Omit<Hotel, 'id' | 'lat' | 'lng' | 'coordStatus'>[] = [];
  sheet.rows.slice(1).forEach((row, i) => {
    const rowNo = i + 2;
    try {
      const name = cellText(g.name(row));
      if (!name) return; // baris tanpa Nama Hotel diabaikan
      const status = norm(cellText(g.status(row)));
      if (['sembunyi', 'hide', 'hidden', 'draft'].includes(status)) return;
      const links: Partial<Record<Ota, string>> = {};
      for (const o of OTA_LIST) {
        const u = cellLink(ota[o](row));
        if (u) links[o] = u;
      }
      const rating = parseNumber(g.rating(row));
      out.push({
        city: sheet.title,
        row: rowNo,
        name,
        roomType: cellText(g.room(row)),
        rating: rating != null && rating > 0 && rating <= 10 ? Math.round(rating * 10) / 10 : null,
        priceText: cellText(g.priceText(row)),
        price: parseMoney(g.price(row)),
        ota: links,
        review: cleanReview(cellText(g.review(row))),
        categories: cellText(g.cats(row)).split(/[,\n]+/).map((s) => s.trim()).filter(Boolean),
        mapsUrl: cellLink(g.maps(row)),
        address: cellText(g.address(row)),
        photos: cellLinks(g.photos(row)),
        tiktok: cellLink(g.tiktok(row)),
        instagram: cellLink(g.instagram(row)),
        youtube: cellLink(g.youtube(row)),
        reviewDate: parseDate(g.reviewDate(row)),
        updateDate: parseDate(g.updateDate(row)),
      });
    } catch (e) {
      warnings.push(`${sheet.title} baris ${rowNo}: ${(e as Error).message}`);
    }
  });
  return out;
}

export function assignIds<T extends { city: string; name: string; roomType: string }>(list: T[]): (T & { id: string })[] {
  const seen = new Map<string, number>();
  return list.map((h) => {
    const base = [slug(h.city), slug(h.name), slug(h.roomType)].filter(Boolean).join('--') || 'hotel';
    const n = (seen.get(base) || 0) + 1;
    seen.set(base, n);
    return { ...h, id: n > 1 ? `${base}-${n}` : base };
  });
}

function isFalse(c?: Cell): boolean {
  if (c?.effectiveValue?.boolValue === false) return true;
  return ['tidak', 'no', 'false', '0', 'nonaktif', 'off', 'n'].includes(norm(cellText(c)));
}

export function parseHighlights(sheet: GridSheet | undefined): Highlight[] {
  if (!sheet) return [];
  const col = headerIndex(sheet.rows[0] || []);
  const g = {
    title: col(['Judul']), body: col(['Isi']), image: col(['Gambar', 'Foto']), link: col(['Link']),
    city: col(['Kota']), hotel: col(['Nama Hotel']), date: col(['Tanggal']), active: col(['Aktif']),
  };
  const out: Highlight[] = [];
  for (const row of sheet.rows.slice(1)) {
    try {
      const title = cellText(g.title(row));
      if (!title || isFalse(g.active(row))) continue;
      out.push({
        title,
        body: cellText(g.body(row)),
        image: cellLinks(g.image(row))[0] || '',
        link: cellLink(g.link(row)),
        city: cellText(g.city(row)),
        hotelName: cellText(g.hotel(row)),
        date: parseDate(g.date(row)),
      });
    } catch {
      /* lewati baris rusak */
    }
  }
  return out.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}

export function parseAbout(sheet: GridSheet | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!sheet) return out;
  for (const row of sheet.rows.slice(1)) {
    const k = norm(cellText(row[0])).replace(/ /g, '_');
    if (!k) continue;
    out[k] = cellLink(row[1]) || cellText(row[1]);
    if (k === 'deskripsi_akun' || k.startsWith('deskripsi')) out[k] = cellText(row[1]);
  }
  return out;
}
