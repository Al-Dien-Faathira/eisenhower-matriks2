const nf = new Intl.NumberFormat('id-ID');

export function rupiah(n: number | null | undefined): string {
  if (n == null) return '-';
  return 'Rp' + nf.format(Math.round(n));
}

/** Rp170 rb / Rp1,2 jt */
export function rupiahShort(n: number | null | undefined): string {
  if (n == null) return '-';
  if (n >= 1_000_000) return 'Rp' + (n / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' jt';
  if (n >= 1000) return 'Rp' + Math.round(n / 1000).toLocaleString('id-ID') + ' rb';
  return 'Rp' + nf.format(n);
}

export function priceLabel(h: { priceText: string; price: number | null }): string {
  if (h.priceText) return h.priceText;
  return h.price != null ? `Mulai ${rupiahShort(h.price)} per malam` : 'Harga belum tersedia';
}

const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function dateId(iso: string | null | undefined): string {
  if (!iso) return '-';
  const d = new Date(iso.length === 10 ? iso + 'T00:00:00' : iso);
  if (isNaN(+d)) return '-';
  return `${d.getDate()} ${MONTH[d.getMonth()]} ${d.getFullYear()}`;
}

export function dateTimeId(iso: string | null | undefined): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (isNaN(+d)) return iso;
  return `${dateId(iso)}, ${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`;
}

export function ymdLocal(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function relative(iso: string | null | undefined): string {
  if (!iso) return '';
  const ms = Date.now() - new Date(iso).getTime();
  const m = Math.round(ms / 60000);
  if (m < 1) return 'baru saja';
  if (m < 60) return `${m} menit lalu`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} jam lalu`;
  const d = Math.round(h / 24);
  return d < 30 ? `${d} hari lalu` : dateId(iso);
}
