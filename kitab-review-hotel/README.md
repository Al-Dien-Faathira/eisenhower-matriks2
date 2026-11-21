# Kitab Review Hotel — Lainwaktu.temulagi

Web app (PWA) berisi rangkuman hotel yang sudah direview **@lainwaktu.temulagi**, per kota.
Semua data diambil dari Google Spreadsheet **"Kitab Hotel Lainwaktu.Temulagi"**. Cukup ubah spreadsheet — web ikut
terupdate otomatis (cache maksimal ±5 menit) tanpa deploy ulang.

- Frontend: Vite + React + TypeScript + Tailwind CSS, PWA (vite-plugin-pwa)
- Backend: Netlify Functions (Node) + Google Sheets API (Service Account) + Netlify Blobs (cache)
- Peta: Leaflet + OpenStreetMap (marker clustering) · Grafik: Recharts

> Proyek ini berada di folder `kitab-review-hotel/` di dalam repo. Di Netlify, set **Base directory = `kitab-review-hotel`**.

---

## 1. Deploy ke Netlify

1. Netlify > **Add new site > Import an existing project** > pilih repo GitHub ini.
2. Isi:
   - **Branch to deploy:** `main`
   - **Base directory:** `kitab-review-hotel`
   - Build command & publish directory otomatis dibaca dari `netlify.toml` (`npm run build`, `dist`).
3. Isi environment variable (bagian 3), lalu **Deploy**. Setiap push ke `main` otomatis deploy ulang.

## 2. Membuat Service Account Google

1. Buka <https://console.cloud.google.com/> > buat project baru (mis. `kitab-hotel`).
2. **APIs & Services > Library** > cari **Google Sheets API** > **Enable**.
3. **APIs & Services > Credentials > Create credentials > Service account**. Beri nama (mis. `kitab-hotel-web`) > Done.
4. Klik service account tersebut > tab **Keys > Add key > Create new key > JSON**. File JSON akan terunduh — simpan baik-baik, **jangan di-commit ke repo**.
5. Dari file JSON itu, catat `client_email` dan `private_key`.

### Share spreadsheet ke Service Account
1. Buka spreadsheet > **Bagikan/Share**.
2. Tempel `client_email` service account (…@….iam.gserviceaccount.com) sebagai **Editor**. Hilangkan centang "Notify people".
3. Spreadsheet **tidak perlu** dipublish ke web. Biarkan tetap privat.

## 3. Environment variable Netlify

Netlify > **Site configuration > Environment variables**:

| Nama | Isi |
|---|---|
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` | `client_email` dari file JSON |
| `GOOGLE_PRIVATE_KEY` | `private_key` dari file JSON (boleh apa adanya, termasuk `\n`) |
| `SPREADSHEET_ID` | `1HJAB0jsCtIoiOzo4onfSUp2o5Hei_X2zX6rlMtpzNQY` (opsional, ini nilai default) |
| `JWT_SECRET` | String acak panjang (min. 32 karakter). Buat dengan `node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"` |
| `ACCOUNTS_JSON` | Daftar akun (lihat bagian 4) |

Alternatif dua variabel Google: isi `GOOGLE_SERVICE_ACCOUNT_JSON` dengan isi file JSON (atau versi base64-nya).

> Batas total environment variable untuk Functions adalah ±4 KB. Private key ±1,7 KB, tiap akun ±130 byte — cukup untuk puluhan akun.
> Setelah mengubah env var, lakukan **Deploys > Trigger deploy** agar function memakai nilai baru.

## 4. Akun (tanpa sign up)

Akun disimpan di env var `ACCOUNTS_JSON`, berupa array:

```json
[
  { "username": "ar", "passwordHash": "$2a$10$...", "role": "developer", "name": "Ar" },
  { "username": "sylvia", "passwordHash": "$2a$10$...", "role": "pengguna", "name": "Sylvia" }
]
```

Membuat akun baru (di komputer developer):

```bash
cd kitab-review-hotel
npm install
npm run add-account
# atau non-interaktif:
npm run add-account -- --username sylvia --name "Sylvia" --role pengguna
# langsung dapat array lengkap (gabung dengan isi lama):
npm run add-account -- --username budi --role pengguna --merge '<isi ACCOUNTS_JSON lama>'
```

Script menanyakan password (tidak tampil di layar), membuat hash bcrypt, lalu mencetak JSON akun. Tempel ke `ACCOUNTS_JSON` di Netlify.
- **Ganti password / hapus akun / ubah role** = edit `ACCOUNTS_JSON`, lalu trigger deploy. Akun yang dihapus langsung kehilangan akses.
- Role `developer` membuka menu Developer. Pengecekan role dilakukan di server.

### Sesi
- Login menghasilkan cookie httpOnly + Secure + SameSite=Lax berisi JWT (berlaku 4 jam, diperpanjang otomatis selama aktif).
- Tidak ada interaksi > 4 jam → logout otomatis dengan pesan *"Sesi berakhir karena tidak aktif lebih dari 4 jam"*.
  Membuka app lagi dari home screen setelah > 4 jam langsung diminta login.
- 5x salah password → akun dikunci sementara 5 menit.

## 5. Struktur spreadsheet

### Tab kota
Satu tab per kota. **Kota baru = tab baru** (dengan header yang sama) → otomatis muncul di web.
Tab yang di-skip: `Panduan, Highlight, Klik, Request, Tentang, Login`, serta tab apa pun yang tidak punya header **Nama Hotel**
(mis. `BACA INI DULU!!`).

Kolom dibaca **berdasarkan nama header** (baris 1), urutan bebas:

| Header | Isi |
|---|---|
| Rating | angka 1–10 (mis. 8.5) |
| Nama Hotel | wajib; baris tanpa nama diabaikan. Nama boleh dobel (tipe kamar beda = item terpisah) |
| Tipe Kamar | teks |
| Harga | teks tampilan, mis. `Mulai Rp170 rb per malam` |
| Harga Angka | angka, mis. `170000` — dipakai filter & urutan |
| Traveloka / Tiket / Agoda / Trip | link booking: rumus `HYPERLINK("url","label")`, link biasa, atau URL polos. Kosong = tidak ditampilkan |
| Review | teks review (baris "Link Review" otomatis dibuang) |
| Kategori | dipisah koma, dari daftar kategori (bagian 7) |
| Link Google Maps | link **Share** Google Maps (lihat bagian 6) — sumber tombol "Buka di Google Maps" & titik peta |
| Alamat | alamat lengkap |
| Foto | beberapa URL gambar dipisah koma/baris baru (lihat catatan foto) |
| Link TikTok / Link Instagram / Link YouTube | URL video review |
| Tanggal Review | tanggal hotel ditambahkan |
| Tanggal Update | isi setiap data hotel diubah (dipakai notifikasi "Update sejak kunjungan terakhir") |
| Status | `Tampil` / `Sembunyi` (opsional; `Sembunyi` = draft, tidak tampil) |

Satu baris yang error tidak membuat seluruh web gagal; baris tersebut tercatat di Developer > Cek kualitas data.

**Catatan foto:** pakai link langsung ke file gambar (mis. Cloudinary, atau taruh file di `public/images/` repo lalu
tulis `/images/nama-file.jpg`). Link Google Drive biasa dicoba dikonversi otomatis, tapi sering tidak tampil
(file harus "Anyone with the link").

### Tab sistem
Tab sistem dibuat otomatis (dengan header) saat pertama dibutuhkan, atau buat manual:

| Tab | Kolom | Diisi oleh |
|---|---|---|
| **Highlight** | Judul · Isi · Gambar · Link · Kota · Nama Hotel · Tanggal · Aktif | Developer (manual). Tampil di Home "Lagi Viral & Menarik". Jika Kota + Nama Hotel cocok, kartu membuka detail hotel; kalau tidak, membuka Link. Aktif kosong = aktif; isi `Tidak`/`FALSE`/checkbox kosong untuk menyembunyikan |
| **Klik** | Timestamp · Username · Kota · Nama Hotel · Tipe Kamar · OTA | Otomatis setiap tombol OTA ditekan |
| **Request** | Timestamp · Username · Nama Hotel · Kota · Catatan · Status | Otomatis dari form Request Review. Status: `Baru` / `Dipertimbangkan` / `Sudah Direview` / `Ditolak` (bisa diubah dari menu Developer) |
| **Tentang** | Kunci · Nilai | Developer. Kunci: `deskripsi_akun`, `foto_profil`, `tiktok`, `instagram`, `youtube`, `email`, `whatsapp`, `rate_card_link` |
| **Login** | Username · Login Terakhir | Otomatis setiap login |

## 6. Link Google Maps yang benar (untuk peta)

Koordinat peta diambil otomatis dari kolom **Link Google Maps** — tidak ada kolom latitude/longitude.

1. Buka Google Maps, cari hotelnya, lalu **tap nama hotel sampai kartu info hotel terbuka**.
2. Tap **Bagikan / Share** > **Salin link**. Hasilnya seperti `https://maps.app.goo.gl/AbCd123…`.
3. Tempel ke kolom Link Google Maps (boleh URL polos atau `HYPERLINK`).

❌ Jangan pakai link pencarian seperti `https://www.google.com/maps/search/?api=1&query=…` — tidak punya titik tempat yang pasti.
Hotel dengan link seperti ini tetap tampil di daftar, tapi tidak muncul di peta, dan tercantum di
**Developer > Cek kualitas data** dengan alasan *"Koordinat tidak terbaca - ganti dengan link Share dari kartu hotel di Google Maps"*.

Cara kerjanya: server mengikuti redirect link pendek, lalu membaca `!3d…!4d…` (titik tempat) → `@lat,lng` → `q=`/`ll=`/`query=`,
memvalidasi koordinat berada di Indonesia, dan menyimpan hasilnya di Netlify Blobs (kunci = URL). Link diganti = otomatis di-resolve ulang.
Tombol **Refresh data** di menu Developer memaksa semua koordinat di-resolve ulang (diproses bertahap beberapa detik per request).

## 7. Kategori

Daftar tetap (ikon + deskripsi ada di `src/lib/categories.ts`):
Budget, Mewah, Worth it (harga-fasilitas), Staycation, Honeymoon, Solo Traveler Friendly, Hidden Gem, Ramah Anak,
Ramah Keluarga, Villa, Estetik, Tenang & Private, Lokasi Strategis, Deket Transum, Deket Kuliner, Deket Tempat Wisata,
View Bagus, Sarapan Enak, Ala Kost'an, Free Access Kolam Renang.

**Kategori baru:** cukup tulis di kolom Kategori — langsung tampil dengan ikon default. Agar punya ikon & deskripsi
sendiri, tambahkan satu baris di `CATEGORIES` pada `src/lib/categories.ts` (ikon dari <https://lucide.dev/icons>).

## 8. Menambah kota / hotel
- **Hotel baru:** tambah baris di tab kotanya, isi **Tanggal Review** (agar muncul di "Review Terbaru" & notifikasi).
- **Ubah data hotel:** isi **Tanggal Update** dengan tanggal hari ini.
- **Kota baru:** duplikat tab kota yang sudah ada (header ikut), ganti nama tab, kosongkan isinya.
- Perubahan tampil dalam ±5 menit; developer bisa menekan **Refresh data** untuk langsung.

## 9. Pengembangan lokal

```bash
cd kitab-review-hotel
npm install
cp .env.example .env      # isi kredensial
npx netlify-cli dev       # web + functions di http://localhost:8888
```

`npm run build` = cek TypeScript + build produksi. `npm run icons` membuat ulang ikon PWA (butuh Playwright).

## 10. Struktur kode

```
kitab-review-hotel/
├─ netlify/functions/        # API (Netlify Functions v2, path /api/*)
│  ├─ auth-login|logout|me   # login, cookie JWT, sliding 4 jam
│  ├─ data.ts                # semua data (cache 5 menit) + koordinat
│  ├─ click.ts               # catat klik OTA ke tab Klik
│  ├─ requests.ts            # Request Review (buat, lihat, ubah status)
│  ├─ dev-clicks.ts          # rekap klik (developer)
│  ├─ dev-refresh.ts         # bypass cache + resolve ulang koordinat (developer)
│  └─ _lib/                  # google.ts, parse.ts, coords.ts, session.ts, data.ts
├─ shared/types.ts           # tipe data bersama
├─ scripts/add-account.mjs   # npm run add-account
└─ src/                      # React app (pages/, components/, state/, lib/)
```
