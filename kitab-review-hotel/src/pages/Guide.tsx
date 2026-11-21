import { CATEGORIES } from '../lib/categories';
import { InstallHint } from '../components/InstallHint';
import { PageTitle } from '../components/ui';

const RATING = [
  ['9 – 10', 'Luar biasa. Wajib dicoba, hampir tanpa minus.'],
  ['8 – 8,9', 'Sangat bagus. Rekomendasi kuat, minus kecil saja.'],
  ['7 – 7,9', 'Bagus. Nyaman dan sesuai harga.'],
  ['6 – 6,9', 'Cukup. Oke untuk kebutuhan tertentu, ada catatan.'],
  ['< 6', 'Kurang. Ada hal penting yang perlu dipertimbangkan.'],
];

export default function Guide() {
  return (
    <div className="space-y-6">
      <PageTitle title="Panduan" back="/lainnya" />

      <section className="card p-5">
        <h2 className="h-section mb-3">Cara pakai</h2>
        <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed">
          <li><b>Home</b> — cari hotel/kota langsung, lihat statistik, hotel terbaru, rating tertinggi, termurah per kota, dan yang paling banyak diklik.</li>
          <li><b>Hotel</b> — pilih kota, lalu saring berdasarkan harga, rating minimal, dan kategori. Urutkan sesuai kebutuhan. Filter tersimpan di link, jadi bisa dibagikan.</li>
          <li><b>Detail hotel</b> — geser foto, baca review lengkap, tonton video review, buka lokasi di Google Maps, lalu tekan <b>Booking</b> untuk memilih aplikasi (Traveloka, tiket.com, Agoda, Trip.com).</li>
          <li><b>Bandingkan</b> — pilih kota lalu 2 hotel untuk dibandingkan berdampingan. Kategori yang sama ditandai.</li>
          <li><b>Maps</b> — lihat semua hotel di peta. Tap pin untuk ringkasan, tap item di daftar untuk fokus ke pin-nya.</li>
          <li><b>Lonceng</b> di kanan atas — daftar hotel baru & yang diperbarui sejak kunjungan terakhirmu.</li>
          <li><b>Request Review</b> — usulkan hotel yang ingin direview dan pantau statusnya.</li>
          <li>Demi keamanan, kamu otomatis logout jika tidak aktif lebih dari 4 jam.</li>
        </ol>
      </section>

      <section>
        <h2 className="h-section mb-3">Pasang ke home screen</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="card p-5 text-sm">
            <p className="mb-2 font-semibold">Android (Chrome)</p>
            <ol className="list-decimal space-y-1 pl-5 text-muted">
              <li>Buka aplikasi ini di Chrome.</li>
              <li>Tap tombol <b className="text-ink">Pasang aplikasi</b> (jika muncul) atau menu <b className="text-ink">⋮</b>.</li>
              <li>Pilih <b className="text-ink">Install app / Tambahkan ke layar utama</b>.</li>
            </ol>
          </div>
          <div className="card p-5 text-sm">
            <p className="mb-2 font-semibold">iPhone / iPad (Safari)</p>
            <ol className="list-decimal space-y-1 pl-5 text-muted">
              <li>Buka aplikasi ini di <b className="text-ink">Safari</b> (bukan Chrome/Instagram).</li>
              <li>Tap ikon <b className="text-ink">Share</b> (kotak dengan panah ke atas).</li>
              <li>Gulir, pilih <b className="text-ink">Add to Home Screen</b>, lalu <b className="text-ink">Add</b>.</li>
            </ol>
          </div>
        </div>
        <div className="mt-3">
          <InstallHint always />
        </div>
      </section>

      <section className="card p-5">
        <h2 className="h-section mb-1">Skala rating 1–10</h2>
        <p className="mb-3 text-sm text-muted">Rating adalah penilaian pribadi @lainwaktu.temulagi setelah menginap, mempertimbangkan kamar, kebersihan, fasilitas, lokasi, dan harga.</p>
        <div className="divide-y divide-line text-sm">
          {RATING.map(([r, d]) => (
            <div key={r} className="flex gap-4 py-2">
              <span className="w-16 shrink-0 font-bold text-brown">★ {r}</span>
              <span>{d}</span>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="h-section mb-3">Arti kategori</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {CATEGORIES.map((c) => (
            <div key={c.name} className="flex gap-3 rounded-2xl bg-surface p-3 shadow-card">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-soft text-primary">
                <c.icon className="h-[18px] w-[18px]" />
              </span>
              <div>
                <p className="text-sm font-semibold">{c.name}</p>
                <p className="text-xs text-muted">{c.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
