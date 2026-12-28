# Portal GIS Pertambangan Multi-Komoditas — Sulawesi Tengah & Sulawesi Tenggara

Portal informasi dan analisis WebGIS pertambangan multi-komoditas mencakup seluruh **30 Kabupaten/Kota** di **Sulawesi Tengah (13)** dan **Sulawesi Tenggara (17)** dengan pemisahan ketat antara data resmi pemerintah (**Grade A**), dokumen didigitasi (**Grade B**), titik fasilitas (**Grade C**), observasi satelit/rilis penegakan (**Grade D**), dan ilustrasi referensi (**Grade E**).

- **URL Produksi:** https://webnikel.vercel.app/
- **Standar Koordinat:** WGS84 (`EPSG:4326`)

## Fitur Utama (9 Modul Navigasi)
1. **Dashboard:** Statistik dihitung langsung dari Geoportal ESDM (Grade A) dan arsip publik, distribusi 6 kelompok komoditas Minerba, sebaran kualitas A–E, kelengkapan koordinat, layer energi terpisah, dan status sinkronisasi.
2. **Peta Tambang Interaktif:** Leaflet + MarkerCluster, batas resmi 30 kab/kota KSP, titik potensi mineral resmi ESDM (Grade A), fasilitas smelter (Grade C), penegakan hukum & observasi (Grade D), layer energi terpisah (Panas Bumi & WK Migas Grade A), serta sketsa ilustrasi IUP Grade E yang dikarantina (OFF secara default dengan peringatan jelas).
3. **Direktori Perusahaan & Tambang:** Pencarian, filter provinsi/30 kab/kota/komoditas, pengurutan, pagination, dan ekspor CSV beratribusi.
4. **Data Perizinan:** Pemisahan 4 status (*Status Izin*, *Status Kegiatan*, *Hasil Observasi*, *Penegakan Hukum*), keterbukaan status batas WIUP, ekspor CSV & GeoJSON lengkap dengan metadata.
5. **Citra Satelit & Perubahan Lahan:** Katalog akuisisi aktual **Copernicus Data Space Ecosystem (STAC Sentinel-2 L2A)** (tanggal & tutupan awan %), perbandingan swipe Before/After (EOX Sentinel-2 2016–2025, Esri World Imagery, NASA GIBS MODIS), dan pencatatan observasi visual dengan disclaimer hukum.
6. **Analitik Wilayah:** Tabel lengkap 30 Kabupaten/Kota (memisahkan *"Belum ditemukan data resmi"* dari angka nol), matriks 6 kelompok komoditas Minerba (UU 3/2020 & PP 96/2021), dan panel terpisah Energi Non-Minerba.
7. **Kualitas Data GIS:** Audit otomatis Grade A–E, jumlah titik luar wilayah yang disaring, matriks kesehatan konektor sumber resmi, dan antrean verifikasi.
8. **Berita & Informasi:** Polling RSS berita publik berkala (cache 5 menit) + direktori tautan resmi ESDM, BIG, JDIH, dan Copernicus.
9. **Administrasi:** RBAC (Publik / Operator / Verifikator / Admin), monitoring koneksi Neon PostgreSQL + PostGIS, pemicu sinkronisasi `/api/sync`, dan modul validasi/impor GeoJSON terverifikasi `/api/import`.

## Skema Database Neon PostgreSQL + PostGIS
File migrasi produksi tersedia di folder `db/`:
- `db/001_schema_postgis.sql` — 21 tabel relasional + spasial, indeks B-tree & GiST, view validasi PostGIS (`ST_IsValid`, `ST_Within`, `ST_Intersects`, `ST_Area`), dan Row-Level Security (RLS).
- `db/002_seed_reference.sql` — Seed resmi 2 provinsi, 30 kabupaten/kota (kode BPS), 7 kelompok komoditas, peran RBAC, dan registri sumber data.

### Langkah Aktivasi Neon PostgreSQL + PostGIS
1. Buat proyek di [Neon Console](https://console.neon.tech/) (PostgreSQL 16+).
2. Jalankan migrasi secara berurutan pada SQL Editor Neon atau via `psql`:
   ```bash
   psql "$DATABASE_URL" -f db/001_schema_postgis.sql
   psql "$DATABASE_URL" -f db/002_seed_reference.sql
   ```
3. Tambahkan environment variables di Vercel Project Settings → Environment Variables lalu redeploy.

## Environment Variables (Vercel)
| Variabel | Wajib | Fungsi |
|---|---|---|
| `DATABASE_URL` | Direkomendasikan | Connection string Neon PostgreSQL (SSL) untuk persistensi PostGIS, riwayat sinkronisasi, impor terverifikasi, dan audit log |
| `ADMIN_API_TOKEN` | Direkomendasikan | Token rahasia server untuk peran Administrator (`POST /api/sync`, `POST /api/import` commit) |
| `OPERATOR_API_TOKEN` | Opsional | Token server untuk peran Operator Data |
| `VERIFIER_API_TOKEN` | Opsional | Token server untuk peran Verifikator GIS |
| `CRON_SECRET` | Opsional | Secret Vercel Cron untuk autentikasi otomatis jadwal harian `GET /api/sync` (`0 2 * * *`) |
| `COPERNICUS_CLIENT_ID` | Opsional | OAuth Client ID Copernicus Data Space (hanya bila mengaktifkan Sentinel Hub Process API / NDVI piksel) |
| `COPERNICUS_CLIENT_SECRET` | Opsional | OAuth Client Secret Copernicus Data Space |

## Pengujian
```bash
node tests/validate-portal.mjs
TEST_BASE_URL=https://webnikel.vercel.app node tests/validate-portal.mjs
```
