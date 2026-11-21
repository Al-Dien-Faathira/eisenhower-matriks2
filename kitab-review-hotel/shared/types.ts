// Tipe data yang dipakai bersama oleh Netlify Functions dan frontend.

export type Role = 'pengguna' | 'developer';

export interface SessionUser {
  username: string;
  name: string;
  role: Role;
  /** Waktu login sebelumnya (ISO) — dasar notifikasi "Update sejak kunjungan terakhir". */
  since: string;
}

export const OTA_LIST = ['Traveloka', 'Tiket', 'Agoda', 'Trip'] as const;
export type Ota = (typeof OTA_LIST)[number];

export type CoordStatus = 'ok' | 'missing' | 'failed' | 'pending';

export interface Hotel {
  /** ID stabil: slug kota + slug nama + slug tipe kamar (+ nomor jika masih dobel). */
  id: string;
  city: string;
  row: number;
  name: string;
  roomType: string;
  rating: number | null;
  priceText: string;
  price: number | null;
  ota: Partial<Record<Ota, string>>;
  review: string;
  categories: string[];
  mapsUrl: string;
  address: string;
  photos: string[];
  tiktok: string;
  instagram: string;
  youtube: string;
  reviewDate: string | null; // YYYY-MM-DD
  updateDate: string | null; // YYYY-MM-DD
  lat: number | null;
  lng: number | null;
  coordStatus: CoordStatus;
  coordReason?: string;
}

export interface Highlight {
  title: string;
  body: string;
  image: string;
  link: string;
  city: string;
  hotelName: string;
  date: string | null;
}

export interface ClickTop {
  city: string;
  name: string;
  roomType: string;
  count: number;
}

export interface DataPayload {
  generatedAt: string;
  cities: string[];
  hotels: Hotel[];
  highlights: Highlight[];
  about: Record<string, string>;
  topClicked: ClickTop[];
  coordPending: number;
  warnings: string[];
}

export interface ClickRow {
  timestamp: string;
  username: string;
  city: string;
  name: string;
  roomType: string;
  ota: string;
}

export const REQUEST_STATUSES = ['Baru', 'Dipertimbangkan', 'Sudah Direview', 'Ditolak'] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export interface ReviewRequest {
  row: number;
  timestamp: string;
  username: string;
  hotelName: string;
  city: string;
  note: string;
  status: string;
}
