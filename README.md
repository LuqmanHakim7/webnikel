# ESDM One Map · Tambang Sulawesi (WebNikel)

Portal WebGIS interaktif bergaya **Geoportal ESDM / MOMI (Minerba One Map Indonesia)** yang mencakup **Sulawesi Tengah** dan **Sulawesi Tenggara** lintas komoditas (**Nikel, Emas, Aspal Asbuton, Batuan/MBLB**), lengkap dengan klasifikasi izin resmi vs evaluasi vs dicabut vs ilegal, timeline citra satelit **2016–2026**, alat koordinat GPS 1-klik, dan pemantauan berita **real-time** melalui Vercel Serverless Functions.

## Fitur Utama

- **Cakupan Wilayah Luas (Sulteng & Sultra)**:
  - **Sulawesi Tengah**: Morowali, Morowali Utara, Kota Palu (Poboya / Watusampu), Donggala (Loli), Parigi Moutong (Kasimbar / Buranga), Poso (Dongi-Dongi).
  - **Sulawesi Tenggara**: Konawe Utara (Mandiodo / Molawe / Langgikima / Lasolo), Konawe (Routa / Morosi VDNI), Kolaka (Pomalaa / Wolo), Kolaka Utara (Batuputih), Konawe Selatan (Tinanggea), Konawe Kepulauan (Pulau Wawonii), Bombana (Rarowatu / Pulau Kabaena), Buton (Lawele / Pasarwajo).
- **Klasifikasi Multi-Komoditas & Status Hukum**:
  - Filter cepat berdasarkan provinsi (`Sulteng`, `Sultra`, `Sulteng+Sultra`), komoditas (`Nikel`, `Emas`, `Aspal`, `Batuan`), dan status (`Tidak Ilegal / Resmi`, `Evaluasi / PPKH`, `IUP Dicabut 2022`, `Ilegal / PETI / Pantauan`).
- **Timeline Citra Satelit 2016–2026 & Deteksi Pra-Izin**:
  - Slider tahunan Sentinel-2 cloudless EOX (`2016–2025`), Esri World Imagery terbaru, dan citra regional harian **NASA GIBS (MODIS)** untuk memeriksa bukaan lahan sebelum SK IUP terbit maupun sesudah pencabutan.
- **Koordinat GPS Referensi & Verifikasi Cepat**:
  - Setiap entitas & kasus dilengkapi tombol **Salin Koordinat** dan tautan langsung ke **Google Maps**, plus uji titik *Point-in-Polygon* otomatis.
- **Pemantauan Real-time (Vercel Serverless API)**:
  - `/api/live-news` — agregasi RSS berita tambang & penindakan terbaru di Sulteng & Sultra (auto-refresh 5 menit).
  - `/api/live-status` — cek status koneksi langsung ke MODI, MOMI, Geoportal ESDM, Esri, EOX Sentinel-2, dan NASA GIBS.

## Catatan Transparansi

Endpoint GIS kadastral internal MOMI ESDM memerlukan token resmi (HTTP 499). Oleh karena itu, poligon pada portal ini merupakan **sketsa ilustratif** yang dijangkarkan pada koordinat GPS desa/kecamatan referensi publik dan diskalakan proporsional terhadap luas hektare izin. Selalu verifikasi status SK/RKAB dan batas kadastral resmi di `momi.minerba.esdm.go.id` dan `modi.esdm.go.id`.
