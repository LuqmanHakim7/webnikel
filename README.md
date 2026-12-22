# WebNikel Morowali — Pendataan Perusahaan & Denah Sketsa IUP Nikel

Aplikasi web statis untuk pendataan perusahaan pertambangan nikel di **Kabupaten Morowali, Sulawesi Tengah**, dilengkapi **peta interaktif (GIS)**, **denah gambar sketsa IUP per perusahaan**, **daftar SK IUP & letak geografis**, serta **informasi pemilik/pemegang saham** berdasarkan data publik yang dapat diverifikasi.

## Fitur Utama

- **Peta Interaktif (Leaflet.js)** dengan pilihan peta dasar *Topografi/Jalan*, *Citra Satelit (Esri World Imagery)*, dan *Penanda Kawasan Industri PT IMIP*.
- **Mode Denah Gambar Sketsa IUP (Blueprint SVG)**: Tampilan denah khusus yang memuat sketsa poligon WIUP/IUP per perusahaan beserta **nama perusahaan, nomor SK IUP, luas (ha), dan daftar pemilik/pemegang saham** langsung di dalam denah gambar.
- **Modal Denah Detail per Perusahaan**: Arah mata angin, skala, grid koordinat, sketsa multi-blok (jika perusahaan memiliki lebih dari satu SK/blok), diagram komposisi saham, serta tombol **Unduh Denah (SVG)**.
- **Pencarian, Filter, & Pengurutan**: Filter berdasarkan kecamatan (*Bahodopi, Bungku Pesisir, Bungku Timur, Bungku Tengah*), jenis izin (*IUPK, IUP OP, Perlu Evaluasi/Sengketa*), dan status keterbukaan data pemilik (*Tercatat Publik / Perlu AHU & MODI*).
- **Analitik Visual**: Grafik luas konsesi terbesar dan distribusi perusahaan per kecamatan.
- **Tambah Data Lokal & Ekspor**: Tambah catatan perusahaan baru (tersimpan di `localStorage` browser), serta ekspor data ke format **CSV** atau **GeoJSON** (dapat dibuka di QGIS/ArcGIS).

## Sumber Data & Catatan Validitas

Data perusahaan dikompilasi dari rujukan publik terverifikasi, antara lain:
- Direktorat Jenderal Mineral dan Batubara — Kementerian ESDM (`modi.esdm.go.id`, `momi.minerba.esdm.go.id`)
- DPMPTSP Provinsi Sulawesi Tengah & SK Bupati Morowali (arsip publik)
- Keterbukaan Informasi Bursa Efek Indonesia (BEI) untuk emiten publik (`INCO`, `NICL`, `NIC/ASX`)
- Dokumen AMDAL, laporan korporasi publik, dan rujukan Ditjen AHU Kemenkumham

> **Catatan Transparansi Data Spasial & Kepemilikan:**
> Endpoint REST GIS internal MOMI ESDM (`momi.minerba.esdm.go.id/gisserver/rest/services`) memerlukan autentikasi token resmi (`499 Token Required`). Oleh karena itu, bentuk poligon pada peta/denah website ini merupakan **sketsa ilustratif** yang dijangkarkan pada koordinat geografis desa/kecamatan resmi dan diskalakan proporsional terhadap luas hektare izin. Data pemilik saham untuk perusahaan tertutup (non-publik) hanya dicantumkan apabila tersedia dalam sumber publik resmi; selebihnya ditandai untuk verifikasi melalui **MODI ESDM** dan **Ditjen AHU Kemenkumham**.

## Menjalankan Secara Lokal

Karena aplikasi ini tidak memerlukan proses *build*, cukup buka `index.html` di browser atau jalankan web server statis apa pun:

```bash
npx serve .
# atau
python -m http.server 8000
```

## Deploy ke Vercel

1. Hubungkan repositori GitHub `LuqmanHakim7/webnikel` ke dashboard Vercel.
2. Pilih Framework Preset: **Other** (Static Site), Build Command dikosongkan, Output Directory: `.`.
3. Deploy — `vercel.json` sudah disertakan untuk header keamanan dan clean URLs.
